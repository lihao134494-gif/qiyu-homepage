import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Copy, Mail, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageTransition } from "@/components/Motion";
import { MasonryWall } from "@/components/MasonryWall";
import { useLightbox, type LightboxItem } from "@/components/Lightbox";
import { fetchManifest, flattenManifest, type GalleryPhoto } from "@/lib/gallery";
import { COSMOS_EASE, cn } from "@/lib/utils";

const HERO_TOPICS = ["动漫角色", "幻想光影", "城市街拍", "人物情绪"];

// Hero 四周环绕漂浮卡片的位置（仅桌面端展示，模拟 cosmos.so 空间感）
const ORBIT_SLOTS = [
  { pos: "top-[12%] left-[4%]", size: "w-24 h-28", rot: -7, delay: 0 },
  { pos: "top-[10%] right-[5%]", size: "w-28 h-24", rot: 6, delay: 0.12 },
  { pos: "top-[44%] left-[2.5%]", size: "w-24 h-24", rot: 5, delay: 0.2 },
  { pos: "top-[46%] right-[3%]", size: "w-24 h-30", rot: -6, delay: 0.08 },
  { pos: "bottom-[12%] left-[9%]", size: "w-28 h-22", rot: -4, delay: 0.16 },
  { pos: "bottom-[10%] right-[9%]", size: "w-24 h-28", rot: 8, delay: 0.24 },
];

