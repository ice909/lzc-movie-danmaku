#!/usr/bin/env python3
"""Packs the plugin into danmaku-<version>.zip (plugin.json at the archive root)."""
import json, os, zipfile

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
manifest = json.load(open(os.path.join(root, "plugin.json"), encoding="utf-8"))
files = ["plugin.json"]
for base in ("dist",):
    for d, _, names in os.walk(os.path.join(root, base)):
        for n in sorted(names):
            files.append(os.path.relpath(os.path.join(d, n), root))

backend_rel = manifest["runtime"]["backend"]
if backend_rel not in files:
    raise SystemExit(f"missing {backend_rel}: run `npm run build` first")

out = os.path.join(root, f'{manifest["id"]}-{manifest["version"]}.zip')
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for rel in files:
        z.write(os.path.join(root, rel), rel)
print(out, f"({os.path.getsize(out)} bytes, {len(files)} files)")
