(() => {
  const OWNER = "lihao134494-gif";
  const REPO = "qiyu-homepage";
  const BRANCH = "main";
  const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
  const TOKEN_KEY = "qiyu_gh_token";
  const DEFAULT_STYLES = {
    anime: ["动漫", "科幻", "玄幻", "数字后期", "漫展摄影"],
    real: ["真人摄影", "街拍", "棚拍", "个人约拍"],
  };
  const CAMERA_NAME = /^(dsc|img|dscf|p|_mg|mvimg)[\s_-]?\d+$/i;

  const $ = (s) => document.querySelector(s);
  const tokenStatus = $("[data-token-status]");
  const tokenToggle = $("[data-token-toggle]");
  const tokenForm = $("[data-token-form]");
  const tokenInput = $("[data-token-input]");
  const tokenSave = $("[data-token-save]");
  const tokenClear = $("[data-token-clear]");
  const tokenMsg = $("[data-token-msg]");

  const chips = $("[data-style-chips]");
  const styleInput = $("#style-input");
  const pathEl = $("[data-upload-path]");
  const dropzone = $("[data-dropzone]");
  const fileInput = $("[data-file-input]");
  const queueEl = $("[data-upload-queue]");
  const uploadBtn = $("[data-upload-btn]");
  const clearQueueBtn = $("[data-clear-queue]");
  const uploadStatus = $("[data-upload-status]");
  const manageList = $("[data-manage-list]");
  const refreshBtn = $("[data-refresh-list]");

  let token = localStorage.getItem(TOKEN_KEY) || "";
  let manifest = { anime: {}, real: {} };
  let chosenStyle = "";
  let queue = []; // { id, file, url, title, ext }
  let busy = false;

  const currentWorld = () => document.querySelector('input[name="world"]:checked').value;
  const cleanName = (s) => s.trim().replace(/[\\/:*?"<>|#%]/g, "").slice(0, 40);
  const cleanStyle = (s) => cleanName(s).slice(0, 20);
  const encodePath = (p) => p.split("/").map(encodeURIComponent).join("/");
  const formatSize = (b) => (b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

  function normalizeManifest(raw) {
    const out = { anime: {}, real: {} };
    for (const w of ["anime", "real"]) {
      const entry = raw?.[w];
      if (Array.isArray(entry)) {
        if (entry.length) out[w]["精选"] = entry;
      } else if (entry && typeof entry === "object") {
        for (const [k, v] of Object.entries(entry)) {
          if (Array.isArray(v) && v.length) out[w][k] = [...v];
        }
      }
    }
    return out;
  }

  // ---------- GitHub API ----------
  async function ghFetch(url, options = {}) {
    const headers = {
      Accept: "application/vnd.github+json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };
    const res = await fetch(url, { ...options, headers, cache: "no-store" });
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const j = await res.json();
        if (j?.message) detail = j.message;
      } catch {}
      throw new Error(detail);
    }
    return res.status === 204 ? null : res.json();
  }

  function decodeBase64Utf8(b64) {
    const bin = atob(b64.replace(/\s/g, ""));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function encodeBase64Utf8(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(new Error("读取图片失败"));
      reader.readAsDataURL(blob);
    });
  }

  async function prepareImage(file) {
    // GIF 或小于 4MB 的图直接原图上传
    if (file.type === "image/gif" || file.size <= 4 * 1024 * 1024) {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      return { base64: await blobToBase64(file), ext };
    }
    // 超过 4MB 的大图温和缩放压缩到长边 2400px 以内
    const img = await createImageBitmap(file);
    const maxSide = 2400;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.88));
    return { base64: await blobToBase64(blob), ext: "jpg" };
  }

  async function getRemoteManifest() {
    const data = await ghFetch(`${API}/contents/gallery-manifest.json?ref=${BRANCH}`);
    return {
      sha: data.sha,
      manifest: normalizeManifest(JSON.parse(decodeBase64Utf8(data.content))),
    };
  }

  async function saveRemoteManifest(nextManifest, sha, message) {
    const content = encodeBase64Utf8(JSON.stringify(nextManifest, null, 2) + "\n");
    await ghFetch(`${API}/contents/gallery-manifest.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, content, sha, branch: BRANCH }),
    });
  }

  // ---------- Token UI ----------
  function setConnectedUI(connected, note = "") {
    tokenStatus.textContent = connected
      ? `已连接站主仓库（${OWNER}/${REPO}）${note ? " · " + note : ""}`
      : "未连接：上传或删除前，请先填入一次 GitHub 令牌（仅保存在你当前浏览器）。";
    tokenStatus.classList.toggle("is-ok", connected);
    tokenToggle.hidden = !connected;
    tokenClear.hidden = !connected;
    tokenForm.hidden = connected;
    updateUploadBtn();
  }

  async function verifyToken(candidate, silent = false) {
    const prev = token;
    token = candidate.trim();
    if (!token) {
      setConnectedUI(false);
      return false;
    }
    if (!silent) {
      tokenMsg.textContent = "正在验证令牌权限…";
      tokenMsg.className = "token-msg";
    }
    try {
      const repo = await ghFetch(API);
      if (!repo?.permissions?.push) {
        throw new Error("这个令牌没有写入权限，请确认 Contents 已选 Read and write。");
      }
      localStorage.setItem(TOKEN_KEY, token);
      setConnectedUI(true, "可直接上传与删除");
      tokenInput.value = "";
      tokenMsg.textContent = "";
      await loadManifest();
      return true;
    } catch (err) {
      token = prev;
      if (!silent) {
        tokenMsg.textContent = `验证失败：${err.message}`;
        tokenMsg.className = "token-msg is-error";
      } else {
        token = "";
        localStorage.removeItem(TOKEN_KEY);
        setConnectedUI(false);
      }
      return false;
    }
  }

  tokenSave.addEventListener("click", () => verifyToken(tokenInput.value));
  tokenInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") verifyToken(tokenInput.value);
  });
  tokenToggle.addEventListener("click", () => {
    tokenForm.hidden = !tokenForm.hidden;
  });
  tokenClear.addEventListener("click", () => {
    token = "";
    localStorage.removeItem(TOKEN_KEY);
    tokenMsg.textContent = "已清除本地令牌。";
    tokenMsg.className = "token-msg";
    setConnectedUI(false);
    renderManageList();
  });

  // ---------- 风格选择 ----------
  function activeStyle() {
    return cleanStyle(styleInput.value) || chosenStyle || "精选";
  }

  function updateTargetPath() {
    pathEl.textContent = `gallery/${currentWorld()}/${activeStyle()}/`;
    chips.querySelectorAll("button").forEach((b) => {
      b.setAttribute("aria-pressed", String(!styleInput.value.trim() && b.dataset.style === chosenStyle));
    });
  }

  function renderChips() {
    const world = currentWorld();
    const existing = Object.keys(manifest[world] || {}).filter((k) => k !== "精选");
    const all = [...new Set([...existing, ...DEFAULT_STYLES[world]])];
    if (!all.includes(chosenStyle)) chosenStyle = all[0];
    chips.replaceChildren(
      ...all.map((name) => {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.style = name;
        const n = manifest[world]?.[name]?.length;
        b.textContent = n ? `${name} · ${n}张` : name;
        b.addEventListener("click", () => {
          chosenStyle = name;
          styleInput.value = "";
          updateTargetPath();
        });
        return b;
      })
    );
    updateTargetPath();
  }

  document.querySelectorAll('input[name="world"]').forEach((r) => r.addEventListener("change", renderChips));
  styleInput.addEventListener("input", updateTargetPath);

  // ---------- 待上传队列 ----------
  function addFiles(fileList) {
    const files = [...fileList].filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    files.forEach((file) => {
      const rawBase = file.name.replace(/\.[^.]+$/, "").trim();
      const title = CAMERA_NAME.test(rawBase.replace(/[\s_-]/g, "")) ? "" : rawBase;
      queue.push({
        id: Math.random().toString(36).slice(2),
        file,
        url: URL.createObjectURL(file),
        title,
      });
    });
    renderQueue();
  }

  function removeQueued(id) {
    const idx = queue.findIndex((q) => q.id === id);
    if (idx === -1) return;
    URL.revokeObjectURL(queue[idx].url);
    queue.splice(idx, 1);
    renderQueue();
  }

  function clearQueue() {
    queue.forEach((q) => URL.revokeObjectURL(q.url));
    queue = [];
    fileInput.value = "";
    renderQueue();
  }

  function updateUploadBtn() {
    uploadBtn.disabled = busy || !queue.length;
    uploadBtn.textContent = busy
      ? "正在上传…"
      : queue.length
      ? `直接上传这 ${queue.length} 张照片`
      : "请先选择照片";
    clearQueueBtn.hidden = busy || !queue.length;
  }

  function renderQueue() {
    if (!queue.length) {
      queueEl.replaceChildren();
      updateUploadBtn();
      return;
    }
    queueEl.replaceChildren(
      ...queue.map((item) => {
        const row = document.createElement("div");
        row.className = "queue-item";

        const img = document.createElement("img");
        img.src = item.url;
        img.alt = item.file.name;

        const meta = document.createElement("div");
        meta.className = "queue-meta";

        const input = document.createElement("input");
        input.type = "text";
        input.className = "queue-title";
        input.value = item.title;
        input.placeholder = "照片标题（选填，留空则显示风格名）";
        input.addEventListener("input", () => {
          item.title = input.value;
        });

        const info = document.createElement("small");
        info.textContent = `${item.file.name} · ${formatSize(item.file.size)}${item.file.size > 4 * 1024 * 1024 && item.file.type !== "image/gif" ? "（上传时自动压缩）" : ""}`;

        const del = document.createElement("button");
        del.type = "button";
        del.className = "queue-remove";
        del.textContent = "移除";
        del.addEventListener("click", () => removeQueued(item.id));

        meta.append(input, info);
        row.append(img, meta, del);
        return row;
      })
    );
    updateUploadBtn();
  }

  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener("change", () => addFiles(fileInput.files));
  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("is-dragover");
  });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("is-dragover");
    addFiles(e.dataTransfer.files);
  });
  clearQueueBtn.addEventListener("click", clearQueue);

  // ---------- 执行上传 ----------
  uploadBtn.addEventListener("click", async () => {
    if (busy || !queue.length) return;
    if (!token) {
      tokenForm.hidden = false;
      tokenInput.focus();
      uploadStatus.textContent = "请先在上方「站主授权」里粘贴并保存你的 GitHub 令牌。";
      uploadStatus.className = "upload-status is-error";
      return;
    }

    busy = true;
    updateUploadBtn();
    uploadStatus.className = "upload-status";

    const world = currentWorld();
    const style = activeStyle();
    const uploadedPaths = [];

    try {
      const { sha: manifestSha, manifest: latest } = await getRemoteManifest();
      const existingSet = new Set(latest[world][style] || []);

      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        uploadStatus.textContent = `正在上传第 ${i + 1} / ${queue.length} 张…`;
        const { base64, ext } = await prepareImage(item.file);
        const rawName = cleanName(item.title) || cleanName(item.file.name.replace(/\.[^.]+$/, "")) || `photo-${Date.now()}`;
        let filePath = `gallery/${world}/${style}/${rawName}.${ext}`;
        if (existingSet.has(filePath)) {
          filePath = `gallery/${world}/${style}/${rawName}-${Date.now().toString().slice(-4)}.${ext}`;
        }

        // 检查目标路径是否已有文件（拿到 sha 避免 422）
        let fileSha;
        try {
          const exists = await ghFetch(`${API}/contents/${encodePath(filePath)}?ref=${BRANCH}`);
          fileSha = exists?.sha;
        } catch {}

        await ghFetch(`${API}/contents/${encodePath(filePath)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: `Add photo: ${world}/${style}/${rawName}.${ext}`,
            content: base64,
            branch: BRANCH,
            ...(fileSha ? { sha: fileSha } : {}),
          }),
        });

        uploadedPaths.push(filePath);
        existingSet.add(filePath);
      }

      uploadStatus.textContent = "正在更新相册目录…";
      latest[world][style] = [...uploadedPaths, ...(latest[world][style] || []).filter((p) => !uploadedPaths.includes(p))];
      await saveRemoteManifest(latest, manifestSha, `Update gallery (${world}/${style} +${uploadedPaths.length})`);

      manifest = latest;
      clearQueue();
      renderChips();
      renderManageList();
      uploadStatus.textContent = `上传成功！共 ${uploadedPaths.length} 张已保存到「${world === "anime" ? "二次元" : "三次元"} · ${style}」。约 30～60 秒后公开相册刷新即可看到。`;
      uploadStatus.className = "upload-status is-ok";
    } catch (err) {
      uploadStatus.textContent = `上传中断：${err.message}`;
      uploadStatus.className = "upload-status is-error";
    } finally {
      busy = false;
      updateUploadBtn();
    }
  });

  // ---------- 已有照片管理 & 删除 ----------
  async function deletePhoto(world, style, path, btn) {
    if (!token) return;
    if (!confirm(`确定要从相册删除这张照片吗？\n${path}`)) return;
    btn.disabled = true;
    btn.textContent = "删除中…";
    try {
      const fileInfo = await ghFetch(`${API}/contents/${encodePath(path)}?ref=${BRANCH}`);
      await ghFetch(`${API}/contents/${encodePath(path)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Delete photo: ${path}`,
          sha: fileInfo.sha,
          branch: BRANCH,
        }),
      });
      const { sha: manifestSha, manifest: latest } = await getRemoteManifest();
      if (latest[world]?.[style]) {
        latest[world][style] = latest[world][style].filter((p) => p !== path);
        if (!latest[world][style].length) delete latest[world][style];
      }
      await saveRemoteManifest(latest, manifestSha, `Remove from gallery: ${path}`);
      manifest = latest;
      renderChips();
      renderManageList();
    } catch (err) {
      alert(`删除失败：${err.message}`);
      btn.disabled = false;
      btn.textContent = "删除";
    }
  }

  function renderManageList() {
    const items = [];
    for (const [world, label] of [["anime", "二次元"], ["real", "三次元"]]) {
      for (const [style, paths] of Object.entries(manifest[world] || {})) {
        paths.forEach((path) => items.push({ world, label, style, path }));
      }
    }
    if (!items.length) {
      manageList.innerHTML = '<div class="gallery-state">相册里还没有照片，从上面拖几张开始吧。</div>';
      return;
    }
    manageList.replaceChildren(
      ...items.map(({ world, label, style, path }) => {
        const card = document.createElement("figure");
        card.className = "photo-card manage-photo-card";

        const img = document.createElement("img");
        img.src = token
          ? `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${encodePath(path)}`
          : encodeURI(`./${path}`);
        img.alt = path;
        img.loading = "lazy";

        const cap = document.createElement("figcaption");
        const name = path.split("/").pop().replace(/\.[^.]+$/, "");
        cap.innerHTML = `<div><span class="photo-style">${label} · ${style}</span></div><div class="manage-photo-name">${name}</div>`;

        if (token) {
          const del = document.createElement("button");
          del.type = "button";
          del.className = "photo-del";
          del.textContent = "删除";
          del.addEventListener("click", () => deletePhoto(world, style, path, del));
          cap.append(del);
        }

        card.append(img, cap);
        return card;
      })
    );
  }

  async function loadManifest() {
    try {
      if (token) {
        const remote = await getRemoteManifest();
        manifest = remote.manifest;
      } else {
        const res = await fetch(`./gallery-manifest.json?v=${Date.now()}`, { cache: "no-store" });
        if (res.ok) manifest = normalizeManifest(await res.json());
      }
    } catch {
      try {
        const res = await fetch(`./gallery-manifest.json?v=${Date.now()}`, { cache: "no-store" });
        if (res.ok) manifest = normalizeManifest(await res.json());
      } catch {}
    }
    renderChips();
    renderManageList();
  }

  refreshBtn.addEventListener("click", loadManifest);

  // 启动
  if (token) {
    verifyToken(token, true).finally(loadManifest);
  } else {
    setConnectedUI(false);
    loadManifest();
  }
})();
