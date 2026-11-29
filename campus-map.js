/* 北航新生地图 · 地图视图
 * 负责：平移/缩放、标签与新生点位、聚合、飞行定位、悬停/点选、坐标拾取。
 */
(() => {
  const C = globalThis.Campus;
  if (!C) return;

  const MAX_ZOOM = 5;
  const ZOOM_STEP = 1.35;
  const POI_NAME_ZOOM = 1.4;
  const CLUSTER_ZOOM = 2.2;
  const CLUSTER_SIZE = 44;
  const STUDENT_DORM_MIN_ZOOM = 1.5;
  const DETAIL_3X_MIN_ZOOM = 3;
  const ZOOM_3X_IDS = new Set(["basketball", "volleyball", "tennis"]);
  const MAX_LABEL_SCALE = 1.65;
  const MAX_POI_SCALE = 1.32;

  let viewport;
  let image;
  let labels;
  let routeLayer;
  let routeBar;
  let routeSummary;
  let routeGoto;
  let routeClear;
  let zoomIn;
  let zoomOut;
  let zoomSlider;
  let locateButton;
  let resetButton;
  let userDot;
  let viewStatus;
  let scaleLabel;
  let scaleLine;
  let mapElement;
  let debugElement;

  const view = { width: 0, height: 0, fit: 1, zoom: 1, x: 0, y: 0 };
  const pointers = new Map();
  let left = 0;
  let top = 0;
  let scale = 1;

  let markers = [];
  let markerById = new Map();
  let selected = null;
  let hoverMarker = null;
  let activeClusters = [];
  const clusterPool = [];

  let press = null;
  let hoverTimer = 0;
  let closeTimer = 0;
  let hoverId = null;
  let hoverHold = false;
  let flight = null;
  let activeRoute = null;
  let pickMode = null;
  let debug = false;

  function init() {
    viewport = document.getElementById("map-viewport");
    image = document.getElementById("map-image");
    labels = document.getElementById("map-labels");
    routeLayer = document.getElementById("map-route");
    routeBar = document.getElementById("route-bar");
    routeSummary = document.getElementById("route-summary");
    routeGoto = document.getElementById("route-goto");
    routeClear = document.getElementById("route-clear");
    zoomIn = document.getElementById("zoom-in");
    zoomOut = document.getElementById("zoom-out");
    zoomSlider = document.getElementById("zoom-slider");
    locateButton = document.getElementById("locate-me");
    resetButton = document.getElementById("reset-map");
    viewStatus = document.getElementById("map-view-status");
    scaleLabel = document.getElementById("map-scale-label");
    scaleLine = document.getElementById("map-scale-line");
    mapElement = document.querySelector(".map");
    debugElement = document.getElementById("map-debug");

    if (!viewport || !image || !labels || !C.store) return;

    image.width = C.store.base.width;
    image.height = C.store.base.height;
    view.x = C.store.base.width / 2;
    view.y = C.store.base.height / 2;

    buildMarkers();
    bind();
    measure();

    C.on("store:change", () => {
      buildMarkers();
      measure();
    });
    C.on("filter:change", () => render());
  }

  function mapWidth() {
    return C.store.base.width;
  }

  function mapHeight() {
    return C.store.base.height;
  }

  function clamp(value, low, high) {
    return Math.min(high, Math.max(low, value));
  }

  function limitCenter(center, imageSize, windowSize, currentScale) {
    const containedSize = imageSize * currentScale;
    const padding = Math.min(windowSize * 0.12, 30);
    const allowance = (Math.max(0, containedSize - windowSize) / 2 + padding) / currentScale;
    return clamp(center, imageSize / 2 - allowance, imageSize / 2 + allowance);
  }

  function iconMarkup(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-' + name + '"></use></svg>';
  }

  function buildMarkers() {
    labels.replaceChildren();
    markerById.clear();
    markers = [];
    hoverMarker = null;
    const categories = C.store.categories || {};
    const ordered = [...C.store.visiblePlaces].sort((a, b) => priority(a) - priority(b));

    for (const place of ordered) {
      const isRoad = place.kind === "road";
      const element = document.createElement(isRoad ? "span" : "button");
      if (element.tagName === "BUTTON") {
        element.type = "button";
        element.tabIndex = -1;
      }
      element.className = "map-label";
      element.dataset.place = place.id;
      element.dataset.kind = place.kind;
      element.dataset.level = place.level;
      element.classList.toggle("vertical", place.vertical);
      element.classList.toggle("name-below", place.labelBelow);
      element.classList.toggle("label-left", place.labelSide === "left");
      element.classList.toggle("is-poi", place.level === "poi");

      const category = categories[place.kind];
      if (category) element.style.setProperty("--poi-color", category.color);

      if (place.level === "poi") {
        const dot = document.createElement("span");
        dot.className = "map-label-dot";
        dot.innerHTML = iconMarkup(category ? category.icon : "info");
        element.append(dot);
      }

      const title = document.createElement("span");
      title.className = "map-label-name";
      title.textContent = place.name;
      element.append(title);

      if (isRoad) element.setAttribute("aria-hidden", "true");
      else element.setAttribute("aria-label", place.name + (place.summary ? "：" + place.summary : ""));

      labels.append(element);
      const marker = {
        place,
        element,
        title,
        width: 0,
        height: 0,
        titleOffset: 0,
        side: place.labelSide,
        clustered: false,
      };
      markers.push(marker);
      markerById.set(place.id, marker);
    }

    selected = C.state.selectedId ? markerById.get(C.state.selectedId) || null : null;
    for (const marker of markers) marker.element.classList.toggle("is-selected", marker === selected);
  }

  function priority(place) {
    if (place.kind === "road") return 5;
    if (place.id.startsWith("residence-") || /住宅/.test(place.name)) return 4;
    if (place.level === "primary") return 0;
    if (place.level === "poi") return 1;
    if (place.kind === "amap") return 3;
    return 2;
  }

  function labelScales(zoom) {
    const progress = Math.log(clamp(zoom, 1, MAX_ZOOM)) / Math.log(MAX_ZOOM);
    const compact = view.width > 0 && view.width < 640;
    const maxLabel = compact ? 1.35 : MAX_LABEL_SCALE;
    const maxPoi = compact ? 1.18 : MAX_POI_SCALE;
    return {
      label: 1 + (maxLabel - 1) * progress,
      poi: 1 + (maxPoi - 1) * progress,
    };
  }

  function measure() {
    if (!viewport) return;
    view.width = viewport.clientWidth;
    view.height = viewport.clientHeight;

    labels.style.setProperty("--label-scale", "1");
    labels.style.setProperty("--poi-scale", "1");

    for (const marker of markers) {
      marker.width = marker.title.offsetWidth;
      marker.height = marker.title.offsetHeight;
      const style = getComputedStyle(marker.title);
      if (marker.place.level === "poi" || marker.place.kind === "road") {
        marker.titleOffset = -marker.height / 2;
      } else if (marker.place.labelBelow) {
        marker.titleOffset = parseFloat(style.top) || 0;
      } else {
        marker.titleOffset = -marker.height - (parseFloat(style.bottom) || 0);
      }
    }

    const inset = view.width < 500 ? 5 : 10;
    view.fit = Math.min(
      (view.width - inset * 2) / mapWidth(),
      (view.height - inset * 2) / mapHeight(),
    );
    if (!Number.isFinite(view.fit) || view.fit <= 0) view.fit = 0.5;

    view.x = view.x || mapWidth() / 2;
    view.y = view.y || mapHeight() / 2;
    render();
  }

  function render() {
    if (!view.width || !view.height) return;
    scale = view.fit * view.zoom;
    view.x = limitCenter(view.x, mapWidth(), view.width, scale);
    view.y = limitCenter(view.y, mapHeight(), view.height, scale);
    left = view.width / 2 - view.x * scale;
    top = view.height / 2 - view.y * scale;

    image.style.transform = "translate(" + left + "px, " + top + "px) scale(" + scale + ")";
    const scales = labelScales(view.zoom);
    labels.style.setProperty("--label-scale", scales.label.toFixed(3));
    labels.style.setProperty("--poi-scale", scales.poi.toFixed(3));
    drawRoute();
    drawUserDot();
    drawMarkers(scales);

    zoomIn.disabled = view.zoom >= MAX_ZOOM;
    zoomOut.disabled = view.zoom <= 1;
    if (zoomSlider) zoomSlider.value = view.zoom.toFixed(1);
    viewStatus.textContent = view.zoom <= 1.001 ? "全图" : view.zoom.toFixed(1) + "×";
    updateScaleBar();
    viewport.classList.add("ready");
    C.detail?.reposition();
  }

  function updateScaleBar() {
    if (!scaleLabel || !scaleLine || !scale) return;
    const mPerPx = (C.store.base.metersPerPx || 1.16) / scale;
    const steps = [20, 50, 100, 200, 300, 500];
    let chosen = steps[steps.length - 1];
    for (const meters of steps) {
      const px = meters / mPerPx;
      if (px >= 46 && px <= 120) {
        chosen = meters;
        break;
      }
      if (px > 120) {
        chosen = meters;
        break;
      }
    }
    scaleLine.style.width = Math.max(36, Math.round(chosen / mPerPx)) + "px";
    scaleLabel.textContent = chosen + " m";
  }

  function drawMarkers(scales = labelScales(view.zoom)) {
    const enabled = C.filterKinds();
    const showNames = scale >= POI_NAME_ZOOM;
    labels.classList.toggle("hide-poi-names", !showNames);
    computeClusters();

    const placed = [];
    for (const cluster of activeClusters) placed.push(cluster.area);

    const compact = view.width > 0 && view.width < 640;
    const pad = compact ? 4 : 2;
    const ordered = selected
      ? [selected, ...markers.filter((marker) => marker !== selected)]
      : markers;

    for (const marker of ordered) {
      const place = marker.place;
      const x = left + place.x * scale;
      const y = top + place.y * scale;
      const isPoi = place.level === "poi";
      const isRoad = place.kind === "road";
      const isPrimary = place.level === "primary";
      const isSelected = marker === selected;
      const isRouteEnd = Boolean(activeRoute && (place.id === activeRoute.from.id || place.id === activeRoute.to.id));
      const on = enabled.has(place.kind) || isSelected || isRouteEnd;
      let area;
      let visible;

      if (isPoi) {
        const hasCustomZoom = place.minZoom != null;
        const zoomOkay = isSelected || isRouteEnd || !hasCustomZoom || view.zoom >= place.minZoom - 0.001;
        const nameVisible = (showNames || (hasCustomZoom && zoomOkay)) && marker.width > 0;
        const width = nameVisible ? marker.width * scales.label : 0;
        const height = nameVisible ? marker.height * scales.label : 0;
        const side = marker.side === "left" ? -1 : 1;
        const offset = 14 * scales.poi;
        const dotRadius = 11 * scales.poi;
        area = nameVisible
          ? {
            left: side > 0 ? x + offset : x - offset - width,
            right: side > 0 ? x + offset + width : x - offset,
            top: y - height / 2,
            bottom: y + height / 2,
          }
          : { left: x - dotRadius, right: x + dotRadius, top: y - dotRadius, bottom: y + dotRadius };
        visible = on && zoomOkay && !marker.clustered
          && area.right > 0 && area.left < view.width
          && area.bottom > 0 && area.top < view.height;
        marker.element.classList.toggle("show-name", Boolean(hasCustomZoom && zoomOkay));
      } else {
        const width = marker.width * scales.label;
        const height = marker.height * scales.label;
        const labelTop = y + marker.titleOffset * scales.label;
        area = {
          left: x - width / 2 - pad,
          right: x + width / 2 + pad,
          top: labelTop - pad,
          bottom: labelTop + height + pad,
        };
        const inView = area.right > 0 && area.left < view.width
          && area.bottom > 0 && area.top < view.height;
        const isStudentDorm = place.id.startsWith("student-")
          || place.id.startsWith("dayuncun-")
          || /^(学生|大运村)\d+公寓/.test(place.name);
        const needsZoom3 = place.id.startsWith("residence-")
          || /住宅/.test(place.name)
          || ZOOM_3X_IDS.has(place.id);
        const sizeOkay = isSelected || isRouteEnd
          || (place.minZoom != null
            ? view.zoom >= place.minZoom - 0.001
            : needsZoom3
              ? view.zoom >= DETAIL_3X_MIN_ZOOM - 0.001
              : isStudentDorm
                ? view.zoom >= STUDENT_DORM_MIN_ZOOM - 0.001
                : (isPrimary || isRoad || scale >= 0.82));
        visible = on && inView && sizeOkay;
        if (isPrimary && place.minZoom == null && !enabled.has(place.kind) && !isSelected) visible = inView;
      }

      const forceShow = isSelected || isRouteEnd
        || (!compact && (
          (place.minZoom != null && place.kind !== "amap")
          || (!isPoi && (place.id.startsWith("student-") || place.id.startsWith("dayuncun-") || /^(学生|大运村)\d+公寓/.test(place.name)))
        ));
      const hitsPlaced = (box) => placed.some((other) => box.left < other.right && box.right > other.left
        && box.top < other.bottom && box.bottom > other.top);
      let flippedBelow = place.labelBelow;
      let overlaps = hitsPlaced(area);
      if (visible && overlaps && !isPoi && !isRoad) {
        const width = marker.width * scales.label;
        const height = marker.height * scales.label;
        const gap = (compact ? 5 : 7) * scales.label;
        const altTop = place.labelBelow ? (y - height - gap) : (y + gap);
        const altArea = {
          left: x - width / 2 - pad,
          right: x + width / 2 + pad,
          top: altTop - pad,
          bottom: altTop + height + pad,
        };
        if (!hitsPlaced(altArea) && altArea.top > 0 && altArea.bottom < view.height) {
          area = altArea;
          flippedBelow = !place.labelBelow;
          overlaps = false;
        }
      }
      if (!isPoi && !isRoad) marker.element.classList.toggle("name-below", Boolean(flippedBelow));
      if (visible && overlaps && !forceShow) visible = false;

      marker.element.style.visibility = visible ? "visible" : "hidden";
      marker.element.style.transform = "translate(" + x + "px, " + y + "px)";
      marker.element.classList.toggle("is-dimmed", !enabled.has(place.kind) && !isSelected);
      marker.element.classList.toggle("is-selected", isSelected);
      if (visible) placed.push(area);
    }
  }

  function computeClusters() {
    for (const marker of markers) marker.clustered = false;
    if (scale >= CLUSTER_ZOOM) {
      for (const element of clusterPool) element.hidden = true;
      activeClusters = [];
      return;
    }

    const enabled = C.filterKinds();
    const groups = new Map();
    for (const marker of markers) {
      const place = marker.place;
      if (place.level !== "poi" || marker === selected || !enabled.has(place.kind)) continue;
      if (place.minZoom != null && view.zoom < place.minZoom - 0.001) continue;
      const x = left + place.x * scale;
      const y = top + place.y * scale;
      if (x < -30 || x > view.width + 30 || y < -30 || y > view.height + 30) continue;
      const key = Math.floor(x / CLUSTER_SIZE) + ":" + Math.floor(y / CLUSTER_SIZE);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ marker, x, y });
    }

    activeClusters = [];
    let index = 0;
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      for (const item of group) item.marker.clustered = true;
      const centerX = group.reduce((sum, item) => sum + item.x, 0) / group.length;
      const centerY = group.reduce((sum, item) => sum + item.y, 0) / group.length;
      const element = ensureCluster(index);
      index += 1;
      element.hidden = false;
      element.textContent = group.length > 9 ? "9+" : String(group.length);
      element.setAttribute("aria-label", "这里聚集了 " + group.length + " 个地点，点击放大");
      element.style.transform = "translate(" + centerX + "px, " + centerY + "px)";
      element._members = group.map((item) => item.marker.place);
      activeClusters.push({
        element,
        members: element._members,
        area: { left: centerX - 16, right: centerX + 16, top: centerY - 16, bottom: centerY + 16 },
      });
    }
    for (let rest = index; rest < clusterPool.length; rest += 1) clusterPool[rest].hidden = true;
  }

  function ensureCluster(index) {
    while (clusterPool.length <= index) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "map-cluster";
      button.hidden = true;
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        const members = button._members || [];
        if (!members.length) return;
        const centerX = members.reduce((sum, place) => sum + place.x, 0) / members.length;
        const centerY = members.reduce((sum, place) => sum + place.y, 0) / members.length;
        flyTo(centerX, centerY, clamp(view.zoom * 1.7, 1, MAX_ZOOM));
      });
      labels.append(button);
      clusterPool.push(button);
    }
    return clusterPool[index];
  }

  function eventPoint(event) {
    const bounds = viewport.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  function eventToMap(event) {
    const point = eventPoint(event);
    return {
      x: clamp((point.x - left) / scale, 0, mapWidth()),
      y: clamp((point.y - top) / scale, 0, mapHeight()),
    };
  }

  function gesture() {
    const [first, second] = pointers.values();
    if (!second) return { center: first, distance: 1 };
    return {
      center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
      distance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
    };
  }

  function bind() {
    viewport.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || pointers.size >= 2) return;
      cancelFlight();
      pointers.set(event.pointerId, eventPoint(event));
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add("dragging");
      clearTimeout(hoverTimer);

      const target = event.target.closest(".map-label");
      press = {
        marker: target ? markerById.get(target.dataset.place) || null : null,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
      };
      if (pointers.size > 1) press = null;
    });

    viewport.addEventListener("pointermove", (event) => {
      if (pointers.has(event.pointerId)) {
        const before = gesture();
        pointers.set(event.pointerId, eventPoint(event));
        const after = gesture();
        if (press && (Math.abs(event.clientX - press.startX) > 6
          || Math.abs(event.clientY - press.startY) > 6)) {
          press.moved = true;
        }
        zoomAround(view.zoom * (after.distance / before.distance), before.center, after.center);
        if (press && press.moved) {
          clearTimeout(closeTimer);
          C.detail?.closePreview();
        }
        return;
      }
      handleHover(event);
    });

    function releasePointer(event) {
      const pendingPress = press && !press.moved ? press : null;
      pointers.delete(event.pointerId);
      viewport.classList.toggle("dragging", pointers.size > 0);

      if (pointers.size === 0 && pendingPress) {
        if (pickMode) {
          const point = eventToMap(event);
          const callback = pickMode;
          callback(point);
        } else if (pendingPress.marker) {
          selectMarker(pendingPress.marker);
        } else if (C.state.selectedId) {
          C.detail?.close();
        } else {
          C.detail?.closePreview();
          if (hoverMarker) hoverMarker.element.classList.remove("is-hovered");
          hoverMarker = null;
          hoverId = null;
        }
      }
      press = null;
    }

    viewport.addEventListener("pointerup", releasePointer);
    viewport.addEventListener("pointercancel", releasePointer);
    viewport.addEventListener("lostpointercapture", releasePointer);
    viewport.addEventListener("pointerleave", scheduleClose);
    viewport.addEventListener("pointermove", (event) => {
      if (!debug || !debugElement) return;
      const point = eventToMap(event);
      const readout = debugElement.querySelector("span");
      if (readout) readout.textContent = point.x.toFixed(1) + ", " + point.y.toFixed(1);
    });

    viewport.addEventListener("wheel", (event) => {
      event.preventDefault();
      cancelFlight();
      const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.height : 1;
      const delta = clamp(event.deltaY * units, -145, 145);
      zoomAround(view.zoom * Math.exp(-delta * 0.004), eventPoint(event));
    }, { passive: false });

    viewport.addEventListener("dblclick", (event) => {
      cancelFlight();
      zoomAround(view.zoom * ZOOM_STEP, eventPoint(event));
    });

    viewport.addEventListener("keydown", (event) => {
      const movement = {
        ArrowLeft: [-1, 0], ArrowRight: [1, 0],
        ArrowUp: [0, -1], ArrowDown: [0, 1],
      };
      if (event.key === "Escape") {
        C.detail?.close();
        return;
      }
      if (movement[event.key]) {
        const [x, y] = movement[event.key];
        cancelFlight();
        view.x += (x * 42) / (view.fit * view.zoom);
        view.y += (y * 42) / (view.fit * view.zoom);
        render();
      } else if (event.key === "+" || event.key === "=") {
        changeZoom(ZOOM_STEP);
      } else if (event.key === "-") {
        changeZoom(1 / ZOOM_STEP);
      } else if (event.key === "Home") {
        resetMap();
      } else {
        return;
      }
      event.preventDefault();
    });

    zoomIn.addEventListener("click", () => changeZoom(ZOOM_STEP));
    zoomOut.addEventListener("click", () => changeZoom(1 / ZOOM_STEP));
    zoomSlider?.addEventListener("input", () => {
      cancelFlight();
      const targetZoom = clamp(Number(zoomSlider.value), 1, MAX_ZOOM);
      zoomAround(targetZoom, { x: view.width / 2, y: view.height / 2 });
    });
    locateButton?.addEventListener("click", locateMe);
    resetButton.addEventListener("click", resetMap);
    routeClear?.addEventListener("click", clearRoute);
    routeGoto?.addEventListener("click", () => {
      if (activeRoute && activeRoute.to) C.showPlace(activeRoute.to.id, { focusCard: true });
    });

    new ResizeObserver(() => measure()).observe(viewport);

    if (debugElement) {
      debugElement.querySelector("button")?.addEventListener("click", () => {
        const readout = debugElement.querySelector("span");
        const text = readout ? readout.textContent : "0, 0";
        const [x, y] = text.split(",").map((part) => Number(part.trim()));
        copyText(JSON.stringify({
          id: "custom-preview",
          name: "",
          kind: "service",
          x: Math.round(x * 10) / 10,
          y: Math.round(y * 10) / 10,
        }));
      });
    }
  }

  function handleHover(event) {
    if (C.state.editing || pointers.size > 0 || C.state.selectedId) return;
    const target = event.target.closest(".map-label");
    const id = target ? target.dataset.place : null;
    if (id === hoverId) return;
    hoverId = id;
    clearTimeout(hoverTimer);
    clearTimeout(closeTimer);
    if (hoverMarker) {
      hoverMarker.element.classList.remove("is-hovered");
      hoverMarker = null;
    }
    if (!id) {
      scheduleClose();
      return;
    }
    const marker = markerById.get(id);
    if (!marker) return;
    hoverTimer = window.setTimeout(() => {
      if (pointers.size > 0 || C.state.selectedId) return;
      hoverMarker = marker;
      marker.element.classList.add("is-hovered");
      C.state.hoveredId = id;
      C.detail?.preview(id);
    }, 140);
  }

  function scheduleClose() {
    clearTimeout(hoverTimer);
    clearTimeout(closeTimer);
    if (hoverHold || C.state.selectedId) return;
    closeTimer = window.setTimeout(() => {
      C.detail?.closePreview();
      if (hoverMarker) hoverMarker.element.classList.remove("is-hovered");
      hoverMarker = null;
      hoverId = null;
      C.state.hoveredId = null;
    }, 220);
  }

  function holdPreview(hold) {
    hoverHold = Boolean(hold);
    if (hold) clearTimeout(closeTimer);
    else scheduleClose();
  }

  function selectMarker(marker) {
    if (C.state.editing && C.editor) {
      C.editor.edit(marker.place.id);
      return;
    }
    if (selected === marker) {
      C.detail?.close();
      return;
    }
    selected = marker;
    C.state.selectedId = marker.place.id;
    for (const item of markers) item.element.classList.toggle("is-selected", item === marker);
    C.detail?.select(marker.place.id, { source: "map" });
    C.updateUrl("place", marker.place.id);
    pulse(marker.place.id);
  }

  function clearSelected() {
    if (selected) selected.element.classList.remove("is-selected");
    selected = null;
    C.state.selectedId = null;
    C.updateUrl("place", null);
  }

  function setSelected(id) {
    const marker = markerById.get(String(id));
    if (!marker) return false;
    selected = marker;
    C.state.selectedId = marker.place.id;
    for (const item of markers) item.element.classList.toggle("is-selected", item === marker);
    return true;
  }

  function focus(place, options = {}) {
    if (!place) return false;
    const target = place.parent ? (C.store.get(place.parent) || place) : place;
    if (!C.store.get(target.id) || target.x == null || target.y == null) return false;

    setSelected(target.id);
    const baseZoom = options.zoom
      || (target.level === "poi" ? 2.4 : 2.1);
    const requested = target.minZoom != null ? Math.max(baseZoom, target.minZoom) : baseZoom;
    const zoom = clamp(Math.max(requested, 1.05 / view.fit), 1, MAX_ZOOM);

    if (options.fly === false) {
      cancelFlight();
      view.x = target.x;
      view.y = target.y;
      view.zoom = zoom;
      render();
      pulse(target.id);
    } else {
      flyTo(target.x, target.y, zoom);
    }

    viewport.focus({ preventScroll: true });
    viewport.scrollIntoView({ block: "nearest" });
    return true;
  }

  function flyTo(x, y, zoom) {
    cancelFlight();
    if (prefersReducedMotion()) {
      view.x = x;
      view.y = y;
      view.zoom = zoom;
      render();
      pulse(C.state.selectedId);
      return;
    }
    const start = { x: view.x, y: view.y, zoom: view.zoom };
    const duration = 420;
    const started = performance.now();
    flight = { frame: 0 };
    const step = (now) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      view.x = start.x + (x - start.x) * eased;
      view.y = start.y + (y - start.y) * eased;
      view.zoom = start.zoom + (zoom - start.zoom) * eased;
      render();
      if (t < 1) {
        flight.frame = requestAnimationFrame(step);
      } else {
        flight = null;
        pulse(C.state.selectedId);
      }
    };
    flight.frame = requestAnimationFrame(step);
  }

  function cancelFlight() {
    if (flight) {
      cancelAnimationFrame(flight.frame);
      flight = null;
    }
  }

  function pulse(id) {
    const marker = markerById.get(String(id));
    if (!marker) return;
    marker.element.classList.remove("is-pulsing");
    void marker.element.offsetWidth;
    marker.element.classList.add("is-pulsing");
    window.setTimeout(() => marker.element.classList.remove("is-pulsing"), 900);
  }

  function screenPosition(id) {
    const place = typeof id === "string" ? C.store.get(id) : id;
    if (!place) return null;
    const target = place.parent ? C.store.get(place.parent) : place;
    if (!target || target.x == null || target.y == null) return null;
    return { x: left + target.x * scale, y: top + target.y * scale };
  }

  function zoomAround(requestedZoom, previousPoint, nextPoint = previousPoint) {
    const zoom = clamp(requestedZoom, 1, MAX_ZOOM);
    const oldScale = view.fit * view.zoom;
    const newScale = view.fit * zoom;
    view.x += (previousPoint.x - view.width / 2) / oldScale
      - (nextPoint.x - view.width / 2) / newScale;
    view.y += (previousPoint.y - view.height / 2) / oldScale
      - (nextPoint.y - view.height / 2) / newScale;
    view.zoom = zoom;
    render();
  }

  function changeZoom(multiplier) {
    cancelFlight();
    zoomAround(view.zoom * multiplier, { x: view.width / 2, y: view.height / 2 });
  }

  function resetMap() {
    cancelFlight();
    clearRoute();
    view.x = mapWidth() / 2;
    view.y = mapHeight() / 2;
    view.zoom = 1;
    C.detail?.close();
    render();
  }

  // WGS-84 (浏览器 GPS) -> 学院路校区底图坐标，按北门/南门/东门/西门拟合
  function gpsToMap(lon, lat) {
    const x = 631.8 + (lon - 116.3410) * 77530 + (39.9859 - lat) * 200;
    const y = 53.8 + (39.9859 - lat) * 95820 + (lon - 116.3410) * 960;
    return { x, y };
  }

  function drawUserDot() {
    if (!labels) return;
    if (!userDot || !labels.contains(userDot)) {
      userDot = document.createElement("span");
      userDot.className = "map-user-dot";
      userDot.hidden = true;
      labels.append(userDot);
    }
    const pos = C.state.userPos;
    if (!pos) {
      userDot.hidden = true;
      return;
    }
    const sx = left + pos.x * scale;
    const sy = top + pos.y * scale;
    userDot.hidden = false;
    userDot.style.transform = "translate(" + sx.toFixed(1) + "px, " + sy.toFixed(1) + "px)";
  }

  function locateMe() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      C.toast("当前浏览器不支持定位功能", "error");
      return;
    }
    if (locateButton) locateButton.disabled = true;
    C.toast("正在获取定位…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (locateButton) locateButton.disabled = false;
        const { longitude, latitude } = position.coords;
        const pt = gpsToMap(longitude, latitude);
        if (pt.x < -40 || pt.x > mapWidth() + 40 || pt.y < -40 || pt.y > mapHeight() + 40) {
          C.toast("当前定位不在北航学院路校区范围内（仅支持校内定位）", "error");
          return;
        }
        const clamped = {
          id: "__me__",
          name: "我的位置",
          x: clamp(pt.x, 10, mapWidth() - 10),
          y: clamp(pt.y, 10, mapHeight() - 10),
        };
        C.state.userPos = clamped;
        C.state.routeFromId = "__me__";
        locateButton?.classList.add("is-active");
        drawUserDot();
        flyTo(clamped.x, clamped.y, 2.4);
        C.toast("已定位到校园内，点任意建筑即可从「我的位置」沿路导航");
      },
      (error) => {
        if (locateButton) locateButton.disabled = false;
        const msg = error && error.code === 1
          ? "定位权限被拒绝，请在浏览器设置中允许获取位置"
          : "无法获取定位（需在 HTTPS 线上网址或手机开启定位服务后使用）";
        C.toast(msg, "error");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 },
    );
  }

  function resolvePlace(ref) {
    if (ref === "__me__" || (ref && ref.id === "__me__")) return C.state.userPos || null;
    const place = typeof ref === "string" ? C.store.get(ref) : ref;
    if (!place) return null;
    const target = place.parent ? (C.store.get(place.parent) || place) : place;
    return target && target.x != null && target.y != null ? target : null;
  }

  function showRoute(fromRef, toRef) {
    const from = resolvePlace(fromRef);
    const to = resolvePlace(toRef);
    if (!from || !to || from.id === to.id) return false;
    const route = C.store.findRoute ? C.store.findRoute(from, to) : null;
    const points = route ? route.points : [[from.x, from.y], [to.x, to.y]];
    const meters = route ? route.meters : Math.round(C.store.distanceMeters(from, to));
    const minutes = route ? route.minutes : Math.max(1, Math.round((meters * 1.3) / 80));
    const isRoad = Boolean(route && route.isRoad);
    activeRoute = { from, to, points, meters, minutes, isRoad };

    if (routeSummary) {
      routeSummary.textContent = from.name + " → " + to.name
        + (isRoad ? " · 沿路约 " : " · 约 ")
        + meters + " 米（步行约 " + minutes + " 分钟）";
    }
    if (routeBar) routeBar.hidden = false;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [px, py] of points) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const dx = Math.max(140, maxX - minX);
    const dy = Math.max(140, maxY - minY);
    const fitZoom = Math.min((view.width * 0.62) / dx, (view.height * 0.62) / dy) / view.fit;
    flyTo(midX, midY, clamp(fitZoom, 1.2, 3.2));
    return true;
  }

  function clearRoute() {
    C.state.routeFromId = null;
    if (!activeRoute && (!routeBar || routeBar.hidden)) return;
    activeRoute = null;
    if (routeLayer) routeLayer.replaceChildren();
    if (routeBar) routeBar.hidden = true;
    render();
  }

  function drawRoute() {
    if (!routeLayer) return;
    if (!activeRoute || !activeRoute.points || activeRoute.points.length < 2) {
      if (routeLayer.childElementCount) routeLayer.replaceChildren();
      return;
    }
    const screenPts = activeRoute.points.map(([px, py]) => [left + px * scale, top + py * scale]);
    const d = screenPts
      .map(([sx, sy], idx) => (idx === 0 ? "M " : "L ") + sx.toFixed(1) + " " + sy.toFixed(1))
      .join(" ");
    const first = screenPts[0];
    const last = screenPts[screenPts.length - 1];

    const ns = "http://www.w3.org/2000/svg";
    const glow = document.createElementNS(ns, "path");
    glow.setAttribute("class", "route-glow");
    glow.setAttribute("d", d);
    const line = document.createElementNS(ns, "path");
    line.setAttribute("class", "route-line");
    line.setAttribute("d", d);
    const start = document.createElementNS(ns, "circle");
    start.setAttribute("class", "route-start");
    start.setAttribute("cx", first[0].toFixed(1));
    start.setAttribute("cy", first[1].toFixed(1));
    start.setAttribute("r", "5.5");
    const end = document.createElementNS(ns, "circle");
    end.setAttribute("class", "route-end");
    end.setAttribute("cx", last[0].toFixed(1));
    end.setAttribute("cy", last[1].toFixed(1));
    end.setAttribute("r", "6");
    routeLayer.replaceChildren(glow, line, start, end);
  }

  function prefersReducedMotion() {
    return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => C.toast("已复制坐标：" + text),
        () => console.log(text),
      );
    } else {
      console.log(text);
      C.toast("已输出到控制台：" + text);
    }
  }

  function setPickMode(callback) {
    pickMode = typeof callback === "function" ? callback : null;
    mapElement?.classList.toggle("is-picking", Boolean(pickMode));
  }

  function setDebug(on) {
    debug = Boolean(on);
    if (!debugElement) return;
    debugElement.hidden = !debug;
    mapElement?.classList.toggle("is-debug", debug);
  }

  function refresh() {
    buildMarkers();
    measure();
  }

  C.map = {
    init,
    focus,
    refresh,
    screenPosition,
    setSelected,
    clearSelected,
    holdPreview,
    setPickMode,
    setDebug,
    showRoute,
    clearRoute,
    setFilter: render,
    closeCard: () => C.detail?.close(),
  };

  C.attach("map", init);
})();
