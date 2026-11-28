"""页面接线自检：HTML 里的 id、脚本、图片、图标是否和 JS 引用对得上。"""

from __future__ import annotations

import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class PageCollector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.ids: set[str] = set()
        self.panels: set[str] = set()
        self.tabs: set[str] = set()
        self.scripts: list[str] = []
        self.assets: list[str] = []
        self.symbols: set[str] = set()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr_map = {k: v for k, v in attrs if v is not None}
        if "id" in attr_map:
            self.ids.add(attr_map["id"])
        if "data-panel" in attr_map:
            self.panels.add(attr_map["data-panel"])
        if "data-tab" in attr_map:
            self.tabs.add(attr_map["data-tab"])
        if tag == "script" and "src" in attr_map:
            self.scripts.append(attr_map["src"])
        if tag == "link" and "href" in attr_map:
            self.assets.append(attr_map["href"])
        if tag == "img" and "src" in attr_map:
            self.assets.append(attr_map["src"])
        if tag == "symbol" and "id" in attr_map:
            self.symbols.add(attr_map["id"])


def main() -> int:
    collector = PageCollector()
    collector.feed((ROOT / "index.html").read_text(encoding="utf-8"))

    used: set[str] = set()
    for script in ROOT.glob("*.js"):
        text = script.read_text(encoding="utf-8")
        used.update(re.findall(r"getElementById\(\s*[\"']([^\"']+)[\"']\s*\)", text))

    missing = sorted(used - collector.ids)
    missing_scripts = [src for src in collector.scripts if not (ROOT / src).exists()]
    missing_assets = [src for src in collector.assets if not src.startswith("http") and not (ROOT / src).exists()]

    icon_source = (ROOT / "campus-map.js").read_text(encoding="utf-8")
    icon_names = set(re.findall(r"icon-([a-z]+)", icon_source))
    missing_symbols = sorted("icon-" + name for name in icon_names if "icon-" + name not in collector.symbols)

    print("HTML id 数量:", len(collector.ids))
    print("JS 引用 id 数量:", len(used))
    print("缺失 id:", missing or "无")
    print("面板:", sorted(collector.panels))
    print("标签页:", sorted(collector.tabs))
    print("脚本:", len(collector.scripts), "缺失:", missing_scripts or "无")
    print("资源缺失:", missing_assets or "无")
    print("图标缺失:", missing_symbols or "无")

    problems = missing or missing_scripts or missing_assets or missing_symbols
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
