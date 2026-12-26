import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Camera, Check, Copy, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageTransition } from "@/components/Motion";
import { MasonryWall } from "@/components/MasonryWall";
import { useLightbox, type LightboxItem } from "@/components/Lightbox";
import { FEATURED_WORKS, fetchManifest, flattenManifest, type GalleryPhoto } from "@/lib/gallery";
import { COSMOS_EASE, cn } from "@/lib/utils";

const COMMISSION_TIERS = [
  { id: "t1", price: 60, count: 4, duoAdd: 30, tag: "轻享档" },
  { id: "t2", price: 80, count: 6, duoAdd: 40, tag: "热门推荐", featured: true },
  { id: "t3", price: 100, count: 9, duoAdd: 50, tag: "九宫格" },
];

const COMMISSION_NOTES = [
  "定金 ¥20，当天返图",
  "亮调 / 暗调皆可拍",
  "索尼 A7M5",
];

// 首页精选 4 个竖版专题（避免横条裁切人像）
const FEATURED_SERIES = [
  {
    title: "霓虹夜拍",
    sub: "Cosplay正片 · 10 张",
    src: "./gallery/anime/Cosplay正片/霓虹夜拍-02.jpg",
    to: "/gallery?q=霓虹夜拍",
  },
  {
    title: "梦乡天使",
    sub: "漫展场照 · 15 张",
    src: "./gallery/anime/漫展场照/梦乡天使-05.jpg",
    to: "/gallery?q=梦乡天使",
  },
  {
    title: "花房写真",
    sub: "人像写真 · 12 张",
    src: "./gallery/real/人像写真/花房写真-02.jpg",
    to: "/gallery?q=花房写真",
  },
  {
    title: "喜多川泳池私设",
    sub: "私设 · 17 张",
    src: "./gallery/anime/私设/喜多川泳池私设-04.jpg",
    to: "/gallery?q=喜多川",
  },
];

// 首页精选代表作（从不同主题各挑 1~2 张，保持 12 张左右简洁节奏）
function pickHighlights(photos: GalleryPhoto[]): LightboxItem[] {
  const byPrefix = new Map<string, GalleryPhoto[]>();
  for (const p of photos) {
    const key = p.title.replace(/\s+\d+$/, "").trim() || p.style;
    if (!byPrefix.has(key)) byPrefix.set(key, []);
    byPrefix.get(key)!.push(p);
  }
  const picked: GalleryPhoto[] = [];
  let round = 0;
  while (picked.length < 10 && round < 4) {
    let added = false;
    for (const list of byPrefix.values()) {
      if (picked.length >= 10) break;
      if (list[round]) {
        picked.push(list[round]);
        added = true;
      }
    }
    if (!added) break;
    round++;
  }
  const merged = [...picked, ...FEATURED_WORKS.slice(0, 2)];
  return merged.slice(0, 12).map((p) => ({
    src: p.src,
    alt: `${p.style} · ${p.title}`,
    caption: p.title,
    badge: `${p.worldLabel} · ${p.style}`,
  }));
}

