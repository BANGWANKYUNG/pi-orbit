import json
import mimetypes
import os
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse


mimetypes.add_type("application/manifest+json", ".webmanifest")

PI_API_BASE = os.environ.get("PI_API_BASE", "https://api.minepi.com")


class PiSandboxHandler(SimpleHTTPRequestHandler):
    """Pi Sandbox/Mainnet development server and payment callback proxy."""

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; frame-ancestors 'self' https://*.pinet.com https://*.minepi.com; "
            "script-src 'self' 'unsafe-inline' https://sdk.minepi.com; "
            "style-src 'self' 'unsafe-inline'; "
            "connect-src 'self' https://api.minepi.com https://socialchain.app",
        )
        super().end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        parsed = urlparse(self.path)
        parts = parsed.path.strip("/").split("/")
        if len(parts) != 4 or parts[:2] != ["api", "payments"] or parts[3] not in ("approve", "complete"):
            self.send_json(404, {"error": "Unknown API route"})
            return

        payment_id = parts[2]
        action = parts[3]
        api_key = os.environ.get("PI_API_KEY")
        if not api_key:
            self.send_json(503, {"error": "PI_API_KEY is not configured on the server"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            request_body = json.loads(self.rfile.read(length) or b"{}")
        except (ValueError, json.JSONDecodeError):
            self.send_json(400, {"error": "Invalid JSON"})
            return

        if action == "complete" and not request_body.get("txid"):
            self.send_json(400, {"error": "txid is required"})
            return

        url = PI_API_BASE.rstrip("/") + "/v2/payments/" + payment_id + "/" + action
        outbound_body = json.dumps(request_body).encode("utf-8") if action == "complete" else b"{}"
        request = urllib.request.Request(
            url,
            data=outbound_body,
            method="POST",
            headers={
                "Authorization": "Key " + api_key,
                "Content-Type": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                response_body = response.read()
                status = response.status
        except urllib.error.HTTPError as error:
            response_body = error.read()
            status = error.code
        except (urllib.error.URLError, TimeoutError) as error:
            self.send_json(502, {"error": "Pi API request failed: " + str(error)})
            return

        try:
            payload = json.loads(response_body or b"{}")
        except json.JSONDecodeError:
            payload = {"error": "Pi API returned non-JSON response"}
        if 200 <= status < 300:
            self.send_json(status, payload)
        else:
            self.send_json(status, {"error": payload.get("error") or payload})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "4173"))
    server = ThreadingHTTPServer(("0.0.0.0", port), PiSandboxHandler)
    print("Pi development server: http://0.0.0.0:" + str(port))
    server.serve_forever()
