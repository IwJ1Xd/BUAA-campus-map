/* 北航新生地图 · 应用入口
 * 负责：命名空间、全局状态、筛选、URL、模块启动、提示。
 * 约定：所有模块通过 Campus.attach(name, init) 注册，DOMContentLoaded 后按注册顺序初始化。
 */
(() => {
  const FILTERS = [
    { id: "all", label: "全部", kinds: null },
    { id: "supply", label: "新生补给", kinds: ["delivery", "express", "charging", "service"] },
    { id: "sport", label: "运动场馆", kinds: ["sport", "venue"] },
    { id: "campus", label: "教学地标", kinds: ["landmark", "garden"] },
    { id: "dining", label: "食堂", kinds: ["dining"] },
    { id: "housing", label: "宿舍公寓", kinds: ["housing"] },
    { id: "gate", label: "出入口", kinds: ["gate"] },
    { id: "amap", label: "高德导入", kinds: ["amap"] },
  ];

  const state = {
    selectedId: null,
    hoveredId: null,
    routeFromId: null,
    userPos: null,
    filter: "all",
    editing: false,
    assistantOpen: false,
    debug: false,
  };

  const listeners = new Map();
  let booted = false;
  let toastTimer = 0;

  const Campus = {
    modules: [],
    state,
    filters: FILTERS,

    attach(name, init) {
      this.modules.push({ name, init });
      return this;
    },

    on(type, handler) {
      const list = listeners.get(type) || [];
      list.push(handler);
      listeners.set(type, list);
      return () => {
        const next = (listeners.get(type) || []).filter((fn) => fn !== handler);
        listeners.set(type, next);
      };
    },

    emit(type, detail) {
      for (const handler of listeners.get(type) || []) {
        try {
          handler(detail);
        } catch (error) {
          console.error("[campus] " + type, error);
        }
      }
    },

    categories() {
      return (this.store && this.store.categories)
        || (globalThis.campusMapData && globalThis.campusMapData.categories)
        || {};
    },

    filterKinds() {
      const filter = FILTERS.find((item) => item.id === state.filter) || FILTERS[0];
      if (!filter.kinds) return new Set(Object.keys(this.categories()));
      return new Set(filter.kinds);
    },

    syncFilterBar() {
      const bar = document.getElementById("layer-bar");
      if (!bar) return;
      for (const button of bar.querySelectorAll("button[data-filter]")) {
        const active = button.dataset.filter === state.filter;
        button.setAttribute("aria-pressed", String(active));
        button.classList.toggle("is-active", active);
      }
    },

    setFilter(id, options = {}) {
      const next = FILTERS.some((item) => item.id === id) ? id : "all";
      state.filter = next;
      this.syncFilterBar();
      this.emit("filter:change", next);
      if (options.url !== false) this.updateUrl("layer", next === "all" ? null : next);
    },

    showPlace(id, options = {}) {
      const store = this.store;
      if (!store) return false;
      const place = store.get(id);
      if (!place) {
        this.toast("没有找到这个地点");
        return false;
      }
      if (place.hidden) {
        this.toast("这个地点已被隐藏，可在标注模式里恢复");
        return false;
      }
      if (place.pending) {
        this.toast("这个地点还没定位，先在标注模式里点一下地图");
        if (state.editing && this.editor) this.editor.locate(id);
        return false;
      }
      if (place.parent) {
        const parent = store.get(place.parent);
        if (!parent || parent.hidden) {
          this.toast("所属地点不可用");
          return false;
        }
        if (state.filter !== "all" && !this.filterKinds().has(parent.kind)) {
          this.setFilter("all");
          this.toast("已切回「全部」以显示「" + parent.name + "」");
        }
        this.map?.focus(parent, options);
        this.detail?.select(parent.id, { ...options, focusFacility: id });
        state.selectedId = parent.id;
        this.updateUrl("place", parent.id);
        return true;
      }
      if (state.filter !== "all" && !this.filterKinds().has(place.kind)) {
        this.setFilter("all");
        this.toast("已切回「全部」以显示「" + place.name + "」");
      }
      this.map?.focus(place, options);
      this.detail?.select(place.id, options);
      state.selectedId = place.id;
      this.updateUrl("place", place.id);
      return true;
    },

    previewPlace(id) {
      if (!this.detail) return;
      if (state.selectedId) return;
      this.detail.preview(id);
    },

    openAssistant(prefill = "", send = false) {
      if (!this.assistant) {
        this.toast("问答模块还没有加载");
        return;
      }
      this.editor?.close();
      this.assistant.open(prefill, send);
    },

    openEditor() {
      if (!this.editor) {
        this.toast("维护模块还没有加载");
        return;
      }
      this.assistant?.close();
      this.editor.open();
    },

    ask(text) {
      this.assistant?.ask(text);
    },

    toast(message, kind = "info") {
      const element = document.getElementById("toast");
      if (!element) return;
      element.textContent = message;
      element.dataset.kind = kind;
      element.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => {
        element.hidden = true;
      }, kind === "error" ? 5000 : 3200);
    },

    updateUrl(key, value) {
      if (typeof history === "undefined" || typeof location === "undefined") return;
      try {
        const url = new URL(location.href);
        if (value === null || value === undefined || value === "") url.searchParams.delete(key);
        else url.searchParams.set(key, value);
        history.replaceState(null, "", url.toString());
      } catch {
        /* 个别浏览器在 file:// 下不允许改地址，忽略即可 */
      }
    },

    boot() {
      if (booted) return;
      booted = true;

      const params = new URLSearchParams(location.search);
      const requestedFilter = params.get("layer");
      state.filter = FILTERS.some((item) => item.id === requestedFilter) ? requestedFilter : "all";

      const bar = document.getElementById("layer-bar");
      if (bar) {
        for (const filter of FILTERS) {
          const button = document.createElement("button");
          button.type = "button";
          button.dataset.filter = filter.id;
          button.textContent = filter.label;
          button.addEventListener("click", () => this.setFilter(filter.id));
          bar.append(button);
        }
      }
      this.syncFilterBar();

      for (const module of this.modules) {
        try {
          module.init();
        } catch (error) {
          console.error("[campus] 模块初始化失败：" + module.name, error);
        }
      }

      document.getElementById("route-guide")?.addEventListener("click", () => {
        if (state.userPos) {
          state.routeFromId = "__me__";
          this.toast("已将「我的位置」设为起点，点地图上任意建筑即可沿路导航");
        } else {
          this.toast("点地图右下角定位图标或任意建筑卡片里的「从这里出发」，再点终点即可沿路导航");
        }
      });
      document.getElementById("ai-toggle")?.addEventListener("click", () => {
        if (state.assistantOpen) this.assistant?.close();
        else this.openAssistant();
      });
      document.getElementById("edit-toggle")?.addEventListener("click", () => {
        if (state.editing) this.editor?.close();
        else this.openEditor();
      });
      document.getElementById("ask-ai-link")?.addEventListener("click", () => this.openAssistant());

      const place = params.get("place");
      const query = params.get("q");
      const ask = params.get("ask");
      if (query) this.search?.(query);
      if (place) window.setTimeout(() => this.showPlace(place), 0);
      if (ask) window.setTimeout(() => this.openAssistant(ask, true), 0);
      if (params.get("edit") === "1") window.setTimeout(() => this.openEditor(), 0);
      if (params.get("debug") === "1") this.map?.setDebug(true);
    },
  };

  globalThis.Campus = Campus;

  if (typeof document !== "undefined") {
    if (document.readyState === "complete") {
      Campus.boot();
    } else {
      document.addEventListener("DOMContentLoaded", () => Campus.boot());
    }
  }
})();
