"""数据自检：合并官方数据、自定义覆盖层和 FAQ，检查引用、坐标、链接与来源。

用法：python tools/verify-data.py
退出码 0 = 通过（可能有警告），1 = 有错误。
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "campus-data.js"
CUSTOM = ROOT / "campus-data-custom.js"
FAQ = ROOT / "campus-faq.js"
CONFIG = ROOT / "campus-ai-config.js"

errors: list[str] = []
warnings: list[str] = []


def load_js(path: Path):
    text = path.read_text(encoding="utf-8-sig")
    if "=" not in text:
        raise ValueError(path.name + " 里没有赋值语句")
    payload = text.split("=", 1)[1].strip().removesuffix(";")
    return json.loads(payload)


def is_http_url(value: str) -> bool:
    return isinstance(value, str) and (value.startswith("http://") or value.startswith("https://"))


def check_place(place_id: str, place: dict, width: int, height: int, categories: dict, merged: dict):
    name = str(place.get("name") or "").strip()
    if not name:
        errors.append("地点 " + place_id + " 缺少 name")
    kind = place.get("kind")
    if kind not in categories:
        errors.append("地点 " + place_id + " 的 kind「" + str(kind) + "」不在 categories 里")
    parent = place.get("parent")
    if parent:
        if parent == place_id:
            errors.append("地点 " + place_id + " 不能以自己为 parent")
        if parent not in merged:
            errors.append("地点 " + place_id + " 的 parent「" + str(parent) + "」不存在")
    x, y = place.get("x"), place.get("y")
    for label, value, limit in (("x", x, width), ("y", y, height)):
        if value is None:
            continue
        if not isinstance(value, (int, float)):
            errors.append("地点 " + place_id + " 的 " + label + " 不是数字")
        elif value < 0 or value > limit:
            errors.append("地点 " + place_id + " 的 " + label + " 超出 0–" + str(limit))
    if x is None and y is not None or x is not None and y is None:
        errors.append("地点 " + place_id + " 只有 x/y 其中一个")
    if not parent and (x is None or y is None):
        warnings.append("地点 " + place_id + " 还没定位（会进入待定位）")
    min_zoom = place.get("minZoom")
    if min_zoom is not None:
        if not isinstance(min_zoom, (int, float)) or isinstance(min_zoom, bool):
            errors.append("地点 " + place_id + " 的 minZoom 不是数字")
        elif min_zoom < 1 or min_zoom > 5:
            errors.append("地点 " + place_id + " 的 minZoom 超出 1–5")

    for facility in place.get("facilities") or []:
        if not str(facility.get("name") or "").strip():
            errors.append("地点 " + place_id + " 的设施缺少 name")
        url = facility.get("url")
        if url and not is_http_url(url):
            errors.append("地点 " + place_id + " 的设施链接不是 http/https：" + str(url))
        place_ref = facility.get("placeId")
        if place_ref and place_ref not in merged:
            errors.append("地点 " + place_id + " 的设施关联地点「" + str(place_ref) + "」不存在")
    for action in place.get("actions") or []:
        if not str(action.get("label") or "").strip():
            errors.append("地点 " + place_id + " 的按钮缺少 label")
        url = action.get("url")
        if url and not is_http_url(url):
            errors.append("地点 " + place_id + " 的按钮链接不是 http/https：" + str(url))

    image_url = place.get("image")
    if image_url is not None and not isinstance(image_url, str):
        errors.append("地点 " + place_id + " 的 image 必须是字符串")
    confidence = place.get("confidence")
    if confidence and confidence not in ("verified", "estimated", "needs-check"):
        errors.append("地点 " + place_id + " 的 confidence 不合法：" + str(confidence))
    if place.get("_custom"):
        if not place.get("source"):
            warnings.append("自定义地点 " + place_id + " 没有 source")
        if not place.get("verifiedAt"):
            warnings.append("自定义地点 " + place_id + " 没有 verifiedAt")


def main() -> int:
    try:
        base = load_js(DATA)
        custom = load_js(CUSTOM) if CUSTOM.exists() else {"places": {}}
        faq = load_js(FAQ) if FAQ.exists() else {"entries": []}
    except Exception as error:  # noqa: BLE001
        print("数据文件解析失败：" + str(error))
        return 1

    width = int(base.get("width") or 0)
    height = int(base.get("height") or 0)
    categories = base.get("categories") or {}
    links = base.get("links") or {}
    base_places = {str(place["id"]): place for place in base.get("places") or []}

    merged: dict[str, dict] = {}
    for place_id, place in base_places.items():
        merged[place_id] = {**place, "id": place_id}

    custom_places = custom.get("places") or {}
    if not isinstance(custom_places, dict):
        errors.append("campus-data-custom.js 的 places 必须是对象")
        custom_places = {}
    for place_id, patch in custom_places.items():
        place_id = str(place_id)
        if not isinstance(patch, dict):
            errors.append("覆盖层 " + place_id + " 不是对象")
            continue
        current = merged.get(place_id, {})
        if patch.get("hidden"):
            if place_id in merged:
                merged[place_id] = {**current, "hidden": True}
            elif any(key not in ("id", "hidden") for key in patch):
                merged[place_id] = {**patch, "id": place_id, "hidden": True, "_custom": True}
            continue
        merged[place_id] = {**current, **patch, "id": place_id}
        if place_id not in base_places:
            merged[place_id]["_custom"] = True

    for place_id, place in merged.items():
        check_place(place_id, place, width, height, categories, merged)

    for key, link in links.items():
        url = link.get("url")
        if url and not is_http_url(url):
            errors.append("links." + key + " 的 url 不是 http/https：" + str(url))
        if not url and not link.get("path"):
            errors.append("links." + key + " 既没有 url 也没有 path")

    seen_faq: set[str] = set()
    for entry in faq.get("entries") or []:
        entry_id = str(entry.get("id") or "")
        if not entry_id:
            errors.append("FAQ 条目缺少 id")
            continue
        if entry_id in seen_faq:
            errors.append("FAQ id 重复：" + entry_id)
        seen_faq.add(entry_id)
        if not str(entry.get("title") or "").strip():
            errors.append("FAQ " + entry_id + " 缺少 title")
        if not str(entry.get("answer") or "").strip():
            errors.append("FAQ " + entry_id + " 缺少 answer")
        if not entry.get("steps"):
            warnings.append("FAQ " + entry_id + " 没有 steps")
        for link_key in entry.get("links") or []:
            if link_key not in links:
                errors.append("FAQ " + entry_id + " 引用了不存在的链接：" + str(link_key))
        for place_id in entry.get("places") or []:
            if place_id not in merged:
                errors.append("FAQ " + entry_id + " 引用了不存在的地点：" + str(place_id))
        if not entry.get("source"):
            warnings.append("FAQ " + entry_id + " 没有 source")
        if not entry.get("verifiedAt"):
            warnings.append("FAQ " + entry_id + " 没有 verifiedAt")

    if CONFIG.exists():
        try:
            config = load_js(CONFIG)
            if config.get("mode") not in ("local", "llm", "auto"):
                warnings.append("campus-ai-config.js 的 mode 建议为 local / llm / auto")
        except Exception as error:  # noqa: BLE001
            warnings.append("campus-ai-config.js 解析失败：" + str(error))

    print("官方地点：" + str(len(base_places)) + "，自定义/覆盖：" + str(len(custom_places)) + "，合并后：" + str(len(merged)))
    print("分类：" + str(len(categories)) + "，链接：" + str(len(links)) + "，FAQ：" + str(len(seen_faq)))
    print("警告：" + str(len(warnings)))
    for warning in warnings:
        print("  [warn] " + warning)
    print("错误：" + str(len(errors)))
    for error in errors:
        print("  [error] " + error)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
