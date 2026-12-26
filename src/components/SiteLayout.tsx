import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { ArrowUp, Menu, Monitor, Moon, Search, Sun, X } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { Button } from "@/components/ui/button";
import { EditorialBackdrop } from "@/components/EditorialBackdrop";
import { COSMOS_EASE, cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/", label: "探索", end: true },
  { to: "/gallery", label: "相册" },
  { to: "/works/asuka", label: "精选" },
  { to: "/manage", label: "管理" },
];

/** Cosmos 风格 7 点圆簇微标 */
function CosmosDotsMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-current" aria-hidden="true">
      <circle cx="12" cy="4.2" r="2.1" />
      <circle cx="18.7" cy="8.1" r="2.1" />
      <circle cx="18.7" cy="15.9" r="2.1" />
      <circle cx="12" cy="19.8" r="2.1" />
      <circle cx="5.3" cy="15.9" r="2.1" />
      <circle cx="5.3" cy="8.1" r="2.1" />
      <circle cx="12" cy="12" r="1.4" opacity="0.45" />
    </svg>
  );
}

export function SiteLayout({ children }: { children: React.ReactNode }) {
  const { mode, cycleMode } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [navQuery, setNavQuery] = useState("");
  const location = useLocation();
  const navigate = useNavigate();

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });
  const isHome = location.pathname === "/";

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
    const onScroll = () => {
      setScrolled(window.scrollY > 16);
      setShowTop(window.scrollY > 420);
    };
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

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = navQuery.trim();
    navigate(q ? `/gallery?q=${encodeURIComponent(q)}` : "/gallery");
  };

  const themeLabel = mode === "system" ? "跟随系统" : mode === "dark" ? "暗色" : "浅色";
  const ThemeIcon = mode === "system" ? Monitor : mode === "dark" ? Moon : Sun;

  return (
    <div className="relative isolate flex min-h-dvh flex-col text-fg">
      <EditorialBackdrop />
      <motion.div
        aria-hidden="true"
        style={{ scaleX }}
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-fg/35"
      />

      {/* cosmos.so 标志性 3 段式极简顶栏 */}
      <header
        className={cn(
          "sticky top-0 z-40 transition-colors duration-200",
          scrolled
            ? "border-b border-line bg-glass backdrop-blur-xl"
            : "bg-transparent"
        )}
      >
        <div className="page-shell flex h-[72px] items-center justify-between gap-4">
          {/* 左区：点阵徽标 + 极简文字导航 */}
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-fg"
              aria-label="埼玉首页"
            >
              <CosmosDotsMark />
              <span className="tracking-[-0.02em]">埼玉</span>
            </Link>

            <nav aria-label="主导航" className="hidden items-center gap-5 md:flex">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "text-sm tracking-[-0.015em] transition-colors duration-150",
                      isActive ? "font-medium text-fg" : "text-fg-muted hover:text-fg"
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* 中区：cosmos 居中搜索药丸（首页顶部展示字标，非首页或滚动后展示搜索药丸） */}
          <div className="hidden flex-1 justify-center md:flex">
            {!isHome || scrolled ? (
              <form onSubmit={submitSearch} className="relative w-full max-w-[360px]">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
                <input
                  value={navQuery}
                  onChange={(e) => setNavQuery(e.target.value)}
                  placeholder="搜索作品或风格，如 动漫、知更鸟…"
                  aria-label="全局搜索作品"
                  className="h-10 w-full rounded-pill border border-line bg-surface-subtle/80 pr-4 pl-9 text-xs text-fg placeholder:text-fg-muted transition-colors focus:border-line-strong focus:bg-surface focus:outline-none"
                />
              </form>
            ) : (
              <span className="text-xs font-semibold tracking-[0.22em] text-fg uppercase">
                QIYU STUDIO
              </span>
            )}
          </div>

          {/* 右区：主题切换 + 约拍实心药丸 + 移动菜单 */}
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={cycleMode}
              title={`当前：${themeLabel}（点击切换）`}
              aria-label={`切换主题，当前为${themeLabel}`}
              className="h-9 gap-1.5 px-3 text-xs text-fg-secondary"
            >
              <ThemeIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{themeLabel}</span>
            </Button>

            <a
              href="#contact"
              onClick={(e) => {
                if (!isHome) {
                  e.preventDefault();
                  navigate("/");
                  setTimeout(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" }), 120);
                }
              }}
              className="hidden sm:inline-flex"
            >
              <Button variant="primary" size="sm" className="h-9 px-4 text-xs">
                预约拍摄
              </Button>
            </a>

            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 md:hidden"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? "关闭导航" : "打开导航"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* 移动端菜单 */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: COSMOS_EASE }}
              className="border-b border-line bg-canvas px-page-x pb-4 pt-1 md:hidden"
            >
              <form onSubmit={submitSearch} className="relative mb-3">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
                <input
                  value={navQuery}
                  onChange={(e) => setNavQuery(e.target.value)}
                  placeholder="搜索作品或风格…"
                  className="h-10 w-full rounded-pill border border-line bg-surface-subtle pr-4 pl-9 text-xs text-fg placeholder:text-fg-muted focus:outline-none"
                />
              </form>
              <nav aria-label="移动端导航" className="flex flex-col gap-1">
                {NAV_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        "rounded-md px-3 py-2.5 text-sm transition-colors",
                        isActive ? "bg-surface-subtle font-medium text-fg" : "text-fg-secondary"
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="relative z-10 flex-1" key={location.pathname}>
        {children}
      </main>

      {/* 极简半透明暖纸底页脚 */}
      <footer className="relative z-10 border-t border-line bg-paper/50 py-10 backdrop-blur-sm">
        <div className="page-shell flex flex-col items-start justify-between gap-4 text-xs text-fg-muted sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <CosmosDotsMark />
            <span className="font-medium text-fg">埼玉</span>
            <span>·</span>
            <span>© 2026 二次元创作与三次元摄影</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="mailto:lihao134494@gmail.com" className="transition-colors hover:text-fg">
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
            className="fixed right-5 bottom-6 z-30 grid h-10 w-10 cursor-pointer place-items-center rounded-pill border border-line bg-surface text-fg-secondary shadow-medium transition-colors hover:border-line-strong hover:text-fg"
          >
            <ArrowUp className="h-4 w-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
