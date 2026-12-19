import { useEffect, useRef } from "react";
import { useTheme } from "@/context/ThemeContext";

/**
 * 柔和低对比度氛围画布：保留微弱的吉卜力山丘、树影与萤火虫/蒲公英呼吸感，
 * 严格遵循明暗主题低饱和度色调，不抢夺照片与排版的视觉焦点。
 */
export function AmbientBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { resolved } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let raf = 0;
    let running = true;

    const clouds = Array.from({ length: 4 }, (_, i) => ({
      x: (i * 0.28 + 0.1) % 1,
      y: 0.12 + (i % 3) * 0.09,
      s: 0.8 + (i % 2) * 0.35,
      v: 0.002 + i * 0.0005,
    }));
    const motes = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 0.173) % 1,
      y: 0.18 + ((i * 0.29) % 0.72),
      p: i * 1.1,
      r: 1.4 + (i % 3) * 0.7,
    }));

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas!.width = w * dpr;
      canvas!.height = h * dpr;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawHill(baseY: number, amp: number, freq: number, phase: number, color: string) {
      ctx!.fillStyle = color;
      ctx!.beginPath();
      ctx!.moveTo(0, h);
      for (let x = 0; x <= w + 24; x += 24) {
        const y =
          baseY +
          Math.sin(x * freq + phase) * amp +
          Math.sin(x * freq * 2.1 + phase * 1.6) * amp * 0.35;
        ctx!.lineTo(x, y);
      }
      ctx!.lineTo(w, h);
      ctx!.closePath();
      ctx!.fill();
    }

    function draw(now: number) {
      const t = now / 1000;
      const isDark = resolved === "dark";
      const scrollOff = Math.min(window.scrollY * 0.03, 40);

      ctx!.clearRect(0, 0, w, h);

      // 极柔和的顶底微光渐变（低对比度浅色 / 柔和炭黑）
      const grad = ctx!.createLinearGradient(0, 0, 0, h);
      if (isDark) {
        grad.addColorStop(0, "rgba(32, 37, 46, 0.45)");
        grad.addColorStop(0.6, "rgba(20, 20, 19, 0)");
        grad.addColorStop(1, "rgba(28, 36, 32, 0.38)");
      } else {
        grad.addColorStop(0, "rgba(214, 224, 229, 0.36)");
        grad.addColorStop(0.55, "rgba(247, 246, 243, 0)");
        grad.addColorStop(1, "rgba(220, 226, 216, 0.42)");
      }
      ctx!.fillStyle = grad;
      ctx!.fillRect(0, 0, w, h);

      // 柔和慢飘云团
      clouds.forEach((c) => {
        const cx = (((c.x + t * c.v) % 1.3) - 0.15) * w;
        const cy = c.y * h;
        const r = Math.min(w, 1200) * 0.075 * c.s;
        ctx!.fillStyle = isDark ? "rgba(232, 230, 224, 0.025)" : "rgba(255, 255, 255, 0.55)";
        ctx!.beginPath();
        ctx!.arc(cx, cy, r, 0, Math.PI * 2);
        ctx!.arc(cx + r * 0.9, cy + r * 0.1, r * 0.72, 0, Math.PI * 2);
        ctx!.arc(cx - r * 0.85, cy + r * 0.16, r * 0.65, 0, Math.PI * 2);
        ctx!.fill();
      });

      // 远处极淡的起伏山丘轮廓
      drawHill(
        h * 0.8 - scrollOff * 0.35,
        20,
        0.0032,
        1.2,
        isDark ? "rgba(42, 52, 47, 0.22)" : "rgba(196, 208, 196, 0.24)"
      );
      drawHill(
        h * 0.89 - scrollOff * 0.65,
        14,
        0.0046,
        3.4,
        isDark ? "rgba(33, 44, 38, 0.30)" : "rgba(176, 193, 178, 0.26)"
      );

      // 漂浮微尘 / 夜晚微光萤火
      motes.forEach((m) => {
        const mx = ((m.x + Math.sin(t * 0.25 + m.p) * 0.025 + 1) % 1) * w;
        const my = m.y * h + Math.cos(t * 0.35 + m.p) * 14;
        const pulse = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.4 + m.p));
        ctx!.fillStyle = isDark
          ? `rgba(222, 214, 178, ${0.22 * pulse})`
          : `rgba(120, 140, 126, ${0.14 * pulse})`;
        ctx!.beginPath();
        ctx!.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx!.fill();
      });

      if (!reduceMotion && running) {
        raf = requestAnimationFrame(draw);
      }
    }

    const onVis = () => {
      running = !document.hidden;
      if (running && !reduceMotion) raf = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVis);
    if (reduceMotion) draw(0);
    else raf = requestAnimationFrame(draw);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [resolved]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-dvh w-screen"
    />
  );
}
