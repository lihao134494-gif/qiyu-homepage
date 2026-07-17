const IMAGE_PATTERN = /\.(avif|gif|jpe?g|png|webp)$/i;

function formatTitle(filename) {
  return filename
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .trim();
}

function renderEmpty(container) {
  container.innerHTML = '<div class="gallery-state">这里还没有照片。通过“上传照片”入口添加第一组作品。</div>';
}

function renderError(container) {
  container.innerHTML = '<div class="gallery-state is-error">相册暂时加载失败，请稍后刷新重试。</div>';
}

function renderPhotos(container, paths) {
  const photos = paths
    .filter((path) => IMAGE_PATTERN.test(path))
    .map((path) => ({ path, name: path.split("/").pop() }))
    .sort((a, b) => b.name.localeCompare(a.name, "zh-CN"));

  if (!photos.length) {
    renderEmpty(container);
    return;
  }

  container.replaceChildren(
    ...photos.map((photo) => {
      const figure = document.createElement("figure");
      figure.className = "photo-card";

      const image = document.createElement("img");
      image.src = encodeURI(`./${photo.path}`);
      image.alt = formatTitle(photo.name) || "Qiyu 摄影作品";
      image.loading = "lazy";
      image.decoding = "async";

      const caption = document.createElement("figcaption");
      caption.textContent = formatTitle(photo.name) || photo.name;

      figure.append(image, caption);
      return figure;
    })
  );
}

async function loadGalleries() {
  try {
    const response = await fetch(`./gallery-manifest.json?v=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`Gallery manifest ${response.status}`);
    const manifest = await response.json();

    document.querySelectorAll("[data-gallery]").forEach((container) => {
      renderPhotos(container, manifest[container.dataset.gallery] || []);
    });
  } catch (error) {
    console.error("Gallery load failed", error);
    document.querySelectorAll("[data-gallery]").forEach(renderError);
  }
}

loadGalleries();
