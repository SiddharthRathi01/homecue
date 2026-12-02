"""Builds a Vercel function for one API route, so nothing depends on how the platform rewrites URLs."""
import json
from http.server import BaseHTTPRequestHandler

from . import api


def make(route):
    class handler(BaseHTTPRequestHandler):   # Vercel looks for a class named `handler`
        def _send(self, status, payload):
            data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def _ip(self):
            fwd = self.headers.get("x-forwarded-for") or self.headers.get("x-real-ip") or self.client_address[0]
            return fwd.split(",")[0].strip()

        def do_GET(self):
            self._send(*api.handle("GET", route, None, self._ip()))

        def do_POST(self):
            try:
                n = int(self.headers.get("content-length") or 0)
            except ValueError:
                n = 0
            if n > api.max_body(route):
                return self._send(413, {"error": "That message is too long."})
            try:
                body = json.loads(self.rfile.read(n) or b"{}")
            except json.JSONDecodeError:
                return self._send(400, {"error": "Bad request."})
            self._send(*api.handle("POST", route, body, self._ip()))

        def log_message(self, *args):   # keep logs free of message content
            pass
    return handler
