import os
import sys
from http.server import BaseHTTPRequestHandler

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from homecue.vercel_handler import Base  # noqa: E402


class handler(Base, BaseHTTPRequestHandler):
    route = "/api/transcribe"
