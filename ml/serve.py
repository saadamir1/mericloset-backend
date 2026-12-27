"""Local ML sidecar for MeriCloset. Default port 3010."""
from __future__ import annotations

import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from engine import ART, MlEngine, load_json

HOST = os.environ.get("ML_HOST", "127.0.0.1")
PORT = int(os.environ.get("ML_PORT", "3010"))
ENGINE = MlEngine()


def catalog_fallback():
    path = Path(__file__).resolve().parent / "catalog.json"
    return load_json(path)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        print("[ml]", fmt % args)

    def _send(self, code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read(self):
        n = int(self.headers.get("Content-Length") or 0)
        if not n:
            return {}
        return json.loads(self.rfile.read(n).decode("utf-8"))

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/health":
            self._send(200, {
                "ok": ENGINE.ready and bool(ENGINE.index.products),
                "products": len(ENGINE.index.products),
                "ranker": ENGINE.ranker is not None,
                "models": [
                    "BAAI/bge-base-en-v1.5",
                    "naver/splade-cocondenser-ensembledistil",
                    "hasyarshad/roman-urdu-translator",
                    "sentence-transformers/all-MiniLM-L6-v2",
                    "sklearn.GradientBoostingClassifier",
                ],
            })
            return
        if path == "/metrics":
            search = ART / "search-eval.json"
            ranker = ART / "ranker-eval.json"
            self._send(200, {
                "search": json.loads(search.read_text(encoding="utf-8")) if search.exists() else None,
                "ranker": json.loads(ranker.read_text(encoding="utf-8")) if ranker.exists() else None,
            })
            return
        self._send(404, {"message": "not found"})

    def do_POST(self):
        path = urlparse(self.path).path
        try:
            body = self._read()
            if path == "/index":
                products = body.get("products") or catalog_fallback()
                incoming = [str(p.get("id") or p.get("_id")) for p in products]
                current = [str(p.get("id") or p.get("_id")) for p in ENGINE.index.products]
                if incoming and incoming == current and ENGINE.index.search_embeddings is not None:
                    self._send(200, {"ok": True, "products": len(ENGINE.index.products), "cached": True})
                    return
                ENGINE.set_catalog(products)
                self._send(200, {"ok": True, "products": len(ENGINE.index.products)})
                return
            if not ENGINE.index.products:
                ENGINE.set_catalog(catalog_fallback())
            if path == "/search":
                self._send(200, ENGINE.search(body.get("query") or "", int(body.get("limit") or 12), body.get("profile")))
                return
            if path == "/similar":
                self._send(200, ENGINE.similar(str(body.get("product_id") or ""), int(body.get("limit") or 8)))
                return
            if path == "/rank":
                self._send(200, ENGINE.rank_user(
                    body.get("history") or [],
                    body.get("profile") or {},
                    body.get("interactions") or [],
                    body.get("exclude") or [],
                    int(body.get("limit") or 12),
                ))
                return
            if path == "/outfit":
                self._send(200, ENGINE.outfit(
                    body.get("occasion") or "casual",
                    body.get("seed_id"),
                    body.get("profile"),
                    int(body.get("limit") or 4),
                ))
                return
            self._send(404, {"message": "not found"})
        except Exception as exc:
            self._send(500, {"message": str(exc)})


def main():
    os.environ.setdefault("HF_HOME", r"D:\MYAPPS\caches\huggingface")
    os.environ.setdefault("HUGGINGFACE_HUB_CACHE", r"D:\MYAPPS\caches\huggingface\hub")
    os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
    print("Loading BGE-base + SPLADE search, MiniLM For You, trained ranker on CPU...")
    print("Roman Urdu translator loads on the first Roman Ask query.")
    ENGINE.load_models()
    ENGINE.set_catalog(catalog_fallback())
    httpd = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"MeriCloset ML on http://{HOST}:{PORT} ({len(ENGINE.index.products)} products)")
    httpd.serve_forever()


if __name__ == "__main__":
    main()
