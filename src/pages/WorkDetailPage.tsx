import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { FadeIn, PageTransition } from "@/components/Motion";
import { useLightbox, type LightboxItem } from "@/components/Lightbox";

interface WorkData {
  slug: string;
  kicker: string;
  title: string;
  summary: string;
  meta: Array<{ label: string; value: string }>;
  cover: LightboxItem;
  gallery: LightboxItem[];
  sections: Array<{ heading: string; body: string }>;
  nextSlug: string;
  nextTitle: string;
}

const WORKS: Record<string, WorkData> = {
  asuka: {
    slug: "asuka",
    kicker: "Featured / Cosplay Portrait",
    title: "明日香",
    summary: "以角色形象为核心，通过构图、裁切与视觉编排保留人物张力。",
    meta: [
      { label: "世界", value: "二次元创作" },
      { label: "方向", value: "Cosplay 人像" },
      { label: "关键词", value: "角色情绪 · 构图张力" },
    ],
    cover: {
      src: "./assets/asuka.jpg",
      alt: "明日香角色扮演人像",
      caption: "明日香 · 主视觉构图",
      badge: "二次元 · 精选",
    },
    gallery: [
      {
        src: "./assets/asuka.jpg",
        alt: "明日香局部与色彩细节",
        caption: "明日香 · 人物神态与色调细节",
        badge: "细节裁切",
      },
    ],
    sections: [
      {
        heading: "创作思路",
        body: "角色摄影最容易丢失的是神态里的果断与压迫感。拍摄和后期过程中刻意收紧了画面比例，用干净的背景衬托红色战服与人物眼神，让观者的视线直接停留在角色情绪上。",
      },
      {
        heading: "光影与后期",
        body: "在保留自然肤色质感的前提下，略微拉开明暗层次并强化画面整体的暖冷对比，既贴近原作动画的视觉记忆，也保留真实人像的细腻纹理。",
      },
    ],
    nextSlug: "homepage",
    nextTitle: "山坡工作室视觉概念",
  },
  homepage: {
    slug: "homepage",
    kicker: "Visual Concept / Atmosphere",
    title: "山坡工作室",
    summary: "手绘日漫氛围的视觉概念画面，作为两个创作世界之间的过渡入口。",
    meta: [
      { label: "世界", value: "二次元创作" },
      { label: "方向", value: "概念与氛围" },
      { label: "关键词", value: "自然光 · 治愈感" },
    ],
    cover: {
      src: "./assets/hero-anime-homepage.png",
      alt: "手绘日漫氛围的山坡工作室与远方小镇",
      caption: "山坡工作室 · 概念全图",
      badge: "视觉概念",
    },
    gallery: [],
    sections: [
      {
        heading: "画面氛围",
        body: "以开阔天空、远方小镇与山坡木屋构建安静的日常感，在幻想与现实之间留出呼吸空间，让进入作品集的第一眼轻盈而克制。",
      },
    ],
    nextSlug: "asuka",
    nextTitle: "明日香",
  },
};

export function WorkDetailPage() {
  const { slug = "asuka" } = useParams();
  const work = WORKS[slug] || WORKS.asuka;
  const { open } = useLightbox();
  const allImages = [work.cover, ...work.gallery];

  return (
    <PageTransition>
      <article className="section-pad pt-10 sm:pt-14">
        <div className="page-shell max-w-4xl">
          <Link
            to="/gallery"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-secondary transition-colors hover:text-fg"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回相册
          </Link>

          <header className="mt-8 grid gap-6 md:grid-cols-[1fr_240px] md:items-end">
            <div>
              <Badge variant="accent">{work.kicker}</Badge>
              <h1 className="mt-4 text-4xl font-semibold tracking-tight text-fg sm:text-5xl">
                {work.title}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-fg-secondary">{work.summary}</p>
            </div>
            <dl className="grid gap-3 border-t border-line pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6">
              {work.meta.map((m) => (
                <div key={m.label}>
                  <dt className="text-[11px] tracking-wider text-fg-muted uppercase">{m.label}</dt>
                  <dd className="mt-0.5 text-sm font-medium text-fg">{m.value}</dd>
                </div>
              ))}
            </dl>
          </header>

          {/* 主图（点击触发 View Transitions 全屏预览） */}
          <FadeIn className="mt-10">
            <figure className="overflow-hidden rounded-lg border border-line bg-surface shadow-soft">
              <img
                src={work.cover.src}
                alt={work.cover.alt}
                onClick={(e) => open(allImages, 0, e.currentTarget)}
                className="block max-h-[72vh] w-full cursor-zoom-in object-cover transition-transform duration-500 hover:scale-[1.015]"
              />
              <figcaption className="flex items-center justify-between px-4 py-3 text-xs text-fg-secondary">
                <span>{work.cover.caption}</span>
                <span className="text-fg-muted">点击全屏查看 · 双击铺满</span>
              </figcaption>
            </figure>
          </FadeIn>

          {/* 正文卡片 */}
          <div className="mt-8 grid gap-gap-md md:grid-cols-2">
            {work.sections.map((sec, i) => (
              <FadeIn key={sec.heading} delay={i * 0.06}>
                <Card className="h-full">
                  <CardContent>
                    <h2 className="text-lg font-semibold tracking-tight text-fg">{sec.heading}</h2>
                    <p className="mt-3 text-sm leading-relaxed text-fg-secondary">{sec.body}</p>
                  </CardContent>
                </Card>
              </FadeIn>
            ))}
          </div>

          {/* 下一篇 */}
          <div className="mt-12 flex items-center justify-between border-t border-line pt-6">
            <Link
              to="/"
              className="text-xs font-medium text-fg-secondary transition-colors hover:text-fg"
            >
              回到首页
            </Link>
            <Link
              to={`/works/${work.nextSlug}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-fg transition-colors hover:text-accent"
            >
              下一个作品：{work.nextTitle}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </article>
    </PageTransition>
  );
}
