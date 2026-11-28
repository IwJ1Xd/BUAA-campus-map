/* 北航新生地图 · 维护模式
 * 新增/修改/删除地点、批量导入、待定位队列、导出/发布、备份恢复。
 */
(() => {
  const C = globalThis.Campus;
  if (!C) return;

  const MOBILE = "(max-width: 830px)";
  const HEADER_ALIASES = {
    name: ["name", "名称", "地点", "地点名"],
    kind: ["kind", "category", "分类", "类型"],
    aliases: ["aliases", "alias", "别名", "俗称", "别名/俗称"],
    location: ["location", "位置", "位置描述"],
    hours: ["hours", "开放时间", "时间"],
    summary: ["summary", "介绍", "简介", "一句话介绍"],
    source: ["source", "来源"],
    verifiedat: ["verifiedat", "核对日期", "日期"],
    x: ["x", "横坐标"],
    y: ["y", "纵坐标"],
    minzoom: ["minzoom", "可见倍数", "最小倍数", "缩放倍数"],
    parent: ["parent", "所属", "所属地点"],
    confidence: ["confidence", "可信度", "置信度"],
  };
  const KIND_ALIASES = {
    外卖: "delivery", 外卖柜: "delivery",
    快递: "express", 快递站: "express", 驿站: "express",
    充电: "charging", 充电桩: "charging",
    服务: "service", 办事: "service", 打印: "service", 超市: "service",
    场馆: "venue", 体育: "sport", 运动: "sport", 球场: "sport",
    教学: "landmark", 地标: "landmark",
    食堂: "dining", 餐饮: "dining", 餐厅: "dining", 饭堂: "dining",
    公寓: "housing", 宿舍: "housing",
    绿地: "garden", 园林: "garden",
    出入口: "gate", 校门: "gate", 门: "gate",
    高德: "amap", 高德导入: "amap",
  };

  let editor;
  let banner;
  let tabs;
  let listPanel;
  let importPanel;
  let pendingPanel;
  let faqPanel;
  let formPanel;
  let form;
  let formTitle;
  let formError;
  let formDuplicate;
  let formDelete;
  let formRestore;
  let formBack;
  let formContinuous;
  let previewBox;
  let facilityRows;
  let actionRows;
  let importText;
  let importPreview;
  let importApply;
  let importFile;
  let imageFile;
  let pickBar;
  let pickCancel;
  let editorList;
  let editorSearch;
  let statusFilter;
  let scopeButtons;
  let changesBox;
  let changesCount;
  let changesList;
  let pendingList;
  let pendingCount;
  let faqList;
  let faqCount;
  let faqForm;
  let faqFormTitle;
  let faqDelete;
  let faqPublish;
  let backupsBox;
  let editorPublish;
  let editorDiscard;

  let editingId = null;
  let editingFaqId = null;
  let listScope = "custom";
  let listStatus = "all";
  let pickRequest = null;
  let formDirty = false;
  let canPublish = false;
  let previewTimer = 0;
  let parsedRows = [];
  let parsedErrors = [];
  let parsedWarnings = [];
  let mobile = null;

  function init() {
    editor = document.getElementById("editor");
    banner = document.getElementById("editor-banner");
    tabs = [...document.querySelectorAll(".editor-tabs button[data-tab]")];
    listPanel = document.querySelector('[data-panel="list"]');
    importPanel = document.querySelector('[data-panel="import"]');
    pendingPanel = document.querySelector('[data-panel="pending"]');
    faqPanel = document.querySelector('[data-panel="faq"]');
    formPanel = document.getElementById("editor-form-panel");
    form = document.getElementById("place-form");
    formTitle = document.getElementById("form-title");
    formError = document.getElementById("form-error");
    formDuplicate = document.getElementById("form-duplicate");
    formDelete = document.getElementById("form-delete");
    formRestore = document.getElementById("form-restore");
    formBack = document.getElementById("form-back");
    formContinuous = document.getElementById("form-continuous");
    previewBox = document.getElementById("editor-preview");
    facilityRows = document.getElementById("facility-rows");
    actionRows = document.getElementById("action-rows");
    importText = document.getElementById("import-text");
    importPreview = document.getElementById("import-preview");
    importApply = document.getElementById("import-apply");
    importFile = document.getElementById("import-file");
    imageFile = document.getElementById("image-file");
    pickBar = document.getElementById("pick-bar");
    pickCancel = document.getElementById("pick-cancel");
    editorList = document.getElementById("editor-list");
    editorSearch = document.getElementById("editor-search");
    statusFilter = document.getElementById("editor-status-filter");
    scopeButtons = [...document.querySelectorAll(".editor-scope button[data-scope]")];
    changesBox = document.getElementById("editor-changes");
    changesCount = document.getElementById("changes-count");
    changesList = document.getElementById("changes-list");
    pendingList = document.getElementById("pending-list");
    pendingCount = document.getElementById("pending-count");
    faqList = document.getElementById("faq-list");
    faqCount = document.getElementById("faq-count");
    faqForm = document.getElementById("faq-form");
    faqFormTitle = document.getElementById("faq-form-title");
    faqDelete = document.getElementById("faq-delete");
    faqPublish = document.getElementById("faq-publish");
    backupsBox = document.getElementById("editor-backups");
    editorPublish = document.getElementById("editor-publish");
    editorDiscard = document.getElementById("editor-discard");
    mobile = window.matchMedia(MOBILE);

    if (!editor || !form) return;
    buildKindOptions();

    document.getElementById("editor-close")?.addEventListener("click", close);
    document.getElementById("editor-new")?.addEventListener("click", () => {
      armCreate();
    });
    document.getElementById("editor-export")?.addEventListener("click", exportOverlay);
    editorPublish.addEventListener("click", publishOverlay);
    editorDiscard?.addEventListener("click", discardDraft);

    for (const tab of tabs) {
      tab.addEventListener("click", () => switchTab(tab.dataset.tab));
    }
    editorSearch?.addEventListener("input", renderList);
    statusFilter?.addEventListener("change", () => {
      listStatus = statusFilter.value || "all";
      renderList();
    });
    for (const button of scopeButtons) {
      button.addEventListener("click", () => {
        listScope = button.dataset.scope === "all" ? "all" : "custom";
        for (const item of scopeButtons) {
          item.classList.toggle("is-active", item.dataset.scope === listScope);
        }
        renderList();
      });
    }

    form.addEventListener("input", (event) => {
      if (event.target === formContinuous) return;
      formDirty = true;
      schedulePreview();
    });
    form.addEventListener("change", (event) => {
      if (event.target === formContinuous) return;
      formDirty = true;
      schedulePreview();
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      saveForm();
    });
    formBack.addEventListener("click", () => {
      if (!confirmDiscard()) return;
      formDirty = false;
      showList();
    });
    document.getElementById("pick-point")?.addEventListener("click", () => beginPick({ kind: "coords" }));
    document.getElementById("facility-add")?.addEventListener("click", () => {
      facilityRows.append(repeatRow("facility", {}));
      preview();
    });
    document.getElementById("action-add")?.addEventListener("click", () => {
      actionRows.append(repeatRow("action", {}));
      preview();
    });
    formDuplicate?.addEventListener("click", duplicateCurrent);
    formDelete.addEventListener("click", deleteCurrent);
    formRestore.addEventListener("click", restoreCurrent);
    pickCancel?.addEventListener("click", cancelPick);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && pickRequest) {
        event.preventDefault();
        cancelPick();
      }
    });
    window.addEventListener("beforeunload", (event) => {
      const hasUnsaved = formDirty
        || (!C.store.storageOK && Object.keys(C.store.draft.places || {}).length > 0);
      if (hasUnsaved) {
        event.preventDefault();
        event.returnValue = "";
      }
    });

    document.getElementById("import-parse")?.addEventListener("click", parseImport);
    document.getElementById("import-template")?.addEventListener("click", downloadTemplateCsv);
    document.getElementById("export-csv")?.addEventListener("click", exportCsv);
    importApply.addEventListener("click", applyImport);
    document.getElementById("faq-new")?.addEventListener("click", () => openFaqForm(null));
    document.getElementById("faq-export")?.addEventListener("click", exportFaq);
    faqPublish?.addEventListener("click", publishFaq);
    document.getElementById("faq-cancel")?.addEventListener("click", closeFaqForm);
    faqDelete?.addEventListener("click", deleteFaq);
    faqForm?.addEventListener("submit", (event) => {
      event.preventDefault();
      saveFaq();
    });
    importFile?.addEventListener("change", handleFile);
    imageFile?.addEventListener("change", handleImageFile);
    document.getElementById("image-clear")?.addEventListener("click", () => {
      const field = form.elements.namedItem("image");
      if (!field || !field.value) return;
      field.value = "";
      formDirty = true;
      preview();
      C.toast("已清除卡片配图，记得保存");
    });

    C.on("store:change", () => {
      renderChanges();
      renderList();
      renderPending();
      renderBackups();
      refreshBanner();
      C.search?.refreshDirectory?.();
    });
  }

  function buildKindOptions() {
    const select = form.elements.namedItem("kind");
    if (!select) return;
    select.replaceChildren();
    for (const [id, category] of Object.entries(C.store.categories)) {
      if (id === "road") continue;
      const option = document.createElement("option");
      option.value = id;
      option.textContent = category.label;
      select.append(option);
    }
    const road = document.createElement("option");
    road.value = "road";
    road.textContent = "校园道路";
    select.append(road);
  }

  function open() {
    if (!editor.hidden) return;
    editor.hidden = false;
    editor.classList.remove("is-collapsed");
    C.state.editing = true;
    document.body.classList.add("editor-open");
    C.updateUrl("edit", "1");
    switchTab("list");
    renderAll();
    C.search?.refreshDirectory?.();
    checkPublish();
  }

  function close() {
    if (!confirmDiscard()) return;
    cancelPick();
    editor.hidden = true;
    C.state.editing = false;
    document.body.classList.remove("editor-open");
    C.updateUrl("edit", null);
    C.search?.refreshDirectory?.();
  }

  function edit(id) {
    if (editor.hidden) open();
    if (!confirmDiscard()) return;
    const place = C.store.get(id);
    if (!place) {
      C.toast("这个地点已经不存在了", "error");
      return;
    }
    showForm(place);
  }

  function locate(id) {
    if (editor.hidden) open();
    beginPick({ kind: "locate", id });
  }

  function switchTab(name) {
    for (const tab of tabs) tab.classList.toggle("is-active", tab.dataset.tab === name);
    listPanel.hidden = name !== "list";
    importPanel.hidden = name !== "import";
    pendingPanel.hidden = name !== "pending";
    if (faqPanel) faqPanel.hidden = name !== "faq";
    formPanel.hidden = true;
    if (name === "list") renderList();
    if (name === "pending") renderPending();
    if (name === "import") refreshBanner();
    if (name === "faq") renderFaqList();
  }

  function showList() {
    switchTab("list");
    formPanel.hidden = true;
    renderAll();
  }

  function showForm(place, coords = null) {
    editingId = place ? place.id : null;
    formDirty = false;
    formError.hidden = true;
    formTitle.textContent = place ? "编辑：" + place.name : "新增地点";
    if (formDuplicate) formDuplicate.hidden = !place;
    formDelete.hidden = !place;
    formDelete.textContent = place ? (place.custom ? "删除这个地点" : "隐藏这个地点") : "删除 / 隐藏";
    formRestore.hidden = !place || (!place.overridden && !place.hidden);
    formRestore.textContent = place && place.custom ? "恢复显示" : "恢复官方";

    populateParents(place);
    const fields = form.elements;
    fields.namedItem("name").value = place ? place.name : "";
    fields.namedItem("kind").value = place ? place.kind : "service";
    fields.namedItem("parent").value = place && place.parent ? place.parent : "";
    fields.namedItem("aliases").value = place ? place.aliases.join("\n") : "";
    fields.namedItem("location").value = place ? place.location : "";
    fields.namedItem("hours").value = place ? place.hours : "";
    fields.namedItem("summary").value = place ? place.summary : "";
    fields.namedItem("image").value = place && place.image ? place.image : "";
    fields.namedItem("x").value = place && place.x != null ? place.x : (coords ? round(coords.x) : "");
    fields.namedItem("y").value = place && place.y != null ? place.y : (coords ? round(coords.y) : "");
    fields.namedItem("minZoom").value = place && place.minZoom != null ? place.minZoom : "";
    if (fields.namedItem("labelSide")) {
      const defaultSide = coords && coords.x > 1050 ? "left" : "right";
      fields.namedItem("labelSide").value = place ? (place.labelSide || "right") : defaultSide;
    }
    if (fields.namedItem("labelBelow")) fields.namedItem("labelBelow").checked = Boolean(place && place.labelBelow);
    if (fields.namedItem("vertical")) fields.namedItem("vertical").checked = Boolean(place && place.vertical);
    fields.namedItem("source").value = place ? place.source : "";
    fields.namedItem("verifiedAt").value = place ? place.verifiedAt : today();
    fields.namedItem("confidence").value = place ? place.confidence : "estimated";
    fields.namedItem("hidden").checked = place ? place.hidden : false;
    fields.namedItem("example").checked = place ? place.example : false;

    facilityRows.replaceChildren();
    if (place) for (const facility of place.facilities) facilityRows.append(repeatRow("facility", facility));
    actionRows.replaceChildren();
    if (place) for (const action of place.actions) actionRows.append(repeatRow("action", action));

    listPanel.hidden = true;
    importPanel.hidden = true;
    pendingPanel.hidden = true;
    if (faqPanel) faqPanel.hidden = true;
    formPanel.hidden = false;
    editor.querySelector(".editor-body")?.scrollTo({ top: 0 });
    if (place && !place.pending && !place.hidden && !(mobile && mobile.matches)) {
      C.map?.focus(place);
    }
    preview();
    window.setTimeout(() => fields.namedItem("name").focus({ preventScroll: true }), 30);
  }

  function populateParents(place) {
    const select = form.elements.namedItem("parent");
    const previous = place && place.parent ? place.parent : "";
    select.replaceChildren();
    const none = document.createElement("option");
    none.value = "";
    none.textContent = "不挂在其他地点下";
    select.append(none);
    const options = C.store.places
      .filter((item) => !item.parent && !item.hidden && item.id !== editingId)
      .sort((a, b) => a.name.localeCompare(b.name, "zh"));
    for (const item of options) {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = item.name;
      select.append(option);
    }
    if (previous && !options.some((item) => item.id === previous)) {
      const hidden = document.createElement("option");
      hidden.value = previous;
      hidden.textContent = previous + "（已隐藏）";
      select.append(hidden);
    }
    select.value = previous;
  }

  function repeatRow(type, data) {
    const row = document.createElement("div");
    row.className = "repeat-row repeat-row--" + type;
    row.dataset.placeId = data.placeId || "";

    const fields = type === "facility"
      ? [
        { key: "name", placeholder: "设施名称" },
        { key: "note", placeholder: "说明（可选）" },
        { key: "url", placeholder: "链接 https://（可选）" },
      ]
      : [
        { key: "label", placeholder: "按钮文字" },
        { key: "url", placeholder: "链接 https://" },
      ];

    for (const field of fields) {
      const input = document.createElement("input");
      input.type = "text";
      input.dataset.field = field.key;
      input.placeholder = field.placeholder;
      input.value = data[field.key] || "";
      row.append(input);
    }

    const sso = document.createElement("label");
    sso.className = "repeat-check";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.dataset.field = "auth";
    checkbox.checked = data.auth === "sso";
    sso.append(checkbox, document.createTextNode("需校园网"));
    row.append(sso);

    for (const action of ["up", "down", "remove"]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "repeat-button";
      button.dataset.act = action;
      button.textContent = action === "up" ? "↑" : action === "down" ? "↓" : "×";
      button.setAttribute("aria-label", action === "remove" ? "删除这一行" : (action === "up" ? "上移" : "下移"));
      row.append(button);
    }

    row.addEventListener("click", (event) => {
      const action = event.target.closest("button[data-act]")?.dataset.act;
      if (!action) return;
      if (action === "remove") row.remove();
      if (action === "up" && row.previousElementSibling) {
        row.parentElement.insertBefore(row, row.previousElementSibling);
      }
      if (action === "down" && row.nextElementSibling) {
        row.parentElement.insertBefore(row.nextElementSibling, row);
      }
      formDirty = true;
      preview();
    });
    return row;
  }

  function collectRepeats(container, type) {
    const out = [];
    for (const row of container.querySelectorAll(".repeat-row")) {
      const get = (key) => row.querySelector('[data-field="' + key + '"]');
      const value = (key) => (get(key) ? get(key).value.trim() : "");
      const auth = get("auth")?.checked ? "sso" : "";
      if (type === "facility") {
        const name = value("name");
        if (!name) continue;
        out.push({
          name,
          note: value("note"),
          url: value("url"),
          auth,
          placeId: row.dataset.placeId || "",
        });
      } else {
        const label = value("label");
        if (!label) continue;
        out.push({ label, url: value("url"), auth });
      }
    }
    return out;
  }

  function readForm() {
    const fields = form.elements;
    const get = (name) => fields.namedItem(name);
    const xText = get("x").value.trim();
    const yText = get("y").value.trim();
    const minZoomText = get("minZoom") ? get("minZoom").value.trim() : "";
    const x = xText === "" ? null : Number(xText);
    const y = yText === "" ? null : Number(yText);
    const minZoom = minZoomText === "" ? null : Number(minZoomText);
    return {
      id: editingId || C.store.makeId(),
      name: get("name").value.trim(),
      kind: get("kind").value,
      parent: get("parent").value || null,
      aliases: splitAliases(get("aliases").value),
      location: get("location").value.trim(),
      hours: get("hours").value.trim(),
      summary: get("summary").value.trim(),
      image: get("image") ? get("image").value.trim() : "",
      x: Number.isFinite(x) ? x : null,
      y: Number.isFinite(y) ? y : null,
      minZoom: minZoomText === "" ? null : (Number.isFinite(minZoom) ? round(minZoom) : NaN),
      source: get("source").value.trim(),
      verifiedAt: get("verifiedAt").value,
      confidence: get("confidence").value,
      hidden: get("hidden").checked,
      example: get("example").checked,
      facilities: collectRepeats(facilityRows, "facility"),
      actions: collectRepeats(actionRows, "action"),
      labelSide: (get("labelSide") && get("labelSide").value === "left") ? "left" : "right",
      labelBelow: Boolean(get("labelBelow") && get("labelBelow").checked),
      vertical: Boolean(get("vertical") && get("vertical").checked),
    };
  }

  function validate(place) {
    const errors = [];
    if (!place.name) errors.push("请填写名称");
    if (!place.kind) errors.push("请选择分类");
    if (place.parent && place.parent === place.id) errors.push("不能把地点挂在自己下面");
    if (place.parent && !C.store.get(place.parent)) errors.push("所属地点不存在");
    if ((place.x == null) !== (place.y == null)) errors.push("x 和 y 要么都填，要么都空");
    if (place.x != null && (place.x < 0 || place.x > C.store.base.width)) errors.push("x 超出地图范围（0–" + C.store.base.width + "）");
    if (place.y != null && (place.y < 0 || place.y > C.store.base.height)) errors.push("y 超出地图范围（0–" + C.store.base.height + "）");
    if (place.minZoom != null && (!Number.isFinite(place.minZoom) || place.minZoom < 1 || place.minZoom > 5)) errors.push("可见倍数需在 1–5 之间");
    if (place.image && !safeImageUrl(place.image)) errors.push("图片地址格式无效（支持 https://、相对路径或本地选择图片）");
    place.facilities.forEach((facility, index) => {
      if (facility.url && !safeUrl(facility.url)) errors.push("第 " + (index + 1) + " 个设施的链接不是 http/https");
    });
    place.actions.forEach((action, index) => {
      if (action.url && !safeUrl(action.url)) errors.push("第 " + (index + 1) + " 个按钮的链接不是 http/https");
    });
    return errors;
  }

  function saveForm() {
    let place;
    try {
      place = readForm();
    } catch (error) {
      showError([error.message]);
      return;
    }
    const errors = validate(place);
    if (errors.length) {
      showError(errors);
      return;
    }
    C.store.savePlace(place);
    formDirty = false;
    if (place.minZoom != null && C.state.selectedId === place.id) {
      C.map?.clearSelected();
      C.map?.setFilter();
    }
    C.toast(place.x == null && !place.parent ? "已保存为待定位，可以到「待定位」里落点" : "已保存（本机草稿），记得发布或导出");
    if (formContinuous.checked) {
      renderAll();
      armCreate();
    } else {
      showList();
    }
  }

  function showError(errors) {
    formError.textContent = errors.join("；");
    formError.hidden = false;
    formError.scrollIntoView({ block: "nearest" });
  }

  function duplicateCurrent() {
    const place = readForm();
    editingId = null;
    formDirty = true;
    formTitle.textContent = "复制为新地点";
    if (formDuplicate) formDuplicate.hidden = true;
    formDelete.hidden = true;
    formRestore.hidden = true;
    const fields = form.elements;
    fields.namedItem("name").value = place.name ? place.name + "（副本）" : "";
    fields.namedItem("x").value = "";
    fields.namedItem("y").value = "";
    preview();
    fields.namedItem("name").focus({ preventScroll: true });
    fields.namedItem("name").select();
    C.toast("已复制为新地点模板，请修改名称并在地图上选点");
  }

  function deleteCurrent() {
    if (!editingId) return;
    const place = C.store.get(editingId);
    if (!place) return;
    const message = place.custom
      ? "删除这个自定义地点？删除后可以到「历史备份」里找回。"
      : "隐藏这个官方地点？隐藏后可以点「恢复官方」找回来。";
    if (!window.confirm(message)) return;
    C.store.deletePlace(editingId);
    formDirty = false;
    C.toast(place.custom ? "已删除（本机草稿）" : "已隐藏（本机草稿）");
    showList();
  }

  function restoreCurrent() {
    if (!editingId) return;
    C.store.restorePlace(editingId);
    formDirty = false;
    C.toast("已恢复");
    showList();
  }

  function armCreate() {
    if (!confirmDiscard()) return;
    formDirty = false;
    showList();
    beginPick({ kind: "create" });
  }

  function beginPick(request) {
    cancelPick();
    pickRequest = request;
    C.map?.setPickMode((point) => finishPick(point));
    if (pickBar) pickBar.hidden = false;
    if (mobile && mobile.matches) {
      editor.classList.add("is-collapsed");
    } else {
      banner.textContent = "点击地图上的位置…（按 Esc 或点「取消」退出）";
      banner.dataset.state = "picking";
    }
  }

  function finishPick(point) {
    C.map?.setPickMode(null);
    pickBar.hidden = true;
    editor.classList.remove("is-collapsed");
    refreshBanner();
    const request = pickRequest;
    pickRequest = null;
    if (!request) return;

    if (request.kind === "create") {
      showForm(null, point);
      return;
    }
    if (request.kind === "locate") {
      if (C.store.setCoords(request.id, point.x, point.y)) {
        C.toast("已定位并保存");
      }
      renderAll();
      return;
    }
    if (request.kind === "coords") {
      const fields = form.elements;
      fields.namedItem("x").value = String(round(point.x));
      fields.namedItem("y").value = String(round(point.y));
      formDirty = true;
      preview();
      C.toast("坐标已填好，记得保存");
    }
  }

  function cancelPick() {
    if (!pickRequest && pickBar.hidden && !editor?.classList.contains("is-collapsed")) return;
    pickRequest = null;
    C.map?.setPickMode(null);
    pickBar.hidden = true;
    editor?.classList.remove("is-collapsed");
    refreshBanner();
  }

  function preview() {
    if (!previewBox) return;
    try {
      const place = readForm();
      const official = C.store.getBase(place.id);
      place.custom = !official;
      place.overridden = Boolean(official);
      place.pending = !place.parent && (place.x == null || place.y == null);
      previewBox.replaceChildren(C.detail.buildCard(place, { preview: true }));
    } catch (error) {
      previewBox.textContent = "预览暂不可用";
    }
  }

  function schedulePreview() {
    window.clearTimeout(previewTimer);
    previewTimer = window.setTimeout(preview, 120);
  }

  function renderAll() {
    renderChanges();
    renderList();
    renderPending();
    renderFaqList();
    renderBackups();
    refreshBanner();
    updatePublishLabel();
  }

  function renderChanges() {
    if (!changesBox || !changesCount || !changesList) return;
    const entries = Object.entries(C.store.draft.places || {});
    changesCount.textContent = String(entries.length);
    changesBox.hidden = entries.length === 0;
    changesList.replaceChildren();
    for (const [id, patch] of entries) {
      const place = C.store.get(id);
      const isBase = Boolean(C.store.getBase(id));
      const actionLabel = patch.hidden ? (isBase ? "隐藏" : "删除") : (isBase ? "修改" : "新增");
      const badgeClass = patch.hidden ? "warn" : "custom";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "change-row";
      const title = document.createElement("span");
      title.textContent = (place && place.name) || patch.name || id;
      const tag = document.createElement("i");
      tag.className = "badge badge--" + badgeClass;
      tag.textContent = actionLabel;
      button.append(title, tag);
      button.addEventListener("click", () => edit(id));
      changesList.append(button);
    }
  }

  function renderList() {
    if (!editorList) return;
    const rawQuery = editorSearch ? editorSearch.value.trim() : "";
    const query = rawQuery ? C.store.normalize(rawQuery) : "";
    const items = C.store.places
      .filter((place) => {
        if (listStatus === "example" && !place.example) return false;
        if (listStatus === "unverified" && place.confidence === "verified") return false;
        if (listStatus === "hidden" && !place.hidden) return false;
        if (query) {
          const hay = [place.name, place.id, place.location, ...(place.aliases || [])]
            .map((part) => C.store.normalize(part))
            .join(" ");
          return hay.includes(query);
        }
        if (listScope === "all" || listStatus !== "all") return true;
        return place.custom || place.overridden || (C.store.draft.places && C.store.draft.places[place.id]);
      })
      .sort((a, b) => Number(a.hidden) - Number(b.hidden) || a.name.localeCompare(b.name, "zh"));
    editorList.replaceChildren();
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "editor-empty";
      empty.textContent = query
        ? "没有找到匹配「" + rawQuery + "」的地点。"
        : "还没有自建或修改过的地点。点「新增地点」开始，或切换到「全部地点」编辑官方点位。";
      editorList.append(empty);
      return;
    }
    const count = document.createElement("p");
    count.className = "editor-count";
    count.textContent = "共 " + items.length + " 条";
    editorList.append(count);
    for (const place of items) {
      const row = document.createElement("div");
      row.className = "editor-item";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "editor-item-main";
      button.addEventListener("click", () => edit(place.id));
      const name = document.createElement("strong");
      name.textContent = place.name;
      button.append(name);
      const meta = document.createElement("small");
      const category = C.store.categories[place.kind];
      const parts = [category ? category.label : place.kind];
      if (place.location) parts.push(place.location);
      if (place.minZoom != null) parts.push("≥" + place.minZoom + "×可见");
      meta.textContent = parts.join(" · ");
      button.append(meta);
      const badges = document.createElement("span");
      badges.className = "editor-badges";
      for (const [text, cls] of [
        [place.custom ? "自定义" : "", "custom"],
        [place.overridden ? "已修改" : "", "custom"],
        [place.pending ? "待定位" : "", "warn"],
        [place.hidden ? "已隐藏" : "", "warn"],
        [place.example ? "示例" : "", "muted"],
      ]) {
        if (!text) continue;
        const badge = document.createElement("i");
        badge.className = "badge badge--" + cls;
        badge.textContent = text;
        badges.append(badge);
      }
      button.append(badges);
      row.append(button);

      const locateButton = document.createElement("button");
      locateButton.type = "button";
      locateButton.className = "editor-item-mini";
      locateButton.textContent = place.pending ? "定位" : "改位置";
      locateButton.addEventListener("click", () => beginPick({ kind: "locate", id: place.id }));
      row.append(locateButton);
      editorList.append(row);
    }
  }

  function renderPending() {
    if (!pendingList) return;
    const pending = C.store.places.filter((place) => place.pending && !place.parent && !place.hidden);
    pendingCount.textContent = String(pending.length);
    pendingList.replaceChildren();
    if (!pending.length) {
      const empty = document.createElement("p");
      empty.className = "editor-empty";
      empty.textContent = "没有待定位的地点。";
      pendingList.append(empty);
      return;
    }
    for (const place of pending) {
      const row = document.createElement("div");
      row.className = "editor-item";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "editor-item-main";
      button.addEventListener("click", () => edit(place.id));
      const name = document.createElement("strong");
      name.textContent = place.name;
      const meta = document.createElement("small");
      const category = C.store.categories[place.kind];
      meta.textContent = (category ? category.label : place.kind) + " · 还没有坐标";
      button.append(name, meta);
      row.append(button);
      const locateButton = document.createElement("button");
      locateButton.type = "button";
      locateButton.className = "editor-item-mini";
      locateButton.textContent = "定位";
      locateButton.addEventListener("click", () => beginPick({ kind: "locate", id: place.id }));
      row.append(locateButton);
      pendingList.append(row);
    }
  }

  function renderBackups() {
    if (!backupsBox) return;
    const backups = C.store.listBackups();
    backupsBox.replaceChildren();
    if (!backups.length) {
      const empty = document.createElement("p");
      empty.className = "editor-empty";
      empty.textContent = "还没有备份。发布、导入前会自动备份。";
      backupsBox.append(empty);
      return;
    }
    for (const backup of backups) {
      const row = document.createElement("div");
      row.className = "backup-row";
      const text = document.createElement("span");
      text.textContent = (backup.savedAt || "").replace("T", " ").slice(0, 16) + " · " + backup.label;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "恢复";
      button.addEventListener("click", () => {
        if (!window.confirm("恢复这个备份？当前本机草稿会被覆盖。")) return;
        if (C.store.restoreBackup(backup.key)) {
          C.toast("已恢复备份");
          renderAll();
        } else {
          C.toast("恢复失败", "error");
        }
      });
      row.append(text, button);
      backupsBox.append(row);
    }
  }

  function refreshBanner() {
    if (!banner) return;
    const count = Object.keys(C.store.draft.places || {}).length;
    if (editorDiscard) editorDiscard.hidden = count === 0;
    banner.dataset.state = "";
    if (!C.store.storageOK) {
      banner.textContent = "浏览器不允许本机保存：请用「导出」保存文件；建议用本地服务打开。";
      banner.dataset.state = "warn";
    } else if (count) {
      banner.textContent = "本机有 " + count + " 条未发布修改。发布或导出后，别人才能看到。";
      banner.dataset.state = "dirty";
    } else {
      banner.textContent = "当前没有未发布的修改。";
    }
  }

  function discardDraft() {
    const count = Object.keys(C.store.draft.places || {}).length;
    if (!count) return;
    if (!window.confirm("确定放弃全部 " + count + " 条未发布的本机草稿？放弃前会自动生成一份历史备份。")) return;
    C.store.clearDraft();
    formDirty = false;
    C.toast("已清空本机草稿（已自动备份）");
    showList();
  }

  async function checkPublish() {
    canPublish = await C.store.canPublish();
    updatePublishLabel();
  }

  function updatePublishLabel() {
    if (editorPublish) {
      editorPublish.textContent = canPublish ? "直接发布" : "导出文件";
      editorPublish.title = canPublish
        ? "写入 campus-data-custom.js"
        : "没有检测到本地服务，点击会下载文件";
    }
    if (faqPublish) {
      faqPublish.textContent = canPublish ? "发布问答" : "导出问答";
      faqPublish.title = canPublish ? "写入 campus-faq.js" : "没有检测到本地服务，点击会下载文件";
    }
  }

  async function publishOverlay() {
    if (!canPublish) {
      exportOverlay();
      return;
    }
    editorPublish.disabled = true;
    try {
      const result = await C.store.publish();
      C.toast(result.mode === "server" ? "已写入 campus-data-custom.js，刷新后所有人可见" : "已导出文件");
    } catch (error) {
      C.toast("发布失败：" + error.message, "error");
    } finally {
      editorPublish.disabled = false;
      renderAll();
    }
  }

  function exportOverlay() {
    if (C.store.download()) {
      C.toast("已导出文件；放到网站目录即可让别人看到");
    } else {
      C.toast("当前环境无法下载", "error");
    }
    renderBackups();
  }

  function confirmDiscard() {
    if (!formDirty) return true;
    return window.confirm("表单里有未保存的修改，确定放弃？");
  }

  function splitAliases(text) {
    const seen = new Set();
    const out = [];
    for (const part of String(text || "").split(/[\n,，;；、|]+/)) {
      const value = part.trim();
      if (!value || seen.has(value)) continue;
      seen.add(value);
      out.push(value);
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
    if (safeUrl(text)) return text;
    if (!text.includes("..") && !/^[a-z]+:/i.test(text)) return text;
    return "";
  }

  function handleImageFile() {
    const file = imageFile && imageFile.files && imageFile.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      C.toast("请选择图片文件", "error");
      imageFile.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 640;
        const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          C.toast("图片压缩失败", "error");
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
        const field = form.elements.namedItem("image");
        if (!field) return;
        const applyValue = (val, msg) => {
          field.value = val;
          formDirty = true;
          preview();
          C.toast(msg);
        };
        if (canPublish && typeof fetch !== "undefined") {
          fetch("/api/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ dataUrl, name: editingId || "place" }),
          })
            .then((res) => (res.ok ? res.json() : Promise.reject(new Error("HTTP " + res.status))))
            .then((data) => {
              if (data && data.path) applyValue(data.path, "图片已保存到 " + data.path + "，记得保存");
              else applyValue(dataUrl, "图片已自动压缩载入，记得保存");
            })
            .catch(() => applyValue(dataUrl, "图片已自动压缩载入，记得保存"));
        } else {
          applyValue(dataUrl, "图片已自动压缩载入，记得保存");
        }
      };
      img.onerror = () => C.toast("图片读取失败", "error");
      img.src = String(reader.result || "");
    };
    reader.onerror = () => C.toast("文件读取失败", "error");
    reader.readAsDataURL(file);
    imageFile.value = "";
  }

  function round(value) {
    return Math.round(Number(value) * 10) / 10;
  }

  function today() {
    const date = new Date();
    const pad = (value) => String(value).padStart(2, "0");
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  // ---------- 问答（FAQ）管理 ----------

  const FAQ_DRAFT_KEY = "campus.faq.draft.v1";

  function getFaqStore() {
    if (!globalThis.campusFaqData || !Array.isArray(globalThis.campusFaqData.entries)) {
      globalThis.campusFaqData = { version: 1, updatedAt: today(), entries: [] };
    }
    return globalThis.campusFaqData;
  }

  function persistFaqStore() {
    const data = getFaqStore();
    data.updatedAt = today();
    try {
      localStorage.setItem(FAQ_DRAFT_KEY, JSON.stringify(data));
    } catch {
      /* ignore */
    }
    C.emit("faq:change", data);
  }

  function renderFaqList() {
    if (!faqList || !faqCount) return;
    const entries = getFaqStore().entries;
    faqCount.textContent = String(entries.length);
    faqList.replaceChildren();
    if (faqForm) faqForm.hidden = true;
    faqList.hidden = false;
    if (!entries.length) {
      const empty = document.createElement("p");
      empty.className = "editor-empty";
      empty.textContent = "还没有问答条目，点「新增问答」添加。";
      faqList.append(empty);
      return;
    }
    for (const entry of entries) {
      const row = document.createElement("div");
      row.className = "editor-item";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "editor-item-main";
      button.addEventListener("click", () => openFaqForm(entry));
      const title = document.createElement("strong");
      title.textContent = entry.title || entry.id;
      const meta = document.createElement("small");
      meta.textContent = (entry.answer || "").slice(0, 42);
      button.append(title, meta);
      row.append(button);
      faqList.append(row);
    }
  }

  function openFaqForm(entry) {
    if (!faqForm) return;
    editingFaqId = entry ? entry.id : null;
    if (faqFormTitle) faqFormTitle.textContent = entry ? "编辑问答" : "新增问答";
    if (faqDelete) faqDelete.hidden = !entry;
    const f = faqForm.elements;
    f.namedItem("title").value = entry ? entry.title || "" : "";
    f.namedItem("aliases").value = entry ? (entry.aliases || []).join("\n") : "";
    f.namedItem("tags").value = entry ? (entry.tags || []).join(", ") : "";
    f.namedItem("answer").value = entry ? entry.answer || "" : "";
    f.namedItem("steps").value = entry ? (entry.steps || []).join("\n") : "";
    f.namedItem("places").value = entry ? (entry.places || []).join(", ") : "";
    f.namedItem("source").value = entry ? (entry.source || []).join(", ") : "";
    f.namedItem("verifiedAt").value = entry && entry.verifiedAt ? entry.verifiedAt : today();
    f.namedItem("confidence").value = entry && entry.confidence ? entry.confidence : "verified";
    faqList.hidden = true;
    faqForm.hidden = false;
    f.namedItem("title").focus({ preventScroll: true });
  }

  function closeFaqForm() {
    editingFaqId = null;
    if (faqForm) faqForm.hidden = true;
    if (faqList) faqList.hidden = false;
    renderFaqList();
  }

  function saveFaq() {
    if (!faqForm) return;
    const f = faqForm.elements;
    const title = f.namedItem("title").value.trim();
    const answer = f.namedItem("answer").value.trim();
    if (!title || !answer) {
      C.toast("请填写问题标题和一句话结论", "error");
      return;
    }
    const store = getFaqStore();
    const id = editingFaqId || ("faq-" + Date.now().toString(36));
    const existing = store.entries.find((item) => item.id === id);
    const next = {
      id,
      title,
      aliases: splitAliases(f.namedItem("aliases").value),
      tags: splitAliases(f.namedItem("tags").value),
      answer,
      steps: f.namedItem("steps").value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
      links: existing && Array.isArray(existing.links) ? existing.links : [],
      places: splitAliases(f.namedItem("places").value),
      source: splitAliases(f.namedItem("source").value),
      verifiedAt: f.namedItem("verifiedAt").value || today(),
      confidence: f.namedItem("confidence").value || "verified",
      related: existing && Array.isArray(existing.related) ? existing.related : [],
    };
    const index = store.entries.findIndex((item) => item.id === id);
    if (index >= 0) store.entries[index] = next;
    else store.entries.push(next);
    persistFaqStore();
    C.toast("问答已保存并立即生效，记得发布或导出");
    closeFaqForm();
  }

  function deleteFaq() {
    if (!editingFaqId) return;
    if (!window.confirm("确定删除这条问答？")) return;
    const store = getFaqStore();
    store.entries = store.entries.filter((item) => item.id !== editingFaqId);
    persistFaqStore();
    C.toast("已删除问答");
    closeFaqForm();
  }

  function exportFaq() {
    const data = getFaqStore();
    data.updatedAt = today();
    const text = "globalThis.campusFaqData = " + JSON.stringify(data, null, 2) + ";\n";
    const blob = new Blob([text], { type: "application/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "campus-faq." + today() + ".js";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    C.toast("已导出问答文件，替换 campus-faq.js 后所有人可见");
  }

  async function publishFaq() {
    if (!canPublish) {
      exportFaq();
      return;
    }
    try {
      const response = await fetch("/api/save-faq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(getFaqStore()),
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      try { localStorage.removeItem(FAQ_DRAFT_KEY); } catch { /* ignore */ }
      C.toast("已写入 campus-faq.js，刷新后所有人可见");
    } catch (error) {
      C.toast("发布问答失败：" + error.message, "error");
    }
  }

  // ---------- 批量导入 ----------

  function csvCell(value) {
    const text = String(value == null ? "" : value);
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }

  function downloadCsvFile(filename, rows) {
    const content = "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
    const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadTemplateCsv() {
    downloadCsvFile("campus-import-template.csv", [
      ["name", "category", "aliases", "location", "hours", "summary", "source", "verifiedAt", "x", "y", "minZoom"],
      ["新东门外卖柜", "delivery", "东门外卖|新东门取餐", "新东门外侧", "以现场公告为准", "取外卖，到柜前准备好取餐码", "现场核对", today(), "1120", "596", "1.5"],
    ]);
    C.toast("已下载 CSV 导入模板（可直接用 Excel 打开填写）");
  }

  function exportCsv() {
    const items = C.store.places.filter((place) => place.custom || place.overridden);
    if (!items.length) {
      C.toast("当前没有自定义或修改过的地点可导出", "error");
      return;
    }
    const rows = [
      ["name", "category", "aliases", "location", "hours", "summary", "source", "verifiedAt", "x", "y", "minZoom"],
      ...items.map((place) => [
        place.name,
        place.kind,
        (place.aliases || []).join("|"),
        place.location || "",
        place.hours || "",
        place.summary || "",
        place.source || "",
        place.verifiedAt || "",
        place.x != null ? place.x : "",
        place.y != null ? place.y : "",
        place.minZoom != null ? place.minZoom : "",
      ]),
    ];
    downloadCsvFile("campus-places-" + today() + ".csv", rows);
    C.toast("已导出 " + items.length + " 条自定义地点为 CSV");
  }

  function parseImport() {
    const text = importText.value;
    if (!text.trim()) {
      C.toast("请先粘贴表格内容或选择文件", "error");
      return;
    }
    try {
      const result = parseTable(text);
      parsedRows = result.rows;
      parsedErrors = result.errors;
      parsedWarnings = result.warnings;
      renderImportPreview();
    } catch (error) {
      importPreview.textContent = error.message;
      importApply.hidden = true;
      parsedRows = [];
    }
  }

  function parseTable(text) {
    const clean = String(text).replace(/^\uFEFF/, "").trim();
    const firstLine = clean.split(/\r?\n/)[0] || "";
    const delimiter = firstLine.includes("\t") ? "\t" : ",";
    const rows = parseDelimited(clean, delimiter);
    if (rows.length < 2) throw new Error("至少需要表头和一行数据");
    const headerMap = {};
    rows[0].forEach((cell, index) => {
      const key = canonicalHeader(cell);
      if (key && headerMap[key] === undefined) headerMap[key] = index;
    });
    if (headerMap.name === undefined) throw new Error("表头缺少 name / 名称 列");
    const errors = [];
    const warnings = [];
    const out = [];
    const nameIndex = new Map(C.store.places.map((place) => [place.name, place]));
    const seenNames = new Set();

    for (let index = 1; index < rows.length; index += 1) {
      const row = rows[index];
      if (!row.some((cell) => String(cell).trim())) continue;
      const value = (key) => (headerMap[key] === undefined ? "" : String(row[headerMap[key]] ?? "").trim());
      const name = value("name");
      const line = index + 1;
      if (!name) {
        errors.push("第 " + line + " 行：缺少名称");
        continue;
      }
      const kind = mapKind(value("kind"));
      if (!kind) {
        errors.push("第 " + line + " 行：分类无法识别「" + value("kind") + "」");
        continue;
      }
      let parent = null;
      if (value("parent")) {
        const found = C.store.get(value("parent"))
          || C.store.places.find((place) => place.name === value("parent"));
        if (!found) {
          errors.push("第 " + line + " 行：所属地点「" + value("parent") + "」不存在");
          continue;
        }
        parent = found.id;
      }
      const xValue = value("x");
      const yValue = value("y");
      let x = xValue === "" ? null : Number(xValue);
      let y = yValue === "" ? null : Number(yValue);
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        x = null;
        y = null;
      } else if (x < 0 || x > C.store.base.width || y < 0 || y > C.store.base.height) {
        errors.push("第 " + line + " 行：坐标超出地图范围");
        continue;
      }
      const minZoomValue = value("minzoom");
      let minZoom = minZoomValue === "" ? null : Number(minZoomValue);
      if (minZoomValue !== "") {
        if (!Number.isFinite(minZoom) || minZoom < 1 || minZoom > 5) {
          errors.push("第 " + line + " 行：可见倍数需在 1–5 之间");
          continue;
        }
        minZoom = round(minZoom);
      }
      if (nameIndex.has(name) || seenNames.has(name)) {
        warnings.push("第 " + line + " 行：「" + name + "」和已有地点重名，仍会导入");
      }
      seenNames.add(name);

      let id = value("id") || C.store.makeId();
      if (C.store.get(id)) id = C.store.makeId();
      out.push({
        id,
        name,
        kind,
        parent,
        x,
        y,
        minZoom,
        aliases: splitAliases(value("aliases")),
        location: value("location"),
        hours: value("hours"),
        summary: value("summary"),
        source: value("source") || "批量导入",
        verifiedAt: /^\d{4}-\d{2}-\d{2}$/.test(value("verifiedat")) ? value("verifiedat") : "",
        confidence: mapConfidence(value("confidence")),
        hidden: false,
        example: false,
        facilities: [],
        actions: [],
      });
    }
    return { rows: out, errors, warnings };
  }

  function parseDelimited(text, delimiter) {
    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;
    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      if (quoted) {
        if (char === '"') {
          if (text[index + 1] === '"') {
            cell += '"';
            index += 1;
          } else {
            quoted = false;
          }
        } else {
          cell += char;
        }
      } else if (char === '"') {
        quoted = true;
      } else if (char === delimiter) {
        row.push(cell);
        cell = "";
      } else if (char === "\n") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else if (char !== "\r") {
        cell += char;
      }
    }
    row.push(cell);
    if (row.some((item) => item.trim() !== "")) rows.push(row);
    return rows;
  }

  function canonicalHeader(value) {
    const key = String(value || "").trim().toLowerCase().replace(/\s+/g, "");
    for (const [canonical, aliases] of Object.entries(HEADER_ALIASES)) {
      if (aliases.includes(key)) return canonical;
    }
    return "";
  }

  function mapKind(value) {
    const key = String(value || "").trim().toLowerCase();
    if (key && C.store.categories[key]) return key;
    return KIND_ALIASES[key] || "";
  }

  function mapConfidence(value) {
    const key = String(value || "").trim().toLowerCase();
    if (key === "verified" || key === "已核对") return "verified";
    if (key === "estimated" || key === "待核" || key === "位置待核") return "estimated";
    return "needs-check";
  }

  function renderImportPreview() {
    importPreview.replaceChildren();
    const summary = document.createElement("p");
    summary.className = "import-summary";
    summary.textContent = "有效 " + parsedRows.length + " 条" + (parsedErrors.length ? "，错误 " + parsedErrors.length + " 条" : "");
    importPreview.append(summary);

    if (parsedErrors.length) {
      const list = document.createElement("ul");
      list.className = "import-errors";
      for (const error of parsedErrors.slice(0, 10)) {
        const item = document.createElement("li");
        item.textContent = error;
        list.append(item);
      }
      importPreview.append(list);
    }
    if (parsedWarnings.length) {
      const list = document.createElement("ul");
      list.className = "import-warnings";
      for (const warning of parsedWarnings.slice(0, 8)) {
        const item = document.createElement("li");
        item.textContent = warning;
        list.append(item);
      }
      importPreview.append(list);
    }
    if (parsedRows.length) {
      const table = document.createElement("table");
      table.className = "import-table";
      const head = document.createElement("tr");
      for (const text of ["名称", "分类", "坐标"]) {
        const cell = document.createElement("th");
        cell.textContent = text;
        head.append(cell);
      }
      table.append(head);
      for (const row of parsedRows.slice(0, 6)) {
        const tr = document.createElement("tr");
        const name = document.createElement("td");
        name.textContent = row.name;
        const kind = document.createElement("td");
        kind.textContent = row.kind;
        const coords = document.createElement("td");
        coords.textContent = row.x == null ? "待定位" : Math.round(row.x) + ", " + Math.round(row.y);
        tr.append(name, kind, coords);
        table.append(tr);
      }
      importPreview.append(table);
    }
    importApply.hidden = !parsedRows.length;
  }

  function applyImport() {
    if (!parsedRows.length) return;
    const places = {};
    for (const row of parsedRows) places[row.id] = row;
    const count = C.store.importOverlay({
      version: 1,
      updatedAt: new Date().toISOString(),
      author: "team",
      places,
    });
    C.toast("已导入 " + count + " 条，记得发布或导出");
    parsedRows = [];
    parsedErrors = [];
    parsedWarnings = [];
    importText.value = "";
    importPreview.replaceChildren();
    importApply.hidden = true;
    renderAll();
    const pending = C.store.places.some((place) => place.pending && !place.parent);
    if (pending) switchTab("pending");
    else switchTab("list");
  }

  function handleFile() {
    const file = importFile.files && importFile.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      if (/\.(js|json)$/i.test(file.name)) {
        if (!window.confirm("导入覆盖层文件？会合并到本机草稿。")) {
          importFile.value = "";
          return;
        }
        try {
          const count = C.store.importOverlay(text);
          C.toast("已导入 " + count + " 条覆盖数据");
          renderAll();
        } catch (error) {
          C.toast("导入失败：" + error.message, "error");
        }
      } else {
        importText.value = text;
        parseImport();
      }
      importFile.value = "";
    };
    reader.readAsText(file, "utf-8");
  }

  C.editor = {
    init,
    open,
    close,
    edit,
    locate,
    refresh: renderAll,
  };

  C.attach("editor", init);
})();
