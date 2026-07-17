const REPOSITORY = "lihao134494-gif/qiyu-homepage";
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

function renderPhotos(container, items) {
  const photos = items
    .filter((item) => item.type === "file" && IMAGE_PATTERN.test(item.name))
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
      image.src = photo.download_url;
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

async function loadGallery(container) {
  const category = container.dataset.gallery;
  const endpoint = `https://api.github.com/repos/${REPOSITORY}/contents/gallery/${category}?ref=main`;

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: "application/vnd.github+json" },
    });

    if (response.status === 404) {
      renderEmpty(container);
      return;
    }

    if (!response.ok) throw new Error(`GitHub API ${response.status}`);
    renderPhotos(container, await response.json());
  } catch (error) {
    console.error("Gallery load failed", error);
    renderError(container);
  }
}

document.querySelectorAll("[data-gallery]").forEach(loadGallery);
