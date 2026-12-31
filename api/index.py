"""Backend for Task Flow: saves app data as JSON."""
import json
import os
from http.server import BaseHTTPRequestHandler
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Vercel's filesystem is read-only except /tmp (and /tmp is temporary).
DATA_PATH = (Path("/tmp") if os.environ.get("VERCEL") else ROOT / "data") / "task_manager.json"
MAX_BODY = 40 * 1024 * 1024


def save_data(payload):
    if not isinstance(payload, dict) or "tasks" not in payload:
        raise ValueError("Not a Task Flow data payload.")
    DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = DATA_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    tmp.replace(DATA_PATH)
    return {"ok": True}


def handle_post(request):
    """Shared by Vercel and run.py."""
    try:
        length = int(request.headers.get("Content-Length", "0"))
        if length > MAX_BODY:
            status, result = 413, {"ok": False, "error": "Data is too large."}
        else:
            payload = json.loads(request.rfile.read(length).decode("utf-8"))
            result = save_data(payload)
            status = 200
    except Exception as e:
        status, result = 500, {"ok": False, "error": str(e)}
    out = json.dumps(result).encode("utf-8")
    request.send_response(status)
    request.send_header("Content-Type", "application/json")
    request.send_header("Content-Length", str(len(out)))
    request.end_headers()
    request.wfile.write(out)


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        out = json.dumps({"ok": True}).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(out)

    def do_POST(self):
        handle_post(self)