export function HomePage() {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [topicIdx, setTopicIdx] = useState(0);
  const [heroQuery, setHeroQuery] = useState("");
  const [activeTab, setActiveTab] = useState("全部");
  const [copied, setCopied] = useState(false);
  const { open } = useLightbox();
  const navigate = useNavigate();

  useEffect(() => {
    fetchManifest()
      .then((m) => setPhotos(flattenManifest(m)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setTopicIdx((i) => (i + 1) % HERO_TOPICS.length), 3200);
    return () => window.clearInterval(id);
  }, []);

  const allElements = useMemo<LightboxItem[]>(() => {
    const fromGallery: LightboxItem[] = photos.map((p) => ({
      src: p.src,
      alt: `${p.style} · ${p.title}`,
      caption: p.title,
      badge: `${p.worldLabel} · ${p.style}`,
    }));
    const featured: LightboxItem[] = [
      {
        src: "./assets/asuka.jpg",
        alt: "明日香 Cosplay 二次元主题摄影",
        caption: "明日香",
        badge: "二次元 · 精选",
      },
      {
        src: "./assets/hero-anime-homepage.png",
        alt: "手绘日漫氛围的山坡工作室与远方小镇",
        caption: "山坡工作室",
        badge: "二次元 · 概念",
      },
    ];
    return [...fromGallery, ...featured];
  }, [photos]);

  const orbitFrames = useMemo(() => {
    if (!allElements.length) return [];
    return ORBIT_SLOTS.map((slot, i) => ({
      slot,
      item: allElements[i % allElements.length],
      idx: i % allElements.length,
    }));
  }, [allElements]);

  // 精选合集三联卡（对标 Selected by Cosmos）
  const triptychSeries = useMemo(() => {
    const animeImgs = photos.filter((p) => p.world === "anime").map((p) => p.src);
    const realImgs = photos.filter((p) => p.world === "real").map((p) => p.src);
    const pad = (list: string[], fallbacks: string[]) => {
      const merged = [...list, ...fallbacks];
      return [merged[0], merged[1] || merged[0], merged[2] || merged[0]];
    };
    return [
      {
        title: "二次元创作 · Imagination",
        meta: `@埼玉 · ${animeImgs.length + 1} 件作品`,
        to: "/gallery?world=anime",
        images: pad(animeImgs, ["./assets/asuka.jpg", "./assets/hero-anime-homepage.png"]),
      },
      {
        title: "精选专题 · 明日香",
        meta: "@埼玉 · Cosplay 人像研究",
        to: "/works/asuka",
        images: ["./assets/asuka.jpg", animeImgs[0] || "./assets/asuka.jpg", "./assets/hero-anime-homepage.png"],
      },
      {
        title: "三次元摄影 · Reality",
        meta: realImgs.length ? `@埼玉 · ${realImgs.length} 件作品` : "@埼玉 · 街拍 / 棚拍 / 约拍",
        to: "/gallery?world=real",
        images: pad(realImgs, ["./assets/hero-anime-homepage.png", "./assets/asuka.jpg"]),
      },
    ];
  }, [photos]);

  // 动态分类药丸 Tab
  const tabs = useMemo(() => {
    const styleNames = [...new Set(photos.map((p) => p.style))];
    return ["全部", "二次元", "三次元", ...styleNames];
  }, [photos]);

  const filteredElements = useMemo(() => {
    if (activeTab === "全部") return allElements;
    return allElements.filter((el) => el.badge?.includes(activeTab));
  }, [allElements, activeTab]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroQuery.trim();
    navigate(q ? `/gallery?q=${encodeURIComponent(q)}` : "/gallery");
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText("lihao134494@gmail.com");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <PageTransition>
      {/* Band 1: Cosmos 暖纸白 Full-bleed Hero + 环绕漂浮作品缩略图 */}
      <section className="relative flex min-h-[calc(100svh-72px)] flex-col items-center justify-center overflow-hidden bg-paper px-page-x py-16">
        {/* 桌面端四周柔和漂浮的真实作品缩略图 */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block">
          {orbitFrames.map(({ slot, item, idx }, i) => (
            <motion.button
              key={i}
              type="button"
              tabIndex={-1}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{
                opacity: 0.88,
                scale: 1,
                y: [0, i % 2 === 0 ? -8 : 8, 0],
              }}
              transition={{
                opacity: { duration: 0.7, delay: slot.delay, ease: COSMOS_EASE },
                scale: { duration: 0.7, delay: slot.delay, ease: COSMOS_EASE },
                y: { duration: 6 + i, repeat: Infinity, ease: "easeInOut" },
              }}
              style={{ rotate: `${slot.rot}deg` }}
              onClick={(e) => {
                const img = e.currentTarget.querySelector("img");
                open(allElements, idx, img);
              }}
              className={cn(
                "pointer-events-auto absolute overflow-hidden rounded-md border border-line bg-surface shadow-medium transition-all duration-300 hover:z-10 hover:scale-108 hover:opacity-100 cursor-zoom-in",
                slot.pos,
                slot.size
              )}
            >
              <img src={item.src} alt="" className="h-full w-full object-cover" />
            </motion.button>
          ))}
        </div>

        {/* 中央焦点堆栈 */}
        <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center text-center">
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: COSMOS_EASE }}
            className="text-balance text-[2.4rem] font-bold leading-[1.08] tracking-[-0.04em] text-fg sm:text-[3.75rem] lg:text-[4.25rem]"
          >
            在幻想与现实之间，
            <br />
            <span>定格你的</span>
            <span className="relative mx-2 inline-flex align-baseline">
              <AnimatePresence mode="wait">
                <motion.span
                  key={HERO_TOPICS[topicIdx]}
                  initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                  transition={{ duration: 0.45, ease: COSMOS_EASE }}
                  className="text-fg-secondary"
                >
                  {HERO_TOPICS[topicIdx]}
                </motion.span>
              </AnimatePresence>
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: COSMOS_EASE }}
            className="mt-5 max-w-lg text-sm leading-relaxed tracking-[-0.015em] text-fg-secondary sm:text-[15px]"
          >
            埼玉的视觉档案库：收录二次元动漫、科幻与数字后期，也记录真实人物与城市光线。
          </motion.p>

          {/* Cosmos 居中大药丸搜索框 */}
          <motion.form
            onSubmit={handleHeroSearch}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.14, ease: COSMOS_EASE }}
            className="mt-8 flex w-full max-w-[460px] items-center rounded-pill border border-line bg-canvas p-1.5 shadow-soft transition-shadow focus-within:border-line-strong focus-within:shadow-medium"
          >
            <Search className="ml-3.5 h-4 w-4 shrink-0 text-fg-muted" />
            <input
              value={heroQuery}
              onChange={(e) => setHeroQuery(e.target.value)}
              placeholder={`试试搜索 "${HERO_TOPICS[topicIdx]}" 或 "知更鸟"`}
              aria-label="搜索作品集"
              className="h-10 flex-1 bg-transparent px-3 text-sm text-fg placeholder:text-fg-muted focus:outline-none"
            />
            <Button type="submit" variant="primary" size="sm" className="h-9 px-4 text-xs">
              探索
            </Button>
          </motion.form>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.2, ease: COSMOS_EASE }}
            className="mt-5 flex items-center gap-3"
          >
            <Link to="/gallery">
              <Button variant="primary" size="md">
                进入完整相册
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/works/asuka">
              <Button variant="secondary" size="md">
                看精选专题
              </Button>
            </Link>
          </motion.div>
        </div>

        {/* 底部柔和下拉引导 */}
        <a
          href="#explore-wall"
          aria-label="向下浏览作品墙"
          className="absolute bottom-6 left-1/2 -translate-x-1/2 text-fg-muted transition-colors hover:text-fg"
        >
          <ChevronDown className="h-5 w-5 animate-bounce" />
        </a>
      </section>

      {/* Band 2: 纯白画廊主墙（Selected Series 三联卡 + Explore Elements 无字瀑布流） */}
      <section id="explore-wall" className="bg-canvas py-12 sm:py-16">
        <div className="page-shell space-y-12">
          {/* Selected by 埼玉 — Cosmos 3 格三联画合集条 */}
          <div>
            <div className="mb-5 flex items-baseline justify-between">
              <h2 className="text-lg font-medium tracking-[-0.02em] text-fg sm:text-xl">
                Selected by 埼玉
              </h2>
              <Link
                to="/gallery"
                className="inline-flex items-center gap-1 text-xs text-fg-muted transition-colors hover:text-fg"
              >
                全部系列
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {triptychSeries.map((series) => (
                <Link key={series.title} to={series.to} className="group block">
                  <div className="grid h-[156px] grid-cols-3 gap-x-[2px] overflow-hidden rounded-lg border border-line bg-canvas shadow-medium">
                    {series.images.map((src, i) => (
                      <div key={i} className="h-full overflow-hidden bg-surface-subtle">
                        <img
                          src={src}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-400 ease-out group-hover:scale-110"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-2.5 px-0.5">
                    <p className="text-sm font-medium tracking-[-0.015em] text-fg">
                      {series.title}
                    </p>
                    <p className="mt-0.5 text-xs tracking-[-0.01em] text-fg-muted">{series.meta}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Explore elements — 水平药丸 Tab + Cosmos 纯图瀑布流 */}
          <div>
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-medium tracking-[-0.02em] text-fg sm:text-xl">
                Explore elements
              </h2>

              <div
                role="tablist"
                aria-label="筛选作品分类"
                className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
              >
                {tabs.map((tab) => {
                  const active = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab)}
                      className={cn(
                        "h-9 shrink-0 cursor-pointer rounded-pill px-4 text-xs font-medium tracking-[-0.015em] transition-colors duration-150",
                        active
                          ? "bg-surface-subtle text-fg"
                          : "bg-transparent text-fg-muted hover:text-fg"
                      )}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredElements.length > 0 ? (
              <MasonryWall items={filteredElements} />
            ) : (
              <div className="rounded-md border border-dashed border-line-strong py-16 text-center text-xs text-fg-muted">
                该分类下暂时还没有作品，去管理页上传第一张吧。
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Band 3: 暖纸白极简约拍与联系 */}
      <section id="contact" className="border-t border-line bg-paper py-16 sm:py-20">
        <div className="page-shell">
          <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-[1.2fr_0.8fr] md:items-center">
            <div>
              <p className="text-xs font-medium tracking-[0.14em] text-fg-muted uppercase">
                Booking &amp; Collaboration
              </p>
              <h2 className="mt-2.5 text-2xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
                想约拍、合作，或者聊一个还没成形的画面？
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-fg-secondary">
                无论是漫展返图、角色约拍，还是街拍、棚拍与个人写真，告诉我城市、拍摄方向和大致时间，我们从想法开始聊。
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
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
              <div className="grid grid-cols-2 gap-2">
                <Link to="/gallery">
                  <Button variant="secondary" className="w-full">
                    浏览全部相册
                  </Button>
                </Link>
                <Link to="/manage">
                  <Button variant="secondary" className="w-full">
                    上传 / 管理作品
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PageTransition>
  );
}
