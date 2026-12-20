import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { ArrowUp, Menu, Monitor, Moon, Sun, X } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { Button } from "@/components/ui/button";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { COSMOS_EASE, cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/", label: "探索", end: true },
  { to: "/gallery", label: "相册" },
  { to: "/works/asuka", label: "精选" },
  { to: "/manage", label: "管理" },
];

export function SiteLayout({ children }: { children: React.ReactNode }) {
  const { mode, cycleMode } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const location = useLocation();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });

  useEffect(() => {
    const titles: Record<string, string> = {
      "/": "埼玉｜二次元创作与三次元摄影",
      "/gallery": "公开相册｜埼玉",
      "/manage": "管理照片｜埼玉",
      "/works/asuka": "明日香｜埼玉",
      "/works/homepage": "山坡工作室｜埼玉",
    };
    document.title = titles[location.pathname] || "埼玉｜二次元创作与三次元摄影";
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 420);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const themeLabel = mode === "system" ? "跟随系统" : mode === "dark" ? "暗色模式" : "浅色模式";
  const ThemeIcon = mode === "system" ? Monitor : mode === "dark" ? Moon : Sun;

  return (
    <div className="relative flex min-h-dvh flex-col">
      <AmbientBackdrop />
      <motion.div
        aria-hidden="true"
        style={{ scaleX }}
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-accent/70"
      />

      {/* cosmos.so 风格：轻盈居中悬浮毛玻璃顶栏 */}
      <header className="sticky top-0 z-40 pt-3 pb-2">
        <div className="page-shell">
          <div className="flex h-13 items-center justify-between rounded-pill border border-line bg-glass px-3 pl-4 shadow-soft backdrop-blur-xl">
            <Link
              to="/"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-fg"
            >
              <span className="grid h-7 w-7 place-items-center rounded-pill border border-line-strong bg-surface text-xs font-semibold">
                埼
              </span>
              <span>埼玉</span>
            </Link>

            {/* 桌面端居中导航 */}
            <nav aria-label="主导航" className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "rounded-pill px-3.5 py-1.5 text-sm transition-colors duration-200",
                      isActive
                        ? "bg-surface text-fg font-medium shadow-soft"
                        : "text-fg-secondary hover:text-fg hover:bg-surface-subtle/70"
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            {/* 右侧主题切换 & 移动端菜单按钮 */}
            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={cycleMode}
                title={`当前：${themeLabel}（点击切换）`}
                aria-label={`切换主题，当前为${themeLabel}`}
                className="h-8 gap-1.5 px-2.5 text-xs text-fg-secondary"
              >
                <ThemeIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{themeLabel}</span>
              </Button>

              <Button
                variant="ghost"
                size="icon"
                className="md:hidden h-8 w-8"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label={menuOpen ? "关闭导航" : "打开导航"}
                aria-expanded={menuOpen}
              >
                {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          {/* 移动端下拉抽屉 */}
          <AnimatePresence>
            {menuOpen && (
              <motion.nav
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.22, ease: COSMOS_EASE }}
                aria-label="移动端导航"
                className="mt-2 flex flex-col gap-1 rounded-lg border border-line bg-surface p-2 shadow-lift md:hidden"
              >
                {NAV_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        "rounded-md px-3.5 py-2.5 text-sm transition-colors",
                        isActive
                          ? "bg-surface-subtle font-medium text-fg"
                          : "text-fg-secondary hover:bg-surface-subtle/60 hover:text-fg"
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </motion.nav>
            )}
          </AnimatePresence>
        </div>
      </header>

      <main className="flex-1" key={location.pathname}>
        {children}
      </main>

      <footer className="mt-16 border-t border-line py-8">
        <div className="page-shell flex flex-col items-start justify-between gap-4 text-xs text-fg-muted sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span>© 2026 埼玉</span>
            <span>·</span>
            <span>二次元创作与三次元摄影</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href="mailto:lihao134494@gmail.com"
              className="transition-colors hover:text-fg"
            >
              lihao134494@gmail.com
            </a>
            <Link to="/gallery" className="transition-colors hover:text-fg">
              公开相册
            </Link>
            <Link to="/manage" className="transition-colors hover:text-fg">
              管理照片
            </Link>
          </div>
        </div>
      </footer>

      <AnimatePresence>
        {showTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.92 }}
            transition={{ duration: 0.22, ease: COSMOS_EASE }}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label="回到顶部"
            title="回到顶部"
            className="fixed right-5 bottom-6 z-30 grid h-10 w-10 cursor-pointer place-items-center rounded-pill border border-line bg-glass-strong text-fg-secondary shadow-soft backdrop-blur-xl transition-colors hover:border-line-strong hover:text-fg"
          >
            <ArrowUp className="h-4 w-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
