/* 照片全屏预览：View Transitions API 飞跃动画 + 双击沉浸全屏 + 触控板/手机双端手势 */
(() => {
  const SELECTOR = ".photo-card img, .case-cover img, .case-gallery img, .case-shot img";
  const MIN_SCALE = 1;
  const MAX_SCALE = 4;
  const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const supportsVT = () => typeof document.startViewTransition === "function" && !reduceMotion();

  const root = document.createElement("div");
  root.className = "lightbox";
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "照片全屏预览");
  root.innerHTML = `
    <div class="lb-backdrop" data-lb-backdrop></div>
    <div class="lb-bar" data-lb-ui>
      <div class="lb-info">
        <span class="lb-counter" data-lb-counter></span>
        <span class="lb-caption" data-lb-caption></span>
      </div>
      <div class="lb-tools">
        <button type="button" class="lb-btn" data-lb-out aria-label="缩小" title="缩小 (-)">−</button>
        <button type="button" class="lb-btn lb-zoom-val" data-lb-reset aria-label="重置缩放" title="重置缩放 (0)">100%</button>
        <button type="button" class="lb-btn" data-lb-in aria-label="放大" title="放大 (+)">+</button>
        <button type="button" class="lb-btn" data-lb-fill aria-label="铺满全屏" title="铺满全屏 / 还原 (双击图片)">⤢</button>
        <button type="button" class="lb-btn lb-close" data-lb-close aria-label="关闭预览" title="关闭 (Esc)">×</button>
      </div>
    </div>
    <div class="lb-stage" data-lb-stage>
      <img class="lb-img" data-lb-img alt="" draggable="false" />
    </div>
    <button type="button" class="lb-nav lb-prev" data-lb-prev data-lb-ui aria-label="上一张" title="上一张 (←)">‹</button>
    <button type="button" class="lb-nav lb-next" data-lb-next data-lb-ui aria-label="下一张" title="下一张 (→)">›</button>
    <div class="lb-hint" data-lb-ui>双击铺满全屏 · 触控板双指缩放/平移 · 左右切换 · Esc 关闭</div>
  `;
  document.body.append(root);

  const backdrop = root.querySelector("[data-lb-backdrop]");
  const stage = root.querySelector("[data-lb-stage]");
  const imgEl = root.querySelector("[data-lb-img]");
  const counterEl = root.querySelector("[data-lb-counter]");
  const captionEl = root.querySelector("[data-lb-caption]");
  const zoomValEl = root.querySelector("[data-lb-reset]");
  const fillBtn = root.querySelector("[data-lb-fill]");
  const prevBtn = root.querySelector("[data-lb-prev]");
  const nextBtn = root.querySelector("[data-lb-next]");

  let group = [];
  let index = 0;
  let activeThumb = null;
  let transitioning = false;

  let scale = 1;
  let tx = 0;
  let ty = 0;
  let isFillMode = false;

  // 鼠标拖拽 / 触摸手势状态
  let dragging = false;
  let dragged = false;
  let startX = 0;
  let startY = 0;
  let swipeMode = null; // "x" 切图 | "y" 下拉关闭 | "pan" 平移
  let swipeDx = 0;
  let swipeDy = 0;
  let pinchDist = 0;
  let pinchScale = 1;
  let pinchMidX = 0;
  let pinchMidY = 0;
  let lastTapTime = 0;
  let lastTapX = 0;
  let lastTapY = 0;
  let singleTapTimer = null;

  // 触控板左右切图防抖
  let wheelSwipeAccum = 0;
  let wheelSwipeLock = 0;
  let wheelSwipeResetTimer = null;

  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

  function setChromeHidden(hidden) {
    root.classList.toggle("is-immersive", hidden);
  }

  function clearVTNames() {
    document.querySelectorAll("[data-lb-vt]").forEach((el) => {
      el.style.viewTransitionName = "";
      el.removeAttribute("data-lb-vt");
    });
    imgEl.style.viewTransitionName = "";
  }

  function applyTransform(animate = false) {
    imgEl.style.transition = animate ? "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)" : "none";
    imgEl.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
    zoomValEl.textContent = `${Math.round(scale * 100)}%`;
    stage.classList.toggle("is-zoomed", scale > 1.01);
    fillBtn.setAttribute("aria-pressed", String(isFillMode));
    fillBtn.textContent = isFillMode ? "⤡" : "⤢";
  }

  function getBaseRect() {
    const w = imgEl.offsetWidth || 1;
    const h = imgEl.offsetHeight || 1;
    return { w, h };
  }

  function clampPan() {
    if (scale <= 1.01) {
      tx = 0;
      ty = 0;
      return;
    }
    const { w, h } = getBaseRect();
    const maxX = Math.max(0, (w * scale - window.innerWidth) / 2 + 24);
    const maxY = Math.max(0, (h * scale - window.innerHeight) / 2 + 24);
    tx = clamp(tx, -maxX, maxX);
    ty = clamp(ty, -maxY, maxY);
  }

  // 以屏幕某点 (cx, cy) 为锚点缩放
  function zoomAround(nextScale, cx = window.innerWidth / 2, cy = window.innerHeight / 2, animate = false) {
    const target = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    if (target <= 1.01) {
      scale = 1;
      tx = 0;
      ty = 0;
      isFillMode = false;
      setChromeHidden(false);
      applyTransform(animate);
      return;
    }
    const ratio = target / scale;
    const ox = cx - window.innerWidth / 2;
    const oy = cy - window.innerHeight / 2;
    tx = ox - (ox - tx) * ratio;
    ty = oy - (oy - ty) * ratio;
    scale = target;
    clampPan();
    applyTransform(animate);
  }

  // 双击 / 铺满全屏按钮：类似抖音、Instagram 的沉浸全屏铺满
  function toggleFullBleed(cx = window.innerWidth / 2, cy = window.innerHeight / 2) {
    if (scale > 1.05 || isFillMode) {
      isFillMode = false;
      zoomAround(1, cx, cy, true);
      return;
    }
    const { w, h } = getBaseRect();
    const coverScale = Math.max(window.innerWidth / w, window.innerHeight / h);
    const target = clamp(Math.max(coverScale, 1.85), 1.5, MAX_SCALE);
    isFillMode = true;
    setChromeHidden(true);
    zoomAround(target, cx, cy, true);
  }

  function updateContent(i) {
    if (!group.length) return;
    index = (i + group.length) % group.length;
    activeThumb = group[index];
    imgEl.src = activeThumb.currentSrc || activeThumb.src;
    imgEl.alt = activeThumb.alt || "";
    const figcap = activeThumb.closest("figure")?.querySelector("figcaption")?.textContent?.trim();
    captionEl.textContent = figcap || activeThumb.alt || "";
    counterEl.textContent = group.length > 1 ? `${index + 1} / ${group.length}` : "";
    prevBtn.hidden = group.length <= 1;
    nextBtn.hidden = group.length <= 1;
    scale = 1;
    tx = 0;
    ty = 0;
    isFillMode = false;
    backdrop.style.opacity = "";
    setChromeHidden(false);
    applyTransform(false);
  }

  function switchPhoto(nextIdx, dir = 1) {
    if (group.length <= 1) return;
    if (supportsVT() && !transitioning) {
      transitioning = true;
      root.dataset.lbDir = dir > 0 ? "next" : "prev";
      imgEl.style.viewTransitionName = "lb-photo";
      const vt = document.startViewTransition(() => updateContent(nextIdx));
      vt.finished.finally(() => {
        delete root.dataset.lbDir;
        imgEl.style.viewTransitionName = "";
        transitioning = false;
      });
    } else {
      updateContent(nextIdx);
    }
  }

  function isThumbInViewport(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
  }

  function openFrom(targetImg) {
    if (transitioning) return;
    const scope = targetImg.closest(".photo-gallery, .manage-photo-list") || document;
    group = [...scope.querySelectorAll(SELECTOR)].filter((el) => el.offsetParent !== null);
    const idx = group.indexOf(targetImg);
    if (idx === -1) return;

    const doOpen = () => {
      updateContent(idx);
      root.hidden = false;
      document.documentElement.classList.add("lb-open");
    };

    if (!supportsVT()) {
      doOpen();
      root.classList.add("is-fallback-in");
      requestAnimationFrame(() => root.classList.remove("is-fallback-in"));
      return;
    }

    transitioning = true;
    clearVTNames();
    targetImg.style.viewTransitionName = "lb-photo";
    targetImg.setAttribute("data-lb-vt", "1");

    const vt = document.startViewTransition(() => {
      targetImg.style.viewTransitionName = "";
      targetImg.removeAttribute("data-lb-vt");
      doOpen();
      imgEl.style.viewTransitionName = "lb-photo";
    });
    vt.finished.finally(() => {
      imgEl.style.viewTransitionName = "";
      transitioning = false;
    });
  }

  function close() {
    if (root.hidden || transitioning) return;
    const thumb = isThumbInViewport(activeThumb) ? activeThumb : null;

    const doClose = () => {
      root.hidden = true;
      document.documentElement.classList.remove("lb-open");
      backdrop.style.opacity = "";
      setChromeHidden(false);
    };

    if (!supportsVT() || !thumb || scale > 1.05) {
      doClose();
      imgEl.src = "";
      return;
    }

    transitioning = true;
    clearVTNames();
    imgEl.style.viewTransitionName = "lb-photo";

    const vt = document.startViewTransition(() => {
      imgEl.style.viewTransitionName = "";
      doClose();
      thumb.style.viewTransitionName = "lb-photo";
      thumb.setAttribute("data-lb-vt", "1");
    });
    vt.finished.finally(() => {
      clearVTNames();
      imgEl.src = "";
      transitioning = false;
    });
  }

  // 点击任意作品图打开
  document.addEventListener("click", (e) => {
    const img = e.target.closest(SELECTOR);
    if (!img || e.target.closest("a, button")) return;
    openFrom(img);
  });

  // 按钮事件
  root.querySelector("[data-lb-close]").addEventListener("click", close);
  root.querySelector("[data-lb-in]").addEventListener("click", () => {
    isFillMode = false;
    zoomAround(scale + 0.5, window.innerWidth / 2, window.innerHeight / 2, true);
  });
  root.querySelector("[data-lb-out]").addEventListener("click", () => {
    isFillMode = false;
    zoomAround(scale - 0.5, window.innerWidth / 2, window.innerHeight / 2, true);
  });
  zoomValEl.addEventListener("click", () => {
    isFillMode = false;
    zoomAround(1, window.innerWidth / 2, window.innerHeight / 2, true);
  });
  fillBtn.addEventListener("click", () => toggleFullBleed());
  prevBtn.addEventListener("click", () => switchPhoto(index - 1, -1));
  nextBtn.addEventListener("click", () => switchPhoto(index + 1, 1));

  // 单击与双击区分：点击空白处关闭，单击图片切换沉浸 UI，双击图片全屏铺满/还原
  stage.addEventListener("click", (e) => {
    if (dragged) {
      dragged = false;
      return;
    }
    if (e.target === stage) {
      if (scale <= 1.01) close();
      else setChromeHidden(!root.classList.contains("is-immersive"));
      return;
    }
    if (e.target === imgEl) {
      clearTimeout(singleTapTimer);
      singleTapTimer = setTimeout(() => {
        setChromeHidden(!root.classList.contains("is-immersive"));
      }, 220);
    }
  });

  imgEl.addEventListener("dblclick", (e) => {
    e.preventDefault();
    clearTimeout(singleTapTimer);
    toggleFullBleed(e.clientX, e.clientY);
  });

  // ---------- 电脑端触控板 & 鼠标滚轮适配 ----------
  stage.addEventListener(
    "wheel",
    (e) => {
      if (root.hidden) return;
      e.preventDefault();

      // 1) 触控板双指捏合（浏览器映射为 ctrlKey + wheel）
      if (e.ctrlKey) {
        isFillMode = false;
        const factor = Math.exp(-e.deltaY * 0.012);
        zoomAround(scale * factor, e.clientX, e.clientY, false);
        return;
      }

      // 2) 放大状态：触控板双指滑动自由平移图片
      if (scale > 1.01) {
        tx -= e.deltaX;
        ty -= e.deltaY;
        clampPan();
        applyTransform(false);
        return;
      }

      // 3) 未放大状态：水平滑动明显 → 触控板双指左右轻扫切图
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2 && Math.abs(e.deltaX) > 4) {
        const now = Date.now();
        if (now < wheelSwipeLock) return;
        wheelSwipeAccum += e.deltaX;
        clearTimeout(wheelSwipeResetTimer);
        wheelSwipeResetTimer = setTimeout(() => { wheelSwipeAccum = 0; }, 180);
        if (Math.abs(wheelSwipeAccum) > 75) {
          switchPhoto(index + (wheelSwipeAccum > 0 ? 1 : -1), wheelSwipeAccum > 0 ? 1 : -1);
          wheelSwipeAccum = 0;
          wheelSwipeLock = now + 450;
        }
        return;
      }

      // 4) 普通鼠标滚轮（垂直大步长）→ 以指针为中心缩放
      if (Math.abs(e.deltaY) >= 24 && Math.abs(e.deltaX) < 4) {
        isFillMode = false;
        const step = e.deltaY < 0 ? 1.2 : 1 / 1.2;
        zoomAround(scale * step, e.clientX, e.clientY, false);
      }
    },
    { passive: false }
  );

  // 拦截 Safari 触控板原生 gesture 事件，防止页面整体缩放
  let safariBaseScale = 1;
  stage.addEventListener("gesturestart", (e) => {
    if (root.hidden) return;
    e.preventDefault();
    safariBaseScale = scale;
  });
  stage.addEventListener("gesturechange", (e) => {
    if (root.hidden) return;
    e.preventDefault();
    isFillMode = false;
    zoomAround(safariBaseScale * e.scale, e.clientX || window.innerWidth / 2, e.clientY || window.innerHeight / 2, false);
  });

  // ---------- 鼠标拖拽平移 ----------
  stage.addEventListener("mousedown", (e) => {
    if (scale <= 1.01 || e.button !== 0) return;
    dragging = true;
    dragged = false;
    startX = e.clientX - tx;
    startY = e.clientY - ty;
    stage.classList.add("is-dragging");
  });
  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    tx = e.clientX - startX;
    ty = e.clientY - startY;
    dragged = true;
    clampPan();
    applyTransform(false);
  });
  window.addEventListener("mouseup", () => {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove("is-dragging");
  });

  // ---------- 手机端手势：双指捏合 / 双击全屏 / 拖拽平移 / 左右滑切图 / 下拉关闭 ----------
  const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

  stage.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 2) {
        swipeMode = null;
        pinchDist = dist(e.touches[0], e.touches[1]);
        pinchScale = scale;
        pinchMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        pinchMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        return;
      }
      if (e.touches.length === 1) {
        const t = e.touches[0];
        const now = Date.now();
        const isDoubleTap = now - lastTapTime < 280 && Math.hypot(t.clientX - lastTapX, t.clientY - lastTapY) < 40;
        if (isDoubleTap && e.target === imgEl) {
          e.preventDefault();
          clearTimeout(singleTapTimer);
          lastTapTime = 0;
          toggleFullBleed(t.clientX, t.clientY);
          return;
        }
        lastTapTime = now;
        lastTapX = t.clientX;
        lastTapY = t.clientY;

        startX = t.clientX;
        startY = t.clientY;
        swipeDx = 0;
        swipeDy = 0;
        swipeMode = scale > 1.01 ? "pan" : null;
      }
    },
    { passive: false }
  );

  stage.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length === 2 && pinchDist > 0) {
        e.preventDefault();
        const d = dist(e.touches[0], e.touches[1]);
        const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        isFillMode = false;
        zoomAround(pinchScale * (d / pinchDist), midX, midY, false);
        pinchMidX = midX;
        pinchMidY = midY;
        return;
      }
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      if (swipeMode === "pan") {
        e.preventDefault();
        tx += dx;
        ty += dy;
        startX = t.clientX;
        startY = t.clientY;
        clampPan();
        applyTransform(false);
        return;
      }

      // 未放大状态：根据滑动方向决定左右切图或下拉关闭
      if (!swipeMode && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
        swipeMode = Math.abs(dx) > Math.abs(dy) ? "x" : dy > 0 ? "y" : null;
      }
      if (swipeMode === "x" && group.length > 1) {
        e.preventDefault();
        swipeDx = dx;
        imgEl.style.transition = "none";
        imgEl.style.transform = `translate3d(${dx}px, 0, 0)`;
      } else if (swipeMode === "y" && dy > 0) {
        e.preventDefault();
        swipeDy = dy;
        const s = clamp(1 - dy / 700, 0.72, 1);
        backdrop.style.opacity = String(clamp(1 - dy / 360, 0.25, 1));
        imgEl.style.transition = "none";
        imgEl.style.transform = `translate3d(${dx * 0.35}px, ${dy}px, 0) scale(${s})`;
      }
    },
    { passive: false }
  );

  stage.addEventListener("touchend", (e) => {
    if (e.touches.length < 2) pinchDist = 0;
    if (e.touches.length > 0) return;

    if (swipeMode === "x") {
      if (Math.abs(swipeDx) > 70) {
        switchPhoto(index + (swipeDx < 0 ? 1 : -1), swipeDx < 0 ? 1 : -1);
      } else {
        applyTransform(true);
      }
    } else if (swipeMode === "y") {
      if (swipeDy > 95) {
        close();
      } else {
        backdrop.style.opacity = "";
        applyTransform(true);
      }
    }
    swipeMode = null;
    swipeDx = 0;
    swipeDy = 0;
  });

  // ---------- 键盘快捷键 ----------
  window.addEventListener("keydown", (e) => {
    if (root.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") switchPhoto(index - 1, -1);
    else if (e.key === "ArrowRight") switchPhoto(index + 1, 1);
    else if (e.key === "+" || e.key === "=") {
      isFillMode = false;
      zoomAround(scale + 0.5, window.innerWidth / 2, window.innerHeight / 2, true);
    } else if (e.key === "-") {
      isFillMode = false;
      zoomAround(scale - 0.5, window.innerWidth / 2, window.innerHeight / 2, true);
    } else if (e.key === "0") {
      isFillMode = false;
      zoomAround(1, window.innerWidth / 2, window.innerHeight / 2, true);
    } else if (e.key === " ") {
      e.preventDefault();
      toggleFullBleed();
    }
  });
})();
