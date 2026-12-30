"""Run the Task Manager locally: python run.py"""
import json
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from api.index import sync_excel, DRIVE_FOLDER_URL

PORT = 8000
ROOT = Path(__file__).resolve().parent


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_POST(self):
        if self.path == "/api/sync-excel":
            try:
                length = int(self.headers.get("Content-Length", "0"))
                payload = json.loads(self.rfile.read(length).decode("utf-8"))
                saved = sync_excel(payload)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"ok": True, "saved": saved, "drive_folder": DRIVE_FOLDER_URL}).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"ok": False, "error": str(e)}).encode("utf-8"))
        else:
            self.send_error(404, "Endpoint not found")


try:
    server = ThreadingHTTPServer(("127.0.0.1", PORT), AppHandler)
except OSError:
    raise SystemExit(f"Port {PORT} is busy. Close the other program and try again.")

url = f"http://127.0.0.1:{PORT}/leader/index.html"
print(f"Task Manager is running at:\n  Leader:   {url}\n  Follower: http://127.0.0.1:{PORT}/follower/index.html\n  Excel DB: {ROOT / 'data' / 'task_manager.xlsx'}\n  Drive:    {DRIVE_FOLDER_URL}\nPress Ctrl+C to stop.")
threading.Timer(0.5, webbrowser.open, [url]).start()
try:
    server.serve_forever()
except KeyboardInterrupt:
    print("\nStopped.")
