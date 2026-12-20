import json
import os
import sys
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BASE_URL = "https://api.crossandsell.com/v1"
BAG_ID = "example-linen-bag"
POUCH_ID = "example-canvas-pouch"


def request(api_key, method, path, payload=None):
    req = Request(BASE_URL + path, method=method, headers={"Accept": "application/json"})
    req.add_unredirected_header("Authorization", f"Bearer {api_key}")
    if payload is not None:
        req.add_header("Content-Type", "application/json")
        req.data = json.dumps(payload).encode("utf-8")

    try:
        with urlopen(req, timeout=15) as response:
            return json.load(response)
    except HTTPError as exc:
        with exc:
            try:
                body = json.load(exc)
                error = body.get("error", {}) if isinstance(body, dict) else {}
                if not isinstance(error, dict):
                    error = {}
            except ValueError:
                error = {}
        code = str(error.get("code") or "unknown_error").replace(api_key, "[redacted]")
        message = str(error.get("message") or "Request failed.").replace(api_key, "[redacted]")
        raise RuntimeError(f"HTTP {exc.code} {code}: {message}") from None
    except (URLError, OSError):
        raise RuntimeError(f"Could not complete {method} {path}.") from None


def main():
    api_key = os.getenv("CROSSANDSELL_API_KEY", "").strip()
    if not api_key:
        sys.exit("Set CROSSANDSELL_API_KEY to a key from a test-mode store.")

    try:
        store = request(api_key, "GET", "/store")["data"]
        print(f"Store: {store.get('storeName') or '(unnamed)'}")
        if store.get("mode") != "test":
            sys.exit("This example requires a test-mode store.")
        domain = store.get("domain")
        if not domain:
            sys.exit("Set a store domain in the dashboard first.")

        products = request(api_key, "PUT", "/products", {"products": [
            {"id": BAG_ID, "title": "Linen bag", "url": f"https://{domain}/products/{BAG_ID}", "price": 450, "currency": "TRY"},
            {"id": POUCH_ID, "title": "Canvas pouch", "url": f"https://{domain}/products/{POUCH_ID}", "price": 250, "currency": "TRY"},
        ]})["data"]
        print(f"Products upserted: {products['upserted']}")

        selection = request(api_key, "PUT", "/products/selection", {
            "selected_ids": [BAG_ID, POUCH_ID],
            "offer_ids": [BAG_ID],
        })["data"]
        print(f"Products selected: {selection['selected']} (offers enabled: {selection['offers']})")

        query = urlencode({"product_id": BAG_ID, "visitor": "example-visitor"})
        offers = request(api_key, "GET", f"/offers?{query}")["data"]
        print(f"Offers found: {len(offers)}")

        order = request(api_key, "POST", "/orders", {
            "id": "example-order-1",
            "createdAt": datetime.now(timezone.utc).isoformat(),
            "currency": "TRY",
            "lines": [{"productId": BAG_ID, "quantity": 1, "unitPrice": 450}],
        })["data"]
        print(f"Order accepted (attributed: {order['attributed']})")
    except RuntimeError as exc:
        sys.exit(str(exc))
    except (AttributeError, KeyError, TypeError, ValueError):
        sys.exit("Unexpected response from the Cross&Sell Store API.")


if __name__ == "__main__":
    main()
