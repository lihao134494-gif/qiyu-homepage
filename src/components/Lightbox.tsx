import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Minus, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface LightboxItem {
  src: string;
  alt: string;
  caption?: string;
  badge?: string;
}

interface LightboxContextValue {
  open: (items: LightboxItem[], startIndex: number, thumbEl?: HTMLImageElement | null) => void;
}

const LightboxContext = createContext<LightboxContextValue | null>(null);

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

function supportsVT() {
  return (
    typeof document.startViewTransition === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function LightboxProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<LightboxItem[]>([]);
  const [index, setIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [scale, setScale] = useState(1);
  const [isFillMode, setIsFillMode] = useState(false);
  const [immersive, setImmersive] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLImageElement | null>(null);

  const stateRef = useRef({
    scale: 1,
    tx: 0,
    ty: 0,
    isFillMode: false,
    transitioning: false,
    dragging: false,
    dragged: false,
    startX: 0,
    startY: 0,
    swipeMode: null as null | "x" | "y" | "pan",
    swipeDx: 0,
    swipeDy: 0,
    pinchDist: 0,
    pinchScale: 1,
    lastTapTime: 0,
    lastTapX: 0,
    lastTapY: 0,
    singleTapTimer: 0,
    wheelSwipeAccum: 0,
    wheelSwipeLock: 0,
    wheelSwipeResetTimer: 0,
    safariBaseScale: 1,
  });

  const applyTransform = useCallback((animate = false) => {
    const img = imgRef.current;
    const s = stateRef.current;
    if (!img) return;
    img.style.transition = animate ? "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)" : "none";
    img.style.transform = `translate3d(${s.tx}px, ${s.ty}px, 0) scale(${s.scale})`;
    setScale(s.scale);
    setIsFillMode(s.isFillMode);
  }, []);

  const clampPan = useCallback(() => {
    const img = imgRef.current;
    const s = stateRef.current;
    if (!img || s.scale <= 1.01) {
      s.tx = 0;
      s.ty = 0;
      return;
    }
    const maxX = Math.max(0, (img.offsetWidth * s.scale - window.innerWidth) / 2 + 24);
    const maxY = Math.max(0, (img.offsetHeight * s.scale - window.innerHeight) / 2 + 24);
    s.tx = clamp(s.tx, -maxX, maxX);
    s.ty = clamp(s.ty, -maxY, maxY);
  }, []);

  const zoomAround = useCallback(
    (nextScale: number, cx = window.innerWidth / 2, cy = window.innerHeight / 2, animate = false) => {
      const s = stateRef.current;
      const target = clamp(nextScale, MIN_SCALE, MAX_SCALE);
      if (target <= 1.01) {
        s.scale = 1;
        s.tx = 0;
        s.ty = 0;
        s.isFillMode = false;
        setImmersive(false);
        applyTransform(animate);
        return;
      }
      const ratio = target / s.scale;
      const ox = cx - window.innerWidth / 2;
      const oy = cy - window.innerHeight / 2;
      s.tx = ox - (ox - s.tx) * ratio;
      s.ty = oy - (oy - s.ty) * ratio;
      s.scale = target;
      clampPan();
      applyTransform(animate);
    },
    [applyTransform, clampPan]
  );

  const toggleFullBleed = useCallback(
    (cx = window.innerWidth / 2, cy = window.innerHeight / 2) => {
      const s = stateRef.current;
      const img = imgRef.current;
      if (!img) return;
      if (s.scale > 1.05 || s.isFillMode) {
        s.isFillMode = false;
        zoomAround(1, cx, cy, true);
        return;
      }
      const coverScale = Math.max(
        window.innerWidth / (img.offsetWidth || 1),
        window.innerHeight / (img.offsetHeight || 1)
      );
      const target = clamp(Math.max(coverScale, 1.85), 1.5, MAX_SCALE);
      s.isFillMode = true;
      setImmersive(true);
      zoomAround(target, cx, cy, true);
    },
    [zoomAround]
  );

  const resetView = useCallback(() => {
    const s = stateRef.current;
    s.scale = 1;
    s.tx = 0;
    s.ty = 0;
    s.isFillMode = false;
    setImmersive(false);
    if (backdropRef.current) backdropRef.current.style.opacity = "";
    applyTransform(false);
  }, [applyTransform]);

  const switchPhoto = useCallback(
    (nextIdx: number) => {
      if (items.length <= 1) return;
      const target = (nextIdx + items.length) % items.length;
      if (supportsVT() && !stateRef.current.transitioning && imgRef.current) {
        stateRef.current.transitioning = true;
        imgRef.current.style.viewTransitionName = "lb-photo";
        const vt = document.startViewTransition(() => {
          setIndex(target);
          resetView();
        });
        vt.finished.finally(() => {
          if (imgRef.current) imgRef.current.style.viewTransitionName = "";
          stateRef.current.transitioning = false;
        });
      } else {
        setIndex(target);
        resetView();
      }
    },
    [items.length, resetView]
  );

  const close = useCallback(() => {
    const s = stateRef.current;
    if (!isOpen || s.transitioning) return;

    const thumb = thumbRef.current;
    const thumbVisible =
      thumb &&
      thumb.isConnected &&
      thumb.getBoundingClientRect().width > 0 &&
      thumb.getBoundingClientRect().bottom > 0 &&
      thumb.getBoundingClientRect().top < window.innerHeight;

    const doClose = () => {
      setIsOpen(false);
      document.documentElement.classList.remove("lb-open");
      resetView();
    };

    if (!supportsVT() || !thumbVisible || s.scale > 1.05 || !imgRef.current) {
      doClose();
      return;
    }

    s.transitioning = true;
    imgRef.current.style.viewTransitionName = "lb-photo";
    const vt = document.startViewTransition(() => {
      if (imgRef.current) imgRef.current.style.viewTransitionName = "";
      doClose();
      thumb.style.viewTransitionName = "lb-photo";
    });
    vt.finished.finally(() => {
      thumb.style.viewTransitionName = "";
      s.transitioning = false;
    });
  }, [isOpen, resetView]);

  const open = useCallback(
    (list: LightboxItem[], startIndex: number, thumbEl?: HTMLImageElement | null) => {
      const s = stateRef.current;
      if (!list.length || s.transitioning) return;
      thumbRef.current = thumbEl || null;

      const doOpen = () => {
        setItems(list);
        setIndex(clamp(startIndex, 0, list.length - 1));
        setIsOpen(true);
        document.documentElement.classList.add("lb-open");
        s.scale = 1;
        s.tx = 0;
        s.ty = 0;
        s.isFillMode = false;
        setScale(1);
        setIsFillMode(false);
        setImmersive(false);
      };

      if (!supportsVT() || !thumbEl) {
        doOpen();
        return;
      }

      s.transitioning = true;
      thumbEl.style.viewTransitionName = "lb-photo";
      const vt = document.startViewTransition(() => {
        thumbEl.style.viewTransitionName = "";
        doOpen();
        requestAnimationFrame(() => {
          if (imgRef.current) imgRef.current.style.viewTransitionName = "lb-photo";
        });
      });
      vt.finished.finally(() => {
        thumbEl.style.viewTransitionName = "";
        if (imgRef.current) imgRef.current.style.viewTransitionName = "";
        s.transitioning = false;
      });
    },
    []
  );

  // 键盘 + 触控板 wheel + Safari gesture + 鼠标拖拽
  useEffect(() => {
    if (!isOpen) return;
    const stage = stageRef.current;
    if (!stage) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const s = stateRef.current;
      // 1. 触控板双指捏合
      if (e.ctrlKey) {
        s.isFillMode = false;
        zoomAround(s.scale * Math.exp(-e.deltaY * 0.012), e.clientX, e.clientY, false);
        return;
      }
      // 2. 放大后双指自由平移
      if (s.scale > 1.01) {
        s.tx -= e.deltaX;
        s.ty -= e.deltaY;
        clampPan();
        applyTransform(false);
        return;
      }
      // 3. 未放大时触控板左右轻扫切图
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2 && Math.abs(e.deltaX) > 4) {
        const now = Date.now();
        if (now < s.wheelSwipeLock) return;
        s.wheelSwipeAccum += e.deltaX;
        window.clearTimeout(s.wheelSwipeResetTimer);
        s.wheelSwipeResetTimer = window.setTimeout(() => {
          s.wheelSwipeAccum = 0;
        }, 180);
        if (Math.abs(s.wheelSwipeAccum) > 75) {
          switchPhoto(index + (s.wheelSwipeAccum > 0 ? 1 : -1));
          s.wheelSwipeAccum = 0;
          s.wheelSwipeLock = now + 450;
        }
        return;
      }
      // 4. 普通鼠标滚轮缩放
      if (Math.abs(e.deltaY) >= 24 && Math.abs(e.deltaX) < 4) {
        s.isFillMode = false;
        zoomAround(s.scale * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY, false);
      }
    };

    const onGestureStart = (e: Event) => {
      e.preventDefault();
      stateRef.current.safariBaseScale = stateRef.current.scale;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const ge = e as Event & { scale?: number; clientX?: number; clientY?: number };
      stateRef.current.isFillMode = false;
      zoomAround(
        stateRef.current.safariBaseScale * (ge.scale || 1),
        ge.clientX || window.innerWidth / 2,
        ge.clientY || window.innerHeight / 2,
        false
      );
    };

    const onMouseMove = (e: MouseEvent) => {
      const s = stateRef.current;
      if (!s.dragging) return;
      s.tx = e.clientX - s.startX;
      s.ty = e.clientY - s.startY;
      s.dragged = true;
      clampPan();
      applyTransform(false);
    };
    const onMouseUp = () => {
      stateRef.current.dragging = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") switchPhoto(index - 1);
      else if (e.key === "ArrowRight") switchPhoto(index + 1);
      else if (e.key === "+" || e.key === "=") {
        s.isFillMode = false;
        zoomAround(s.scale + 0.5, window.innerWidth / 2, window.innerHeight / 2, true);
      } else if (e.key === "-") {
        s.isFillMode = false;
        zoomAround(s.scale - 0.5, window.innerWidth / 2, window.innerHeight / 2, true);
      } else if (e.key === "0") {
        s.isFillMode = false;
        zoomAround(1, window.innerWidth / 2, window.innerHeight / 2, true);
      } else if (e.key === " ") {
        e.preventDefault();
        toggleFullBleed();
      }
    };

    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("gesturestart", onGestureStart);
    stage.addEventListener("gesturechange", onGestureChange);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("gesturestart", onGestureStart);
      stage.removeEventListener("gesturechange", onGestureChange);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, index, close, switchPhoto, zoomAround, clampPan, applyTransform, toggleFullBleed]);

  const current = items[index];

  // 触摸手势（双指捏合 / 双击铺满 / 左右滑切图 / 下拉关闭）
  const dist = (a: React.Touch, b: React.Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

  const onTouchStart = (e: React.TouchEvent) => {
    const s = stateRef.current;
    if (e.touches.length === 2) {
      s.swipeMode = null;
      s.pinchDist = dist(e.touches[0], e.touches[1]);
      s.pinchScale = s.scale;
      return;
    }
    if (e.touches.length === 1) {
      const t = e.touches[0];
      const now = Date.now();
      const isDoubleTap =
        now - s.lastTapTime < 280 && Math.hypot(t.clientX - s.lastTapX, t.clientY - s.lastTapY) < 40;
      if (isDoubleTap && e.target === imgRef.current) {
        window.clearTimeout(s.singleTapTimer);
        s.lastTapTime = 0;
        toggleFullBleed(t.clientX, t.clientY);
        return;
      }
      s.lastTapTime = now;
      s.lastTapX = t.clientX;
      s.lastTapY = t.clientY;
      s.startX = t.clientX;
      s.startY = t.clientY;
      s.swipeDx = 0;
      s.swipeDy = 0;
      s.swipeMode = s.scale > 1.01 ? "pan" : null;
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    const s = stateRef.current;
    if (e.touches.length === 2 && s.pinchDist > 0) {
      const d = dist(e.touches[0], e.touches[1]);
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      s.isFillMode = false;
      zoomAround(s.pinchScale * (d / s.pinchDist), midX, midY, false);
      return;
    }
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - s.startX;
    const dy = t.clientY - s.startY;
    if (s.swipeMode === "pan") {
      s.tx += dx;
      s.ty += dy;
      s.startX = t.clientX;
      s.startY = t.clientY;
      clampPan();
      applyTransform(false);
      return;
    }
    if (!s.swipeMode && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      s.swipeMode = Math.abs(dx) > Math.abs(dy) ? "x" : dy > 0 ? "y" : null;
    }
    if (s.swipeMode === "x" && items.length > 1 && imgRef.current) {
      s.swipeDx = dx;
      imgRef.current.style.transition = "none";
      imgRef.current.style.transform = `translate3d(${dx}px, 0, 0)`;
    } else if (s.swipeMode === "y" && dy > 0 && imgRef.current) {
      s.swipeDy = dy;
      const sc = clamp(1 - dy / 700, 0.72, 1);
      if (backdropRef.current) backdropRef.current.style.opacity = String(clamp(1 - dy / 360, 0.25, 1));
      imgRef.current.style.transition = "none";
      imgRef.current.style.transform = `translate3d(${dx * 0.35}px, ${dy}px, 0) scale(${sc})`;
    }
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const s = stateRef.current;
    if (e.touches.length < 2) s.pinchDist = 0;
    if (e.touches.length > 0) return;
    if (s.swipeMode === "x") {
      if (Math.abs(s.swipeDx) > 70) switchPhoto(index + (s.swipeDx < 0 ? 1 : -1));
      else applyTransform(true);
    } else if (s.swipeMode === "y") {
      if (s.swipeDy > 95) close();
      else {
        if (backdropRef.current) backdropRef.current.style.opacity = "";
        applyTransform(true);
      }
    }
    s.swipeMode = null;
    s.swipeDx = 0;
    s.swipeDy = 0;
  };

  return (
    <LightboxContext.Provider value={{ open }}>
      {children}

      {isOpen && current && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="照片全屏预览"
          className="fixed inset-0 z-100 select-none text-[#f5f4f0]"
        >
          <div
            ref={backdropRef}
            className="fixed inset-0 bg-[#0d0d0c]/94 backdrop-blur-xl transition-opacity duration-200"
          />

          {/* 顶部极简工具栏 */}
          <div
            className={cn(
              "fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-4 bg-gradient-to-b from-black/55 to-transparent px-4 py-3.5 transition-all duration-200 sm:px-7",
              immersive && "pointer-events-none -translate-y-2 opacity-0"
            )}
          >
            <div className="flex min-w-0 items-center gap-3 text-xs sm:text-sm">
              {items.length > 1 && (
                <span className="tabular-nums opacity-65">
                  {index + 1} / {items.length}
                </span>
              )}
              {current.badge && (
                <span className="rounded-pill border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px]">
                  {current.badge}
                </span>
              )}
              <span className="truncate opacity-90">{current.caption || current.alt}</span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-label="缩小"
                onClick={() => {
                  stateRef.current.isFillMode = false;
                  zoomAround(stateRef.current.scale - 0.5, window.innerWidth / 2, window.innerHeight / 2, true);
                }}
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-pill border border-white/20 bg-white/10 transition hover:bg-white/20"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="重置缩放"
                onClick={() => {
                  stateRef.current.isFillMode = false;
                  zoomAround(1, window.innerWidth / 2, window.innerHeight / 2, true);
                }}
                className="h-9 min-w-[58px] cursor-pointer rounded-pill border border-white/20 bg-white/10 px-2.5 text-xs font-medium tabular-nums transition hover:bg-white/20"
              >
                {Math.round(scale * 100)}%
              </button>
              <button
                type="button"
                aria-label="放大"
                onClick={() => {
                  stateRef.current.isFillMode = false;
                  zoomAround(stateRef.current.scale + 0.5, window.innerWidth / 2, window.innerHeight / 2, true);
                }}
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-pill border border-white/20 bg-white/10 transition hover:bg-white/20"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={isFillMode ? "还原完整显示" : "铺满全屏"}
                aria-pressed={isFillMode}
                onClick={() => toggleFullBleed()}
                className={cn(
                  "grid h-9 w-9 cursor-pointer place-items-center rounded-pill border border-white/20 bg-white/10 transition hover:bg-white/20",
                  isFillMode && "bg-white/25 border-white/50"
                )}
              >
                {isFillMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                aria-label="关闭预览"
                onClick={close}
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-pill border border-white/20 bg-white/10 transition hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 中央舞台 */}
          <div
            ref={stageRef}
            onMouseDown={(e) => {
              const s = stateRef.current;
              if (s.scale <= 1.01 || e.button !== 0) return;
              s.dragging = true;
              s.dragged = false;
              s.startX = e.clientX - s.tx;
              s.startY = e.clientY - s.ty;
            }}
            onClick={(e) => {
              const s = stateRef.current;
              if (s.dragged) {
                s.dragged = false;
                return;
              }
              if (e.target === stageRef.current) {
                if (s.scale <= 1.01) close();
                else setImmersive((v) => !v);
                return;
              }
              if (e.target === imgRef.current) {
                window.clearTimeout(s.singleTapTimer);
                s.singleTapTimer = window.setTimeout(() => setImmersive((v) => !v), 220);
              }
            }}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            className={cn(
              "fixed inset-0 z-10 grid place-items-center overflow-hidden touch-none",
              scale > 1.01 && "cursor-grab active:cursor-grabbing"
            )}
          >
            <img
              ref={imgRef}
              src={current.src}
              alt={current.alt}
              draggable={false}
              onDoubleClick={(e) => {
                e.preventDefault();
                window.clearTimeout(stateRef.current.singleTapTimer);
                toggleFullBleed(e.clientX, e.clientY);
              }}
              className="max-h-[calc(100dvh-160px)] max-w-[calc(100vw-24px)] sm:max-w-[calc(100vw-130px)] rounded-sm object-contain shadow-2xl will-change-transform"
            />
          </div>

          {/* 左右切换按钮 */}
          {items.length > 1 && (
            <>
              <button
                type="button"
                aria-label="上一张"
                onClick={() => switchPhoto(index - 1)}
                className={cn(
                  "fixed top-1/2 left-3 z-30 grid h-11 w-11 -translate-y-1/2 cursor-pointer place-items-center rounded-pill border border-white/20 bg-black/45 backdrop-blur-md transition hover:bg-white/20 sm:left-6",
                  immersive && "pointer-events-none opacity-0"
                )}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="下一张"
                onClick={() => switchPhoto(index + 1)}
                className={cn(
                  "fixed top-1/2 right-3 z-30 grid h-11 w-11 -translate-y-1/2 cursor-pointer place-items-center rounded-pill border border-white/20 bg-black/45 backdrop-blur-md transition hover:bg-white/20 sm:right-6",
                  immersive && "pointer-events-none opacity-0"
                )}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          {/* 底部缩略图胶片条（多图时显示） + 操作提示 */}
          <div
            className={cn(
              "fixed inset-x-0 bottom-3 z-30 flex flex-col items-center gap-2 px-4 transition-all duration-200",
              immersive && "pointer-events-none translate-y-2 opacity-0"
            )}
          >
            {items.length > 1 && (
              <div
                aria-label="缩略图快速切换"
                className="flex max-w-[min(92vw,560px)] items-center gap-1.5 overflow-x-auto rounded-pill border border-white/15 bg-black/50 p-1.5 backdrop-blur-md"
              >
                {items.map((item, i) => (
                  <button
                    key={`${item.src}-${i}`}
                    type="button"
                    onClick={() => switchPhoto(i)}
                    aria-label={`切换到第 ${i + 1} 张`}
                    aria-current={i === index ? "true" : undefined}
                    className={cn(
                      "h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-sm border transition-all",
                      i === index
                        ? "border-white/90 opacity-100 scale-105"
                        : "border-transparent opacity-50 hover:opacity-85"
                    )}
                  >
                    <img src={item.src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            <div className="pointer-events-none hidden rounded-pill bg-black/45 px-3.5 py-1 text-[11px] text-white/70 backdrop-blur-md sm:block">
              双击铺满全屏 · 触控板双指缩放/平移 · 左右切换 · Esc 关闭
            </div>
          </div>
        </div>
      )}
    </LightboxContext.Provider>
  );
}

export function useLightbox() {
  const ctx = useContext(LightboxContext);
  if (!ctx) throw new Error("useLightbox must be used within LightboxProvider");
  return ctx;
}
