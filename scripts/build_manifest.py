"""扫描 gallery/ 生成 gallery-manifest.json。

目录约定：gallery/<世界>/<风格>/<照片>
  世界：anime（二次元）或 real（三次元）
  风格：任意中文文件夹名，例如 科幻、街拍；新建文件夹 = 新增风格
  直接放在世界根目录下的照片归入「精选」。
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXT = {".avif", ".gif", ".jpeg", ".jpg", ".png", ".webp"}
manifest = {}

for world in ("anime", "real"):
    folder = ROOT / "gallery" / world
    styles = {}
    if folder.exists():
        for path in sorted(folder.rglob("*")):
            if not path.is_file() or path.suffix.lower() not in EXT:
                continue
            rel = path.relative_to(folder)
            style = rel.parts[0] if len(rel.parts) > 1 else "精选"
            styles.setdefault(style, []).append(path.relative_to(ROOT).as_posix())
    manifest[world] = {k: sorted(v, reverse=True) for k, v in styles.items()}

(ROOT / "gallery-manifest.json").write_text(
    json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
print(json.dumps(manifest, ensure_ascii=False, indent=2))
