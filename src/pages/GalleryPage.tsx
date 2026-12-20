import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Images, Search, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { PageTransition } from "@/components/Motion";
import { ProgressiveImage } from "@/components/ProgressiveImage";
import { useLightbox, type LightboxItem } from "@/components/Lightbox";
import { fetchManifest, flattenManifest, type GalleryPhoto, type WorldKey } from "@/lib/gallery";
import { COSMOS_EASE, cn } from "@/lib/utils";

type WorldFilter = "all" | WorldKey;

export function GalleryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { open } = useLightbox();

  const initialWorld = searchParams.get("world");
  const [world, setWorld] = useState<WorldFilter>(
    initialWorld === "anime" || initialWorld === "real" ? initialWorld : "all"
  );
  const [style, setStyle] = useState<string>(searchParams.get("style") || "全部");
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchManifest()
      .then((m) => {
        setPhotos(flattenManifest(m));
        setError("");
      })
      .catch(() => setError("相册暂时加载失败，请稍后刷新重试。"))
      .finally(() => setLoading(false));
  }, []);

  const worldPhotos = useMemo(
    () => (world === "all" ? photos : photos.filter((p) => p.world === world)),
    [photos, world]
  );

  const styleCounts = useMemo(() => {
    const map = new Map<string, number>();
    worldPhotos.forEach((p) => map.set(p.style, (map.get(p.style) || 0) + 1));
    return [...map.entries()];
  }, [worldPhotos]);

  const activeStyle =
    style === "全部" || styleCounts.some(([name]) => name === style) ? style : "全部";

  const visiblePhotos = useMemo(() => {
    const base =
      activeStyle === "全部" ? worldPhotos : worldPhotos.filter((p) => p.style === activeStyle);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.style.toLowerCase().includes(q) ||
        p.worldLabel.toLowerCase().includes(q)
    );
  }, [worldPhotos, activeStyle, query]);

  const lightboxItems = useMemo<LightboxItem[]>(
    () =>
      visiblePhotos.map((p) => ({
        src: p.src,
        alt: `${p.style} · ${p.title}`,
        caption: p.title,
        badge: `${p.worldLabel} · ${p.style}`,
      })),
    [visiblePhotos]
  );

  const selectWorld = (next: WorldFilter) => {
    setWorld(next);
    setStyle("全部");
    const params = new URLSearchParams();
    if (next !== "all") params.set("world", next);
    setSearchParams(params, { replace: true });
  };

  const selectStyle = (next: string) => {
    setStyle(next);
    const params = new URLSearchParams();
    if (world !== "all") params.set("world", world);
    if (next !== "全部") params.set("style", next);
    setSearchParams(params, { replace: true });
  };

  const animeCount = photos.filter((p) => p.world === "anime").length;
  const realCount = photos.filter((p) => p.world === "real").length;

  return (
    <PageTransition>
      <section className="section-pad pt-12 sm:pt-16">
        <div className="page-shell">
          {/* 头部 */}
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-medium tracking-widest text-fg-muted uppercase">
                Gallery / Elements
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-fg sm:text-5xl">
                公开相册
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-fg-secondary">
                点击任意照片可全屏预览，双击铺满全屏，支持触控板与手机手势缩放。
              </p>
            </div>
            <Link to="/manage">
              <Button variant="secondary" size="sm">
                <Upload className="h-3.5 w-3.5" />
                上传 / 管理照片
              </Button>
            </Link>
          </div>

          {/* 世界切换 Tab + 实时搜索 + 风格筛选药丸 */}
          <div className="mt-10 flex flex-col gap-4 border-b border-line pb-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    ["all", `全部作品`, photos.length],
                    ["anime", `二次元`, animeCount],
                    ["real", `三次元`, realCount],
                  ] as const
                ).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectWorld(key)}
                    aria-pressed={world === key}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-2 rounded-pill px-4 py-2 text-sm font-medium transition-all duration-200",
                      world === key
                        ? "bg-fg text-canvas shadow-soft"
                        : "border border-line bg-glass-strong text-fg-secondary hover:border-line-strong hover:text-fg"
                    )}
                  >
                    <span>{label}</span>
                    <span className="text-xs opacity-65 tabular-nums">{count}</span>
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
                <Input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜索标题或风格…（按 /）"
                  aria-label="搜索照片"
                  className="h-9 rounded-pill bg-glass-strong pr-8 pl-8 text-xs backdrop-blur-md"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="清空搜索"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-fg-muted hover:text-fg"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {styleCounts.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => selectStyle("全部")}
                  aria-pressed={activeStyle === "全部"}
                  className={cn(
                    "cursor-pointer rounded-pill px-3 py-1 text-xs font-medium transition-colors",
                    activeStyle === "全部"
                      ? "bg-accent-soft text-accent border border-accent/25"
                      : "border border-line text-fg-secondary hover:text-fg"
                  )}
                >
                  全部风格 · {worldPhotos.length}
                </button>
                {styleCounts.map(([name, count]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => selectStyle(name)}
                    aria-pressed={activeStyle === name}
                    className={cn(
                      "cursor-pointer rounded-pill px-3 py-1 text-xs font-medium transition-colors",
                      activeStyle === name
                        ? "bg-accent-soft text-accent border border-accent/25"
                        : "border border-line text-fg-secondary hover:text-fg"
                    )}
                  >
                    {name} · {count}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 瀑布流画廊 */}
          <div className="mt-8">
            {loading ? (
              <div className="grid grid-cols-1 gap-gap-md sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-72 animate-pulse rounded-lg border border-line bg-surface-subtle/60"
                  />
                ))}
              </div>
            ) : error ? (
              <div className="rounded-lg border border-danger/30 bg-danger-soft p-10 text-center text-sm text-danger">
                {error}
              </div>
            ) : visiblePhotos.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line-strong bg-glass-strong p-14 text-center">
                <Images className="h-7 w-7 text-fg-muted" />
                <p className="text-sm text-fg-secondary">这个分类下还没有照片，敬请期待新作品。</p>
                <Link to="/manage">
                  <Button variant="secondary" size="sm">
                    去上传第一张
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="columns-1 gap-gap-md sm:columns-2 lg:columns-3">
                {visiblePhotos.map((photo, idx) => (
                  <motion.figure
                    key={photo.path}
                    layout
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.42, delay: (idx % 6) * 0.04, ease: COSMOS_EASE }}
                    className="group mb-gap-md break-inside-avoid overflow-hidden rounded-lg border border-line bg-surface shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift"
                  >
                    <ProgressiveImage
                      src={photo.src}
                      alt={`${photo.style} · ${photo.title}`}
                      loading="lazy"
                      decoding="async"
                      onClick={(e) => open(lightboxItems, idx, e.currentTarget)}
                      className="cursor-zoom-in object-cover group-hover:scale-[1.025]"
                    />
                    <figcaption className="flex items-center justify-between gap-2 px-4 py-3 text-xs">
                      <span className="truncate font-medium text-fg">{photo.title}</span>
                      <Badge variant="default" className="shrink-0 px-2.5 py-0.5 text-[11px]">
                        {photo.style}
                      </Badge>
                    </figcaption>
                  </motion.figure>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </PageTransition>
  );
}