export function HomePage() {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [copied, setCopied] = useState(false);
  const { open } = useLightbox();

  useEffect(() => {
    fetchManifest()
      .then((m) => setPhotos(flattenManifest(m)))
      .catch(() => {});
  }, []);

  const totalCount = photos.length + FEATURED_WORKS.length;
  const highlights = useMemo(() => pickHighlights(photos), [photos]);

  const heroCollage = useMemo<LightboxItem[]>(
    () => [
      {
        src: encodeURI("./gallery/anime/Cosplay正片/霓虹夜拍-08.jpg"),
        alt: "霓虹夜拍 Cosplay",
        caption: "霓虹夜拍",
        badge: "二次元 · Cosplay正片",
      },
      {
        src: encodeURI("./gallery/real/人像写真/石阶汉服-01.jpg"),
        alt: "石阶汉服人像",
        caption: "石阶汉服",
        badge: "三次元 · 人像写真",
      },
      {
        src: encodeURI("./gallery/real/街拍/绿心漫步-09.jpg"),
        alt: "绿心漫步街拍",
        caption: "绿心漫步",
        badge: "三次元 · 街拍",
      },
    ],
    []
  );

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText("lihao134494@gmail.com");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <PageTransition>
      {/* 1. 紧凑型摄影师首屏：左文右图 */}
      <section className="py-12 sm:py-16">
        <div className="page-shell">
          <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
            {/* 左侧简洁介绍 */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, ease: COSMOS_EASE }}
            >
              <div className="inline-flex items-center gap-2 rounded-pill border border-line bg-canvas px-3 py-1 text-[11px] font-medium tracking-wider text-fg-secondary uppercase">
                <span>CN 埼玉</span>
                <span className="text-fg-subtle">/</span>
                <span>索尼 A7M5</span>
              </div>

              <h1 className="mt-5 text-balance text-4xl font-bold leading-[1.12] tracking-[-0.035em] text-fg sm:text-5xl">
                定格幻想与现实
                <br />
                之间的瞬间。
              </h1>

              <p className="mt-4 max-w-md text-sm leading-relaxed text-fg-secondary sm:text-[15px]">
                漫展场照、Cosplay 正片与日常人像约拍。亮调暗调皆可拍，定金 ¥20，当天返图。
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link to="/gallery">
                  <Button variant="primary" size="lg">
                    浏览全部作品
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <a href="#contact">
                  <Button variant="secondary" size="lg">
                    场照接单 · 价目表
                  </Button>
                </a>
              </div>

              <div className="mt-8 flex items-center gap-6 border-t border-line pt-5 text-xs text-fg-muted">
                <div>
                  <span className="block text-base font-semibold text-fg tabular-nums">
                    {totalCount || 99}
                  </span>
                  <span>已收录作品</span>
                </div>
                <div className="h-6 w-px bg-line" />
                <div>
                  <span className="block text-base font-semibold text-fg tabular-nums">2</span>
                  <span>二次元 / 三次元</span>
                </div>
                <div className="h-6 w-px bg-line" />
                <div>
                  <span className="block text-base font-semibold text-fg">当天</span>
                  <span>场照返图</span>
                </div>
              </div>
            </motion.div>

            {/* 右侧 3 图错落拼图 */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.54, delay: 0.08, ease: COSMOS_EASE }}
              className="grid h-[380px] grid-cols-2 gap-3 sm:h-[480px] sm:gap-4 lg:h-[520px]"
            >
              <button
                type="button"
                onClick={(e) => open(heroCollage, 0, e.currentTarget.querySelector("img"))}
                className="group relative h-full overflow-hidden rounded-md border border-line bg-surface-subtle cursor-zoom-in"
              >
                <img
                  src={heroCollage[0].src}
                  alt={heroCollage[0].alt}
                  className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
              </button>
              <div className="grid h-full grid-rows-2 gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={(e) => open(heroCollage, 1, e.currentTarget.querySelector("img"))}
                  className="group relative h-full overflow-hidden rounded-md border border-line bg-surface-subtle cursor-zoom-in"
                >
                  <img
                    src={heroCollage[1].src}
                    alt={heroCollage[1].alt}
                    className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </button>
                <button
                  type="button"
                  onClick={(e) => open(heroCollage, 2, e.currentTarget.querySelector("img"))}
                  className="group relative h-full overflow-hidden rounded-md border border-line bg-surface-subtle cursor-zoom-in"
                >
                  <img
                    src={heroCollage[2].src}
                    alt={heroCollage[2].alt}
                    className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. 竖版精选专题（不裁切人像，4 张一眼看完主力风格） */}
      <section className="border-t border-line/70 py-14 sm:py-16">
        <div className="page-shell">
          <div className="mb-6 flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-fg sm:text-xl">
              精选专题
            </h2>
            <Link
              to="/gallery"
              className="inline-flex items-center gap-1 text-xs text-fg-muted transition-colors hover:text-fg"
            >
              全部相册
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {FEATURED_SERIES.map((series) => (
              <Link key={series.title} to={series.to} className="group block">
                <div className="aspect-[3/4] overflow-hidden rounded-md border border-line bg-surface-subtle">
                  <img
                    src={encodeURI(series.src)}
                    alt={series.title}
                    loading="lazy"
                    className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                </div>
                <div className="mt-2.5 flex items-baseline justify-between gap-2 px-0.5">
                  <span className="truncate text-sm font-medium text-fg">{series.title}</span>
                  <span className="shrink-0 text-[11px] text-fg-muted">{series.sub}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. 代表作精选墙（只放 12 张，避免首页过长） */}
      <section className="border-t border-line/70 py-14 sm:py-16">
        <div className="page-shell">
          <div className="mb-6 flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-fg sm:text-xl">
              代表作精选
            </h2>
            <span className="text-xs text-fg-muted">点击图片全屏查看</span>
          </div>

          {highlights.length > 0 && <MasonryWall items={highlights} />}

          <div className="mt-10 flex justify-center">
            <Link to="/gallery">
              <Button variant="secondary" size="lg">
                查看全部 {totalCount || 99} 件作品
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* 4. 场照接单价目表 & 约拍联系 */}
      <section id="contact" className="border-t border-line/70 bg-paper/45 py-14 backdrop-blur-[2px] sm:py-18">
        <div className="page-shell">
          <div className="mx-auto max-w-5xl space-y-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <Badge variant="default" className="text-[11px] tracking-[0.1em] uppercase">
                  场照接单 · CN 埼玉
                </Badge>
                <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
                  漫展场照接单 &amp; 个人约拍
                </h2>
              </div>
              <p className="text-xs text-fg-muted">欢迎扩列 · 亮调暗调皆可拍</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {COMMISSION_TIERS.map((tier) => (
                <div
                  key={tier.id}
                  className={cn(
                    "flex flex-col justify-between rounded-lg border p-card transition-all duration-200",
                    tier.featured
                      ? "border-line-strong bg-canvas shadow-medium"
                      : "border-line bg-surface hover:border-line-strong"
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-fg-muted">{tier.tag}</span>
                      <span className="rounded-pill bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-fg-secondary">
                        {tier.count} 张
                      </span>
                    </div>
                    <div className="mt-4 flex items-baseline gap-1.5">
                      <span className="text-3xl font-bold tracking-[-0.03em] text-fg tabular-nums">
                        ¥{tier.price}
                      </span>
                      <span className="text-xs text-fg-muted">/ {tier.count} 张</span>
                    </div>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-line pt-3.5 text-xs">
                    <span className="text-fg-secondary">双人同行</span>
                    <span className="font-medium text-fg tabular-nums">+¥{tier.duoAdd}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-canvas/80 px-4 py-3.5">
              <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-fg">
                <Camera className="h-3.5 w-3.5 text-fg-muted" />
                拍摄配置与说明
              </span>
              {COMMISSION_NOTES.map((note) => (
                <span
                  key={note}
                  className="rounded-pill bg-surface-subtle px-3 py-1 text-xs text-fg-secondary"
                >
                  {note}
                </span>
              ))}
            </div>

            <div className="grid gap-6 border-t border-line pt-7 md:grid-cols-[1.15fr_0.85fr] md:items-center">
              <div>
                <h3 className="text-base font-medium tracking-[-0.02em] text-fg sm:text-lg">
                  想约拍、扩列，或预约下一场漫展场照？
                </h3>
                <p className="mt-1 text-sm text-fg-secondary">
                  发邮件告诉我漫展/城市、角色、期望档位和大致时间，看到就会尽快回复。
                </p>
              </div>

              <div className="flex gap-2">
                <a href="mailto:lihao134494@gmail.com" className="flex-1">
                  <Button variant="primary" size="lg" className="w-full justify-between">
                    <span className="inline-flex items-center gap-2 truncate">
                      <Mail className="h-4 w-4 shrink-0" />
                      <span className="truncate">lihao134494@gmail.com</span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0" />
                  </Button>
                </a>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={copyEmail}
                  aria-label="复制邮箱地址"
                  title="复制邮箱地址"
                  className="shrink-0 px-3.5"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span className="hidden text-xs sm:inline">已复制</span>
                    </>
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PageTransition>
  );
}
