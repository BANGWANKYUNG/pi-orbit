import json
import os
import urllib.error
import urllib.request
from urllib.parse import urlparse


PI_API_BASE = os.environ.get("PI_API_BASE", "https://api.minepi.com").rstrip("/")


def response(status, payload):
    return {
        "statusCode": status,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
        },
        "body": json.dumps(payload),
    }


def handler(event, context):
    if event.get("httpMethod") == "OPTIONS":
        return {
            "statusCode": 204,
            "headers": {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type",
                "Access-Control-Allow-Methods": "POST,OPTIONS",
            },
            "body": "",
        }

    path = urlparse(event.get("rawUrl") or event.get("path", "")).path.strip("/")
    parts = path.split("/")
    if "payments" not in parts:
        return response(404, {"error": "Unknown API route"})
    payment_index = parts.index("payments")
    if len(parts) < payment_index + 3:
        return response(404, {"error": "Unknown API route"})
    payment_id = parts[payment_index + 1]
    action = parts[payment_index + 2]
    if action not in ("approve", "complete"):
        return response(404, {"error": "Unknown API route"})

    api_key = os.environ.get("PI_API_KEY")
    if not api_key:
        return response(503, {"error": "PI_API_KEY is not configured"})

    try:
        body = json.loads(event.get("body") or "{}")
    except json.JSONDecodeError:
        return response(400, {"error": "Invalid JSON"})

    if action == "complete" and not body.get("txid"):
        return response(400, {"error": "txid is required"})

    url = PI_API_BASE + "/v2/payments/" + payment_id + "/" + action
    outbound = json.dumps(body).encode("utf-8") if action == "complete" else b"{}"
    request = urllib.request.Request(
        url,
        data=outbound,
        method="POST",
        headers={
            "Authorization": "Key " + api_key,
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as pi_response:
            status = pi_response.status
            payload = json.loads(pi_response.read() or b"{}")
    except urllib.error.HTTPError as error:
        status = error.code
        try:
            payload = json.loads(error.read() or b"{}")
        except json.JSONDecodeError:
            payload = {"error": "Pi API returned non-JSON response"}
    except (urllib.error.URLError, TimeoutError) as error:
        return response(502, {"error": "Pi API request failed: " + str(error)})

    if 200 <= status < 300:
        return response(status, payload)
    return response(status, {"error": payload.get("error") or payload})
