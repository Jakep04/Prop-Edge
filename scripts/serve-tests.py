"""Local static fixture server for the browser suite."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class TestServer(ThreadingHTTPServer):
    # Multiple browser contexts can each precache 20 shell files at startup.
    request_queue_size = 128


if __name__ == "__main__":
    with TestServer(("127.0.0.1", 8197), SimpleHTTPRequestHandler) as server:
        server.serve_forever()
