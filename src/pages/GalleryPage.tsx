import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Images, Search, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageTransition } from "@/components/Motion";
import { MasonryWall } from "@/components/MasonryWall";
import type { LightboxItem } from "@/components/Lightbox";
import {
  FEATURED_WORKS,
  fetchManifest,
  flattenManifest,
  matchesSearch,
  type GalleryPhoto,
  type WorldKey,
} from "@/lib/gallery";
import { cn } from "@/lib/utils";

type WorldFilter = "all" | WorldKey;

export function GalleryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const searchRef = useRef<HTMLInputElement | null>(null);

  const initialWorld = searchParams.get("world");
  const [world, setWorld] = useState<WorldFilter>(
    initialWorld === "anime" || initialWorld === "real" ? initialWorld : "all"
  );
  const [style, setStyle] = useState<string>(searchParams.get("style") || "全部");
  const [query, setQuery] = useState<string>(searchParams.get("q") || "");

  // 同步 URL 参数（包括顶栏全局搜索跳转 /gallery?q=... 时自动重置世界与风格筛选）
  useEffect(() => {
    const urlW = searchParams.get("world");
    const urlS = searchParams.get("style");
    const urlQ = searchParams.get("q");
    setWorld(urlW === "anime" || urlW === "real" ? urlW : "all");
    setStyle(urlS || "全部");
    setQuery(urlQ ?? "");
  }, [searchParams]);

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

  const allPhotos = useMemo(() => {
    const seen = new Set(photos.map((p) => p.path));
    return [...photos, ...FEATURED_WORKS.filter((f) => !seen.has(f.path))];
  }, [photos]);

  const worldPhotos = useMemo(
    () => (world === "all" ? allPhotos : allPhotos.filter((p) => p.world === world)),
    [allPhotos, world]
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
    return base.filter((p) => matchesSearch(p, query));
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

  const updateParams = (nextWorld: WorldFilter, nextStyle: string, nextQ: string) => {
    const params = new URLSearchParams();
    if (nextWorld !== "all") params.set("world", nextWorld);
    if (nextStyle !== "全部") params.set("style", nextStyle);
    if (nextQ.trim()) params.set("q", nextQ.trim());
    setSearchParams(params, { replace: true });
  };

  const animeCount = allPhotos.filter((p) => p.world === "anime").length;
  const realCount = allPhotos.filter((p) => p.world === "real").length;

  return (
    <PageTransition>
      <section className="bg-canvas py-8 sm:py-10">
        <div className="page-shell">
          {/* Cosmos 风格水平分类 Tab + 右侧搜索与上传入口 */}
          <div className="flex flex-col gap-4 pb-6">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div
                role="tablist"
                aria-label="作品世界分类"
                className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto"
              >
                {(
                  [
                    ["all", "Featured", allPhotos.length],
                    ["anime", "二次元", animeCount],
                    ["real", "三次元", realCount],
                  ] as const
                ).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={world === key}
                    onClick={() => {
                      setWorld(key);
                      setStyle("全部");
                      updateParams(key, "全部", query);
                    }}
                    className={cn(
                      "inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-pill px-5 text-sm font-medium tracking-[-0.015em] transition-colors duration-150",
                      world === key
                        ? "bg-surface-subtle text-fg"
                        : "bg-transparent text-fg-muted hover:text-fg"
                    )}
                  >
                    <span>{label}</span>
                    <span className="text-xs opacity-60 tabular-nums">{count}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2.5">
                <div className="relative flex-1 sm:w-60">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      updateParams(world, activeStyle, e.target.value);
                    }}
                    placeholder="搜索标题或风格…（/）"
                    aria-label="搜索照片"
                    className="h-9 w-full rounded-pill border border-line bg-surface-subtle/80 pr-8 pl-9 text-xs text-fg placeholder:text-fg-muted transition-colors focus:border-line-strong focus:bg-surface focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        updateParams(world, activeStyle, "");
                      }}
                      aria-label="清空搜索"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-fg-muted hover:text-fg"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <Link to="/manage" className="shrink-0">
                  <Button variant="secondary" size="sm" className="h-9 px-3.5 text-xs">
                    <Upload className="h-3.5 w-3.5" />
                    上传
                  </Button>
                </Link>
              </div>
            </div>

            {/* 二级风格胶囊 */}
            {styleCounts.length > 0 && (
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setStyle("全部");
                    updateParams(world, "全部", query);
                  }}
                  aria-pressed={activeStyle === "全部"}
                  className={cn(
                    "h-8 shrink-0 cursor-pointer rounded-pill px-3.5 text-xs font-medium transition-colors",
                    activeStyle === "全部"
                      ? "bg-fg text-fg-inverted"
                      : "bg-surface-subtle text-fg-secondary hover:bg-surface-hover hover:text-fg"
                  )}
                >
                  全部 · {worldPhotos.length}
                </button>
                {styleCounts.map(([name, count]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setStyle(name);
                      updateParams(world, name, query);
                    }}
                    aria-pressed={activeStyle === name}
                    className={cn(
                      "h-8 shrink-0 cursor-pointer rounded-pill px-3.5 text-xs font-medium transition-colors",
                      activeStyle === name
                        ? "bg-fg text-fg-inverted"
                        : "bg-surface-subtle text-fg-secondary hover:bg-surface-hover hover:text-fg"
                    )}
                  >
                    {name} · {count}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 纯图瀑布流画廊 */}
          <div className="mt-2">
            {loading ? (
              <div className="columns-2 gap-6 md:columns-3 lg:columns-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="mb-6 h-64 animate-pulse rounded-element bg-surface-subtle"
                  />
                ))}
              </div>
            ) : error ? (
              <div className="rounded-md border border-danger/30 bg-danger-soft p-10 text-center text-sm text-danger">
                {error}
              </div>
            ) : visiblePhotos.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line-strong bg-paper p-16 text-center">
                <Images className="h-6 w-6 text-fg-muted" />
                <p className="text-sm text-fg-secondary">这里还没有符合条件的照片。</p>
                <Link to="/manage">
                  <Button variant="primary" size="sm">
                    去上传第一张
                  </Button>
                </Link>
              </div>
            ) : (
              <MasonryWall items={lightboxItems} />
            )}
          </div>
        </div>
      </section>
    </PageTransition>
  );
}
