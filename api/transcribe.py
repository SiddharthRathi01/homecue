import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from homecue.vercel_handler import make  # noqa: E402

handler = make("/api/transcribe")
