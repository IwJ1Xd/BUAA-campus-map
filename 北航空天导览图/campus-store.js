/* 北航新生地图 · 数据层
 * 三层数据：官方 base → 团队发布 custom → 本机草稿 draft。
 * 对外：Campus.store（合并后地点、搜索、保存、发布、导入导出、备份）。
 */
(() => {
  const C = globalThis.Campus;
  if (!C) return;

  const DRAFT_KEY = "campus.custom.draft.v1";
  const BACKUP_PREFIX = "campus.custom.backup.v1.";
  const MAX_BACKUPS = 5;
  // 按学院路校区北门–南门实测直线距离（约 1200 m / 1035 px）标定的底图比例尺
  const METERS_PER_PX = 1.16;
  const POI_KINDS = new Set(["delivery", "express", "charging", "service"]);
  const DIFF_FIELDS = [
    "name", "kind", "parent", "x", "y", "minZoom", "aliases", "location", "hours", "summary", "image",
    "facilities", "actions", "source", "verifiedAt", "confidence", "hidden", "example",
    "labelSide", "labelBelow", "vertical",
  ];

  const base = globalThis.campusMapData || { width: 1184, height: 1170, places: [], categories: {}, links: {} };
  const basePlaces = Array.isArray(base.places) ? base.places : [];
  const baseById = new Map(basePlaces.map((place) => [String(place.id), place]));
  const baselineById = new Map();
  const baseIds = new Set(baseById.keys());

  let published = emptyOverlay();
  let draft = emptyOverlay();
  let places = [];
  let visible = [];
  let byId = new Map();
  let searchIndex = [];
  let storageOK = false;

  const api = {
    get: (id) => byId.get(String(id)) || null,
    childrenOf: (id) => places.filter((place) => place.parent === String(id) && !place.hidden),
    search,
    normalize,
    bigram: dice,
    categories: base.categories || {},
    links: base.links || {},
    base: { width: base.width, height: base.height, metersPerPx: METERS_PER_PX },
    distanceMeters: (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * METERS_PER_PX,
    findRoute,
    baseById,
    places: [],
    visiblePlaces: [],
    draft,
    published,
    storageOK,
    overlay: () => mergeOverlays(published, draft),
    init,
    savePlace,
    deletePlace,
    restorePlace,
    setCoords,
    makeId,
    importOverlay,
    exportText,
    download,
    publish,
    canPublish,
    listBackups,
    restoreBackup,
    clearDraft,
    backup,
    getBase: (id) => baselineById.get(String(id)) || null,
  };

  function emptyOverlay() {
    return { version: 1, updatedAt: "", author: "", places: {} };
  }

  function toNumber(value) {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function stringArray(value) {
    if (!Array.isArray(value)) return [];
    const seen = new Set();
    const out = [];
    for (const item of value) {
      const text = String(item == null ? "" : item).trim();
      if (!text || seen.has(text)) continue;
      seen.add(text);
      out.push(text);
    }
    return out;
  }

  function safeUrl(value) {
    if (!value) return "";
    try {
      const url = new URL(String(value));
      return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
    } catch {
      return "";
    }
  }

  function safeImageUrl(value) {
    const text = String(value == null ? "" : value).trim();
    if (!text) return "";
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(text)) return text;
    const http = safeUrl(text);
    if (http) return http;
    if (!text.includes("..") && !/^[a-z]+:/i.test(text)) return text;
    return "";
  }

  function normalizeFacilities(value) {
    if (!Array.isArray(value)) return [];
    return value
      .filter((item) => item && typeof item === "object" && String(item.name || "").trim())
      .map((item) => ({
        name: String(item.name).trim(),
        note: item.note ? String(item.note) : "",
        url: safeUrl(item.url),
        auth: item.auth === "sso" ? "sso" : "",
        placeId: item.placeId ? String(item.placeId) : "",
      }));
  }

  function normalizeActions(value) {
    if (!Array.isArray(value)) return [];
    return value
      .filter((item) => item && typeof item === "object" && String(item.label || "").trim())
      .map((item) => ({
        label: String(item.label).trim(),
        url: safeUrl(item.url),
        auth: item.auth === "sso" ? "sso" : "",
      }));
  }

  function normalizePlace(raw, context) {
    const id = String(raw.id);
    const kind = raw.kind || "service";
    const parent = raw.parent ? String(raw.parent) : null;
    const x = toNumber(raw.x);
    const y = toNumber(raw.y);
    const minZoom = toNumber(raw.minZoom);
    const custom = Boolean(context && context.custom);
    const overridden = Boolean(context && context.overridden);
    const level = parent
      ? "detail"
      : custom
        ? (POI_KINDS.has(kind) ? "poi" : "detail")
        : (raw.level || "detail");

    return {
      ...raw,
      id,
      name: raw.name ? String(raw.name) : "未命名地点",
      kind,
      level,
      parent,
      x,
      y,
      minZoom: minZoom != null && minZoom >= 1 && minZoom <= 5 ? minZoom : null,
      aliases: stringArray(raw.aliases),
      facilities: normalizeFacilities(raw.facilities),
      actions: normalizeActions(raw.actions),
      summary: raw.summary ? String(raw.summary) : "",
      image: safeImageUrl(raw.image),
      location: raw.location ? String(raw.location) : "",
      hours: raw.hours ? String(raw.hours) : "",
      source: raw.source ? String(raw.source) : "",
      verifiedAt: raw.verifiedAt ? String(raw.verifiedAt) : "",
      confidence: ["verified", "estimated", "needs-check"].includes(raw.confidence)
        ? raw.confidence
        : "needs-check",
      labelSide: raw.labelSide === "left" ? "left" : "right",
      labelBelow: Boolean(raw.labelBelow),
      vertical: Boolean(raw.vertical),
      example: Boolean(raw.example),
      hidden: Boolean(raw.hidden),
      pending: parent ? false : !(Number.isFinite(x) && Number.isFinite(y)),
      custom,
      overridden,
    };
  }

  function cleanOverlay(input) {
    const out = emptyOverlay();
    if (!input || typeof input !== "object") return out;
    out.version = Number(input.version) || 1;
    out.updatedAt = typeof input.updatedAt === "string" ? input.updatedAt : "";
    out.author = typeof input.author === "string" ? input.author : "";
    const source = input.places && typeof input.places === "object" && !Array.isArray(input.places)
      ? input.places
      : {};
    for (const [id, value] of Object.entries(source)) {
      if (id === "__proto__" || id === "constructor" || id === "prototype") continue;
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      out.places[String(id)] = { ...value, id: String(id) };
    }
    return out;
  }

  function mergeOverlays(...overlays) {
    const out = emptyOverlay();
    for (const overlay of overlays) {
      if (!overlay || !overlay.places) continue;
      if (overlay.updatedAt) out.updatedAt = overlay.updatedAt;
      if (overlay.author) out.author = overlay.author;
      for (const [id, value] of Object.entries(overlay.places)) {
        out.places[id] = value;
      }
    }
    return out;
  }

  function rebuild() {
    const combined = mergeOverlays(published, draft);
    const map = new Map();
    for (const raw of basePlaces) {
      const normalized = normalizePlace({ ...raw, id: String(raw.id) }, { custom: false, overridden: false });
      map.set(normalized.id, normalized);
      baselineById.set(normalized.id, normalized);
    }

    for (const [id, patch] of Object.entries(combined.places)) {
      const current = map.get(id);
      const isBase = baseIds.has(id);
      if (patch.hidden) {
        if (current) {
          map.set(id, { ...current, hidden: true, overridden: isBase });
        } else if (!isBase && hasOverlayData(patch)) {
          map.set(id, normalizePlace({ ...patch, id, hidden: true }, { custom: true, overridden: false }));
        }
        continue;
      }
      const mergedRaw = current ? { ...current, ...patch, id } : { ...patch, id };
      map.set(id, normalizePlace(mergedRaw, { custom: !isBase, overridden: isBase }));
    }

    places = [...map.values()];
    byId = new Map(places.map((place) => [place.id, place]));
    visible = places.filter((place) => !place.hidden && !place.pending && !place.parent);
    buildIndex();

    api.places = places;
    api.visiblePlaces = visible;
    api.draft = draft;
    api.published = published;
    api.storageOK = storageOK;
  }

  function normalize(value) {
    const text = String(value == null ? "" : value)
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\s\p{P}]+/gu, "");
    return zhToArabic(text);
  }

  const ZH_DIGITS = { 零: "0", 一: "1", 二: "2", 两: "2", 三: "3", 四: "4", 五: "5", 六: "6", 七: "7", 八: "8", 九: "9" };

  function zhToArabic(text) {
    return text.replace(/[零一二两三四五六七八九十]+/g, (token) => {
      if (!token.includes("十")) {
        return [...token].map((char) => ZH_DIGITS[char] || "").join("");
      }
      const [tensRaw, onesRaw] = token.split("十");
      const tens = tensRaw ? Number([...tensRaw].map((char) => ZH_DIGITS[char] || "").join("")) : 1;
      const ones = onesRaw ? Number([...onesRaw].map((char) => ZH_DIGITS[char] || "").join("")) : 0;
      return String((Number.isFinite(tens) ? tens : 1) * 10 + (Number.isFinite(ones) ? ones : 0));
    });
  }

  const SUFFIX = /(号教学楼|号教学馆|号公寓|号宿舍|号楼|教学楼|宿舍楼|公寓|食堂|楼|馆|教)$/;

  function core(text) {
    const value = text.replace(SUFFIX, "");
    return value || text;
  }

  function levelRank(place) {
    if (place.parent) return 3;
    if (place.level === "primary") return 0;
    if (place.level === "poi") return 1;
    return 2;
  }

  function buildIndex() {
    searchIndex = [];
    for (const place of places) {
      if (place.hidden) continue;
      const add = (text, via) => {
        const full = normalize(text);
        if (!full) return;
        searchIndex.push({ place, full, core: core(full), via });
      };
      add(place.name, "name");
      for (const alias of place.aliases) add(alias, "alias");
      if (place.parent) {
        const parent = byId.get(place.parent);
        if (parent) add(parent.name, "parent");
      }
      for (const facility of place.facilities) add(facility.name, "facility");
      const category = (base.categories || {})[place.kind];
      if (category) add(category.label, "category");
      if (place.location) add(place.location, "location");
    }
  }

  function search(query) {
    const text = normalize(query);
    if (!text) return [];
    const textCore = core(text);
    const best = new Map();

    for (const entry of searchIndex) {
      let rank = 99;
      if (entry.full === text) rank = 0;
      else if (textCore && entry.core === textCore) rank = 1;
      else if (entry.full.startsWith(text)) rank = 2;
      else if (entry.full.includes(text)) rank = 3;
      else if (textCore.length >= 2 && entry.core.startsWith(textCore)) rank = 4;
      if (rank === 99) continue;
      if (text.length < 2 && rank > 2) continue;

      const previous = best.get(entry.place.id);
      if (!previous || rank < previous.rank) {
        best.set(entry.place.id, { place: entry.place, rank, via: entry.via });
      }
    }

    return [...best.values()]
      .sort((a, b) => a.rank - b.rank
        || levelRank(a.place) - levelRank(b.place)
        || a.place.name.length - b.place.name.length)
      .slice(0, 24);
  }

  function bigrams(text) {
    const value = normalize(text);
    const set = new Set();
    if (value.length === 1) set.add(value);
    for (let index = 0; index < value.length - 1; index += 1) {
      set.add(value.slice(index, index + 2));
    }
    return set;
  }

  function dice(left, right) {
    const a = bigrams(left);
    const b = bigrams(right);
    if (!a.size || !b.size) return 0;
    let overlap = 0;
    for (const item of a) if (b.has(item)) overlap += 1;
    return (2 * overlap) / (a.size + b.size);
  }

  function storageTest() {
    try {
      const key = "campus.probe." + Date.now();
      localStorage.setItem(key, "1");
      localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }

  function readDraft() {
    if (!storageOK) return emptyOverlay();
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return emptyOverlay();
      return cleanOverlay(JSON.parse(raw));
    } catch {
      return emptyOverlay();
    }
  }

  function persistDraft() {
    draft.updatedAt = new Date().toISOString();
    if (!storageOK) return false;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      return true;
    } catch {
      storageOK = false;
      C.emit("storage:error");
      return false;
    }
  }

  function commit(reason) {
    const saved = persistDraft();
    rebuild();
    api.storageOK = storageOK;
    C.emit("store:change", { reason, saved });
    return saved;
  }

  function diffPlace(official, edited) {
    const patch = {};
    for (const field of DIFF_FIELDS) {
      if (JSON.stringify(official[field]) !== JSON.stringify(edited[field])) {
        patch[field] = edited[field];
      }
    }
    return patch;
  }

  function savePlace(edited) {
    const id = String(edited.id);
    const official = baselineById.get(id);
    if (official) {
      const patch = diffPlace(official, edited);
      if (Object.keys(patch).length === 0) delete draft.places[id];
      else draft.places[id] = patch;
    } else {
      const full = { ...edited, id };
      delete full.custom;
      delete full.overridden;
      delete full.pending;
      delete full.level;
      draft.places[id] = full;
    }
    const saved = commit("save");
    return { id, saved };
  }

  function hasOverlayData(entry) {
    if (!entry || typeof entry !== "object") return false;
    return Object.keys(entry).some((key) => key !== "id" && key !== "hidden");
  }

  function deletePlace(id) {
    const key = String(id);
    backup("删除前");
    const draftEntry = draft.places[key];
    const publishedEntry = published.places[key];
    const existing = hasOverlayData(draftEntry)
      ? draftEntry
      : (hasOverlayData(publishedEntry) ? publishedEntry : (draftEntry || publishedEntry || {}));
    draft.places[key] = { ...existing, id: key, hidden: true };
    return commit("delete");
  }

  function restorePlace(id) {
    const key = String(id);
    const official = baselineById.get(key);
    const draftEntry = draft.places[key];
    const publishedEntry = published.places[key];
    const existing = hasOverlayData(draftEntry)
      ? draftEntry
      : (hasOverlayData(publishedEntry) ? publishedEntry : null);
    delete draft.places[key];
    if (official) {
      const publishedPatch = published.places[key];
      if (publishedPatch && Object.keys(publishedPatch).length) {
        const patch = {};
        for (const field of DIFF_FIELDS) {
          if (Object.prototype.hasOwnProperty.call(publishedPatch, field)) {
            patch[field] = official[field];
          }
        }
        if (Object.keys(patch).length) draft.places[key] = patch;
      }
    } else if (existing) {
      const next = { ...existing };
      delete next.hidden;
      draft.places[key] = next;
    }
    return commit("restore");
  }

  function setCoords(id, x, y) {
    const place = byId.get(String(id));
    if (!place) return false;
    savePlace({ ...place, x: Number(x), y: Number(y), pending: false });
    return true;
  }

  let idCounter = 0;

  function makeId() {
    idCounter += 1;
    return "custom-" + Date.now().toString(36) + "-" + idCounter.toString(36) + Math.random().toString(36).slice(2, 4);
  }

  function parseOverlayText(text) {
    let source = String(text || "").trim();
    if (!source) throw new Error("文件是空的");
    const equal = source.indexOf("=");
    if (equal !== -1 && source.slice(0, equal).includes("campusCustomData")) {
      source = source.slice(equal + 1);
    }
    source = source.trim().replace(/;\s*$/, "");
    let parsed;
    try {
      parsed = JSON.parse(source);
    } catch {
      throw new Error("不是有效的 JSON / JS 数据文件");
    }
    if (Array.isArray(parsed)) {
      const map = {};
      for (const item of parsed) if (item && item.id) map[String(item.id)] = item;
      return cleanOverlay({ places: map });
    }
    if (parsed && typeof parsed === "object" && parsed.places) return cleanOverlay(parsed);
    throw new Error("文件里没有 places 字段");
  }

  function importOverlay(input) {
    const overlay = typeof input === "string" ? parseOverlayText(input) : cleanOverlay(input);
    let count = 0;
    for (const [id, patch] of Object.entries(overlay.places)) {
      draft.places[id] = patch;
      count += 1;
    }
    commit("import");
    return count;
  }

  function exportText() {
    const overlay = mergeOverlays(published, draft);
    overlay.updatedAt = new Date().toISOString();
    return "globalThis.campusCustomData = " + JSON.stringify(overlay, null, 2) + ";\n";
  }

  function stamp() {
    const date = new Date();
    const pad = (value) => String(value).padStart(2, "0");
    return date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate())
      + "-" + pad(date.getHours()) + pad(date.getMinutes());
  }

  function download() {
    if (typeof document === "undefined") return false;
    const blob = new Blob([exportText()], { type: "application/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "campus-data-custom." + stamp() + ".js";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }

  async function canPublish() {
    if (typeof fetch === "undefined" || typeof location === "undefined") return false;
    if (location.protocol === "file:") return false;
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 1500) : 0;
    try {
      const response = await fetch("/api/health", { cache: "no-store", signal: controller ? controller.signal : undefined });
      return response.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async function publish() {
    const overlay = mergeOverlays(published, draft);
    overlay.updatedAt = new Date().toISOString();
    backup("publish");
    if (await canPublish()) {
      const response = await fetch("/api/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(overlay),
      });
      if (!response.ok) throw new Error("保存接口返回 " + response.status);
      published = cleanOverlay(overlay);
      globalThis.campusCustomData = published;
      draft = emptyOverlay();
      persistDraft();
      rebuild();
      api.storageOK = storageOK;
      C.emit("store:change", { reason: "publish" });
      return { mode: "server" };
    }
    download();
    return { mode: "download" };
  }

  function backup(label) {
    if (!storageOK) return false;
    try {
      const key = BACKUP_PREFIX + Date.now();
      localStorage.setItem(key, JSON.stringify({
        label: label || "manual",
        savedAt: new Date().toISOString(),
        overlay: mergeOverlays(published, draft),
      }));
      const keys = Object.keys(localStorage).filter((item) => item.startsWith(BACKUP_PREFIX)).sort();
      while (keys.length > MAX_BACKUPS) {
        const oldest = keys.shift();
        localStorage.removeItem(oldest);
      }
      return true;
    } catch {
      return false;
    }
  }

  function listBackups() {
    if (!storageOK) return [];
    const out = [];
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(BACKUP_PREFIX)) continue;
        try {
          const parsed = JSON.parse(localStorage.getItem(key));
          out.push({ key, label: parsed.label || "备份", savedAt: parsed.savedAt || "", overlay: parsed.overlay });
        } catch {
          /* ignore broken backup */
        }
      }
    } catch {
      return [];
    }
    return out.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
  }

  function restoreBackup(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      draft = cleanOverlay(parsed.overlay);
      commit("restore-backup");
      return true;
    } catch {
      return false;
    }
  }

  function clearDraft() {
    if (Object.keys(draft.places || {}).length) backup("放弃草稿前");
    draft = emptyOverlay();
    commit("clear-draft");
  }

  let roadAdj = null;

  function ensureRoadGraph() {
    const graph = globalThis.campusRoadGraph;
    if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges) || !graph.nodes.length) {
      return null;
    }
    if (!roadAdj) {
      roadAdj = Array.from({ length: graph.nodes.length }, () => []);
      for (const [u, v, w] of graph.edges) {
        roadAdj[u].push([v, w]);
        roadAdj[v].push([u, w]);
      }
    }
    return { nodes: graph.nodes, edges: graph.edges, adj: roadAdj };
  }

  function snapToRoad(x, y, graph) {
    let best = null;
    for (let i = 0; i < graph.edges.length; i += 1) {
      const [u, v] = graph.edges[i];
      const [ax, ay] = graph.nodes[u];
      const [bx, by] = graph.nodes[v];
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 > 1e-6 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2)) : 0;
      const px = ax + t * dx;
      const py = ay + t * dy;
      const dist = Math.hypot(x - px, y - py);
      if (!best || dist < best.dist) {
        best = {
          edgeIndex: i,
          u,
          v,
          x: px,
          y: py,
          dist,
          dU: Math.hypot(px - ax, py - ay),
          dV: Math.hypot(px - bx, py - by),
        };
      }
    }
    return best;
  }

  function findRoute(from, to) {
    if (!from || !to || from.x == null || from.y == null || to.x == null || to.y == null) return null;
    const straightPx = Math.hypot(to.x - from.x, to.y - from.y);
    const graph = ensureRoadGraph();
    if (!graph || straightPx < 35) {
      const meters = Math.round(straightPx * METERS_PER_PX);
      return {
        points: [[from.x, from.y], [to.x, to.y]],
        meters,
        minutes: Math.max(1, Math.round(meters / 75)),
        isRoad: false,
      };
    }

    const startSnap = snapToRoad(from.x, from.y, graph);
    const endSnap = snapToRoad(to.x, to.y, graph);
    if (!startSnap || !endSnap) {
      const meters = Math.round(straightPx * METERS_PER_PX);
      return {
        points: [[from.x, from.y], [to.x, to.y]],
        meters,
        minutes: Math.max(1, Math.round(meters / 75)),
        isRoad: false,
      };
    }

    const n = graph.nodes.length;
    const START = n;
    const END = n + 1;
    const dist = new Float64Array(n + 2).fill(Infinity);
    const prev = new Int32Array(n + 2).fill(-1);
    const used = new Uint8Array(n + 2);
    dist[START] = 0;

    const startNeighbors = [[startSnap.u, startSnap.dU], [startSnap.v, startSnap.dV]];
    if (startSnap.edgeIndex === endSnap.edgeIndex) {
      startNeighbors.push([END, Math.hypot(startSnap.x - endSnap.x, startSnap.y - endSnap.y)]);
    }

    for (let step = 0; step < n + 2; step += 1) {
      let cur = -1;
      let bestD = Infinity;
      for (let i = 0; i < n + 2; i += 1) {
        if (!used[i] && dist[i] < bestD) {
          bestD = dist[i];
          cur = i;
        }
      }
      if (cur === -1 || cur === END) break;
      used[cur] = 1;

      const neighbors = cur === START ? startNeighbors : graph.adj[cur];
      for (const [nxt, w] of neighbors) {
        if (!used[nxt] && bestD + w < dist[nxt]) {
          dist[nxt] = bestD + w;
          prev[nxt] = cur;
        }
      }
      if (cur === endSnap.u && !used[END] && bestD + endSnap.dU < dist[END]) {
        dist[END] = bestD + endSnap.dU;
        prev[END] = cur;
      }
      if (cur === endSnap.v && !used[END] && bestD + endSnap.dV < dist[END]) {
        dist[END] = bestD + endSnap.dV;
        prev[END] = cur;
      }
    }

    if (!Number.isFinite(dist[END])) {
      const meters = Math.round(straightPx * METERS_PER_PX);
      return {
        points: [[from.x, from.y], [to.x, to.y]],
        meters,
        minutes: Math.max(1, Math.round(meters / 75)),
        isRoad: false,
      };
    }

    const roadNodes = [];
    let cursor = prev[END];
    while (cursor !== -1 && cursor !== START) {
      roadNodes.push(graph.nodes[cursor]);
      cursor = prev[cursor];
    }
    roadNodes.reverse();

    const rawPoints = [
      [from.x, from.y],
      [startSnap.x, startSnap.y],
      ...roadNodes,
      [endSnap.x, endSnap.y],
      [to.x, to.y],
    ];
    const points = [rawPoints[0]];
    for (let i = 1; i < rawPoints.length; i += 1) {
      const last = points[points.length - 1];
      if (Math.hypot(rawPoints[i][0] - last[0], rawPoints[i][1] - last[1]) >= 2) {
        points.push(rawPoints[i]);
      }
    }

    let totalPx = 0;
    for (let i = 1; i < points.length; i += 1) {
      totalPx += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    }
    const meters = Math.round(totalPx * METERS_PER_PX);
    return {
      points,
      meters,
      minutes: Math.max(1, Math.round(meters / 75)),
      isRoad: true,
    };
  }

  function prunePublishedDraft() {
    let changed = false;
    for (const [id, draftPatch] of Object.entries(draft.places || {})) {
      const pubPatch = published.places && published.places[id];
      if (!pubPatch) continue;
      const baseRaw = baseById.get(id);
      const isBase = baseIds.has(id);
      const pubNorm = normalizePlace(baseRaw ? { ...baseRaw, ...pubPatch, id } : { ...pubPatch, id }, { custom: !isBase, overridden: isBase });
      const draftNorm = normalizePlace(baseRaw ? { ...baseRaw, ...draftPatch, id } : { ...draftPatch, id }, { custom: !isBase, overridden: isBase });
      const same = DIFF_FIELDS.every((field) => JSON.stringify(pubNorm[field]) === JSON.stringify(draftNorm[field]));
      if (same) {
        delete draft.places[id];
        changed = true;
      }
    }
    if (changed) persistDraft();
  }

  function init() {
    storageOK = typeof localStorage !== "undefined" && storageTest();
    published = cleanOverlay(globalThis.campusCustomData);
    draft = readDraft();
    prunePublishedDraft();
    rebuild();
    api.storageOK = storageOK;
    api.draft = draft;
    api.published = published;
    C.store = api;
    C.emit("store:ready", { places: places.length });
  }

  C.attach("store", init);
})();
