import { motion } from "framer-motion";
import { ProgressiveImage } from "@/components/ProgressiveImage";
import { useLightbox, type LightboxItem } from "@/components/Lightbox";

interface MasonryWallProps {
  items: LightboxItem[];
}

/**
 * Cosmos.so 标志性「无字纯图瀑布流元素墙」：
 * - 极微 3px 圆角 (rounded-element) + 1px 极淡描边
 * - 完整保留照片原始宽高比，图下零文字干扰
 * - 悬停不抖动不放大，150ms 淡入 40% 暗色 scrim，右上角浮现纯净白色药丸「查看」，左下角极简微标
 */
export function MasonryWall({ items }: MasonryWallProps) {
  const { open } = useLightbox();

  const colClass =
    items.length <= 2
      ? "columns-1 sm:columns-2"
      : items.length <= 6
      ? "columns-2 md:columns-3"
      : "columns-2 md:columns-3 lg:columns-4 xl:columns-5";

  return (
    <div className={`${colClass} gap-4 sm:gap-7`}>
      {items.map((item, idx) => (
        <motion.figure
          key={`${item.src}-${idx}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.22, delay: Math.min(idx * 0.025, 0.25) }}
          className="group relative mb-4 break-inside-avoid overflow-hidden rounded-element border border-line bg-surface-subtle sm:mb-7"
        >
          <ProgressiveImage
            src={item.src}
            alt={item.alt}
            loading="lazy"
            decoding="async"
            onClick={(e) => open(items, idx, e.currentTarget)}
            className="cursor-zoom-in object-cover"
          />

          {/* Cosmos 风格 150ms 悬停 Scrim + 右上角白色药丸 + 左下角极简标题 */}
          <div
            onClick={(e) => {
              const img = e.currentTarget.parentElement?.querySelector("img");
              open(items, idx, img);
            }}
            className="pointer-events-none absolute inset-0 flex cursor-zoom-in flex-col justify-between bg-scrim p-2.5 opacity-0 transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100"
          >
            <div className="flex justify-end">
              <span className="inline-flex h-8 items-center rounded-pill bg-white px-3.5 text-xs font-medium text-[#0d0d0d] shadow-soft">
                查看
              </span>
            </div>
            <div className="flex items-end justify-between gap-2 text-white">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium leading-tight drop-shadow-xs">
                  {item.caption || item.alt}
                </p>
                {item.badge && (
                  <p className="mt-0.5 truncate text-[11px] text-white/75">{item.badge}</p>
                )}
              </div>
            </div>
          </div>
        </motion.figure>
      ))}
    </div>
  );
}
