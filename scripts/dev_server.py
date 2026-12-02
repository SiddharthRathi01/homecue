"""Local test server: python scripts/dev_server.py  ->  http://localhost:8010  (serves /public and the same API as the live site)."""
import json
import mimetypes
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from homecue import api  # noqa: E402

PUBLIC = ROOT / "public"


class H(BaseHTTPRequestHandler):
    def _json(self, status, payload):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        p = self.path.split("?")[0]
        if p.startswith("/api/"):
            return self._json(*api.handle("GET", p, None))
        if p == "/__frame":   # test-only: show the app inside a phone-sized frame (width = ?w=390)
            from urllib.parse import parse_qs, urlparse
            q = parse_qs(urlparse(self.path).query); w = int(q.get("w", ["390"])[0]); h = int(q.get("h", ["844"])[0])
            src = "/?" + (urlparse(self.path).query.split("&src=")[-1] if "&src=" in self.path else "")
            html = f"<!doctype html><body style='margin:0;background:#ddd'><iframe src='{src}' style='border:0;width:{w}px;height:{h}px;background:#fff'></iframe></body>".encode()
            self.send_response(200); self.send_header("Content-Type", "text/html"); self.send_header("Content-Length", str(len(html))); self.end_headers(); self.wfile.write(html); return
        f = PUBLIC / ("index.html" if p in ("/", "") else p.lstrip("/"))
        if not f.resolve().is_relative_to(PUBLIC.resolve()) or not f.is_file():
            self.send_response(404); self.end_headers(); return
        data = f.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", (mimetypes.guess_type(f.name)[0] or "application/octet-stream") + "; charset=utf-8" if f.suffix in (".html", ".css", ".js") else (mimetypes.guess_type(f.name)[0] or "application/octet-stream"))
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        n = int(self.headers.get("content-length") or 0)
        try:
            body = json.loads(self.rfile.read(n) or b"{}")
        except json.JSONDecodeError:
            return self._json(400, {"error": "Bad request."})
        self._json(*api.handle("POST", self.path, body))

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8010
    print(f"HomeCue dev server on http://localhost:{port}")
    ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()
