#!/usr/bin/env python3
"""生成 sw.js：预缓存全部静态文件，版本号取文件内容哈希。每次改动后、部署前运行。

用法（在 shanhai/ 目录下）：python3 tools/gen_sw.py
"""
import hashlib
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
INCLUDE = ['index.html', 'manifest.json', 'css', 'js', 'assets']
EXT = {'.html', '.css', '.js', '.json', '.webmanifest', '.woff2', '.png', '.svg'}

files = []
for item in INCLUDE:
    p = ROOT / item
    if p.is_file():
        files.append(p)
    elif p.is_dir():
        files += sorted(f for f in p.rglob('*') if f.is_file() and f.suffix in EXT)
h = hashlib.sha256()
for f in files:
    h.update(f.relative_to(ROOT).as_posix().encode())
    h.update(f.read_bytes())
version = h.hexdigest()[:12]
urls = ['./'] + [f.relative_to(ROOT).as_posix() for f in files]

sw = f"""// 由 tools/gen_sw.py 生成，请勿手改
const VERSION = 'shanhai-{version}';
const FILES = {json.dumps(urls, ensure_ascii=False, indent=0)};

// 安装新版本时绕过浏览器的 HTTP 缓存，逐个向服务器要最新文件：
// nginx 默认不给过期时间，浏览器会自行估算，否则新版缓存里可能混进上一版的文件
self.addEventListener('install', (e) => {{
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, {{ cache: 'reload' }})))).then(() => self.skipWaiting()));
}});
self.addEventListener('activate', (e) => {{
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('shanhai-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
}});
self.addEventListener('fetch', (e) => {{
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, {{ ignoreSearch: true }}).then(
      (hit) =>
        hit ||
        fetch(req)
          .then((res) => {{
            if (res.ok) {{
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }}
            return res;
          }})
          .catch(() => caches.match('./index.html')),
    ),
  );
}});
"""
(ROOT / 'sw.js').write_text(sw, 'utf-8')
total = sum(f.stat().st_size for f in files)
print(f'sw.js：{len(urls)} 个文件，共 {total / 1024 / 1024:.2f} MB，版本 {version}')
