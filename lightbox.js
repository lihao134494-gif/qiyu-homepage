/* 全屏照片预览 + 缩放（滚轮 / 按钮 / 双击 / 双指捏合 / 拖拽平移 / 左右切换） */
(() => {
  const SELECTOR = ".photo-card img, .case-cover img, .case-gallery img, .case-shot img";
  const MIN_SCALE = 1;
  const MAX_SCALE = 4;

  const root = document.createElement("div");
  root.className = "lightbox";
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "照片全屏预览");
  root.innerHTML = `
    <div class="lb-bar">
      <div class="lb-info">
        <span class="lb-counter" data-lb-counter></span>
        <span class="lb-caption" data-lb-caption></span>
      </div>
      <div class="lb-tools">
        <button type="button" class="lb-btn" data-lb-out aria-label="缩小" title="缩小 (-)">−</button>
        <button type="button" class="lb-btn lb-zoom-val" data-lb-reset aria-label="重置缩放" title="重置缩放 (0)">100%</button>
        <button type="button" class="lb-btn" data-lb-in aria-label="放大" title="放大 (+)">+</button>
        <button type="button" class="lb-btn lb-close" data-lb-close aria-label="关闭预览" title="关闭 (Esc)">×</button>
      </div>
    </div>
    <div class="lb-stage" data-lb-stage>
      <img class="lb-img" data-lb-img alt="" draggable="false" />
    </div>
    <button type="button" class="lb-nav lb-prev" data-lb-prev aria-label="上一张" title="上一张 (←)">‹</button>
    <button type="button" class="lb-nav lb-next" data-lb-next aria-label="下一张" title="下一张 (→)">›</button>
    <div class="lb-hint">滚轮 / 双指缩放 · 双击放大 · 拖拽平移 · Esc 关闭</div>
  `;
  document.body.append(root);

  const stage = root.querySelector("[data-lb-stage]");
  const imgEl = root.querySelector("[data-lb-img]");
  const counterEl = root.querySelector("[data-lb-counter]");
  const captionEl = root.querySelector("[data-lb-caption]");
  const zoomValEl = root.querySelector("[data-lb-reset]");
  const prevBtn = root.querySelector("[data-lb-prev]");
  const nextBtn = root.querySelector("[data-lb-next]");

  let group = [];
  let index = 0;
  let scale = 1;
  let tx = 0;
  let ty = 0;
  let dragging = false;
  let dragged = false;
  let startX = 0;
  let startY = 0;
  let pinchDist = 0;
  let pinchScale = 1;
  let lastTap = 0;

  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

  function applyTransform(animate = false) {
    imgEl.style.transition = animate ? "transform 180ms ease" : "none";
    imgEl.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
    zoomValEl.textContent = `${Math.round(scale * 100)}%`;
    stage.classList.toggle("is-zoomed", scale > 1.01);
  }

  function clampPan() {
    if (scale <= 1) {
      tx = 0;
      ty = 0;
      return;
    }
    const maxX = (stage.clientWidth * (scale - 1)) / 2 + 120;
    const maxY = (stage.clientHeight * (scale - 1)) / 2 + 120;
    tx = clamp(tx, -maxX, maxX);
    ty = clamp(ty, -maxY, maxY);
  }

  function setZoom(nextScale, animate = false) {
    scale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    if (scale <= 1.01) {
      scale = 1;
      tx = 0;
      ty = 0;
    } else {
      clampPan();
    }
    applyTransform(animate);
  }

  function show(i) {
    if (!group.length) return;
    index = (i + group.length) % group.length;
    const srcEl = group[index];
    imgEl.src = srcEl.currentSrc || srcEl.src;
    imgEl.alt = srcEl.alt || "";
    const figcap = srcEl.closest("figure")?.querySelector("figcaption")?.textContent?.trim();
    captionEl.textContent = figcap || srcEl.alt || "";
    counterEl.textContent = group.length > 1 ? `${index + 1} / ${group.length}` : "";
    prevBtn.hidden = group.length <= 1;
    nextBtn.hidden = group.length <= 1;
    scale = 1;
    tx = 0;
    ty = 0;
    applyTransform(false);
  }

  function openFrom(targetImg) {
    const scope = targetImg.closest(".photo-gallery, .manage-photo-list") || document;
    group = [...scope.querySelectorAll(SELECTOR)].filter((el) => el.offsetParent !== null);
    const idx = group.indexOf(targetImg);
    if (idx === -1) return;
    root.hidden = false;
    document.documentElement.classList.add("lb-open");
    show(idx);
  }

  function close() {
    if (root.hidden) return;
    root.hidden = true;
    document.documentElement.classList.remove("lb-open");
    imgEl.src = "";
  }

  // 点击任意作品图打开
  document.addEventListener("click", (e) => {
    const img = e.target.closest(SELECTOR);
    if (!img || e.target.closest("a, button")) return;
    openFrom(img);
  });

  // 工具栏与切换按钮
  root.querySelector("[data-lb-close]").addEventListener("click", close);
  root.querySelector("[data-lb-in]").addEventListener("click", () => setZoom(scale + 0.5, true));
  root.querySelector("[data-lb-out]").addEventListener("click", () => setZoom(scale - 0.5, true));
  zoomValEl.addEventListener("click", () => setZoom(1, true));
  prevBtn.addEventListener("click", () => show(index - 1));
  nextBtn.addEventListener("click", () => show(index + 1));

  // 点击空白背景关闭（未放大且未拖拽）
  stage.addEventListener("click", (e) => {
    if (dragged) {
      dragged = false;
      return;
    }
    if (e.target === stage && scale <= 1.01) close();
  });

  // 双击缩放
  imgEl.addEventListener("dblclick", (e) => {
    e.preventDefault();
    setZoom(scale > 1.2 ? 1 : 2.2, true);
  });

  // 鼠标滚轮缩放
  stage.addEventListener(
    "wheel",
    (e) => {
      if (root.hidden) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      setZoom(scale + delta, false);
    },
    { passive: false }
  );

  // 鼠标拖拽平移
  stage.addEventListener("mousedown", (e) => {
    if (scale <= 1.01 || e.button !== 0) return;
    dragging = true;
    dragged = false;
    startX = e.clientX - tx;
    startY = e.clientY - ty;
    stage.classList.add("is-dragging");
  });
  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    tx = e.clientX - startX;
    ty = e.clientY - startY;
    dragged = true;
    clampPan();
    applyTransform(false);
  });
  window.addEventListener("mouseup", () => {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove("is-dragging");
  });

  // 触摸：双指捏合缩放 + 单指拖拽 + 双击
  const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  stage.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 2) {
        pinchDist = dist(e.touches[0], e.touches[1]);
        pinchScale = scale;
        dragging = false;
      } else if (e.touches.length === 1) {
        const now = Date.now();
        if (now - lastTap < 280 && e.target === imgEl) {
          setZoom(scale > 1.2 ? 1 : 2.2, true);
          lastTap = 0;
          return;
        }
        lastTap = now;
        if (scale > 1.01) {
          dragging = true;
          startX = e.touches[0].clientX - tx;
          startY = e.touches[0].clientY - ty;
        }
      }
    },
    { passive: true }
  );
  stage.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length === 2 && pinchDist > 0) {
        e.preventDefault();
        const ratio = dist(e.touches[0], e.touches[1]) / pinchDist;
        setZoom(pinchScale * ratio, false);
      } else if (e.touches.length === 1 && dragging) {
        e.preventDefault();
        tx = e.touches[0].clientX - startX;
        ty = e.touches[0].clientY - startY;
        clampPan();
        applyTransform(false);
      }
    },
    { passive: false }
  );
  stage.addEventListener("touchend", (e) => {
    if (e.touches.length < 2) pinchDist = 0;
    if (e.touches.length === 0) dragging = false;
  });

  // 键盘快捷键
  window.addEventListener("keydown", (e) => {
    if (root.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") show(index - 1);
    else if (e.key === "ArrowRight") show(index + 1);
    else if (e.key === "+" || e.key === "=") setZoom(scale + 0.5, true);
    else if (e.key === "-") setZoom(scale - 0.5, true);
    else if (e.key === "0") setZoom(1, true);
  });
})();
