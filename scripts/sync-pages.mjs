import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");

// 1. 将 dist/dev.html 同步为根目录 index.html（供 GitHub Pages 直接加载）
fs.copyFileSync(path.join(dist, "dev.html"), path.join(root, "index.html"));

// 2. 将 dist/app 同步为根目录 app/
const targetApp = path.join(root, "app");
fs.rmSync(targetApp, { recursive: true, force: true });
fs.cpSync(path.join(dist, "app"), targetApp, { recursive: true });

console.log("Synced dist -> index.html & app/");
