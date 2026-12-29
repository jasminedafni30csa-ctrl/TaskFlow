"""Run the Task Manager: python run.py"""
import threading
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 8000
handler = partial(SimpleHTTPRequestHandler, directory=str(Path(__file__).resolve().parent))

try:
    server = ThreadingHTTPServer(("127.0.0.1", PORT), handler)
except OSError:
    raise SystemExit(f"Port {PORT} is busy. Close the other program (or the other run.py) and try again.")

url = f"http://127.0.0.1:{PORT}/leader/index.html"
print(f"Task Manager is running at {url}\nPress Ctrl+C to stop.")
threading.Timer(0.5, webbrowser.open, [url]).start()
try:
    server.serve_forever()
except KeyboardInterrupt:
    print("\nStopped.")
