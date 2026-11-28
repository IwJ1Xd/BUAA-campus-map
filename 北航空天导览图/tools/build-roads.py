"""从 draw-campus-map.py 提取校园道路折线并生成前端可用的路网图 campus-roads.js。

用法：python tools/build-roads.py
"""

from __future__ import annotations

import ast
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DRAW_SCRIPT = ROOT / "draw-campus-map.py"
OUTPUT = ROOT / "campus-roads.js"

# 与 draw-campus-map.py 保持一致
PHOTO_LEFT, PHOTO_TOP = 164.0, 54.0
AMAP_TO_PHOTO = (
    1.070515209, -0.0119930927567, -3.69967211816,
    0.0357956591053, 1.09720167499, -51.4687767186,
    1.05424240355e-05, 1.68362256049e-05,
)


def invert_3x3(m):
    a, b, c = m[0]
    d, e, f = m[1]
    g, h, i = m[2]
    det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)
    return [
        [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det],
        [(f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det],
        [(d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det],
    ]


INV_H = invert_3x3([
    [AMAP_TO_PHOTO[0], AMAP_TO_PHOTO[1], AMAP_TO_PHOTO[2]],
    [AMAP_TO_PHOTO[3], AMAP_TO_PHOTO[4], AMAP_TO_PHOTO[5]],
    [AMAP_TO_PHOTO[6], AMAP_TO_PHOTO[7], 1.0],
])


def to_map_coords(x: float, y: float) -> tuple[float, float]:
    xi = x - PHOTO_LEFT
    yi = y - PHOTO_TOP
    u = INV_H[0][0] * xi + INV_H[0][1] * yi + INV_H[0][2]
    v = INV_H[1][0] * xi + INV_H[1][1] * yi + INV_H[1][2]
    w = INV_H[2][0] * xi + INV_H[2][1] * yi + INV_H[2][2]
    return (u / w, v / w)


def extract_streets() -> list[list[tuple[float, float]]]:
    tree = ast.parse(DRAW_SCRIPT.read_text(encoding="utf-8"))
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id == "streets":
                    raw = ast.literal_eval(node.value)
                    return [[to_map_coords(float(x), float(y)) for x, y in pts] for pts, _w in raw]
    raise RuntimeError("在 draw-campus-map.py 中未找到 streets 定义")


def seg_intersection(p1, p2, p3, p4, eps=1e-6):
    x1, y1 = p1
    x2, y2 = p2
    x3, y3 = p3
    x4, y4 = p4
    denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
    if abs(denom) < eps:
        return None
    t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom
    u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom
    if -1e-4 <= t <= 1 + 1e-4 and -1e-4 <= u <= 1 + 1e-4:
        t = min(1.0, max(0.0, t))
        u = min(1.0, max(0.0, u))
        return (t, u, (x1 + t * (x2 - x1), y1 + t * (y2 - y1)))
    return None


def project_point(pt, a, b):
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    l2 = dx * dx + dy * dy
    if l2 < 1e-9:
        return 0.0, a, math.hypot(pt[0] - ax, pt[1] - ay)
    t = ((pt[0] - ax) * dx + (pt[1] - ay) * dy) / l2
    t = min(1.0, max(0.0, t))
    px, py = ax + t * dx, ay + t * dy
    return t, (px, py), math.hypot(pt[0] - px, pt[1] - py)


def build_graph(polylines: list[list[tuple[float, float]]]):
    # 1. 拆成线段
    segments: list[tuple[tuple[float, float], tuple[float, float]]] = []
    for line in polylines:
        for a, b in zip(line, line[1:]):
            if math.hypot(b[0] - a[0], b[1] - a[1]) >= 2.0:
                segments.append((a, b))

    # 2. 计算所有线段交叉点 + T 字路口吸附（端点落到其他线段 14px 内）
    splits: list[list[float]] = [[0.0, 1.0] for _ in segments]
    extra_edges: list[tuple[tuple[float, float], tuple[float, float]]] = []

    for i in range(len(segments)):
        a1, a2 = segments[i]
        for j in range(i + 1, len(segments)):
            b1, b2 = segments[j]
            hit = seg_intersection(a1, a2, b1, b2)
            if hit:
                t, u, _pt = hit
                splits[i].append(t)
                splits[j].append(u)

    snap_tol = 14.0
    for i, (a1, a2) in enumerate(segments):
        for pt in (a1, a2):
            for j, (b1, b2) in enumerate(segments):
                if i == j:
                    continue
                t, proj, dist = project_point(pt, b1, b2)
                if 0.5 < dist <= snap_tol:
                    splits[j].append(t)
                    extra_edges.append((pt, proj))

    # 3. 切分所有线段并合并邻近节点（半径 6px）
    nodes: list[list[float]] = []

    def get_node(pt: tuple[float, float]) -> int:
        for idx, (nx, ny) in enumerate(nodes):
            if math.hypot(pt[0] - nx, pt[1] - ny) <= 6.0:
                return idx
        nodes.append([round(pt[0], 1), round(pt[1], 1)])
        return len(nodes) - 1

    edge_set: dict[tuple[int, int], float] = {}

    def add_edge(p: tuple[float, float], q: tuple[float, float]):
        u = get_node(p)
        v = get_node(q)
        if u == v:
            return
        a, b = (u, v) if u < v else (v, u)
        length = round(math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]), 1)
        if length > 0:
            edge_set[(a, b)] = min(edge_set.get((a, b), length), length)

    for (a, b), ts in zip(segments, splits):
        ts_sorted = sorted(ts)
        cleaned = [ts_sorted[0]]
        for t in ts_sorted[1:]:
            if t - cleaned[-1] > 1e-4:
                cleaned.append(t)
        pts = [(a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])) for t in cleaned]
        for p, q in zip(pts, pts[1:]):
            add_edge(p, q)

    for p, q in extra_edges:
        add_edge(p, q)

    # 4. 确保全图单连通：把零星孤立子图就近连回主路网
    def components():
        adj = {i: [] for i in range(len(nodes))}
        for u, v in edge_set:
            adj[u].append(v)
            adj[v].append(u)
        seen = set()
        comps = []
        for i in range(len(nodes)):
            if i in seen:
                continue
            comp = []
            stack = [i]
            seen.add(i)
            while stack:
                cur = stack.pop()
                comp.append(cur)
                for nxt in adj[cur]:
                    if nxt not in seen:
                        seen.add(nxt)
                        stack.append(nxt)
            comps.append(comp)
        comps.sort(key=len, reverse=True)
        return comps

    while True:
        comps = components()
        if len(comps) <= 1:
            break
        main = comps[0]
        other = comps[1]
        best_pair = None
        best_dist = 1e9
        for u in other:
            for v in main:
                d = math.hypot(nodes[u][0] - nodes[v][0], nodes[u][1] - nodes[v][1])
                if d < best_dist:
                    best_dist = d
                    best_pair = (u, v)
        if best_pair:
            a, b = min(best_pair), max(best_pair)
            edge_set[(a, b)] = round(best_dist, 1)

    edges = [[u, v, w] for (u, v), w in sorted(edge_set.items())]
    return nodes, edges


def main() -> int:
    polylines = extract_streets()
    nodes, edges = build_graph(polylines)
    payload = {"version": 1, "nodes": nodes, "edges": edges}
    text = "globalThis.campusRoadGraph = " + json.dumps(payload, separators=(",", ":")) + ";\n"
    OUTPUT.write_text(text, encoding="utf-8")
    print(f"生成 {OUTPUT.name} 完成：节点 {len(nodes)}，边 {len(edges)}，体积 {len(text)} 字节")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
