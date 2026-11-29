/* 北航新生地图 · 地点卡片
 * 负责：桌面浮层 / 手机底部抽屉、卡片内容渲染（编辑器预览复用同一个渲染函数）。
 */
(() => {
  const C = globalThis.Campus;
  if (!C) return;
  const MOBILE = "(max-width: 830px)";

  let card;
  let sheet;
  let sheetBody;
  let backdrop;
  let media;
  let currentId = null;
  let mode = null; // "preview" | "pinned"
  let lastTrigger = null;

  function init() {
    card = document.getElementById("place-card");
    sheet = document.getElementById("place-sheet");
    sheetBody = document.getElementById("place-sheet-body");
    backdrop = document.getElementById("sheet-backdrop");
    media = window.matchMedia(MOBILE);

    if (!card || !sheet || !sheetBody || !backdrop) return;

    card.addEventListener("pointerenter", () => C.map?.holdPreview(true));
    card.addEventListener("pointerleave", () => C.map?.holdPreview(false));
    backdrop.addEventListener("click", () => close());
    media.addEventListener("change", () => {
      if (!currentId) return;
      renderPlace(currentId, { mode, focusCard: false });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && mode) close();
    });
    document.addEventListener("pointerdown", (event) => {
      if (!mode) return;
      if (card.contains(event.target) || sheet.contains(event.target)) return;
      if (event.target.closest(".map-label") || event.target.closest("#layer-bar")) return;
      close();
    });
    C.on("store:change", () => {
      if (!currentId) return;
      if (!C.store.get(currentId)) close();
      else renderPlace(currentId, { mode, focusCard: false });
    });
  }

  function isMobile() {
    return media ? media.matches : window.innerWidth <= 830;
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

  function confidenceLabel(value) {
    if (value === "verified") return "已核对";
    if (value === "estimated") return "位置为示意";
    return "待核对";
  }

  function categoryOf(place) {
    return (C.store && C.store.categories && C.store.categories[place.kind]) || null;
  }

  function badge(text, kind) {
    const span = document.createElement("span");
    span.className = "card-badge" + (kind ? " card-badge--" + kind : "");
    span.textContent = text;
    return span;
  }

  function facilitiesOf(place) {
    const list = Array.isArray(place.facilities) ? place.facilities.slice() : [];
    if (!C.store || !C.store.childrenOf || !place.id) return list;
    for (const child of C.store.childrenOf(place.id)) {
      if (list.some((item) => item.placeId === child.id || item.name === child.name)) continue;
      const action = (child.actions || []).find((item) => item.url);
      list.push({
        name: child.name,
        note: child.location || child.summary || "",
        url: action ? action.url : "",
        auth: action && action.auth ? action.auth : "",
        placeId: child.id,
      });
    }
    return list;
  }

  function buildCard(place, options = {}) {
    const category = categoryOf(place);
    const wrapper = document.createElement("article");
    wrapper.className = "card" + (options.preview ? " card--preview" : "");

    const head = document.createElement("div");
    head.className = "card-head";
    const heading = document.createElement("div");
    heading.className = "card-heading";

    const kicker = document.createElement("p");
    kicker.className = "card-kicker";
    const dot = document.createElement("i");
    dot.className = "card-kind-dot";
    if (category) dot.style.background = category.color;
    kicker.append(dot);
    const kindText = document.createElement("span");
    kindText.textContent = category ? category.label : "校园地点";
    kicker.append(kindText);
    if (place.location) {
      const meta = document.createElement("span");
      meta.className = "card-location";
      meta.textContent = place.location;
      kicker.append(meta);
    }

    const title = document.createElement("h3");
    title.textContent = place.name;
    title.className = "card-title";

    heading.append(kicker, title);

    const badges = document.createElement("div");
    badges.className = "card-badges";
    if (place.custom) badges.append(badge("自定义", "custom"));
    if (place.overridden) badges.append(badge("已修改", "custom"));
    if (place.example) badges.append(badge("示例", "muted"));
    if (place.pending) badges.append(badge("待定位", "warn"));
    if (place.hidden) badges.append(badge("已隐藏", "warn"));
    heading.append(badges);

    head.append(heading);

    if (!options.preview) {
      const closeButton = document.createElement("button");
      closeButton.type = "button";
      closeButton.className = "card-close";
      closeButton.setAttribute("aria-label", "关闭地点卡片");
      closeButton.textContent = "×";
      closeButton.addEventListener("click", () => close());
      head.append(closeButton);
    }
    wrapper.append(head);

    const imageUrl = safeImageUrl(place.image);
    if (imageUrl) {
      const figure = document.createElement("figure");
      figure.className = "card-media";
      const img = document.createElement("img");
      img.src = imageUrl;
      img.alt = place.name;
      img.loading = "lazy";
      img.addEventListener("error", () => figure.remove());
      figure.append(img);
      wrapper.append(figure);
    }

    if (place.hours) {
      const hours = document.createElement("p");
      hours.className = "card-hours";
      hours.textContent = "开放：" + place.hours;
      wrapper.append(hours);
    }

    if (place.summary) {
      const summary = document.createElement("p");
      summary.className = "card-summary";
      summary.textContent = place.summary;
      wrapper.append(summary);
    }

    if (!options.preview && place.x != null && place.y != null && !place.parent && C.map?.showRoute) {
      const navBar = document.createElement("div");
      navBar.className = "card-nav-bar";
      const fromId = C.state.routeFromId;
      const fromPlace = fromId === "__me__" ? C.state.userPos : (fromId ? C.store.get(fromId) : null);

      if (fromPlace && fromPlace.id !== place.id) {
        const go = document.createElement("button");
        go.type = "button";
        go.className = "card-nav-btn card-nav-btn--primary";
        go.textContent = "沿路导航：从「" + fromPlace.name + "」到这里";
        go.addEventListener("click", () => {
          C.map.showRoute(fromPlace, place);
          if (fromId !== "__me__") C.state.routeFromId = null;
          if (isMobile()) close();
          else renderPlace(place.id, { mode, focusCard: false });
        });
        navBar.append(go);
      }

      const setStart = document.createElement("button");
      setStart.type = "button";
      setStart.className = fromPlace && fromPlace.id !== place.id ? "card-nav-btn" : "card-nav-btn card-nav-btn--primary";
      setStart.textContent = fromId === place.id
        ? "取消步行起点"
        : (fromPlace ? "改设这里为起点" : "从这里出发（步行导航）");
      setStart.addEventListener("click", () => {
        if (C.state.routeFromId === place.id) {
          C.state.routeFromId = null;
          C.toast("已取消步行起点");
        } else {
          C.state.routeFromId = place.id;
          C.toast("已设「" + place.name + "」为起点，点任意其他建筑即可规划沿路路线");
        }
        renderPlace(place.id, { mode, focusCard: false });
      });
      navBar.append(setStart);
      wrapper.append(navBar);
    }

    if ((place.facilities || []).length || (C.store && C.store.childrenOf && C.store.childrenOf(place.id).length)) {
      const facilities = facilitiesOf(place);
      const section = document.createElement("section");
      section.className = "card-section";
      const sectionTitle = document.createElement("h4");
      sectionTitle.textContent = "馆内设施";
      section.append(sectionTitle);
      const list = document.createElement("ul");
      list.className = "card-facilities";

      for (const facility of facilities) {
        const item = document.createElement("li");
        item.dataset.facility = facility.name;
        const url = safeUrl(facility.url);
        const row = document.createElement(url ? "a" : "div");
        row.className = "facility-row" + (url ? " is-link" : "");
        if (url) {
          row.href = url;
          row.target = "_blank";
          row.rel = "noopener noreferrer";
        }
        const name = document.createElement("span");
        name.className = "facility-name";
        name.textContent = facility.name;
        row.append(name);
        if (facility.note) {
          const note = document.createElement("small");
          note.className = "facility-note";
          note.textContent = facility.note;
          row.append(note);
        }
        if (facility.auth === "sso") row.append(badge("需校园网", "muted"));
        if (url) {
          const arrow = document.createElement("span");
          arrow.className = "facility-arrow";
          arrow.textContent = "↗";
          row.append(arrow);
        }
        item.append(row);
        list.append(item);
        if (options.focusFacility && (facility.placeId === options.focusFacility
          || facility.name === options.focusFacility)) {
          item.classList.add("is-focused");
        }
      }
      section.append(list);
      wrapper.append(section);
    }

    if (!options.preview && place.x != null && place.y != null && !place.parent) {
      const nearby = nearbySupplies(place);
      if (nearby.length) {
        const section = document.createElement("section");
        section.className = "card-section";
        const sectionTitle = document.createElement("h4");
        sectionTitle.textContent = "附近补给（点按连线测距）";
        section.append(sectionTitle);
        const list = document.createElement("ul");
        list.className = "card-nearby";
        for (const item of nearby) {
          const li = document.createElement("li");
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "nearby-row";
          const name = document.createElement("span");
          name.className = "nearby-name";
          name.textContent = item.label + " · " + item.place.name;
          const dist = document.createElement("span");
          dist.className = "nearby-dist";
          dist.textContent = "约 " + item.meters + "m · " + item.minutes + "分钟";
          btn.append(name, dist);
          btn.addEventListener("click", () => {
            C.map?.showRoute(place, item.place);
            if (isMobile()) close();
          });
          li.append(btn);
          list.append(li);
        }
        section.append(list);
        wrapper.append(section);
      }
    }

    const actions = collectActions(place);
    if (actions.length) {
      const actionWrap = document.createElement("div");
      actionWrap.className = "card-actions";
      for (const action of actions) {
        const url = safeUrl(action.url);
        if (url) {
          const link = document.createElement("a");
          link.className = "card-action";
          link.href = url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = action.label;
          const arrow = document.createElement("span");
          arrow.textContent = " ↗";
          link.append(arrow);
          actionWrap.append(link);
        } else if (action.path) {
          const note = document.createElement("p");
          note.className = "card-path";
          note.textContent = action.label + "：" + action.path;
          actionWrap.append(note);
        }
      }
      wrapper.append(actionWrap);
    }

    const source = document.createElement("p");
    source.className = "card-source";
    const parts = [];
    if (place.source) parts.push("来源：" + place.source);
    if (place.verifiedAt) parts.push("核对 " + place.verifiedAt);
    parts.push(confidenceLabel(place.confidence));
    source.textContent = parts.join(" · ");
    if (place.confidence === "estimated") source.classList.add("is-estimated");
    wrapper.append(source);

    if (place.parent) {
      const parent = C.store.get(place.parent);
      if (parent) {
        const back = document.createElement("p");
        back.className = "card-parent";
        back.textContent = "位于 " + parent.name + " 内";
        wrapper.append(back);
      }
    }

    const footer = document.createElement("div");
    footer.className = "card-footer";
    if (!options.preview) {
      if (C.editor) {
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "card-edit card-edit--primary";
        edit.textContent = C.state.editing ? "编辑这个地点" : "编辑 / 补充卡片";
        edit.addEventListener("click", () => {
          C.assistant?.close();
          C.editor.edit(place.id);
        });
        footer.append(edit);
      }
      if (!C.state.editing) {
        const report = document.createElement("button");
        report.type = "button";
        report.className = "card-edit";
        report.textContent = "信息有误？";
        report.addEventListener("click", () => {
          const template = "地点：" + place.name + "（" + place.id + "）\n问题：";
          copyText(template, "已复制反馈模板，可发给维护同学");
        });
        footer.append(report);
      }
    }
    if (!options.preview && place.custom) {
      const hint = document.createElement("span");
      hint.className = "card-hint";
      hint.textContent = "自建点位，可在标注模式修改";
      footer.append(hint);
    }
    if (footer.childElementCount) wrapper.append(footer);

    return wrapper;
  }

  function nearbySupplies(place) {
    if (!C.store || !C.store.distanceMeters) return [];
    const groups = [
      ["delivery", "最近外卖柜"],
      ["express", "最近快递站"],
      ["dining", "最近食堂"],
    ];
    const out = [];
    for (const [kind, label] of groups) {
      if (place.kind === kind) continue;
      let best = null;
      let bestRoute = null;
      for (const candidate of C.store.places) {
        if (candidate.id === place.id || candidate.hidden || candidate.parent) continue;
        if (candidate.kind !== kind || candidate.x == null || candidate.y == null) continue;
        const route = C.store.findRoute ? C.store.findRoute(place, candidate) : null;
        const meters = route ? route.meters : Math.round(C.store.distanceMeters(place, candidate));
        const minutes = route ? route.minutes : Math.max(1, Math.round((meters * 1.3) / 80));
        if (!bestRoute || meters < bestRoute.meters) {
          best = candidate;
          bestRoute = { meters, minutes };
        }
      }
      if (best && bestRoute) {
        out.push({ label, place: best, meters: bestRoute.meters, minutes: bestRoute.minutes });
      }
    }
    return out;
  }

  function collectActions(place) {
    const actions = Array.isArray(place.actions) ? place.actions.slice() : [];
    if (Array.isArray(place.links) && C.store && C.store.links) {
      for (const key of place.links) {
        const link = C.store.links[key];
        if (!link) continue;
        actions.push({ label: link.label, url: link.url, path: link.path, auth: link.auth });
      }
    }
    return actions;
  }

  function copyText(text, successMessage) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => C.toast(successMessage || "已复制"),
        () => console.log(text),
      );
    } else {
      console.log(text);
      C.toast(successMessage || "已输出到控制台");
    }
  }

  function renderPlace(id, options = {}) {
    const place = C.store.get(id);
    if (!place) {
      close();
      return;
    }
    currentId = place.id;
    mode = options.mode || "pinned";
    const mobile = isMobile();
    const content = buildCard(place, {
      preview: false,
      focusFacility: options.focusFacility,
    });

    if (mobile) {
      if (!sheet.hidden) sheetBody.replaceChildren(content);
      else {
        sheetBody.replaceChildren(content);
        sheet.hidden = false;
        backdrop.hidden = false;
        requestAnimationFrame(() => {
          sheet.classList.add("is-open");
          backdrop.classList.add("is-open");
        });
      }
      card.hidden = true;
      sheet.setAttribute("aria-modal", "false");
      sheet.setAttribute("aria-label", place.name + " 详情");
    } else {
      card.replaceChildren(content);
      card.hidden = false;
      sheet.hidden = true;
      backdrop.hidden = true;
      sheet.classList.remove("is-open");
      backdrop.classList.remove("is-open");
      positionCard();
    }

    if (options.focusCard && !mobile) {
      card.querySelector(".card-close")?.focus({ preventScroll: true });
    }
    if (options.focusCard && mobile) {
      sheetBody.querySelector(".card-close")?.focus({ preventScroll: true });
    }
  }

  function positionCard() {
    if (!currentId || isMobile() || card.hidden) return;
    const map = document.querySelector(".map");
    const anchor = C.map?.screenPosition(currentId);
    if (!map || !anchor) return;
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    const vw = map.clientWidth;
    const vh = map.clientHeight;
    let left = anchor.x - width / 2;
    let topPosition = anchor.y - height - 18;
    if (topPosition < 10) topPosition = anchor.y + 18;
    left = Math.min(Math.max(10, left), Math.max(10, vw - width - 10));
    topPosition = Math.min(Math.max(10, topPosition), Math.max(10, vh - height - 10));
    card.style.left = left + "px";
    card.style.top = topPosition + "px";
  }

  function preview(id) {
    if (!C.store.get(id)) return;
    if (mode === "pinned" && currentId) return;
    lastTrigger = null;
    renderPlace(id, { mode: "preview" });
  }

  function select(id, options = {}) {
    if (!C.store.get(id)) return;
    if (document.activeElement && document.activeElement !== document.body
      && !document.activeElement.closest(".place-card")) {
      lastTrigger = document.activeElement;
    }
    C.map?.setSelected(id);
    renderPlace(id, { ...options, mode: "pinned" });
  }

  function closePreview() {
    if (mode !== "preview") return;
    hide();
  }

  function close() {
    if (!mode && !currentId) return;
    hide();
    C.map?.clearSelected();
  }

  function hide() {
    card.hidden = true;
    sheet.classList.remove("is-open");
    backdrop.classList.remove("is-open");
    window.setTimeout(() => {
      if (!sheet.classList.contains("is-open")) {
        sheet.hidden = true;
        backdrop.hidden = true;
      }
    }, 180);
    currentId = null;
    mode = null;
    C.state.hoveredId = null;
    C.map?.holdPreview(false);
    if (lastTrigger && typeof lastTrigger.focus === "function" && document.contains(lastTrigger)) {
      lastTrigger.focus({ preventScroll: true });
    }
    lastTrigger = null;
  }

  function reposition() {
    if (!currentId || isMobile()) return;
    positionCard();
  }

  C.detail = {
    init,
    buildCard,
    select,
    preview,
    close,
    closePreview,
    reposition,
  };

  C.attach("detail", init);
})();
