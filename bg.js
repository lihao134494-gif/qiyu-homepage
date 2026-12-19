/* 动态背景：龙猫风格的田园场景，随真实时间（早/午/黄昏/夜）与页面章节变化。
   调试：在网址后加 ?hour=19.5 可预览任意时刻。 */
(() => {
  const canvas = document.createElement("canvas");
  canvas.className = "scene-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hourOverride = parseFloat(new URLSearchParams(location.search).get("hour"));

  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildGrass();
  }

  // ---------- 颜色工具 ----------
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  // 一天中的调色板关键帧（小时）
  const KEYS = [
    { h: 0,    top: "#0b1430", bot: "#22305a", far: "#1c2a4a", mid: "#1d3a3a", near: "#14302a", tree: "#0f261f", light: 0.15, night: 1 },
    { h: 5,    top: "#1a2148", bot: "#5a5a86", far: "#3a4468", mid: "#2b4a45", near: "#1f3d33", tree: "#17302a", light: 0.3, night: 0.8 },
    { h: 6.5,  top: "#7fa8d8", bot: "#ffd3a8", far: "#9aa9c4", mid: "#6f9a6a", near: "#4f8150", tree: "#2f5a3a", light: 0.8, night: 0 },
    { h: 9,    top: "#5fb4ec", bot: "#d6f0ff", far: "#a9c8de", mid: "#7cb56b", near: "#5a9a4c", tree: "#356b3a", light: 1, night: 0 },
    { h: 16,   top: "#68b6e8", bot: "#e6f5ff", far: "#b0cbe0", mid: "#7fb36a", near: "#5c984b", tree: "#366a3a", light: 1, night: 0 },
    { h: 18,   top: "#f08a5d", bot: "#ffd98a", far: "#c99a9a", mid: "#8c8c50", near: "#5e6e3a", tree: "#3d4a2a", light: 0.75, night: 0.1 },
    { h: 19.5, top: "#2b2f63", bot: "#c46a6a", far: "#4a4068", mid: "#34463e", near: "#24382e", tree: "#1a2a22", light: 0.4, night: 0.6 },
    { h: 21,   top: "#0d1634", bot: "#25335e", far: "#1e2c4c", mid: "#1e3a3a", near: "#15312a", tree: "#10271f", light: 0.18, night: 1 },
    { h: 24,   top: "#0b1430", bot: "#22305a", far: "#1c2a4a", mid: "#1d3a3a", near: "#14302a", tree: "#0f261f", light: 0.15, night: 1 },
  ];
  function paletteAt(hour) {
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].h <= hour) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = smooth((hour - a.h) / (b.h - a.h));
    const p = {};
    for (const k of ["top", "bot", "far", "mid", "near", "tree"]) p[k] = mix(hex(a[k]), hex(b[k]), t);
    p.light = lerp(a.light, b.light, t);
    p.night = lerp(a.night, b.night, t);
    return p;
  }
  function currentHour() {
    if (!isNaN(hourOverride)) return ((hourOverride % 24) + 24) % 24;
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60;
  }

  // ---------- 章节氛围 ----------
  // wind 风力 / fireflies 萤火虫 / seeds 蒲公英 / soot 煤球精灵 / warm 暖色滤镜 / magic 紫色魔法感
  const MOODS = {
    home:    { wind: 1,   fireflies: 0.2, seeds: 0.6, soot: 0,   warm: 0,    magic: 0 },
    worlds:  { wind: 1.6, fireflies: 0.2, seeds: 1,   soot: 0,   warm: 0,    magic: 0 },
    anime:   { wind: 0.8, fireflies: 1,   seeds: 0.3, soot: 0,   warm: 0,    magic: 0.35 },
    real:    { wind: 1.2, fireflies: 0,   seeds: 0.8, soot: 0,   warm: 0.05, magic: 0 },
    about:   { wind: 0.6, fireflies: 0.4, seeds: 0.2, soot: 1,   warm: 0.1,  magic: 0 },
    contact: { wind: 0.5, fireflies: 0.7, seeds: 0.2, soot: 0.4, warm: 0.3,  magic: 0.1 },
  };
  const mood = { ...MOODS.home };
  let target = MOODS.home;
  function pickSection() {
    const cls = document.body.classList;
    let name = cls.contains("gallery-page") ? "worlds" : cls.contains("case-page") ? "anime" : cls.contains("manage-page") ? "about" : "home";
    document.querySelectorAll("[data-section]").forEach((s) => {
      const r = s.getBoundingClientRect();
      if (r.top < H * 0.5) name = s.dataset.section;
    });
    target = MOODS[name] || MOODS.home;
    document.body.dataset.scene = name;
  }

  // ---------- 场景元素 ----------
  const rand = (a, b) => a + Math.random() * (b - a);
  const clouds = Array.from({ length: 6 }, (_, i) => ({
    x: rand(0, 1), y: rand(0.06, 0.34), s: rand(0.7, 1.4), v: rand(0.004, 0.01),
    puffs: Array.from({ length: 6 }, () => [rand(-1, 1), rand(-0.35, 0.1), rand(0.35, 0.6)]),
  }));
  const stars = Array.from({ length: 140 }, () => [Math.random(), Math.random() * 0.6, Math.random() * 1.4 + 0.3, Math.random() * 6]);
  const fireflies = Array.from({ length: 46 }, () => ({ x: Math.random(), y: rand(0.55, 0.95), p: Math.random() * 6, s: rand(0.5, 1.2) }));
  const seeds = Array.from({ length: 28 }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 6, s: rand(0.6, 1.2) }));
  const soots = Array.from({ length: 9 }, (_, i) => ({ x: 0.08 + i * 0.045 + rand(-0.01, 0.01), p: Math.random() * 6, s: rand(0.8, 1.2) }));
  let grass = [];
  function buildGrass() {
    const n = Math.round(W / 7);
    grass = Array.from({ length: n }, (_, i) => ({ x: (i / n) * W + rand(-3, 3), h: rand(14, 34), p: Math.random() * 6 }));
  }

  // 山丘轮廓
  function hill(baseY, amp, freq, phase, color, offset) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20) {
      const y = baseY + offset + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.3 + phase * 1.7) * amp * 0.35;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  function cloud(c, p, t) {
    const x = ((c.x + t * c.v * mood.wind * 0.02) % 1.4 - 0.2) * W;
    const y = c.y * H;
    const r = Math.min(W, 1200) * 0.08 * c.s;
    const base = mix([255, 255, 255], p.bot, 0.25 + p.night * 0.4);
    const shade = mix(base, p.top, 0.35);
    c.puffs.forEach(([dx, dy, s]) => {
      ctx.fillStyle = rgb(shade, 0.9 - p.night * 0.55);
      ctx.beginPath(); ctx.arc(x + dx * r * 1.3, y + dy * r + r * 0.12, r * s, 0, 7); ctx.fill();
    });
    c.puffs.forEach(([dx, dy, s]) => {
      ctx.fillStyle = rgb(base, 0.95 - p.night * 0.6);
      ctx.beginPath(); ctx.arc(x + dx * r * 1.3, y + dy * r, r * s * 0.92, 0, 7); ctx.fill();
    });
  }

  // 大樟树
  function tree(p, t, off) {
    const bx = W * 0.8, by = H * 0.72 + off;
    const S = Math.min(W, H) * 0.0011 + 0.25;
    const sway = Math.sin(t * 0.6) * 4 * mood.wind;
    ctx.fillStyle = rgb(mix(p.tree, [40, 25, 15], 0.5));
    ctx.beginPath();
    ctx.moveTo(bx - 26 * S, by + 10); ctx.quadraticCurveTo(bx - 14 * S, by - 120 * S, bx - 10 * S, by - 230 * S);
    ctx.lineTo(bx + 14 * S, by - 230 * S); ctx.quadraticCurveTo(bx + 18 * S, by - 120 * S, bx + 32 * S, by + 10);
    ctx.fill();
    const blobs = [[0, -300, 150], [-120, -250, 110], [120, -260, 115], [-60, -380, 110], [70, -390, 105], [0, -460, 90], [-180, -200, 80], [180, -205, 85]];
    const dark = mix(p.tree, [0, 0, 0], 0.25), lite = mix(p.tree, [200, 230, 140], 0.18 * p.light);
    blobs.forEach(([dx, dy, r], i) => {
      ctx.fillStyle = rgb(dark);
      ctx.beginPath(); ctx.arc(bx + dx * S + sway * (i % 3) * 0.5, by + dy * S + 14 * S, r * S, 0, 7); ctx.fill();
    });
    blobs.forEach(([dx, dy, r], i) => {
      ctx.fillStyle = rgb(lite);
      ctx.beginPath(); ctx.arc(bx + dx * S + sway * (i % 3) * 0.5 - 10 * S, by + dy * S, r * S * 0.86, 0, 7); ctx.fill();
    });
    spirit(bx - 70 * S, by + 4, S, p, t);
  }

  // 树下的圆滚滚森林精灵
  function spirit(x, y, S, p, t) {
    const k = 0.9 * S;
    const body = mix([128, 132, 130], p.near, 0.35 + p.night * 0.3);
    const belly = mix([240, 232, 214], p.near, 0.2 + p.night * 0.4);
    const blink = (t % 5) < 0.15 ? 0.15 : 1;
    ctx.fillStyle = rgb(body);
    ctx.beginPath(); ctx.moveTo(x - 18 * k, y - 120 * k); ctx.lineTo(x - 10 * k, y - 160 * k); ctx.lineTo(x - 2 * k, y - 118 * k); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 2 * k, y - 118 * k); ctx.lineTo(x + 10 * k, y - 160 * k); ctx.lineTo(x + 18 * k, y - 120 * k); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y - 58 * k, 52 * k, 66 * k, 0, 0, 7); ctx.fill();
    ctx.fillStyle = rgb(belly);
    ctx.beginPath(); ctx.ellipse(x, y - 40 * k, 36 * k, 40 * k, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff";
    [-16, 16].forEach((dx) => { ctx.beginPath(); ctx.ellipse(x + dx * k, y - 98 * k, 7 * k, 7 * k * blink, 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = "#111";
    [-16, 16].forEach((dx) => { ctx.beginPath(); ctx.ellipse(x + dx * k, y - 98 * k, 3.2 * k, 3.2 * k * blink, 0, 0, 7); ctx.fill(); });
  }

  function draw(time) {
    const t = time / 1000;
    for (const k in mood) mood[k] = lerp(mood[k], target[k], 0.03);
    const p = paletteAt(currentHour());
    // 章节滤镜：暖色 / 魔法紫
    p.top = mix(mix(p.top, [240, 150, 110], mood.warm * 0.5), [120, 90, 190], mood.magic * 0.5);
    p.bot = mix(mix(p.bot, [255, 210, 150], mood.warm * 0.5), [200, 170, 230], mood.magic * 0.4);
    const scroll = window.scrollY;
    const off = Math.min(scroll * 0.05, H * 0.08);

    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, rgb(p.top)); sky.addColorStop(1, rgb(p.bot));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    // 星星
    if (p.night > 0.05) stars.forEach(([x, y, r, ph]) => {
      ctx.fillStyle = `rgba(255,250,230,${p.night * (0.5 + 0.5 * Math.sin(t * 1.5 + ph))})`;
      ctx.beginPath(); ctx.arc(x * W, y * H, r, 0, 7); ctx.fill();
    });

    // 太阳 / 月亮：沿弧线移动
    const hr = currentHour();
    const isDay = hr >= 5.5 && hr < 19.5;
    const prog = isDay ? (hr - 5.5) / 14 : ((hr + 24 - 19.5) % 24) / 10;
    const ox = lerp(W * 0.08, W * 0.92, Math.min(Math.max(prog, 0), 1));
    const oy = H * 0.62 - Math.sin(Math.min(Math.max(prog, 0), 1) * Math.PI) * H * 0.48 - scroll * 0.03;
    const glow = ctx.createRadialGradient(ox, oy, 0, ox, oy, 140);
    glow.addColorStop(0, isDay ? "rgba(255,240,190,0.8)" : "rgba(230,235,255,0.5)");
    glow.addColorStop(1, "rgba(255,240,190,0)");
    ctx.fillStyle = glow; ctx.fillRect(ox - 140, oy - 140, 280, 280);
    ctx.fillStyle = isDay ? "#fff4cf" : "#f3f1e4";
    ctx.beginPath(); ctx.arc(ox, oy, isDay ? 34 : 26, 0, 7); ctx.fill();
    if (!isDay) { ctx.fillStyle = rgb(p.top); ctx.beginPath(); ctx.arc(ox + 11, oy - 6, 23, 0, 7); ctx.fill(); }

    clouds.forEach((c) => cloud(c, p, t));

    // 山丘（滚动视差）
    hill(H * 0.6, 26, 0.004, 1, rgb(p.far), -off * 0.3);
    hill(H * 0.7, 30, 0.006, 3, rgb(p.mid), -off * 0.6);
    tree(p, t, -off * 0.9);
    hill(H * 0.84, 18, 0.008, 5, rgb(p.near), -off);

    // 前景草
    const gcol = mix(p.near, [0, 0, 0], 0.18);
    ctx.strokeStyle = rgb(gcol); ctx.lineWidth = 2; ctx.lineCap = "round";
    ctx.beginPath();
    grass.forEach((g) => {
      const bend = Math.sin(t * 1.4 + g.p + g.x * 0.01) * 6 * mood.wind;
      ctx.moveTo(g.x, H + 2); ctx.quadraticCurveTo(g.x + bend * 0.3, H - g.h * 0.5, g.x + bend, H - g.h);
    });
    ctx.stroke();

    // 煤球精灵（关于章节）
    if (mood.soot > 0.02) soots.forEach((s) => {
      const x = s.x * W, y = H - 14 - Math.abs(Math.sin(t * 3 + s.p)) * 14 * s.s;
      const r = 9 * s.s;
      ctx.globalAlpha = mood.soot;
      ctx.fillStyle = "#151515";
      for (let a = 0; a < 6.28; a += 0.5) { ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, r * 0.35, 0, 7); ctx.fill(); }
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(x - 3.5 * s.s, y - 1, 2.6 * s.s, 0, 7); ctx.arc(x + 3.5 * s.s, y - 1, 2.6 * s.s, 0, 7); ctx.fill();
      ctx.fillStyle = "#000";
      ctx.beginPath(); ctx.arc(x - 3.5 * s.s, y - 1, 1.1 * s.s, 0, 7); ctx.arc(x + 3.5 * s.s, y - 1, 1.1 * s.s, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    });

    // 萤火虫（夜晚与二次元章节更多）
    const ffA = Math.min(1, mood.fireflies * 0.6 + p.night * 0.8);
    if (ffA > 0.03) fireflies.forEach((f) => {
      const x = (f.x * W + Math.sin(t * 0.5 * f.s + f.p) * 40) % W;
      const y = f.y * H + Math.cos(t * 0.7 * f.s + f.p) * 20;
      const a = ffA * (0.4 + 0.6 * Math.max(0, Math.sin(t * 2 * f.s + f.p)));
      const g = ctx.createRadialGradient(x, y, 0, x, y, 12);
      g.addColorStop(0, `rgba(255,245,160,${a})`); g.addColorStop(1, "rgba(255,245,160,0)");
      ctx.fillStyle = g; ctx.fillRect(x - 12, y - 12, 24, 24);
    });

    // 蒲公英种子（白天随风飘）
    const sdA = mood.seeds * (1 - p.night) * 0.9;
    if (sdA > 0.03) seeds.forEach((s) => {
      const x = ((s.x + t * 0.012 * s.s * mood.wind) % 1.1) * W;
      const y = ((s.y + Math.sin(t * 0.4 + s.p) * 0.03) % 1) * H * 0.8;
      ctx.strokeStyle = `rgba(255,255,255,${sdA})`; ctx.lineWidth = 1;
      for (let a = 0; a < 6.28; a += 1.05) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 5 * s.s, y + Math.sin(a) * 5 * s.s); ctx.stroke(); }
    });

    document.body.classList.toggle("is-night", p.night > 0.5);
  }

  let running = true;
  function loop(time) {
    if (running) draw(time);
    if (!reduceMotion) requestAnimationFrame(loop);
  }
  document.addEventListener("visibilitychange", () => { running = !document.hidden; });
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", pickSection, { passive: true });
  resize(); pickSection();
  if (reduceMotion) { for (let i = 0; i < 120; i++) draw(0); setInterval(() => draw(0), 60000); }
  else requestAnimationFrame(loop);
})();
