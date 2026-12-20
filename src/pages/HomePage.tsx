import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Camera, Check, Copy, Mail, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { FadeIn, PageTransition } from "@/components/Motion";
import { ProgressiveImage } from "@/components/ProgressiveImage";
import { useLightbox, type LightboxItem } from "@/components/Lightbox";
import { fetchManifest, flattenManifest, type GalleryPhoto } from "@/lib/gallery";
import { COSMOS_EASE } from "@/lib/utils";

const ANIME_TAGS = ["动漫", "科幻", "玄幻", "数字后期", "漫展摄影"];
const REAL_SERVICES = [
  { num: "01", title: "真人摄影", desc: "以人物本身为核心，保留自然状态与真实情绪。" },
  { num: "02", title: "街拍", desc: "借助城市空间、自然光线与偶发瞬间完成叙事。" },
  { num: "03", title: "棚拍", desc: "控制光线、背景和造型，获得稳定、纯粹的肖像表达。" },
  { num: "04", title: "个人约拍", desc: "拍摄前沟通风格与用途，共同完成属于你的画面。" },
];

export function HomePage() {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [copied, setCopied] = useState(false);
  const { open } = useLightbox();

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText("lihao134494@gmail.com");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  useEffect(() => {
    fetchManifest()
      .then((m) => setPhotos(flattenManifest(m)))
      .catch(() => {});
  }, []);

  // 合并精选作品 + 相册最新作品作为 cosmos 风格策展网格
  const curated = useMemo<LightboxItem[]>(() => {
    const featured: LightboxItem[] = [
      {
        src: "./assets/asuka.jpg",
        alt: "明日香 Cosplay 二次元主题摄影",
        caption: "明日香 · Cosplay Portrait",
        badge: "二次元 · 精选",
      },
      {
        src: "./assets/hero-anime-homepage.png",
        alt: "手绘日漫氛围的山坡工作室与远方小镇",
        caption: "山坡工作室 · Visual Study",
        badge: "插画氛围",
      },
    ];
    const fromGallery: LightboxItem[] = photos.slice(0, 8).map((p) => ({
      src: p.src,
      alt: `${p.style} · ${p.title}`,
      caption: p.title,
      badge: `${p.worldLabel} · ${p.style}`,
    }));
    return [...fromGallery, ...featured];
  }, [photos]);

  return (
    <PageTransition>
      {/* Hero：cosmos.so 风格居中留白策展头部 */}
      <section className="section-pad pt-14 sm:pt-20">
        <div className="page-shell">
          <div className="mx-auto max-w-3xl text-center">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: COSMOS_EASE }}
              className="mb-5 inline-flex items-center gap-2 whitespace-nowrap rounded-pill border border-line bg-glass-strong px-3.5 py-1 text-[11px] tracking-widest text-fg-secondary uppercase backdrop-blur-md sm:text-xs"
            >
              <span className="shrink-0">埼玉</span>
              <span className="text-fg-muted">/</span>
              <span>Photography &amp; Visual Creation</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.56, delay: 0.06, ease: COSMOS_EASE }}
              className="text-balance text-4xl font-semibold tracking-tight text-fg sm:text-6xl sm:leading-[1.12]"
            >
              在幻想与现实之间，
              <br className="hidden sm:inline" />
              留下属于你的画面。
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.54, delay: 0.12, ease: COSMOS_EASE }}
              className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-fg-secondary sm:text-lg"
            >
              一边拍摄动漫、科幻与幻想世界，一边记录真实人物与城市瞬间。镜头负责看见，后期负责让想象发生。
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.18, ease: COSMOS_EASE }}
              className="mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              <Link to="/gallery">
                <Button variant="primary" size="lg">
                  浏览作品集
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#contact">
                <Button variant="secondary" size="lg">
                  预约拍摄
                </Button>
              </a>
            </motion.div>
          </div>
        </div>
      </section>

      {/* cosmos.so 风格策展瀑布流：直接呈现作品，点击触发 View Transitions 全屏预览 */}
      <section className="pb-section-y">
        <div className="page-shell">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium tracking-widest text-fg-muted uppercase">
                Curated Elements
              </p>
              <h2 className="mt-1 text-xl font-medium tracking-tight text-fg sm:text-2xl">
                近期收录
              </h2>
            </div>
            <Link
              to="/gallery"
              className="inline-flex items-center gap-1 text-xs font-medium text-fg-secondary transition-colors hover:text-fg"
            >
              查看全部相册
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="columns-1 gap-gap-md sm:columns-2 lg:columns-3">
            {curated.map((item, idx) => (
              <motion.figure
                key={item.src}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.5, delay: (idx % 3) * 0.06, ease: COSMOS_EASE }}
                className="group mb-gap-md break-inside-avoid overflow-hidden rounded-lg border border-line bg-surface shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift"
              >
                <ProgressiveImage
                  src={item.src}
                  alt={item.alt}
                  loading="lazy"
                  decoding="async"
                  onClick={(e) => open(curated, idx, e.currentTarget)}
                  className="cursor-zoom-in object-cover group-hover:scale-[1.025]"
                />
                <figcaption className="flex items-center justify-between gap-2 px-4 py-3 text-xs">
                  <span className="truncate font-medium text-fg">{item.caption}</span>
                  {item.badge && (
                    <Badge variant="default" className="shrink-0 text-[11px] px-2.5 py-0.5">
                      {item.badge}
                    </Badge>
                  )}
                </figcaption>
              </motion.figure>
            ))}
          </div>
        </div>
      </section>

      {/* 双世界入口 */}
      <section className="section-pad border-t border-line">
        <div className="page-shell">
          <FadeIn className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-medium tracking-widest text-fg-muted uppercase">
                01 · Two Worlds
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
                两个世界，同一种对画面的认真。
              </h2>
            </div>
            <p className="max-w-sm text-sm text-fg-secondary">
              二次元负责构建想象，三次元负责记录真实。
            </p>
          </FadeIn>

          <div className="grid gap-gap-md md:grid-cols-2">
            {/* 二次元世界 */}
            <FadeIn delay={0.04}>
              <Card className="h-full hover:border-line-strong hover:shadow-lift">
                <CardContent className="flex h-full flex-col justify-between gap-6">
                  <div>
                    <div className="flex items-center justify-between">
                      <Badge variant="accent">
                        <Sparkles className="h-3 w-3" />
                        World 01 / Imagination
                      </Badge>
                      <Link
                        to="/works/asuka"
                        className="inline-flex items-center gap-1 text-xs text-fg-secondary transition-colors hover:text-fg"
                      >
                        精选案例：明日香
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <h3 className="mt-5 text-2xl font-semibold tracking-tight text-fg">
                      二次元创作
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-fg-secondary">
                      把幻想角色和不存在的世界带到镜头前。真人拍摄的 Cosplay 也按创作主题归入这里，让角色、设定与氛围成为主角。
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {ANIME_TAGS.map((tag) => (
                        <Link key={tag} to={`/gallery?world=anime&style=${encodeURIComponent(tag)}`}>
                          <Badge
                            variant="outline"
                            className="cursor-pointer transition-colors hover:bg-surface-subtle hover:text-fg"
                          >
                            {tag}
                          </Badge>
                        </Link>
                      ))}
                    </div>
                  </div>
                  <Link
                    to="/gallery?world=anime"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-fg transition-colors hover:text-accent"
                  >
                    进入二次元相册
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </CardContent>
              </Card>
            </FadeIn>

            {/* 三次元世界 */}
            <FadeIn delay={0.1}>
              <Card className="h-full hover:border-line-strong hover:shadow-lift">
                <CardContent className="flex h-full flex-col justify-between gap-6">
                  <div>
                    <Badge variant="warm">
                      <Camera className="h-3 w-3" />
                      World 02 / Reality
                    </Badge>
                    <h3 className="mt-5 text-2xl font-semibold tracking-tight text-fg">
                      三次元摄影
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-fg-secondary">
                      真实的人、真实的光，也值得被认真记录。从自然街景到可控影棚，根据人物状态与拍摄目的选择最合适的表达。
                    </p>
                    <div className="mt-5 grid grid-cols-2 gap-2.5">
                      {REAL_SERVICES.map((s) => (
                        <div
                          key={s.num}
                          className="rounded-md border border-line bg-surface-subtle/60 px-3 py-2.5"
                        >
                          <div className="text-[11px] font-medium text-fg-muted">{s.num}</div>
                          <div className="mt-0.5 text-xs font-medium text-fg">{s.title}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <Link
                    to="/gallery?world=real"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-fg transition-colors hover:text-accent"
                  >
                    进入三次元相册
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </CardContent>
              </Card>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* 关于 & 约拍联系 */}
      <section id="contact" className="section-pad border-t border-line">
        <div className="page-shell">
          <FadeIn>
            <Card>
              <CardContent className="grid gap-8 md:grid-cols-[1.2fr_0.8fr] md:items-center">
                <div>
                  <p className="text-[11px] font-medium tracking-widest text-fg-muted uppercase">
                    02 · About &amp; Booking
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
                    想约拍、合作，或者聊一个还没成形的画面？
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-fg-secondary">
                    无论是漫展返图、角色约拍，还是街拍、棚拍与个人写真，都可以告诉我城市、拍摄方向和大致时间，我们从想法开始聊。
                  </p>
                </div>
                <div className="flex flex-col gap-3">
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
                          <Check className="h-4 w-4 text-accent" />
                          <span className="hidden sm:inline text-xs">已复制</span>
                        </>
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link to="/gallery">
                      <Button variant="secondary" className="w-full">
                        浏览公开相册
                      </Button>
                    </Link>
                    <Link to="/works/asuka">
                      <Button variant="secondary" className="w-full">
                        查看精选案例
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          </FadeIn>
        </div>
      </section>
    </PageTransition>
  );
}
