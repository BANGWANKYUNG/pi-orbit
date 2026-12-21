from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class PiSandboxHandler(SimpleHTTPRequestHandler):
    """Pi Sandbox iframe에서 앱을 로드하기 위한 개발 서버 설정."""

    def end_headers(self):
        # X-Frame-Options를 보내면 Pi Sandbox를 차단할 수 있으므로 사용하지 않는다.
        self.send_header("Cache-Control", "no-store")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; frame-ancestors 'self' https://*.pinet.com https://*.minepi.com; "
            "script-src 'self' https://sdk.minepi.com; "
            "style-src 'self'; "
            "connect-src 'self' https://socialchain.app",
        )
        super().end_headers()


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 4173), PiSandboxHandler)
    print("Pi Sandbox development server: http://localhost:4173")
    server.serve_forever()
