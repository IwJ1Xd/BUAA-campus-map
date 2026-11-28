"""北航新生地图 · 本地服务

用途：
  1. 静态服务（http://127.0.0.1:8787），让维护面板可以直接写回 campus-data-custom.js；
  2. 可选 AI 代理：读取环境变量里的 Key，前端只发问题和检索到的资料，Key 不进网页。

只绑定 127.0.0.1。手机联调时才用 --host 0.0.0.0，且仅在同一局域网临时使用。
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import re
import shutil
import sys
import urllib.error
import urllib.request
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARGET = ROOT / "campus-data-custom.js"
FAQ_TARGET = ROOT / "campus-faq.js"
PHOTOS_DIR = ROOT / "photos"
BACKUP_DIR = ROOT / "backups"
MAX_BODY = 10 * 1024 * 1024

SYSTEM_PROMPT = (
    "你是北航新生校园助手「航小导」。只能依据 <资料> 回答；资料不足就直说"
    "「这个我还没收录」，并建议去一站式服务大厅或问辅导员。"
    "不得编造网址、电话、时间、地点。用中文回答，先结论后步骤，最多 5 点，180 字以内。"
)


def stamp() -> str:
    return datetime.now().strftime("%Y%m%d-%H%M%S")


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stderr.write("[serve] " + fmt % args + "\n")

    def send_json(self, status: int, payload: dict):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json(self) -> dict:
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > MAX_BODY:
            raise ValueError("请求体为空或超过 10MB")
        raw = self.rfile.read(length)
        data = json.loads(raw.decode("utf-8"))
        if not isinstance(data, dict):
            raise ValueError("请求体必须是 JSON 对象")
        return data

    def do_GET(self):
        if self.path.split("?")[0] == "/api/health":
            self.send_json(200, {
                "ok": True,
                "canSave": True,
                "canChat": bool(os.environ.get("LLM_API_KEY")),
                "root": str(ROOT),
            })
            return
        super().do_GET()

    def do_POST(self):
        path = self.path.split("?")[0]
        if path == "/api/save":
            self.handle_save()
            return
        if path == "/api/save-faq":
            self.handle_save_faq()
            return
        if path == "/api/upload":
            self.handle_upload()
            return
        if path == "/api/chat":
            self.handle_chat()
            return
        self.send_json(404, {"error": "未知接口"})

    def handle_save(self):
        try:
            payload = self.read_json()
            places = payload.get("places")
            if not isinstance(places, dict):
                raise ValueError("缺少 places 对象")
            clean = {}
            for key, value in places.items():
                if key in ("__proto__", "constructor", "prototype"):
                    continue
                if not isinstance(value, dict):
                    raise ValueError("地点 " + str(key) + " 不是对象")
                clean[str(key)] = value
            payload["places"] = clean
            payload["updatedAt"] = datetime.now().isoformat(timespec="seconds")

            BACKUP_DIR.mkdir(exist_ok=True)
            if TARGET.exists():
                shutil.copy2(TARGET, BACKUP_DIR / ("campus-data-custom." + stamp() + ".js"))

            text = "globalThis.campusCustomData = " + json.dumps(payload, ensure_ascii=False, indent=2) + ";\n"
            temp = TARGET.with_suffix(".js.tmp")
            temp.write_text(text, encoding="utf-8")
            os.replace(temp, TARGET)
            self.send_json(200, {"ok": True, "count": len(clean), "updatedAt": payload["updatedAt"]})
        except Exception as error:  # noqa: BLE001 - 本地工具，直接返回错误信息
            self.send_json(400, {"error": str(error)})

    def handle_save_faq(self):
        try:
            payload = self.read_json()
            entries = payload.get("entries")
            if not isinstance(entries, list):
                raise ValueError("缺少 entries 数组")
            payload["version"] = int(payload.get("version") or 1)
            payload["updatedAt"] = datetime.now().strftime("%Y-%m-%d")

            BACKUP_DIR.mkdir(exist_ok=True)
            if FAQ_TARGET.exists():
                shutil.copy2(FAQ_TARGET, BACKUP_DIR / ("campus-faq." + stamp() + ".js"))

            text = "globalThis.campusFaqData = " + json.dumps(payload, ensure_ascii=False, indent=2) + ";\n"
            temp = FAQ_TARGET.with_suffix(".js.tmp")
            temp.write_text(text, encoding="utf-8")
            os.replace(temp, FAQ_TARGET)
            self.send_json(200, {"ok": True, "count": len(entries), "updatedAt": payload["updatedAt"]})
        except Exception as error:  # noqa: BLE001
            self.send_json(400, {"error": str(error)})

    def handle_upload(self):
        try:
            payload = self.read_json()
            data_url = str(payload.get("dataUrl") or "").strip()
            match = re.match(r"^data:image/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$", data_url, re.I)
            if not match:
                raise ValueError("无效的图片数据格式")
            ext = match.group(1).lower()
            if ext == "jpeg":
                ext = "jpg"
            raw = base64.b64decode(match.group(2))
            if len(raw) > 5 * 1024 * 1024:
                raise ValueError("图片超过 5MB 限制")
            stem = re.sub(r"[^a-zA-Z0-9_-]+", "-", str(payload.get("name") or "place")).strip("-")[:32] or "place"
            PHOTOS_DIR.mkdir(exist_ok=True)
            filename = f"{stem}-{stamp()}.{ext}"
            target = PHOTOS_DIR / filename
            target.write_bytes(raw)
            self.send_json(200, {"ok": True, "path": "photos/" + filename})
        except Exception as error:  # noqa: BLE001
            self.send_json(400, {"error": str(error)})

    def handle_chat(self):
        key = os.environ.get("LLM_API_KEY")
        if not key:
            self.send_json(503, {"error": "未配置 LLM_API_KEY，前端会使用离线知识库"})
            return
        try:
            data = self.read_json()
            question = str(data.get("question") or "").strip()
            context = data.get("context") or []
            if not question:
                raise ValueError("缺少 question")
            base_url = os.environ.get("LLM_BASE_URL", "https://api.deepseek.com").rstrip("/")
            model = os.environ.get("LLM_MODEL", "deepseek-chat")
            prompt = (
                SYSTEM_PROMPT
                + "\n\n<资料>\n"
                + json.dumps(context, ensure_ascii=False)
                + "\n</资料>\n\n问题："
                + question
            )
            body = json.dumps({
                "model": model,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.2,
                "max_tokens": 500,
            }).encode("utf-8")
            request = urllib.request.Request(
                base_url + "/chat/completions",
                data=body,
                headers={"Content-Type": "application/json", "Authorization": "Bearer " + key},
                method="POST",
            )
            with urllib.request.urlopen(request, timeout=20) as response:
                result = json.loads(response.read().decode("utf-8"))
            answer = result["choices"][0]["message"]["content"].strip()
            self.send_json(200, {"answer": answer})
        except urllib.error.HTTPError as error:
            self.send_json(502, {"error": "上游返回 " + str(error.code)})
        except Exception as error:  # noqa: BLE001
            self.send_json(502, {"error": str(error)})


def main() -> int:
    parser = argparse.ArgumentParser(description="北航新生地图本地服务")
    parser.add_argument("--host", default="127.0.0.1", help="默认只绑定本机；手机联调才用 0.0.0.0")
    parser.add_argument("--port", type=int, default=8787)
    args = parser.parse_args()

    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print("北航新生地图：http://" + args.host + ":" + str(args.port) + "/")
    print("编辑后点「直接发布」会写入 " + str(TARGET))
    print("AI 代理：" + ("已配置 Key" if os.environ.get("LLM_API_KEY") else "未配置 Key（离线知识库）"))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
