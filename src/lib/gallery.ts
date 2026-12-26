export type WorldKey = "anime" | "real";
export type GalleryManifest = Record<WorldKey, Record<string, string[]>>;

export interface GalleryPhoto {
  world: WorldKey;
  worldLabel: string;
  style: string;
  path: string;
  src: string;
  title: string;
}

export const OWNER = "lihao134494-gif";
export const REPO = "qiyu-homepage";
export const BRANCH = "main";
export const GITHUB_API = `https://api.github.com/repos/${OWNER}/${REPO}`;
export const TOKEN_KEY = "qiyu_gh_token";

export const DEFAULT_STYLES: Record<WorldKey, string[]> = {
  anime: ["动漫", "科幻", "玄幻", "数字后期", "漫展摄影"],
  real: ["真人摄影", "街拍", "棚拍", "个人约拍"],
};

const IMAGE_PATTERN = /\.(avif|gif|jpe?g|png|webp)$/i;
const CAMERA_NAME = /^(dsc|img|dscf|p|_mg|mvimg)[\s_-]?\d+$/i;

export function formatPhotoTitle(filename: string, style: string): string {
  const base = filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  if (!base || CAMERA_NAME.test(base.replace(/\s/g, ""))) return style;
  return base;
}

export function isCameraFilename(base: string): boolean {
  return CAMERA_NAME.test(base.replace(/[\s_-]/g, ""));
}

export function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

export function normalizeManifest(raw: unknown): GalleryManifest {
  const out: GalleryManifest = { anime: {}, real: {} };
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  for (const world of ["anime", "real"] as const) {
    const entry = obj[world];
    if (Array.isArray(entry)) {
      const valid = entry.filter((p): p is string => typeof p === "string" && IMAGE_PATTERN.test(p));
      if (valid.length) out[world]["精选"] = valid;
    } else if (entry && typeof entry === "object") {
      for (const [style, list] of Object.entries(entry as Record<string, unknown>)) {
        if (!Array.isArray(list)) continue;
        const valid = list.filter((p): p is string => typeof p === "string" && IMAGE_PATTERN.test(p));
        if (valid.length) out[world][style] = valid;
      }
    }
  }
  return out;
}

export function flattenManifest(manifest: GalleryManifest, useRawGithub = false): GalleryPhoto[] {
  const items: GalleryPhoto[] = [];
  const meta: Array<[WorldKey, string]> = [
    ["anime", "二次元"],
    ["real", "三次元"],
  ];
  for (const [world, worldLabel] of meta) {
    for (const [style, paths] of Object.entries(manifest[world] || {})) {
      for (const path of paths) {
        const filename = path.split("/").pop() || path;
        items.push({
          world,
          worldLabel,
          style,
          path,
          src: useRawGithub
            ? `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${encodePath(path)}`
            : encodeURI(`./${path}`),
          title: formatPhotoTitle(filename, style),
        });
      }
    }
  }
  return items;
}

export const FEATURED_WORKS: GalleryPhoto[] = [
  {
    world: "anime",
    worldLabel: "二次元",
    style: "精选",
    path: "assets/asuka.jpg",
    src: "./assets/asuka.jpg",
    title: "明日香 Cosplay",
  },
  {
    world: "anime",
    worldLabel: "二次元",
    style: "概念",
    path: "assets/hero-anime-homepage.png",
    src: "./assets/hero-anime-homepage.png",
    title: "山坡工作室",
  },
];

const SEARCH_ALIASES: Record<string, string[]> = {
  "泳池夏日": ["喜多川泳池私设", "泳池"],
  "泳池外景": ["喜多川泳池私设", "私设"],
};

export function matchesSearch(photo: GalleryPhoto, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const hay = `${photo.title} ${photo.style} ${photo.worldLabel} ${photo.path}`.toLowerCase();
  if (hay.includes(q)) return true;
  const aliases = SEARCH_ALIASES[q];
  if (aliases && aliases.some((a) => hay.includes(a.toLowerCase()))) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1 && tokens.every((t) => hay.includes(t))) return true;
  const core = q.replace(/(角色|摄影|照片|作品|风格|人像|夏日)$/g, "").trim();
  if (core.length >= 2 && hay.includes(core)) return true;
  return false;
}

export async function fetchManifest(): Promise<GalleryManifest> {
  const res = await fetch(`./gallery-manifest.json?v=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Manifest HTTP ${res.status}`);
  return normalizeManifest(await res.json());
}
