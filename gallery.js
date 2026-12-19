const IMAGE_PATTERN = /\.(avif|gif|jpe?g|png|webp)$/i;
const CAMERA_NAME = /^(dsc|img|dscf|p|_mg|mvimg)[\s_-]?\d+$/i;

function formatTitle(filename, style) {
  const base = filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  // 相机原始文件名（如 DSC08108）不显示，改用风格名
  return CAMERA_NAME.test(base.replace(/\s/g, "")) ? style : base;
}

// 兼容旧格式（数组）和新格式（{风格: [照片]}）
function normalize(entry) {
  if (Array.isArray(entry)) return entry.length ? { 精选: entry } : {};
  return entry || {};
}

function state(container, text, isError = false) {
  container.innerHTML = `<div class="gallery-state${isError ? " is-error" : ""}">${text}</div>`;
}

function renderWorld(container, styles) {
  const names = Object.keys(styles).filter((k) => styles[k].some((p) => IMAGE_PATTERN.test(p)));
  if (!names.length) return state(container, "这里还没有照片，敬请期待新作品。");

  const filter = document.createElement("div");
  filter.className = "style-filter";
  const grid = document.createElement("div");
  grid.className = "photo-gallery";

  const photos = names.flatMap((style) =>
    styles[style].filter((p) => IMAGE_PATTERN.test(p)).map((path) => ({ path, style }))
  );

  function show(active) {
    filter.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.style === active)));
    grid.replaceChildren(
      ...photos
        .filter((p) => active === "全部" || p.style === active)
        .map(({ path, style }) => {
          const figure = document.createElement("figure");
          figure.className = "photo-card";
          const img = document.createElement("img");
          const title = formatTitle(path.split("/").pop(), style);
          img.src = encodeURI(`./${path}`);
          img.alt = `${style} · ${title}`;
          img.loading = "lazy";
          img.decoding = "async";
          const cap = document.createElement("figcaption");
          cap.innerHTML = `<span class="photo-style">${style}</span> ${title === style ? "" : title}`;
          figure.append(img, cap);
          return figure;
        })
    );
  }

  ["全部", ...names].forEach((name) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.style = name;
    b.textContent = name === "全部" ? `全部 ${photos.length}` : `${name} ${styles[name].length}`;
    b.addEventListener("click", () => show(name));
    filter.append(b);
  });

  container.className = "";
  container.replaceChildren(filter, grid);
  const wanted = decodeURIComponent(location.hash.split("=")[1] || "");
  show(names.includes(wanted) ? wanted : "全部");
}

async function loadGalleries() {
  try {
    const res = await fetch(`./gallery-manifest.json?v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Gallery manifest ${res.status}`);
    const manifest = await res.json();
    document.querySelectorAll("[data-gallery]").forEach((c) => renderWorld(c, normalize(manifest[c.dataset.gallery])));
    if (location.hash.startsWith("#style=")) {
      const target = document.querySelector(`[data-style="${CSS.escape(decodeURIComponent(location.hash.slice(7)))}"]`);
      target?.closest("section")?.scrollIntoView();
    }
  } catch (error) {
    console.error("Gallery load failed", error);
    document.querySelectorAll("[data-gallery]").forEach((c) => state(c, "相册暂时加载失败，请稍后刷新重试。", true));
  }
}

loadGalleries();
