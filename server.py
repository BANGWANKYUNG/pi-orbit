import mimetypes
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


mimetypes.add_type("application/manifest+json", ".webmanifest")


class OrbitHopperHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; "
            "frame-ancestors 'self' https://*.pinet.com https://*.minepi.com; "
            "script-src 'self' 'unsafe-inline' https://sdk.minepi.com; "
            "style-src 'self' 'unsafe-inline'; "
            "connect-src 'self' https://api.minepi.com https://socialchain.app",
        )
        super().end_headers()


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 4173), OrbitHopperHandler)
    print("Orbit Hopper Pi development server: http://127.0.0.1:4173")
    server.serve_forever()
