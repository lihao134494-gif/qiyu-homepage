import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, CheckCircle2, ExternalLink, FolderInput, ImagePlus, KeyRound, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageTransition } from "@/components/Motion";
import { useLightbox, type LightboxItem } from "@/components/Lightbox";
import {
  BRANCH,
  DEFAULT_STYLES,
  GITHUB_API,
  OWNER,
  REPO,
  TOKEN_KEY,
  encodePath,
  fetchManifest,
  flattenManifest,
  isCameraFilename,
  normalizeManifest,
  type GalleryManifest,
  type WorldKey,
} from "@/lib/gallery";
import { cn } from "@/lib/utils";

interface QueuedFile {
  id: string;
  file: File;
  url: string;
  title: string;
}

const cleanName = (s: string) => s.trim().replace(/[\\/:*?"<>|#%]/g, "").slice(0, 40);
const cleanStyle = (s: string) => cleanName(s).slice(0, 20);
const formatSize = (b: number) =>
  b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;

function decodeBase64Utf8(b64: string) {
  const bin = atob(b64.replace(/\s/g, ""));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function encodeBase64Utf8(str: string) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(new Error("读取图片失败"));
    reader.readAsDataURL(blob);
  });
}

async function prepareImage(file: File): Promise<{ base64: string; ext: string }> {
  if (file.type === "image/gif" || file.size <= 4 * 1024 * 1024) {
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    return { base64: await blobToBase64(file), ext };
  }
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.88));
  return { base64: await blobToBase64(blob), ext: "jpg" };
}

