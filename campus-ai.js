/* 北航新生地图 · 校园问答
 * 本地知识库优先；可选大模型只做"基于检索资料的改写"，不引入资料外事实。
 */
(() => {
  const C = globalThis.Campus;
  if (!C) return;

  const FAQ_DRAFT_KEY = "campus.faq.draft.v1";
  const CONFIG = globalThis.campusAiConfig || { mode: "local", endpoint: "", model: "deepseek-chat", timeoutMs: 20000 };
  const MOBILE = "(max-width: 830px)";
  const THRESHOLD = 0.45;
  const ANCHORS = [
    ["new-main", "新主楼"],
    ["library", "图书馆"],
    ["dayuncun-1", "大运村"],
    ["student-15", "北区宿舍"],
  ];

  function faqData() {
    return globalThis.campusFaqData || { version: 1, updatedAt: "", entries: [] };
  }

  function loadFaqDraft() {
    try {
      const raw = localStorage.getItem(FAQ_DRAFT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.entries)) globalThis.campusFaqData = parsed;
    } catch {
      /* ignore */
    }
  }

  let assistant;
  let messagesBox;
  let suggestionsBox;
  let input;
  let form;
  let modeBadge;
  let closeButton;
  let busy = false;
  let lastEntry = null;
  let mode = "local";

  function init() {
    assistant = document.getElementById("assistant");
    messagesBox = document.getElementById("assistant-messages");
    suggestionsBox = document.getElementById("assistant-suggestions");
    input = document.getElementById("assistant-text");
    form = document.getElementById("assistant-form");
    modeBadge = document.getElementById("assistant-mode");
    closeButton = document.getElementById("assistant-close");
    if (!assistant || !messagesBox || !form) return;

    loadFaqDraft();
    mode = CONFIG.mode === "local" || !CONFIG.endpoint ? "local" : "llm";
    syncModeBadge();

    closeButton.addEventListener("click", close);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      ask(input.value);
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        form.requestSubmit();
      }
    });
    input.addEventListener("input", autoGrow);

    renderSuggestions([
      ["校园卡丢了怎么办", "校园卡丢了怎么办"],
      ["羽毛球怎么预约", "羽毛球怎么预约"],
      ["快递/外卖在哪取", "快递和外卖在哪取"],
      ["带我去北门", "带我去北门"],
    ]);
    addWelcome();
  }

  function syncModeBadge() {
    if (!modeBadge) return;
    modeBadge.textContent = mode === "llm" ? "AI 在线" : "离线知识库";
    modeBadge.dataset.mode = mode;
  }

  function addWelcome() {
    const card = element("div", "assistant-answer");
    card.append(element("p", "assistant-lead", "我是航小导。问校园卡、快递、场馆预约这些搜不到的事。"));
    card.append(element("p", "assistant-sub", "我只回答核对过的内容，会标出处；办理信息以学校最新通知为准。"));
    const note = element("p", "assistant-source", "知识库更新于 " + (faqData().updatedAt || "2026-11"));
    card.append(note);
    appendBot(card);
  }

  function open(prefill = "", send = false) {
    assistant.hidden = false;
    requestAnimationFrame(() => assistant.classList.add("is-open"));
    C.state.assistantOpen = true;
    document.body.classList.add("assistant-open");
    if (prefill) input.value = prefill;
    autoGrow();
    if (send && prefill) {
      ask(prefill);
    } else {
      input.focus({ preventScroll: true });
      scrollBottom();
    }
  }

  function close() {
    assistant.classList.remove("is-open");
    window.setTimeout(() => {
      if (!assistant.classList.contains("is-open")) assistant.hidden = true;
    }, 200);
    C.state.assistantOpen = false;
    document.body.classList.remove("assistant-open");
    C.updateUrl("ask", null);
  }

  function ask(text, options = {}) {
    const question = String(text || "").trim();
    if (!question || busy) return;
    if (assistant.hidden) open();
    addUser(question);
    input.value = "";
    autoGrow();
    C.updateUrl("ask", question);
    run(question, options);
  }

  async function run(question, options) {
    busy = true;
    form.querySelector("button")?.setAttribute("disabled", "disabled");
    try {
      if (/最近/.test(question)) {
        const kind = nearestKind(question);
        if (kind) askAnchor(question, kind);
        else askKind(question);
        return;
      }

      if (isCommand(question)) {
        const placeQuery = stripCommand(question);
        const matches = (placeQuery ? C.store.search(placeQuery) : [])
          .filter((match) => !match.place.pending);
        if (matches.length && matches[0].rank <= 3) {
          const place = matches[0].place;
          const card = element("div", "assistant-answer");
          card.append(element("h3", null, "已找到：" + place.name));
          card.append(element("p", null, "已在地图上定位。点下面的按钮可以重新打开卡片。"));
          card.append(placeChip(place));
          appendBot(card);
          C.showPlace(place.id, { focusCard: true });
          close();
          return;
        }
      }

      if (lastEntry && /^(那|还有|如果|再问)/.test(question)) {
        const retry = retrieve(lastEntry.title + " " + question);
        if (retry.best && retry.best.score >= THRESHOLD) {
          await respondWith(retry.best.entry, retry.results, question);
          return;
        }
      }

      const retrieval = retrieve(question);
      if (retrieval.best && retrieval.best.score >= THRESHOLD) {
        await respondWith(retrieval.best.entry, retrieval.results, question);
        return;
      }

      const placeMatches = C.store.search(question)
        .filter((match) => !match.place.pending);
      if (placeMatches.length && placeMatches[0].rank <= 3) {
        const place = placeMatches[0].place;
        const card = element("div", "assistant-answer");
        card.append(element("p", null, "你可能是想找这个地点："));
        card.append(placeChip(place));
        appendBot(card);
        return;
      }

      fallback(question, retrieval.results);
    } finally {
      busy = false;
      form.querySelector("button")?.removeAttribute("disabled");
      scrollBottom();
    }
  }

  async function respondWith(entry, results, question) {
    lastEntry = entry;
    if (mode === "llm") {
      try {
        const answer = await askLLM(question, results);
        const card = element("div", "assistant-answer");
        card.append(element("h3", null, entry.title));
        const text = element("p", "assistant-llm");
        text.textContent = answer;
        card.append(text);
        appendEntryExtras(card, entry);
        appendBot(card);
        return;
      } catch (error) {
        mode = "local";
        syncModeBadge();
        const card = localCard(entry);
        card.append(element("p", "assistant-source", "AI 暂时不可用，已切回离线知识库。"));
        appendBot(card);
        return;
      }
    }
    appendBot(localCard(entry));
  }

  function localCard(entry) {
    const card = element("div", "assistant-answer");
    card.append(element("h3", null, entry.title));
    if (entry.answer) card.append(element("p", null, entry.answer));
    if (Array.isArray(entry.steps) && entry.steps.length) {
      const list = document.createElement("ol");
      for (const step of entry.steps) {
        const item = document.createElement("li");
        item.textContent = step;
        list.append(item);
      }
      card.append(list);
    }
    appendEntryExtras(card, entry);
    return card;
  }

  function appendEntryExtras(card, entry) {
    const links = (entry.links || [])
      .map((key) => C.store.links && C.store.links[key])
      .filter(Boolean);
    if (links.length) {
      const wrap = element("div", "assistant-links");
      for (const link of links) {
        const url = safeUrl(link.url);
        if (url) {
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.target = "_blank";
          anchor.rel = "noopener noreferrer";
          anchor.textContent = link.label + " ↗";
          wrap.append(anchor);
        } else if (link.path) {
          const path = element("span", "assistant-path", link.label + "：" + link.path);
          wrap.append(path);
        }
      }
      card.append(wrap);
    }

    const places = (entry.places || [])
      .map((id) => C.store.get(id))
      .filter((place) => place && !place.hidden);
    if (places.length) {
      const wrap = element("div", "assistant-places");
      wrap.append(element("span", "assistant-label", places.length > 1 ? "在地图上查看：" : "在地图上查看："));
      for (const place of places) wrap.append(placeChip(place));
      card.append(wrap);
    }

    const parts = [];
    if (entry.source && entry.source.length) parts.push("来源：" + entry.source.join("；"));
    if (entry.verifiedAt) parts.push("核对 " + entry.verifiedAt);
    if (entry.confidence === "estimated") parts.push("位置/信息待核");
    if (parts.length) card.append(element("p", "assistant-source", parts.join(" · ")));
  }

  function placeChip(place) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "place-chip";
    button.textContent = place.name;
    button.addEventListener("click", () => {
      C.showPlace(place.id, { focusCard: true });
      close();
    });
    return button;
  }

  function fallback(question, results) {
    const card = element("div", "assistant-answer");
    card.append(element("h3", null, "这个我还没收录"));
    card.append(element("p", null, "别急，你可以先问辅导员或一站式服务大厅；也可以把这个问题的答案补进知识库。"));
    if (results.length) {
      const wrap = element("div", "assistant-suggest");
      wrap.append(element("span", "assistant-label", "你可能想问："));
      for (const result of results.slice(0, 3)) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "suggest-chip";
        button.textContent = result.entry.title;
        button.addEventListener("click", () => ask(result.entry.title));
        wrap.append(button);
      }
      card.append(wrap);
    }
    appendBot(card);
  }

  function askKind(question) {
    const card = element("div", "assistant-answer");
    card.append(element("p", null, "找哪一类的最近地点？"));
    const wrap = element("div", "assistant-suggest");
    for (const [kind, label] of [["express", "快递站"], ["delivery", "外卖柜"], ["charging", "充电桩"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "suggest-chip";
      button.textContent = label;
      button.addEventListener("click", () => askAnchor(question, kind));
      wrap.append(button);
    }
    card.append(wrap);
    appendBot(card);
  }

  function askAnchor(question, kind) {
    const card = element("div", "assistant-answer");
    card.append(element("p", null, "你现在在哪附近？我按直线距离估一下。"));
    const wrap = element("div", "assistant-suggest");
    for (const [id, label] of ANCHORS) {
      if (!C.store.get(id)) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "suggest-chip";
      button.textContent = label;
      button.addEventListener("click", () => nearest(id, kind));
      wrap.append(button);
    }
    card.append(wrap);
    appendBot(card);
  }

  function nearest(anchorId, kind) {
    const anchor = C.store.get(anchorId);
    if (!anchor || anchor.x == null) {
      appendBot(simple("这个参照点没有坐标，换一个试试。"));
      return;
    }
    const candidates = C.store.places.filter((place) => !place.hidden && !place.parent
      && place.kind === kind && place.x != null && place.y != null);
    if (!candidates.length) {
      appendBot(simple("这一类地点还没收录坐标，先在维护模式里加一个吧。"));
      return;
    }
    const ranked = candidates
      .map((place) => {
        const route = C.store.findRoute ? C.store.findRoute(anchor, place) : null;
        const meters = route ? route.meters : Math.round(C.store.distanceMeters(anchor, place));
        const minutes = route ? route.minutes : Math.max(1, Math.round((meters * 1.3) / 80));
        return { place, meters, minutes, isRoad: Boolean(route && route.isRoad) };
      })
      .sort((a, b) => a.meters - b.meters);
    const top = ranked[0];
    const card = element("div", "assistant-answer");
    card.append(element("h3", null, "离" + anchor.name + "最近的是 " + top.place.name));
    card.append(element("p", null, (top.isRoad ? "沿路距离约 " : "直线距离约 ")
      + top.meters + " 米（步行约 " + top.minutes + " 分钟）。"));
    card.append(placeChip(top.place));
    appendBot(card);
    C.map?.showRoute(anchor, top.place);
    close();
  }

  function simple(text) {
    const card = element("div", "assistant-answer");
    card.append(element("p", null, text));
    return card;
  }

  function retrieve(query) {
    const normalized = C.store.normalize(query);
    const scored = (faqData().entries || [])
      .map((entry) => ({ entry, score: scoreEntry(entry, query, normalized) }))
      .sort((a, b) => b.score - a.score);
    return {
      best: scored[0] && scored[0].score >= 0.25 ? scored[0] : null,
      results: scored.filter((item) => item.score >= 0.2),
    };
  }

  function scoreEntry(entry, query, normalizedQuery) {
    const keys = [entry.title, ...(entry.aliases || []), ...(entry.tags || [])];
    let score = 0;
    for (const key of keys) {
      const value = C.store.normalize(key);
      if (!value) continue;
      if (value === normalizedQuery) score = Math.max(score, 1);
      else if (value.includes(normalizedQuery) || normalizedQuery.includes(value)) score = Math.max(score, 0.8);
      else score = Math.max(score, 0.55 * C.store.bigram(key, query));
    }
    const body = [entry.title, entry.answer, ...(entry.steps || [])].join(" ");
    score = Math.max(score, 0.25 * C.store.bigram(body, query));
    for (const tag of entry.tags || []) {
      const value = C.store.normalize(tag);
      if (value && normalizedQuery.includes(value)) score = Math.max(score, 0.65);
    }
    return score;
  }

  function isCommand(question) {
    return /(带我去|我要去|怎么去|怎么走|在哪里|在哪)/.test(question);
  }

  function stripCommand(question) {
    return question
      .replace(/(带我去|我要去|怎么去|怎么走|在哪里|在哪|位置|麻烦|请问|一下)/g, " ")
      .trim();
  }

  function nearestKind(question) {
    if (/快递/.test(question)) return "express";
    if (/外卖/.test(question)) return "delivery";
    if (/充电|电动车|电瓶车/.test(question)) return "charging";
    return "";
  }

  async function askLLM(question, results) {
    const endpoint = CONFIG.endpoint || "/api/chat";
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = setTimeout(() => controller?.abort(), CONFIG.timeoutMs || 20000);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller ? controller.signal : undefined,
        body: JSON.stringify({
          question,
          context: results.slice(0, 3).map(({ entry }) => ({
            id: entry.id,
            title: entry.title,
            answer: entry.answer,
            steps: entry.steps,
          })),
        }),
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();
      if (typeof data.answer !== "string" || !data.answer.trim()) throw new Error("空回答");
      mode = "llm";
      syncModeBadge();
      return data.answer.trim();
    } finally {
      clearTimeout(timer);
    }
  }

  function addUser(text) {
    const message = element("div", "msg msg--user");
    message.textContent = text;
    messagesBox.append(message);
    scrollBottom();
  }

  function appendBot(node) {
    const message = element("div", "msg msg--bot");
    message.append(node);
    messagesBox.append(message);
    scrollBottom();
  }

  function scrollBottom() {
    messagesBox.scrollTop = messagesBox.scrollHeight;
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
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

  function renderSuggestions(items) {
    if (!suggestionsBox) return;
    suggestionsBox.replaceChildren();
    for (const [label, question] of items) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "suggest-chip";
      button.textContent = label;
      button.addEventListener("click", () => ask(question));
      suggestionsBox.append(button);
    }
  }

  function autoGrow() {
    if (!input) return;
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
  }

  C.assistant = {
    init,
    open,
    close,
    ask,
    retrieve,
  };

  C.attach("assistant", init);
})();
