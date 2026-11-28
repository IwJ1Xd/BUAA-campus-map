/* 北航新生地图 · 搜索与地点目录
 * 搜索索引来自 Campus.store（已合并自定义地点与俗称），目录同时承担无障碍入口。
 */
(() => {
  const C = globalThis.Campus;
  if (!C) return;

  let finder;
  let form;
  let query;
  let results;
  let matchStatus;
  let matchList;
  let index;
  let matches = [];
  let debounceTimer = 0;

  function init() {
    finder = document.querySelector(".finder");
    form = document.getElementById("place-search");
    query = document.getElementById("place-query");
    results = document.getElementById("place-matches");
    matchStatus = document.getElementById("match-status");
    matchList = document.getElementById("match-list");
    index = document.getElementById("place-index");
    if (!form || !query || !results || !matchList) return;

    query.addEventListener("input", (event) => {
      if (event.isComposing) return;
      schedule();
    });
    query.addEventListener("compositionend", schedule);
    query.addEventListener("focus", () => {
      if (query.value.trim()) update();
    });
    query.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !results.hidden) {
        results.hidden = true;
        query.setAttribute("aria-expanded", "false");
        query.focus();
        return;
      }
      if (event.key === "ArrowDown" && !results.hidden) {
        const first = matchList.querySelector("button");
        if (first) {
          event.preventDefault();
          first.focus();
        }
        return;
      }
      if (event.key === "ArrowUp" && !results.hidden) {
        const buttons = matchList.querySelectorAll("button");
        if (buttons.length) {
          event.preventDefault();
          buttons[buttons.length - 1].focus();
        }
        return;
      }
      if (event.key !== "Enter" || event.isComposing) return;
      event.preventDefault();
      form.requestSubmit();
    });

    matchList.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const buttons = [...matchList.querySelectorAll("button")];
      const current = buttons.indexOf(document.activeElement);
      if (current === -1 || !buttons.length) return;
      event.preventDefault();
      const next = event.key === "ArrowDown"
        ? (current + 1) % buttons.length
        : (current - 1 + buttons.length) % buttons.length;
      buttons[next].focus();
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      update();
      if (!matches.length) return;
      if (matches.length === 1 || matches[0].rank <= 1) {
        choose(matches[0].place.id);
      } else {
        matchList.querySelector("button")?.focus();
      }
    });

    finder.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-place-id]");
      if (button) choose(button.dataset.placeId);
    });
    finder.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || results.hidden) return;
      results.hidden = true;
      query.setAttribute("aria-expanded", "false");
      query.focus();
    });

    document.addEventListener("pointerdown", (event) => {
      if (!finder || !finder.contains(event.target)) {
        results.hidden = true;
        query.setAttribute("aria-expanded", "false");
      }
    });

    C.on("store:change", () => {
      renderDirectory();
      if (!results.hidden) update();
    });

    renderDirectory();
    C.search = (text) => {
      query.value = text;
      update();
    };
    C.search.refreshDirectory = renderDirectory;
  }

  function schedule() {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(update, 80);
  }

  function update() {
    const term = query.value.trim();
    matches = term ? C.store.search(term) : [];
    results.hidden = !term;
    query.setAttribute("aria-expanded", String(Boolean(term)));
    matchList.replaceChildren();
    if (!term) {
      matchStatus.textContent = "";
      return;
    }

    if (!matches.length) {
      matchStatus.textContent = "没有找到「" + term + "」。可以试试楼名、别名，或者直接问 AI。";
      const item = document.createElement("li");
      const ask = document.createElement("button");
      ask.type = "button";
      ask.className = "match-ask";
      ask.textContent = "问 AI：" + term;
      ask.addEventListener("click", () => {
        results.hidden = true;
        C.openAssistant(term, true);
      });
      item.append(ask);
      matchList.append(item);
      return;
    }

    matchStatus.textContent = "找到 " + matches.length + " 个地点";
    for (const match of matches) {
      const place = match.place;
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.placeId = place.id;

      const name = document.createElement("span");
      name.className = "match-name";
      name.textContent = place.name;
      const tags = [];
      if (match.via === "alias") tags.push("俗称");
      if (match.via === "parent") tags.push("馆内");
      if (match.via === "facility") tags.push("设施");
      if (match.via === "category") tags.push("分类");
      if (place.custom) tags.push("自定义");
      if (place.overridden) tags.push("已修改");
      if (place.pending) tags.push("待定位");
      if (tags.length) {
        const tag = document.createElement("small");
        tag.className = "match-tag";
        tag.textContent = tags[0];
        name.append(tag);
      }
      button.append(name);

      const meta = document.createElement("small");
      meta.className = "match-meta";
      const category = C.store.categories[place.kind];
      const parts = [];
      if (category) parts.push(category.label);
      if (place.parent) {
        const parent = C.store.get(place.parent);
        if (parent) parts.push(parent.name + "内");
      }
      if (place.location) parts.push(place.location);
      meta.textContent = parts.join(" · ");
      button.append(meta);

      item.append(button);
      matchList.append(item);
    }
  }

  function choose(id) {
    results.hidden = true;
    query.setAttribute("aria-expanded", "false");
    C.showPlace(id, { focusCard: true });
    if (C.state.debug) C.updateUrl("q", query.value.trim() || null);
  }

  function renderDirectory() {
    if (!index) return;
    const categories = C.store.categories;
    const isResidence = (place) => place.id.startsWith("residence-") || /住宅/.test(place.name);
    const groups = [
      { id: "supply", label: "新生补给", kinds: ["delivery", "express", "charging", "service"], open: true },
      { id: "dining", label: "食堂餐饮", kinds: ["dining"], open: true },
      { id: "sport", label: "运动与场馆", kinds: ["sport", "venue"], open: true },
      { id: "campus", label: "教学与地标", kinds: ["landmark", "garden"] },
      { id: "dorm", label: "学生宿舍 / 大运村", kinds: ["housing"], filter: (p) => !isResidence(p) },
      { id: "residence", label: "家属区住宅", kinds: ["housing"], filter: (p) => isResidence(p) },
      { id: "gate", label: "出入口", kinds: ["gate"] },
      { id: "amap", label: "高德导入", kinds: ["amap"] },
    ];

    index.replaceChildren();
    for (const group of groups) {
      const groupPlaces = C.store.places
        .filter((place) => !place.hidden && !place.pending && !place.parent
          && group.kinds.includes(place.kind)
          && (!group.filter || group.filter(place)))
        .sort((a, b) => {
          const levelOrder = { primary: 0, poi: 1, detail: 2 };
          return (levelOrder[a.level] ?? 3) - (levelOrder[b.level] ?? 3) || a.name.localeCompare(b.name, "zh");
        });
      if (!groupPlaces.length) continue;

      const details = document.createElement("details");
      details.className = "index-group";
      details.open = Boolean(group.open);
      const summary = document.createElement("summary");
      const label = document.createElement("span");
      label.textContent = group.label;
      const count = document.createElement("small");
      count.textContent = String(groupPlaces.length);
      summary.append(label, count);
      details.append(summary);

      const list = document.createElement("ul");
      for (const place of groupPlaces) {
        list.append(directoryRow(place));
      }
      details.append(list);
      index.append(details);
    }

    const children = C.store.places
      .filter((place) => !place.hidden && place.parent)
      .sort((a, b) => a.name.localeCompare(b.name, "zh"));
    if (children.length) {
      const details = document.createElement("details");
      details.className = "index-group";
      details.open = true;
      const summary = document.createElement("summary");
      const label = document.createElement("span");
      label.textContent = "馆内设施";
      const count = document.createElement("small");
      count.textContent = String(children.length);
      summary.append(label, count);
      details.append(summary);
      const list = document.createElement("ul");
      for (const place of children) list.append(directoryRow(place));
      details.append(list);
      index.append(details);
    }

    if (C.state.editing) {
      const pending = C.store.places.filter((place) => place.pending && !place.parent && !place.hidden);
      if (pending.length) {
        const details = document.createElement("details");
        details.className = "index-group";
        details.open = true;
        const summary = document.createElement("summary");
        const label = document.createElement("span");
        label.textContent = "待定位";
        const count = document.createElement("small");
        count.textContent = String(pending.length);
        summary.append(label, count);
        details.append(summary);
        const list = document.createElement("ul");
        for (const place of pending) list.append(directoryRow(place));
        details.append(list);
        index.append(details);
      }
    }
  }

  function directoryRow(place) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.placeId = place.id;
    const category = C.store.categories[place.kind];
    if (category) button.style.setProperty("--kind-color", category.color);

    const dot = document.createElement("i");
    dot.className = "index-dot";
    const name = document.createElement("span");
    name.className = "index-name";
    name.textContent = place.name;
    if (place.custom) {
      const tag = document.createElement("small");
      tag.className = "index-tag";
      tag.textContent = "自定义";
      name.append(tag);
    }
    button.append(dot, name);

    const meta = document.createElement("small");
    meta.className = "index-meta";
    const parts = [];
    if (category) parts.push(category.label);
    if (place.parent) {
      const parent = C.store.get(place.parent);
      if (parent) parts.push(parent.name + "内");
    }
    meta.textContent = parts.join(" · ");
    button.append(meta);

    button.addEventListener("click", () => C.showPlace(place.id, { focusCard: true }));
    item.append(button);
    return item;
  }

  C.attach("search", init);
})();
