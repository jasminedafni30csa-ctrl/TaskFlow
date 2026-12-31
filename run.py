"""Run Task Flow locally: python run.py"""
import posixpath
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from api.index import DATA_PATH, handle_post

PORT = 8000
ROOT = Path(__file__).resolve().parent
PUBLIC = ("leader", "follower", "shared")  # never serve config, data or .git


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_head(self):
        path = posixpath.normpath(unquote(urlsplit(self.path).path))
        if path == "/":
            self.send_response(302)
            self.send_header("Location", "/leader/index.html")
            self.end_headers()
            return None
        if path.split("/")[1] not in PUBLIC or "\\" in path:
            self.send_error(404)
            return None
        return super().send_head()

    def do_POST(self):
        if self.path in ("/api/sync-data",):
            handle_post(self)
        else:
            self.send_error(404, "Endpoint not found")


if __name__ == "__main__":
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), AppHandler)
    except OSError:
        raise SystemExit(f"Port {PORT} is busy. Close the other program and try again.")
    url = f"http://127.0.0.1:{PORT}/leader/index.html"
    print(f"Task Flow is running:\n  Leader:   {url}\n  Follower: http://127.0.0.1:{PORT}/follower/index.html\n  Data:     {DATA_PATH}\nPress Ctrl+C to stop.")
    threading.Timer(0.5, webbrowser.open, [url]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