export function ManagePage() {
  const { open } = useLightbox();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [token, setToken] = useState<string>(() => localStorage.getItem(TOKEN_KEY) || "");
  const [connected, setConnected] = useState(false);
  const [showTokenForm, setShowTokenForm] = useState(() => !localStorage.getItem(TOKEN_KEY));
  const [tokenDraft, setTokenDraft] = useState("");
  const [tokenMsg, setTokenMsg] = useState<{ text: string; isError?: boolean }>({ text: "" });

  const [manifest, setManifest] = useState<GalleryManifest>({ anime: {}, real: {} });
  const [world, setWorld] = useState<WorldKey>("anime");
  const [chosenStyle, setChosenStyle] = useState("动漫");
  const [customStyle, setCustomStyle] = useState("");

  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ text: string; type?: "ok" | "error" }>({ text: "" });
  const [deletingPath, setDeletingPath] = useState<string | null>(null);
  const [editing, setEditing] = useState<{
    path: string;
    world: WorldKey;
    style: string;
    title: string;
    origWorld: WorldKey;
    origStyle: string;
  } | null>(null);
  const [moving, setMoving] = useState(false);

  const ghFetch = useCallback(
    async (url: string, options: RequestInit = {}, overrideToken?: string) => {
      const tk = overrideToken ?? token;
      const res = await fetch(url, {
        ...options,
        cache: "no-store",
        headers: {
          Accept: "application/vnd.github+json",
          ...(tk ? { Authorization: `Bearer ${tk}` } : {}),
          ...(options.headers || {}),
        },
      });
      if (!res.ok) {
        let msg = `HTTP ${res.status}`;
        try {
          const j = await res.json();
          if (j?.message) msg = j.message;
        } catch {}
        throw new Error(msg);
      }
      return res.status === 204 ? null : res.json();
    },
    [token]
  );

  const getRemoteManifest = useCallback(
    async (overrideToken?: string) => {
      const data = await ghFetch(`${GITHUB_API}/contents/gallery-manifest.json?ref=${BRANCH}`, {}, overrideToken);
      return {
        sha: data.sha as string,
        manifest: normalizeManifest(JSON.parse(decodeBase64Utf8(data.content))),
      };
    },
    [ghFetch]
  );

  const saveRemoteManifest = useCallback(
    async (next: GalleryManifest, sha: string, message: string) => {
      await ghFetch(`${GITHUB_API}/contents/gallery-manifest.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          content: encodeBase64Utf8(JSON.stringify(next, null, 2) + "\n"),
          sha,
          branch: BRANCH,
        }),
      });
    },
    [ghFetch]
  );

  const loadManifest = useCallback(
    async (useToken = connected, overrideToken?: string) => {
      try {
        if (useToken && (overrideToken || token)) {
          const remote = await getRemoteManifest(overrideToken);
          setManifest(remote.manifest);
          return;
        }
      } catch {}
      try {
        setManifest(await fetchManifest());
      } catch {}
    },
    [connected, getRemoteManifest, token]
  );

  const verifyToken = useCallback(
    async (candidate: string, silent = false) => {
      const cleaned = candidate.trim();
      if (!cleaned) {
        setConnected(false);
        setShowTokenForm(true);
        return;
      }
      if (!silent) setTokenMsg({ text: "正在验证令牌权限…" });
      try {
        const repo = await ghFetch(GITHUB_API, {}, cleaned);
        if (!repo?.permissions?.push) {
          throw new Error("该令牌没有写入权限，请确认 Contents 已选 Read and write。");
        }
        localStorage.setItem(TOKEN_KEY, cleaned);
        setToken(cleaned);
        setConnected(true);
        setShowTokenForm(false);
        setTokenDraft("");
        setTokenMsg({ text: "" });
        await loadManifest(true, cleaned);
      } catch (err) {
        if (!silent) {
          setTokenMsg({ text: `验证失败：${(err as Error).message}`, isError: true });
        } else {
          localStorage.removeItem(TOKEN_KEY);
          setToken("");
          setConnected(false);
          setShowTokenForm(true);
        }
      }
    },
    [ghFetch, loadManifest]
  );

  useEffect(() => {
    if (token) verifyToken(token, true);
    else loadManifest(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const availableStyles = useMemo(() => {
    const existing = Object.keys(manifest[world] || {}).filter((k) => k !== "精选");
    return [...new Set([...existing, ...DEFAULT_STYLES[world]])];
  }, [manifest, world]);

  useEffect(() => {
    if (!availableStyles.includes(chosenStyle)) {
      setChosenStyle(availableStyles[0] || "精选");
    }
  }, [availableStyles, chosenStyle]);

  const activeStyle = cleanStyle(customStyle) || chosenStyle || "精选";

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const valid = [...files].filter((f) => f.type.startsWith("image/"));
    if (!valid.length) return;
    setQueue((prev) => [
      ...prev,
      ...valid.map((file) => {
        const base = file.name.replace(/\.[^.]+$/, "").trim();
        return {
          id: Math.random().toString(36).slice(2),
          file,
          url: URL.createObjectURL(file),
          title: isCameraFilename(base) ? "" : base,
        };
      }),
    ]);
  };

  const removeQueued = (id: string) => {
    setQueue((prev) => {
      const target = prev.find((q) => q.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((q) => q.id !== id);
    });
  };

  const clearQueue = () => {
    queue.forEach((q) => URL.revokeObjectURL(q.url));
    setQueue([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUpload = async () => {
    if (busy || !queue.length) return;
    if (!connected || !token) {
      setShowTokenForm(true);
      setUploadMsg({ text: "请先在上方「站主授权」里粘贴并保存你的 GitHub 令牌。", type: "error" });
      return;
    }

    setBusy(true);
    setUploadMsg({ text: "正在准备上传…" });
    const uploadedPaths: string[] = [];

    try {
      const { sha: manifestSha, manifest: latest } = await getRemoteManifest();
      const existingSet = new Set(latest[world][activeStyle] || []);

      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        setUploadMsg({ text: `正在上传第 ${i + 1} / ${queue.length} 张…` });
        const { base64, ext } = await prepareImage(item.file);
        const rawName =
          cleanName(item.title) || cleanName(item.file.name.replace(/\.[^.]+$/, "")) || `photo-${Date.now()}`;
        let filePath = `gallery/${world}/${activeStyle}/${rawName}.${ext}`;
        if (existingSet.has(filePath)) {
          filePath = `gallery/${world}/${activeStyle}/${rawName}-${Date.now().toString().slice(-4)}.${ext}`;
        }

        let fileSha: string | undefined;
        try {
          const exists = await ghFetch(`${GITHUB_API}/contents/${encodePath(filePath)}?ref=${BRANCH}`);
          fileSha = exists?.sha;
        } catch {}

        await ghFetch(`${GITHUB_API}/contents/${encodePath(filePath)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: `Add photo: ${world}/${activeStyle}/${rawName}.${ext}`,
            content: base64,
            branch: BRANCH,
            ...(fileSha ? { sha: fileSha } : {}),
          }),
        });
        uploadedPaths.push(filePath);
        existingSet.add(filePath);
      }

      setUploadMsg({ text: "正在更新相册目录…" });
      latest[world][activeStyle] = [
        ...uploadedPaths,
        ...(latest[world][activeStyle] || []).filter((p) => !uploadedPaths.includes(p)),
      ];
      await saveRemoteManifest(latest, manifestSha, `Update gallery (${world}/${activeStyle} +${uploadedPaths.length})`);

      setManifest(latest);
      clearQueue();
      setUploadMsg({
        text: `上传成功！共 ${uploadedPaths.length} 张已保存到「${world === "anime" ? "二次元" : "三次元"} · ${activeStyle}」，约 30～60 秒后公开相册即可看到。`,
        type: "ok",
      });
    } catch (err) {
      setUploadMsg({ text: `上传中断：${(err as Error).message}`, type: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async () => {
    if (!editing || !connected || !token || moving) return;
    const nextStyle = cleanStyle(editing.style) || "精选";
    const ext = (editing.path.split(".").pop() || "jpg").toLowerCase();
    const rawBase = cleanName(editing.title) || editing.path.split("/").pop()!.replace(/\.[^.]+$/, "");
    const nextPath = `gallery/${editing.world}/${nextStyle}/${rawBase}.${ext}`;

    if (nextPath === editing.path) {
      setEditing(null);
      return;
    }

    setMoving(true);
    try {
      // 1. 拉取原文件内容与 sha
      const oldMeta = await ghFetch(`${GITHUB_API}/contents/${encodePath(editing.path)}?ref=${BRANCH}`);
      let base64Content: string = (oldMeta.content || "").replace(/\s/g, "");
      if (!base64Content && oldMeta.download_url) {
        const blob = await fetch(oldMeta.download_url).then((r) => r.blob());
        base64Content = await blobToBase64(blob);
      }

      // 2. 写入新路径
      await ghFetch(`${GITHUB_API}/contents/${encodePath(nextPath)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Move photo: ${editing.path} -> ${nextPath}`,
          content: base64Content,
          branch: BRANCH,
        }),
      });

      // 3. 删除旧路径
      await ghFetch(`${GITHUB_API}/contents/${encodePath(editing.path)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Remove old path after move: ${editing.path}`,
          sha: oldMeta.sha,
          branch: BRANCH,
        }),
      });

      // 4. 同步更新 gallery-manifest.json
      const { sha: manifestSha, manifest: latest } = await getRemoteManifest();
      if (latest[editing.origWorld]?.[editing.origStyle]) {
        latest[editing.origWorld][editing.origStyle] = latest[editing.origWorld][
          editing.origStyle
        ].filter((p) => p !== editing.path);
        if (!latest[editing.origWorld][editing.origStyle].length) {
          delete latest[editing.origWorld][editing.origStyle];
        }
      }
      latest[editing.world][nextStyle] = [
        nextPath,
        ...(latest[editing.world][nextStyle] || []).filter((p) => p !== nextPath),
      ];
      await saveRemoteManifest(latest, manifestSha, `Move gallery photo -> ${editing.world}/${nextStyle}`);
      setManifest(latest);
      setEditing(null);
    } catch (err) {
      window.alert(`移动/重命名失败：${(err as Error).message}`);
    } finally {
      setMoving(false);
    }
  };

  const handleDelete = async (photoWorld: WorldKey, photoStyle: string, path: string) => {
    if (!connected || !token) return;
    if (!window.confirm(`确定要从相册删除这张照片吗？\n${path}`)) return;
    setDeletingPath(path);
    try {
      const info = await ghFetch(`${GITHUB_API}/contents/${encodePath(path)}?ref=${BRANCH}`);
      await ghFetch(`${GITHUB_API}/contents/${encodePath(path)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: `Delete photo: ${path}`, sha: info.sha, branch: BRANCH }),
      });
      const { sha: manifestSha, manifest: latest } = await getRemoteManifest();
      if (latest[photoWorld]?.[photoStyle]) {
        latest[photoWorld][photoStyle] = latest[photoWorld][photoStyle].filter((p) => p !== path);
        if (!latest[photoWorld][photoStyle].length) delete latest[photoWorld][photoStyle];
      }
      await saveRemoteManifest(latest, manifestSha, `Remove from gallery: ${path}`);
      setManifest(latest);
    } catch (err) {
      window.alert(`删除失败：${(err as Error).message}`);
    } finally {
      setDeletingPath(null);
    }
  };

  const existingPhotos = useMemo(() => flattenManifest(manifest, connected), [manifest, connected]);
  const existingLightbox = useMemo<LightboxItem[]>(
    () =>
      existingPhotos.map((p) => ({
        src: p.src,
        alt: p.title,
        caption: p.title,
        badge: `${p.worldLabel} · ${p.style}`,
      })),
    [existingPhotos]
  );

  return (
    <PageTransition>
      <section className="section-pad pt-12 sm:pt-16">
        <div className="page-shell max-w-5xl space-y-gap-lg">
          {/* 头部 */}
          <div>
            <p className="text-[11px] font-medium tracking-widest text-fg-muted uppercase">
              Direct Upload / Manage
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-fg sm:text-4xl">
              照片直传与风格管理
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-fg-secondary">
              在这里直接拖入照片、自由新建风格文件夹或删除已有作品，令牌仅保存在你当前浏览器。
            </p>
          </div>

          {/* 站主授权卡片 */}
          <Card>
            <CardContent>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-pill bg-surface-subtle text-fg-secondary">
                    {connected ? (
                      <CheckCircle2 className="h-4 w-4 text-accent" />
                    ) : (
                      <KeyRound className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-fg">站主授权</h2>
                    <p className={cn("mt-0.5 text-xs", connected ? "text-accent font-medium" : "text-fg-secondary")}>
                      {connected
                        ? `已连接站主仓库（${OWNER}/${REPO}）· 可直接上传与删除`
                        : "未连接：上传或删除前请先填入一次 GitHub 令牌（仅保存在当前浏览器）"}
                    </p>
                  </div>
                </div>
                {connected && (
                  <Button variant="secondary" size="sm" onClick={() => setShowTokenForm((v) => !v)}>
                    {showTokenForm ? "收起" : "更换 / 清除"}
                  </Button>
                )}
              </div>

              {showTokenForm && (
                <div className="mt-5 border-t border-line pt-5">
                  <ol className="mb-4 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-fg-secondary">
                    <li>
                      打开 GitHub 令牌页：
                      <a
                        href="https://github.com/settings/personal-access-tokens/new"
                        target="_blank"
                        rel="noreferrer"
                        className="ml-1 inline-flex items-center gap-1 font-medium text-accent underline underline-offset-2"
                      >
                        去创建令牌
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </li>
                    <li>
                      Repository access 选 <code className="rounded bg-surface-subtle px-1.5 py-0.5 text-fg">Only select repositories</code> → 选 <code className="rounded bg-surface-subtle px-1.5 py-0.5 text-fg">qiyu-homepage</code>。
                    </li>
                    <li>
                      Repository permissions 把 <code className="rounded bg-surface-subtle px-1.5 py-0.5 text-fg">Contents</code> 改成 <code className="rounded bg-surface-subtle px-1.5 py-0.5 text-fg">Read and write</code> → 点 Generate token 复制粘贴到下方。
                    </li>
                  </ol>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Input
                      type="password"
                      value={tokenDraft}
                      onChange={(e) => setTokenDraft(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && verifyToken(tokenDraft)}
                      placeholder="粘贴 github_pat_... 或 ghp_... 令牌"
                      className="flex-1 min-w-[240px]"
                    />
                    <Button onClick={() => verifyToken(tokenDraft)}>保存并验证</Button>
                    {connected && (
                      <Button
                        variant="danger"
                        onClick={() => {
                          localStorage.removeItem(TOKEN_KEY);
                          setToken("");
                          setConnected(false);
                          setTokenMsg({ text: "已清除本地令牌。" });
                        }}
                      >
                        清除令牌
                      </Button>
                    )}
                  </div>
                  {tokenMsg.text && (
                    <p className={cn("mt-2.5 text-xs", tokenMsg.isError ? "text-danger font-medium" : "text-fg-secondary")}>
                      {tokenMsg.text}
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 站内直传工作区 */}
          <Card>
            <CardContent className="space-y-6">
              <div>
                <h2 className="text-base font-semibold text-fg">① 选世界 → ② 选或新建风格 → ③ 拖入照片</h2>
              </div>

              {/* 世界切换 */}
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["anime", "二次元"],
                    ["real", "三次元"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setWorld(key);
                      setCustomStyle("");
                    }}
                    aria-pressed={world === key}
                    className={cn(
                      "cursor-pointer rounded-pill px-4 py-1.5 text-sm font-medium transition-all",
                      world === key
                        ? "bg-fg text-canvas shadow-soft"
                        : "border border-line bg-surface-subtle text-fg-secondary hover:text-fg"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* 风格选择 + 新建 */}
              <div className="space-y-3">
                <p className="text-xs text-fg-secondary">已有风格（点一下选中）：</p>
                <div className="flex flex-wrap gap-2">
                  {availableStyles.map((name) => {
                    const count = manifest[world]?.[name]?.length;
                    const active = !customStyle.trim() && chosenStyle === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => {
                          setChosenStyle(name);
                          setCustomStyle("");
                        }}
                        aria-pressed={active}
                        className={cn(
                          "cursor-pointer rounded-pill px-3.5 py-1.5 text-xs font-medium transition-colors",
                          active
                            ? "bg-accent text-accent-fg"
                            : "border border-line bg-surface text-fg-secondary hover:border-line-strong hover:text-fg"
                        )}
                      >
                        {count ? `${name} · ${count}张` : name}
                      </button>
                    );
                  })}
                </div>

                <div className="max-w-md pt-1">
                  <label htmlFor="new-style" className="mb-1.5 block text-xs text-fg-secondary">
                    或输入一个新风格名（上传时自动新建文件夹）：
                  </label>
                  <Input
                    id="new-style"
                    maxLength={20}
                    value={customStyle}
                    onChange={(e) => setCustomStyle(e.target.value)}
                    placeholder="例如：科幻、街拍、汉服、夜景"
                  />
                </div>

                <p className="text-xs text-fg-secondary">
                  目标位置：
                  <code className="ml-1 rounded bg-surface-subtle px-2 py-0.5 font-medium text-accent">
                    gallery/{world}/{activeStyle}/
                  </code>
                </p>
              </div>

              {/* 拖拽上传区 */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  addFiles(e.dataTransfer.files);
                }}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center transition-colors",
                  dragOver
                    ? "border-accent bg-accent-soft"
                    : "border-line-strong bg-surface-subtle/50 hover:border-accent/60 hover:bg-surface-subtle"
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={(e) => addFiles(e.target.files)}
                />
                <ImagePlus className="h-6 w-6 text-fg-muted" />
                <p className="text-sm font-medium text-fg">点击选择照片，或直接把照片拖到这里</p>
                <p className="text-xs text-fg-muted">
                  支持多张同时上传（JPG / PNG / WebP / GIF），超过 4MB 的大图自动温和压缩
                </p>
              </div>

              {/* 待上传列表 */}
              {queue.length > 0 && (
                <div className="space-y-2.5">
                  {queue.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-surface p-2.5 sm:flex-nowrap"
                    >
                      <img
                        src={item.url}
                        alt={item.file.name}
                        className="h-14 w-14 shrink-0 rounded-sm object-cover"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <Input
                          value={item.title}
                          onChange={(e) =>
                            setQueue((prev) =>
                              prev.map((q) => (q.id === item.id ? { ...q, title: e.target.value } : q))
                            )
                          }
                          placeholder="照片标题（选填，留空则显示风格名）"
                          className="h-8 text-xs"
                        />
                        <p className="truncate text-[11px] text-fg-muted">
                          {item.file.name} · {formatSize(item.file.size)}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeQueued(item.id)}
                        aria-label="移除"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {/* 上传按钮 */}
              <div className="flex flex-wrap items-center gap-3">
                <Button disabled={busy || !queue.length} onClick={handleUpload}>
                  <Upload className="h-4 w-4" />
                  {busy
                    ? "正在上传…"
                    : queue.length
                    ? `直接上传这 ${queue.length} 张照片`
                    : "请先选择照片"}
                </Button>
                {queue.length > 0 && !busy && (
                  <Button variant="secondary" onClick={clearQueue}>
                    清空列表
                  </Button>
                )}
              </div>

              {uploadMsg.text && (
                <p
                  className={cn(
                    "text-xs",
                    uploadMsg.type === "ok"
                      ? "font-medium text-accent"
                      : uploadMsg.type === "error"
                      ? "font-medium text-danger"
                      : "text-fg-secondary"
                  )}
                >
                  {uploadMsg.text}
                </p>
              )}
            </CardContent>
          </Card>

          {/* 已有照片管理 */}
          <Card>
            <CardContent>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-fg">已有照片（{existingPhotos.length}）</h2>
                  <p className="mt-0.5 text-xs text-fg-secondary">
                    点击照片可全屏预览；连接站主授权后可直接删除。
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => loadManifest(connected)}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  刷新列表
                </Button>
              </div>

              {existingPhotos.length === 0 ? (
                <div className="rounded-md border border-dashed border-line-strong p-10 text-center text-xs text-fg-muted">
                  相册里还没有照片，从上面拖几张开始吧。
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-gap-sm sm:grid-cols-2 md:grid-cols-3">
                  {existingPhotos.map((photo, idx) => (
                    <figure
                      key={photo.path}
                      className="overflow-hidden rounded-md border border-line bg-surface"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-surface-subtle">
                        <img
                          src={photo.src}
                          alt={photo.title}
                          loading="lazy"
                          onClick={(e) => open(existingLightbox, idx, e.currentTarget)}
                          className="h-full w-full cursor-zoom-in object-cover transition-transform duration-300 hover:scale-[1.03]"
                        />
                      </div>
                      <figcaption className="space-y-2.5 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <Badge variant="default" className="px-2 py-0.5 text-[10px]">
                              {photo.worldLabel} · {photo.style}
                            </Badge>
                            <div className="mt-1 truncate text-xs font-medium text-fg">{photo.title}</div>
                          </div>
                          {connected && (
                            <div className="flex shrink-0 items-center gap-1">
                              <Button
                                variant="secondary"
                                size="sm"
                                title="修改风格或标题"
                                onClick={() =>
                                  setEditing(
                                    editing?.path === photo.path
                                      ? null
                                      : {
                                          path: photo.path,
                                          world: photo.world,
                                          style: photo.style,
                                          title: photo.path.split("/").pop()!.replace(/\.[^.]+$/, ""),
                                          origWorld: photo.world,
                                          origStyle: photo.style,
                                        }
                                  )
                                }
                                className="h-7 px-2 text-[11px]"
                              >
                                <FolderInput className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                disabled={deletingPath === photo.path}
                                onClick={() => handleDelete(photo.world, photo.style, photo.path)}
                                className="h-7 px-2 text-[11px]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          )}
                        </div>

                        {editing?.path === photo.path && (
                          <div className="space-y-2 border-t border-line pt-2.5">
                            <div className="flex gap-1.5">
                              {(
                                [
                                  ["anime", "二次元"],
                                  ["real", "三次元"],
                                ] as const
                              ).map(([wKey, wLabel]) => (
                                <button
                                  key={wKey}
                                  type="button"
                                  onClick={() => setEditing({ ...editing, world: wKey })}
                                  className={cn(
                                    "flex-1 cursor-pointer rounded-pill py-1 text-[11px] font-medium transition-colors",
                                    editing.world === wKey
                                      ? "bg-fg text-canvas"
                                      : "bg-surface-subtle text-fg-secondary"
                                  )}
                                >
                                  {wLabel}
                                </button>
                              ))}
                            </div>
                            <Input
                              value={editing.style}
                              onChange={(e) => setEditing({ ...editing, style: e.target.value })}
                              placeholder="风格名（如 动漫、街拍）"
                              className="h-8 text-xs"
                            />
                            <Input
                              value={editing.title}
                              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                              placeholder="文件名 / 标题"
                              className="h-8 text-xs"
                            />
                            <div className="flex gap-1.5">
                              <Button
                                size="sm"
                                disabled={moving}
                                onClick={handleMove}
                                className="h-7 flex-1 text-[11px]"
                              >
                                <Check className="h-3 w-3" />
                                {moving ? "保存中…" : "保存移动"}
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={moving}
                                onClick={() => setEditing(null)}
                                className="h-7 px-2.5 text-[11px]"
                              >
                                取消
                              </Button>
                            </div>
                          </div>
                        )}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    </PageTransition>
  );
}
