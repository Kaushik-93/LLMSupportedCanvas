/*
 * Sketchmind — main application.
 *
 * Wires together: schema (js/schema.js), renderer (js/render.js), and the
 * DOM shell in index.html. No build step; everything is plain browser JS.
 */
'use strict';

(() => {

  /* ================= state ================= */

  const state = {
    doc: Schema.emptyDocument(),
    selection: new Set(),
    tool: 'select',
    camera: { x: 0, y: 0, zoom: 1 },
    gridOn: true,
    defaults: {
      stroke: '#1e1e1e',
      fill: 'transparent',
      strokeWidth: 2,
      opacity: 1,
      dash: 'solid',
      fontSize: 20,
      startArrowhead: 'none',
      endArrowhead: 'triangle',
    },
    undoStack: [],
    redoStack: [],
    spaceDown: false,
    clipboard: null,
  };

  const MAX_HISTORY = 100;
  const STORAGE_KEY = 'sketchmind-doc-v1';

  /* ================= DOM refs ================= */

  const $ = (id) => document.getElementById(id);
  const svg = $('canvas');
  const viewport = $('viewport');
  const gridLayer = $('grid-layer');
  const elementsLayer = $('elements-layer');
  const overlayLayer = $('overlay-layer');
  const editLayer = $('edit-layer');
  const jsonEditor = $('json-editor');
  const jsonWarnings = $('json-warnings');
  const statusEl = $('status');
  const zoomLabel = $('zoom-label');

  /* ================= helpers ================= */

  function byId(id) { return state.doc.elements.find(e => e.id === id); }

  function screenToScene(clientX, clientY) {
    const r = svg.getBoundingClientRect();
    const { x, y, zoom } = state.camera;
    return [(clientX - r.left) / zoom + x, (clientY - r.top) / zoom + y];
  }

  function sceneToScreen(sx, sy) {
    const r = svg.getBoundingClientRect();
    const { x, y, zoom } = state.camera;
    return [(sx - x) * zoom + r.left, (sy - y) * zoom + r.top];
  }

  function docJSON(doc = state.doc) {
    return JSON.stringify(doc, (k, v) => (k.startsWith('_') ? undefined : v), 2);
  }

  function setStatus(msg) { statusEl.textContent = msg; }

  /* ================= element transforms ================= */

  function translateElement(el, dx, dy) {
    switch (el.type) {
      case 'rect': case 'ellipse': case 'diamond': case 'triangle':
      case 'star': case 'image': case 'text': case 'latex':
        el.x += dx; el.y += dy; break;
      case 'line': case 'arrow': case 'curve': case 'freedraw': case 'polygon':
        el.points = el.points.map(([px, py]) => [px + dx, py + dy]); break;
      case 'path':
        el.d = U.transformPath(el.d, 1, 1, dx, dy); break;
      case 'arc':
        el.cx += dx; el.cy += dy; break;
      case 'group':
        for (const c of el.children) translateElement(c, dx, dy); break;
    }
  }

  /* Scale about origin (ox, oy): p' = origin + (p - origin) * s */
  function scaleElement(el, ox, oy, sx, sy) {
    const mapX = (v) => ox + (v - ox) * sx;
    const mapY = (v) => oy + (v - oy) * sy;
    switch (el.type) {
      case 'rect': case 'ellipse': case 'diamond': case 'triangle':
      case 'star': case 'image': {
        let nx = mapX(el.x), ny = mapY(el.y);
        let nw = el.width * sx, nh = el.height * sy;
        if (nw < 0) { nx += nw; nw = -nw; }
        if (nh < 0) { ny += nh; nh = -nh; }
        el.x = nx; el.y = ny;
        el.width = Math.max(1, nw); el.height = Math.max(1, nh);
        break;
      }
      case 'text': case 'latex': {
        const k = (Math.abs(sx) + Math.abs(sy)) / 2;
        el.x = mapX(el.x); el.y = mapY(el.y);
        el.fontSize = Math.max(4, el.fontSize * k);
        delete el._measured;
        break;
      }
      case 'line': case 'arrow': case 'curve': case 'freedraw': case 'polygon':
        el.points = el.points.map(([px, py]) => [mapX(px), mapY(py)]); break;
      case 'path':
        el.d = U.transformPath(el.d, sx, sy, ox * (1 - sx), oy * (1 - sy)); break;
      case 'arc': {
        el.cx = mapX(el.cx); el.cy = mapY(el.cy);
        el.radius = Math.max(1, el.radius * (Math.abs(sx) + Math.abs(sy)) / 2);
        break;
      }
      case 'group':
        for (const c of el.children) scaleElement(c, ox, oy, sx, sy); break;
    }
  }

  /* ================= history ================= */

  function pushHistory() {
    state.undoStack.push(docJSON());
    if (state.undoStack.length > MAX_HISTORY) state.undoStack.shift();
    state.redoStack.length = 0;
  }

  function undo() {
    if (!state.undoStack.length) return;
    state.redoStack.push(docJSON());
    state.doc = JSON.parse(state.undoStack.pop());
    state.selection.clear();
    render();
  }

  function redo() {
    if (!state.redoStack.length) return;
    state.undoStack.push(docJSON());
    state.doc = JSON.parse(state.redoStack.pop());
    state.selection.clear();
    render();
  }

  /* ================= rendering ================= */

  let saveTimer = null;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORAGE_KEY, docJSON()); } catch (e) { /* quota */ }
    }, 400);
  }

  function render() {
    Render.renderDocument(state.doc, elementsLayer);
    for (const id of [...state.selection]) {
      if (!byId(id)) state.selection.delete(id);
    }
    renderOverlay();
    refreshJsonPanel();
    scheduleSave();
  }

  function updateViewport() {
    const { x, y, zoom } = state.camera;
    viewport.setAttribute('transform', `translate(${-x * zoom} ${-y * zoom}) scale(${zoom})`);
    zoomLabel.textContent = Math.round(zoom * 100) + '%';
    renderGrid();
    renderOverlay();
  }

  function renderGrid() {
    while (gridLayer.firstChild) gridLayer.removeChild(gridLayer.firstChild);
    if (!state.gridOn) return;
    const { x, y, zoom } = state.camera;
    const r = svg.getBoundingClientRect();
    const step = 24;
    const x0 = Math.floor(x / step) * step;
    const y0 = Math.floor(y / step) * step;
    const x1 = x + r.width / zoom;
    const y1 = y + r.height / zoom;
    if ((x1 - x0) / step > 400) return; // too zoomed out for dots
    const dots = U.svgEl('g', { fill: '#c9ced6' });
    for (let gx = x0; gx <= x1; gx += step) {
      for (let gy = y0; gy <= y1; gy += step) {
        dots.appendChild(U.svgEl('circle', { cx: gx, cy: gy, r: 1 / Math.max(zoom, 0.5) }));
      }
    }
    gridLayer.appendChild(dots);
  }

  /* ---- selection overlay ---- */

  const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

  function handlePositions(b) {
    const { x, y, w, h } = b;
    return {
      nw: [x, y], n: [x + w / 2, y], ne: [x + w, y],
      e: [x + w, y + h / 2], se: [x + w, y + h],
      s: [x + w / 2, y + h], sw: [x, y + h], w: [x, y + h / 2],
    };
  }

  function renderOverlay() {
    while (overlayLayer.firstChild) overlayLayer.removeChild(overlayLayer.firstChild);
    const z = state.camera.zoom;
    const sw = 1.5 / z;

    for (const id of state.selection) {
      const el = byId(id);
      const b = Render.bboxes.get(id);
      if (!el || !b) continue;
      const [cx, cy] = U.bboxCenter(b);
      const corners = [
        [b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h],
      ].map(([px, py]) => U.rotatePoint(px, py, cx, cy, el.angle || 0));
      overlayLayer.appendChild(U.svgEl('polygon', {
        points: corners.map(p => p.join(',')).join(' '),
        fill: 'none', stroke: '#4a90d9', 'stroke-width': sw,
        'stroke-dasharray': state.selection.size > 1 ? `${4 / z} ${3 / z}` : null,
      }));
    }

    if (state.selection.size === 1) {
      const id = [...state.selection][0];
      const el = byId(id);
      const b = Render.bboxes.get(id);
      if (el && b) {
        const [cx, cy] = U.bboxCenter(b);
        const angle = el.angle || 0;
        const hs = 8 / z;

        const isLinear = ['line', 'arrow', 'curve'].includes(el.type) && !angle;
        if (isLinear) {
          el.points.forEach((p, i) => {
            overlayLayer.appendChild(U.svgEl('circle', {
              cx: p[0], cy: p[1], r: hs * 0.7,
              fill: '#ffffff', stroke: '#4a90d9', 'stroke-width': sw,
              'data-handle': 'point', 'data-index': i, class: 'handle',
              style: 'cursor: move',
            }));
          });
        } else {
          const pos = handlePositions(b);
          for (const h of HANDLES) {
            const [hx, hy] = U.rotatePoint(pos[h][0], pos[h][1], cx, cy, angle);
            overlayLayer.appendChild(U.svgEl('rect', {
              x: hx - hs / 2, y: hy - hs / 2, width: hs, height: hs,
              fill: '#ffffff', stroke: '#4a90d9', 'stroke-width': sw,
              'data-handle': h, class: 'handle',
              style: `cursor: ${h}-resize`,
            }));
          }
          // rotation handle
          const [rx, ry] = U.rotatePoint(b.x + b.w / 2, b.y - 28 / z, cx, cy, angle);
          const [tx, ty] = U.rotatePoint(b.x + b.w / 2, b.y, cx, cy, angle);
          overlayLayer.appendChild(U.svgEl('line', {
            x1: tx, y1: ty, x2: rx, y2: ry,
            stroke: '#4a90d9', 'stroke-width': sw,
          }));
          overlayLayer.appendChild(U.svgEl('circle', {
            cx: rx, cy: ry, r: hs * 0.6,
            fill: '#4a90d9', stroke: '#ffffff', 'stroke-width': sw,
            'data-handle': 'rotate', class: 'handle',
            style: 'cursor: grab',
          }));
        }
      }
    }

    if (interaction.type === 'marquee') {
      const m = interaction;
      const x = Math.min(m.start[0], m.cur[0]);
      const y = Math.min(m.start[1], m.cur[1]);
      overlayLayer.appendChild(U.svgEl('rect', {
        x, y,
        width: Math.abs(m.cur[0] - m.start[0]),
        height: Math.abs(m.cur[1] - m.start[1]),
        fill: 'rgba(74,144,217,0.08)', stroke: '#4a90d9', 'stroke-width': sw,
      }));
    }
  }

  /* ================= interactions ================= */

  let interaction = { type: 'idle' };

  function hitElementId(target) {
    const g = target.closest && target.closest('g.el[data-id]');
    return g ? g.getAttribute('data-id') : null;
  }

  function selectionBBox() {
    let b = null;
    for (const id of state.selection) {
      const el = byId(id);
      const eb = Render.bboxes.get(id);
      if (el && eb) b = U.bboxUnion(b, U.rotatedBBox(eb, el.angle || 0));
    }
    return b;
  }

  svg.addEventListener('pointerdown', (e) => {
    if (e.button === 2) return;
    if (interaction.type === 'editing') return; // editor handles its own events
    svg.setPointerCapture(e.pointerId);
    const [sx, sy] = screenToScene(e.clientX, e.clientY);

    // pan: middle button, space, or hand tool
    if (e.button === 1 || state.spaceDown || state.tool === 'hand') {
      interaction = { type: 'pan', last: [e.clientX, e.clientY] };
      svg.style.cursor = 'grabbing';
      return;
    }

    const tool = state.tool;

    if (tool === 'select') {
      const handle = e.target.dataset && e.target.dataset.handle;
      if (handle && state.selection.size === 1) {
        const id = [...state.selection][0];
        const el = byId(id);
        pushHistory();
        if (handle === 'rotate') {
          const b = Render.bboxes.get(id);
          interaction = { type: 'rotate', id, center: U.bboxCenter(b) };
        } else if (handle === 'point') {
          interaction = {
            type: 'point', id,
            index: parseInt(e.target.dataset.index, 10),
          };
        } else {
          const b = Render.bboxes.get(id);
          interaction = {
            type: 'resize', id, handle,
            b0: { ...b }, angle: el.angle || 0,
            orig: U.deepClone(el),
          };
        }
        return;
      }

      const hitId = hitElementId(e.target);
      if (hitId) {
        if (e.shiftKey) {
          if (state.selection.has(hitId)) state.selection.delete(hitId);
          else state.selection.add(hitId);
        } else if (!state.selection.has(hitId)) {
          state.selection.clear();
          state.selection.add(hitId);
        }
        interaction = {
          type: 'maybe-move', start: [sx, sy], last: [sx, sy], moved: false,
        };
        renderOverlay();
        updateStylePanelFromSelection();
      } else {
        if (!e.shiftKey) state.selection.clear();
        interaction = { type: 'marquee', start: [sx, sy], cur: [sx, sy], additive: e.shiftKey };
        renderOverlay();
      }
      return;
    }

    if (tool === 'eraser') {
      pushHistory();
      interaction = { type: 'erase', erased: false };
      eraseAt(e.target);
      return;
    }

    if (['rect', 'ellipse', 'diamond'].includes(tool)) {
      pushHistory();
      const el = {
        id: U.uid(), type: tool, x: sx, y: sy, width: 1, height: 1,
        stroke: state.defaults.stroke, fill: state.defaults.fill,
        strokeWidth: state.defaults.strokeWidth, opacity: state.defaults.opacity,
        dash: state.defaults.dash, angle: 0,
      };
      if (tool === 'rect') el.rx = 0;
      state.doc.elements.push(el);
      interaction = { type: 'draw-box', id: el.id, start: [sx, sy] };
      render();
      return;
    }

    if (tool === 'line' || tool === 'arrow') {
      pushHistory();
      const el = {
        id: U.uid(), type: tool, points: [[sx, sy], [sx, sy]],
        stroke: state.defaults.stroke, fill: 'transparent',
        strokeWidth: state.defaults.strokeWidth, opacity: state.defaults.opacity,
        dash: state.defaults.dash, angle: 0,
      };
      if (tool === 'arrow') {
        el.startArrowhead = state.defaults.startArrowhead;
        el.endArrowhead = state.defaults.endArrowhead;
      }
      state.doc.elements.push(el);
      interaction = { type: 'draw-line', id: el.id, start: [sx, sy] };
      render();
      return;
    }

    if (tool === 'freedraw') {
      pushHistory();
      const el = {
        id: U.uid(), type: 'freedraw', points: [[sx, sy]],
        stroke: state.defaults.stroke, fill: 'transparent',
        strokeWidth: state.defaults.strokeWidth, opacity: state.defaults.opacity,
        dash: 'solid', angle: 0,
      };
      state.doc.elements.push(el);
      interaction = { type: 'draw-free', id: el.id };
      render();
      return;
    }

    if (tool === 'text' || tool === 'latex') {
      openEditor(null, tool, [sx, sy]);
      return;
    }
  });

  svg.addEventListener('pointermove', (e) => {
    const [sx, sy] = screenToScene(e.clientX, e.clientY);
    const it = interaction;

    switch (it.type) {
      case 'pan': {
        const dx = e.clientX - it.last[0];
        const dy = e.clientY - it.last[1];
        it.last = [e.clientX, e.clientY];
        state.camera.x -= dx / state.camera.zoom;
        state.camera.y -= dy / state.camera.zoom;
        updateViewport();
        break;
      }
      case 'maybe-move': {
        const dx = sx - it.start[0], dy = sy - it.start[1];
        if (!it.moved && Math.hypot(dx, dy) * state.camera.zoom < 3) break;
        if (!it.moved) { pushHistory(); it.moved = true; }
        const mdx = sx - it.last[0], mdy = sy - it.last[1];
        it.last = [sx, sy];
        for (const id of state.selection) {
          const el = byId(id);
          if (el) translateElement(el, mdx, mdy);
        }
        render();
        break;
      }
      case 'marquee': {
        it.cur = [sx, sy];
        renderOverlay();
        break;
      }
      case 'resize': {
        resizeTo(it, sx, sy, e.shiftKey);
        break;
      }
      case 'rotate': {
        const el = byId(it.id);
        if (!el) break;
        let deg = Math.atan2(sy - it.center[1], sx - it.center[0]) * 180 / Math.PI + 90;
        if (e.shiftKey) deg = Math.round(deg / 15) * 15;
        el.angle = U.round(((deg % 360) + 360) % 360, 1);
        render();
        break;
      }
      case 'point': {
        const el = byId(it.id);
        if (!el) break;
        let np = [sx, sy];
        if (e.shiftKey && el.points.length === 2) {
          const other = el.points[it.index === 0 ? 1 : 0];
          const ang = Math.atan2(sy - other[1], sx - other[0]);
          const snap = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
          const len = Math.hypot(sx - other[0], sy - other[1]);
          np = [other[0] + Math.cos(snap) * len, other[1] + Math.sin(snap) * len];
        }
        el.points[it.index] = [U.round(np[0]), U.round(np[1])];
        render();
        break;
      }
      case 'draw-box': {
        const el = byId(it.id);
        if (!el) break;
        let w = sx - it.start[0], h = sy - it.start[1];
        if (e.shiftKey) {
          const m = Math.max(Math.abs(w), Math.abs(h));
          w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m;
        }
        el.x = Math.min(it.start[0], it.start[0] + w);
        el.y = Math.min(it.start[1], it.start[1] + h);
        el.width = Math.abs(w) || 1;
        el.height = Math.abs(h) || 1;
        render();
        break;
      }
      case 'draw-line': {
        const el = byId(it.id);
        if (!el) break;
        let end = [sx, sy];
        if (e.shiftKey) {
          const ang = Math.atan2(sy - it.start[1], sx - it.start[0]);
          const snap = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
          const len = Math.hypot(sx - it.start[0], sy - it.start[1]);
          end = [it.start[0] + Math.cos(snap) * len, it.start[1] + Math.sin(snap) * len];
        }
        el.points[1] = [U.round(end[0]), U.round(end[1])];
        render();
        break;
      }
      case 'draw-free': {
        const el = byId(it.id);
        if (!el) break;
        const last = el.points[el.points.length - 1];
        if (Math.hypot(sx - last[0], sy - last[1]) > 1.5 / state.camera.zoom) {
          el.points.push([U.round(sx), U.round(sy)]);
          render();
        }
        break;
      }
      case 'erase': {
        eraseAt(elementAtPoint(e.clientX, e.clientY));
        break;
      }
    }
  });

  svg.addEventListener('pointerup', (e) => {
    const it = interaction;
    svg.style.cursor = '';

    if (it.type === 'marquee') {
      const rect = {
        x: Math.min(it.start[0], it.cur[0]),
        y: Math.min(it.start[1], it.cur[1]),
        w: Math.abs(it.cur[0] - it.start[0]),
        h: Math.abs(it.cur[1] - it.start[1]),
      };
      if (rect.w > 2 || rect.h > 2) {
        if (!it.additive) state.selection.clear();
        for (const el of state.doc.elements) {
          const b = Render.bboxes.get(el.id);
          if (b && U.bboxIntersects(rect, U.rotatedBBox(b, el.angle || 0))) {
            state.selection.add(el.id);
          }
        }
      }
      renderOverlay();
      updateStylePanelFromSelection();
    }

    if (it.type === 'draw-box' || it.type === 'draw-line') {
      const el = byId(it.id);
      if (el) {
        // clicked without dragging -> give a default size
        if (it.type === 'draw-box' && el.width <= 2 && el.height <= 2) {
          el.width = 120; el.height = 80;
        }
        if (it.type === 'draw-line') {
          const [a, b] = el.points;
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 2) {
            el.points[1] = [a[0] + 120, a[1]];
          }
        }
        state.selection.clear();
        state.selection.add(el.id);
      }
      setTool('select');
      render();
    }

    if (it.type === 'draw-free') {
      const el = byId(it.id);
      if (el && el.points.length < 2) {
        state.doc.elements = state.doc.elements.filter(x => x.id !== el.id);
      }
      render();
    }

    if (it.type === 'erase' && !it.erased) {
      // nothing was erased; drop the no-op history entry
      state.undoStack.pop();
    }

    interaction = { type: 'idle' };
    renderOverlay();
  });

  /*
   * During a drag, pointer capture retargets events to the svg root, so
   * e.target is useless; hit-test by screen position instead.
   */
  function elementAtPoint(clientX, clientY) {
    return document.elementFromPoint(clientX, clientY);
  }

  function eraseAt(target) {
    const id = hitElementId(target);
    if (id) {
      state.doc.elements = state.doc.elements.filter(x => x.id !== id);
      state.selection.delete(id);
      interaction.erased = true;
      render();
    }
  }

  function resizeTo(it, sx, sy, uniform) {
    const el = byId(it.id);
    if (!el) return;
    const b0 = it.b0;
    const c0 = U.bboxCenter(b0);
    const angle = it.angle;

    // pointer in the element's local (unrotated) frame
    const [lx, ly] = U.rotatePoint(sx, sy, c0[0], c0[1], -angle);

    // fixed point = opposite corner/edge
    const fx = it.handle.includes('w') ? b0.x + b0.w : it.handle.includes('e') ? b0.x : null;
    const fy = it.handle.includes('n') ? b0.y + b0.h : it.handle.includes('s') ? b0.y : null;
    const ox = fx !== null ? fx : c0[0];
    const oy = fy !== null ? fy : c0[1];

    let sxK = 1, syK = 1;
    if (fx !== null) {
      const start = it.handle.includes('w') ? b0.x : b0.x + b0.w;
      const denom = start - fx;
      if (Math.abs(denom) > 0.01) sxK = (lx - fx) / denom;
    }
    if (fy !== null) {
      const start = it.handle.includes('n') ? b0.y : b0.y + b0.h;
      const denom = start - fy;
      if (Math.abs(denom) > 0.01) syK = (ly - fy) / denom;
    }
    if (uniform || el.type === 'text' || el.type === 'latex') {
      const k = Math.max(Math.abs(sxK), Math.abs(syK));
      sxK = Math.sign(sxK || 1) * k;
      syK = Math.sign(syK || 1) * k;
    }
    if (Math.abs(sxK) < 0.01) sxK = Math.sign(sxK || 1) * 0.01;
    if (Math.abs(syK) < 0.01) syK = Math.sign(syK || 1) * 0.01;

    // rebuild from the original geometry each move (no error accumulation)
    const fresh = U.deepClone(it.orig);
    scaleElement(fresh, ox, oy, sxK, syK);

    // keep the fixed point visually fixed under rotation
    if (angle) {
      const idx = state.doc.elements.findIndex(x => x.id === it.id);
      state.doc.elements[idx] = fresh;
      const b1 = Render.elementBBox(fresh);
      const c1 = U.bboxCenter(b1);
      const desired = U.rotatePoint(ox, oy, c0[0], c0[1], angle);
      const actual = U.rotatePoint(ox, oy, c1[0], c1[1], angle);
      translateElement(fresh, desired[0] - actual[0], desired[1] - actual[1]);
    } else {
      const idx = state.doc.elements.findIndex(x => x.id === it.id);
      state.doc.elements[idx] = fresh;
    }
    render();
  }

  /* ---- wheel: pan / zoom ---- */

  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const factor = Math.exp(-e.deltaY * 0.0015);
      zoomAt(e.clientX, e.clientY, state.camera.zoom * factor);
    } else {
      const dx = e.shiftKey ? e.deltaY : e.deltaX;
      const dy = e.shiftKey ? 0 : e.deltaY;
      state.camera.x += dx / state.camera.zoom;
      state.camera.y += dy / state.camera.zoom;
      updateViewport();
    }
  }, { passive: false });

  function zoomAt(clientX, clientY, newZoom) {
    newZoom = U.clamp(newZoom, 0.05, 8);
    const [sx, sy] = screenToScene(clientX, clientY);
    const r = svg.getBoundingClientRect();
    state.camera.zoom = newZoom;
    state.camera.x = sx - (clientX - r.left) / newZoom;
    state.camera.y = sy - (clientY - r.top) / newZoom;
    updateViewport();
  }

  function zoomCenter(factor) {
    const r = svg.getBoundingClientRect();
    zoomAt(r.left + r.width / 2, r.top + r.height / 2, state.camera.zoom * factor);
  }

  function zoomToFit() {
    let b = null;
    for (const el of state.doc.elements) {
      const eb = Render.bboxes.get(el.id);
      if (eb) b = U.bboxUnion(b, U.rotatedBBox(eb, el.angle || 0));
    }
    const r = svg.getBoundingClientRect();
    if (!b || !r.width) {
      state.camera = { x: 0, y: 0, zoom: 1 };
      updateViewport();
      return;
    }
    b = U.inflate(b, 40);
    const zoom = U.clamp(Math.min(r.width / b.w, r.height / b.h), 0.05, 2);
    state.camera.zoom = zoom;
    state.camera.x = b.x + b.w / 2 - r.width / 2 / zoom;
    state.camera.y = b.y + b.h / 2 - r.height / 2 / zoom;
    updateViewport();
  }

  /* ---- double-click: edit text/latex ---- */

  svg.addEventListener('dblclick', (e) => {
    // e.target may be retargeted to the svg root by pointer capture
    const id = hitElementId(e.target) ||
      hitElementId(elementAtPoint(e.clientX, e.clientY) || e.target);
    if (!id) return;
    const el = byId(id);
    if (el && (el.type === 'text' || el.type === 'latex')) {
      openEditor(el, el.type, [el.x, el.y]);
    }
  });

  /* ================= text / latex editor overlay ================= */

  function closeEditor(commit) {
    const ed = editLayer._editor;
    if (!ed) return;
    editLayer._editor = null;
    const value = ed.textarea.value;
    editLayer.innerHTML = '';
    editLayer.style.display = 'none';
    interaction = { type: 'idle' };

    if (commit) {
      const trimmed = value.replace(/\s+$/, '');
      pushHistory();
      if (ed.el) {
        const el = byId(ed.el.id);
        if (!trimmed) {
          state.doc.elements = state.doc.elements.filter(x => x.id !== ed.el.id);
          state.selection.delete(ed.el.id);
        } else if (el) {
          if (ed.kind === 'latex') el.latex = trimmed; else el.text = trimmed;
          delete el._measured;
        }
      } else if (trimmed) {
        const el = {
          id: U.uid(), type: ed.kind,
          x: U.round(ed.pos[0]), y: U.round(ed.pos[1]),
          fontSize: state.defaults.fontSize,
          fill: state.defaults.stroke === 'transparent' ? '#1e1e1e' : state.defaults.stroke,
          opacity: state.defaults.opacity, angle: 0,
        };
        if (ed.kind === 'latex') { el.latex = trimmed; el.displayMode = false; }
        else { el.text = trimmed; el.fontFamily = Schema.DEFAULTS.fontFamily; el.align = 'left'; }
        state.doc.elements.push(el);
        state.selection.clear();
        state.selection.add(el.id);
      }
      render();
    } else {
      render(); // restore hidden element
    }
    setTool('select');
  }

  function openEditor(el, kind, scenePos) {
    if (editLayer._editor) closeEditor(true);
    interaction = { type: 'editing' };

    const [px, py] = sceneToScreen(scenePos[0], scenePos[1]);
    const wrapRect = svg.getBoundingClientRect();
    const zoom = state.camera.zoom;

    editLayer.style.display = 'block';
    const box = document.createElement('div');
    box.className = 'editor-box';
    box.style.left = (px - wrapRect.left) + 'px';
    box.style.top = (py - wrapRect.top) + 'px';

    const textarea = document.createElement('textarea');
    textarea.value = el ? (kind === 'latex' ? el.latex : el.text) : '';
    textarea.spellcheck = false;
    textarea.placeholder = kind === 'latex' ? '\\frac{a}{b} … (LaTeX)' : 'Text…';
    const fs = (el ? el.fontSize : state.defaults.fontSize) * zoom;
    textarea.style.fontSize = Math.max(11, fs * (kind === 'latex' ? 0.8 : 1)) + 'px';
    box.appendChild(textarea);

    let preview = null;
    if (kind === 'latex') {
      preview = document.createElement('div');
      preview.className = 'editor-preview';
      box.appendChild(preview);
      const renderPreview = () =>
        Render.renderPreview(textarea.value, preview, Math.max(11, fs));
      textarea.addEventListener('input', renderPreview);
      renderPreview();
    }

    const hint = document.createElement('div');
    hint.className = 'editor-hint';
    hint.textContent = kind === 'latex'
      ? 'Enter = new line · Ctrl+Enter/Esc-click-away = done'
      : 'Ctrl+Enter or click away = done · Esc = cancel';
    box.appendChild(hint);

    const autogrow = () => {
      textarea.style.height = 'auto';
      textarea.style.height = (textarea.scrollHeight + 2) + 'px';
      textarea.style.width = 'auto';
      textarea.style.width = Math.min(600, Math.max(160, textarea.scrollWidth + 10)) + 'px';
    };
    textarea.addEventListener('input', autogrow);

    textarea.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); closeEditor(false); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); closeEditor(true); }
    });
    textarea.addEventListener('blur', () => {
      // slight delay so clicks inside the box (preview) don't commit twice
      setTimeout(() => { if (editLayer._editor) closeEditor(true); }, 120);
    });

    editLayer.appendChild(box);
    editLayer._editor = { el, kind, pos: scenePos, textarea };
    textarea.focus();
    textarea.select();
    autogrow();

    // hide the live element while editing
    if (el) {
      const node = elementsLayer.querySelector(`g.el[data-id="${el.id}"]`);
      if (node) node.setAttribute('opacity', '0.25');
    }
  }

  /* ================= keyboard ================= */

  window.addEventListener('keydown', (e) => {
    const inField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
    if (e.code === 'Space' && !inField) {
      state.spaceDown = true;
      if (interaction.type === 'idle') svg.style.cursor = 'grab';
      e.preventDefault();
      return;
    }
    if (inField) return;

    const ctrl = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    if (ctrl && key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
    if (ctrl && (key === 'y' || (key === 'z' && e.shiftKey))) { e.preventDefault(); redo(); return; }
    if (ctrl && key === 'a') {
      e.preventDefault();
      state.selection = new Set(state.doc.elements.map(el => el.id));
      renderOverlay();
      return;
    }
    if (ctrl && key === 'd') { e.preventDefault(); duplicateSelection(); return; }
    if (ctrl && key === 'c') { copySelection(); return; }
    if (ctrl && key === 'v') { return; /* handled by paste event */ }
    if (ctrl && key === '0') { e.preventDefault(); state.camera = { x: 0, y: 0, zoom: 1 }; updateViewport(); return; }
    if (ctrl && key === '1') { e.preventDefault(); zoomToFit(); return; }
    if (ctrl && (key === '=' || key === '+')) { e.preventDefault(); zoomCenter(1.2); return; }
    if (ctrl && key === '-') { e.preventDefault(); zoomCenter(1 / 1.2); return; }
    if (ctrl) return;

    if (key === 'delete' || key === 'backspace') {
      if (state.selection.size) {
        pushHistory();
        state.doc.elements = state.doc.elements.filter(el => !state.selection.has(el.id));
        state.selection.clear();
        render();
      }
      return;
    }
    if (key === 'escape') {
      state.selection.clear();
      renderOverlay();
      return;
    }
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key) && state.selection.size) {
      e.preventDefault();
      pushHistory();
      const d = e.shiftKey ? 10 : 1;
      const dx = key === 'arrowleft' ? -d : key === 'arrowright' ? d : 0;
      const dy = key === 'arrowup' ? -d : key === 'arrowdown' ? d : 0;
      for (const id of state.selection) { const el = byId(id); if (el) translateElement(el, dx, dy); }
      render();
      return;
    }
    if (key === '[' || key === ']') {
      if (!state.selection.size) return;
      pushHistory();
      reorderSelection(key === ']');
      render();
      return;
    }

    const toolKeys = {
      v: 'select', h: 'hand', r: 'rect', o: 'ellipse', d: 'diamond',
      l: 'line', a: 'arrow', p: 'freedraw', t: 'text', x: 'latex', e: 'eraser',
    };
    if (toolKeys[key]) setTool(toolKeys[key]);
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      state.spaceDown = false;
      if (interaction.type !== 'pan') svg.style.cursor = '';
    }
  });

  function reorderSelection(forward) {
    const els = state.doc.elements;
    const sel = state.selection;
    if (forward) {
      for (let i = els.length - 2; i >= 0; i--) {
        if (sel.has(els[i].id) && !sel.has(els[i + 1].id)) {
          [els[i], els[i + 1]] = [els[i + 1], els[i]];
        }
      }
    } else {
      for (let i = 1; i < els.length; i++) {
        if (sel.has(els[i].id) && !sel.has(els[i - 1].id)) {
          [els[i], els[i - 1]] = [els[i - 1], els[i]];
        }
      }
    }
  }

  /* ---- copy / paste / duplicate ---- */

  function selectedElements() {
    return state.doc.elements.filter(el => state.selection.has(el.id));
  }

  function copySelection() {
    if (!state.selection.size) return;
    state.clipboard = U.deepClone(selectedElements()).map(el => {
      delete el._measured; return el;
    });
    try {
      navigator.clipboard.writeText(JSON.stringify({ elements: state.clipboard }, null, 2));
    } catch (e) { /* clipboard may be unavailable */ }
    setStatus(`Copied ${state.clipboard.length} element(s).`);
  }

  function pasteElements(els, offset = 16) {
    pushHistory();
    const added = [];
    for (const src of els) {
      const el = U.deepClone(src);
      assignFreshIds(el);
      translateElement(el, offset, offset);
      state.doc.elements.push(el);
      added.push(el.id);
    }
    state.selection = new Set(added);
    render();
  }

  function assignFreshIds(el) {
    el.id = U.uid();
    if (el.type === 'group') for (const c of el.children) assignFreshIds(c);
  }

  function duplicateSelection() {
    if (!state.selection.size) return;
    pasteElements(U.deepClone(selectedElements()));
  }

  document.addEventListener('paste', (e) => {
    const inField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
    if (inField) return;

    // 1) image on the clipboard
    for (const item of e.clipboardData.items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) { addImageFile(file); e.preventDefault(); return; }
      }
    }
    // 2) JSON elements (from an LLM or Ctrl+C here)
    const text = e.clipboardData.getData('text/plain');
    if (text) {
      const parsed = tryParseCanvasJSON(text);
      if (parsed && parsed.doc && parsed.doc.elements.length) {
        pasteElements(parsed.doc.elements, 0);
        setStatus(`Pasted ${parsed.doc.elements.length} element(s) from JSON.`);
        e.preventDefault();
        return;
      }
    }
    // 3) internal clipboard fallback
    if (state.clipboard && state.clipboard.length) {
      pasteElements(state.clipboard);
      e.preventDefault();
    }
  });

  /* ================= images ================= */

  function addImageFile(file, dropScene) {
    const reader = new FileReader();
    reader.onload = () => {
      const src = reader.result;
      const img = new Image();
      img.onload = () => {
        pushHistory();
        const maxDim = 480;
        const k = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * k);
        const h = Math.round(img.naturalHeight * k);
        let cx, cy;
        if (dropScene) { [cx, cy] = dropScene; }
        else {
          const r = svg.getBoundingClientRect();
          [cx, cy] = screenToScene(r.left + r.width / 2, r.top + r.height / 2);
        }
        const el = {
          id: U.uid(), type: 'image',
          x: U.round(cx - w / 2), y: U.round(cy - h / 2),
          width: w, height: h, src,
          stroke: 'transparent', fill: 'transparent',
          strokeWidth: 0, opacity: 1, dash: 'solid', angle: 0,
        };
        state.doc.elements.push(el);
        state.selection = new Set([el.id]);
        setTool('select');
        render();
        setStatus('Image added — draw or write over it with any tool.');
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  }

  svg.addEventListener('dragover', (e) => e.preventDefault());
  svg.addEventListener('drop', (e) => {
    e.preventDefault();
    const scenePos = screenToScene(e.clientX, e.clientY);
    for (const file of e.dataTransfer.files) {
      if (file.type.startsWith('image/')) {
        addImageFile(file, scenePos);
      } else if (file.name.endsWith('.json') || file.type === 'application/json') {
        file.text().then(text => applyJSONText(text, state.doc.elements.length ? 'append' : 'replace'));
      }
    }
  });

  /* ================= JSON panel ================= */

  function tryParseCanvasJSON(text) {
    let t = text.trim();
    // strip markdown fences an LLM might include
    const fence = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```\s*$/);
    if (fence) t = fence[1];
    // salvage a JSON object embedded in prose
    if (!(t.startsWith('{') || t.startsWith('['))) {
      const first = t.search(/[{[]/);
      if (first === -1) return null;
      t = t.slice(first);
    }
    let obj;
    try { obj = JSON.parse(t); } catch (e) {
      // try trimming trailing prose after the JSON value
      const lastBrace = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
      if (lastBrace > 0) {
        try { obj = JSON.parse(t.slice(0, lastBrace + 1)); } catch (e2) { return null; }
      } else return null;
    }
    return Schema.normalizeDocument(obj);
  }

  function showWarnings(warnings) {
    if (!warnings || !warnings.length) {
      jsonWarnings.style.display = 'none';
      jsonWarnings.textContent = '';
      return;
    }
    jsonWarnings.style.display = 'block';
    jsonWarnings.textContent = warnings.join('\n');
  }

  function applyJSONText(text, mode) {
    stream = null; // an explicit apply supersedes any in-progress streaming session
    const parsed = tryParseCanvasJSON(text);
    if (!parsed || !parsed.doc) {
      showWarnings(parsed ? parsed.warnings : ['Not valid JSON. Paste a JSON object with an "elements" array.']);
      setStatus('Could not parse JSON.');
      return false;
    }
    showWarnings(parsed.warnings);
    pushHistory();
    if (mode === 'append') {
      const existing = new Set(state.doc.elements.map(el => el.id));
      for (const el of parsed.doc.elements) {
        if (existing.has(el.id)) assignFreshIds(el);
        state.doc.elements.push(el);
      }
    } else {
      state.doc = parsed.doc;
    }
    state.selection.clear();
    render();
    zoomToFit();
    setStatus(`${mode === 'append' ? 'Added' : 'Loaded'} ${parsed.doc.elements.length} element(s)` +
      (parsed.warnings.length ? ` · ${parsed.warnings.length} warning(s)` : '') + '.');
    return true;
  }

  function refreshJsonPanel(force) {
    // Don't clobber the box while its own text is mid-stream (its 'input'
    // events are what's driving the parse — see streamBegin's `source`) or
    // while the user's cursor is literally in it editing by hand.
    if (!force && (document.activeElement === jsonEditor || (stream && stream.active && stream.source === 'textarea'))) return;
    jsonEditor.value = docJSON();
  }

  /* ================= streaming ================= */
  /*
   * Renders elements onto the canvas as an LLM's JSON reply arrives, instead
   * of waiting for the full document — so long diagrams appear progressively
   * rather than all at once after a wait. Two entry points:
   *
   *  1. Programmatic: window.<Brand>.streamStart()/streamChunk(text)/streamEnd()
   *     — feed it text as your own LLM call streams it in (no textarea
   *     involved at all; useful when embedding the canvas in another app).
   *  2. The JSON panel itself: with "Live draw" checked, typing or pasting
   *     text that purely *grows* the box (the common shape of streamed or
   *     typed text) is fed through the same engine live. Any edit that isn't
   *     a pure append (a mid-document fix, a paste-over, a clear) falls back
   *     to the normal explicit Draw JSON / Add to canvas flow untouched.
   *
   * A stream is one undo step: history is pushed once, at the first chunk.
   */
  let stream = null; // { parser, mode, active, fullText, source }

  function streamBegin(mode = 'replace', source = 'api') {
    pushHistory();
    stream = { parser: Schema.createStreamParser(), mode, active: true, fullText: '', source };
    if (mode === 'replace') { state.doc.elements = []; state.selection.clear(); }
    render();
    setStatus('Streaming…');
    return stream;
  }

  /* Feed one chunk of raw text. Returns the number of elements it completed. */
  function streamFeed(text) {
    if (!stream || !stream.active) streamBegin('replace');
    text = String(text);
    stream.fullText += text;
    const { elements } = stream.parser.push(text);
    let added = 0;
    if (elements.length) {
      const ctx = { warnings: [], usedIds: new Set(state.doc.elements.map(e => e.id)) };
      for (const raw of elements) {
        const el = Schema.normalizeElement(raw, ctx);
        if (el) { state.doc.elements.push(el); added++; }
      }
      render();
    }
    // Once the elements array has closed, check whether the whole document
    // is now valid JSON; if so, finish here so the session always closes out
    // (and the JSON panel resumes mirroring) without requiring a separate
    // streamEnd() call — useful since not every caller remembers to make one.
    if (stream.mode === 'replace' && !stream.parser.isTruncated()) {
      const parsed = tryParseCanvasJSON(stream.fullText);
      if (parsed && parsed.doc) { streamFinish(stream.fullText); return added; }
    }
    setStatus(stream.mode === 'append'
      ? `Streaming… +${added} element(s), ${state.doc.elements.length} total.`
      : `Streaming… ${state.doc.elements.length} element(s) so far.`);
    return added;
  }

  /*
   * End the session. In 'replace' mode, if the accumulated text is by now
   * complete, valid JSON, this re-parses it once, authoritatively, so the
   * final drawing exactly matches what a non-streamed Draw JSON would give
   * (the incremental pass is only ever a preview). Callers should pass the
   * full text they streamed when they have it; the JSON-panel path already
   * keeps the authoritative copy in jsonEditor.value.
   */
  function streamFinish(fullText) {
    if (!stream) return;
    const wasReplace = stream.mode === 'replace';
    fullText = fullText || stream.fullText;
    stream.active = false;
    if (wasReplace && fullText) {
      const parsed = tryParseCanvasJSON(fullText);
      if (parsed && parsed.doc) {
        showWarnings(parsed.warnings);
        state.doc = parsed.doc;
        state.selection.clear();
        render();
        zoomToFit();
        setStatus(`Streamed ${parsed.doc.elements.length} element(s)` +
          (parsed.warnings.length ? ` · ${parsed.warnings.length} warning(s)` : '') + '.');
        stream = null;
        return;
      }
    }
    setStatus(`Stream ended: ${state.doc.elements.length} element(s) drawn.`);
    stream = null;
  }

  /* ---- wire the JSON textarea itself as a streaming source ---- */

  let lastEditorValue = '';
  jsonEditor.addEventListener('input', () => {
    const val = jsonEditor.value;
    if (!$('chk-livestream').checked) { lastEditorValue = val; return; }

    const isPureAppend = val.startsWith(lastEditorValue) && val.length > lastEditorValue.length;
    if (isPureAppend) {
      if (!stream || !stream.active || stream.mode !== 'replace') streamBegin('replace', 'textarea');
      streamFeed(val.slice(lastEditorValue.length));
    } else if (stream && stream.active) {
      // The user edited mid-document (not a stream) — stop live-drawing and
      // hand back to the explicit Draw JSON / Add to canvas buttons.
      stream = null;
    }
    lastEditorValue = val;
  });

  /* Type an example into the JSON panel a few characters at a time, as if an
     LLM were streaming it — a way to see/demo the live-draw feature without
     a real LLM call. */
  let simulating = false;
  async function simulateStream(text) {
    if (simulating) return;
    simulating = true;
    $('btn-simulate-stream').disabled = true;
    $('chk-livestream').checked = true;
    stream = null;
    jsonEditor.value = '';
    lastEditorValue = '';
    let i = 0;
    while (i < text.length) {
      const n = 8 + Math.floor(Math.random() * 24);
      jsonEditor.value += text.slice(i, i + n);
      jsonEditor.dispatchEvent(new Event('input'));
      i += n;
      await new Promise(r => setTimeout(r, 4 + Math.random() * 8));
    }
    streamFinish(jsonEditor.value);
    refreshJsonPanel(true);
    simulating = false;
    $('btn-simulate-stream').disabled = false;
  }

  $('btn-simulate-stream').addEventListener('click', () => {
    const preferred = 'Biology: digestive system (labeled image)';
    const names = Object.keys(EXAMPLES);
    const name = EXAMPLES[preferred] ? preferred : names[names.length - 1];
    simulateStream(JSON.stringify(EXAMPLES[name]));
  });

  $('btn-apply-json').addEventListener('click', () => applyJSONText(jsonEditor.value, 'replace'));
  $('btn-append-json').addEventListener('click', () => applyJSONText(jsonEditor.value, 'append'));

  $('btn-copy-json').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(docJSON());
      setStatus('Canvas JSON copied to clipboard.');
    } catch (e) { setStatus('Clipboard unavailable — select the JSON text and copy manually.'); }
  });

  $('btn-copy-prompt').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(Schema.LLM_PROMPT);
      setStatus('LLM prompt copied — paste it into any LLM, then paste its JSON back here.');
    } catch (e) { setStatus('Clipboard unavailable.'); }
  });

  $('btn-download-json').addEventListener('click', () => {
    U.download('canvas.json', new Blob([docJSON()], { type: 'application/json' }));
  });

  $('btn-open-json').addEventListener('click', () => $('file-json').click());
  $('file-json').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) file.text().then(text => applyJSONText(text, 'replace'));
    e.target.value = '';
  });

  const exampleSelect = $('example-select');
  for (const name of Object.keys(EXAMPLES)) {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    exampleSelect.appendChild(opt);
  }
  exampleSelect.addEventListener('change', () => {
    const name = exampleSelect.value;
    if (name && EXAMPLES[name]) {
      applyJSONText(JSON.stringify(EXAMPLES[name]), 'replace');
    }
    exampleSelect.value = '';
  });

  /* ================= style panel ================= */

  function styleTargets() { return selectedElements(); }

  function applyStyleChange(fn) {
    const targets = styleTargets();
    if (targets.length) {
      pushHistory();
      for (const el of targets) { fn(el); delete el._measured; }
      render();
    }
  }

  function bindColorInput(colorId, noneId, prop, alsoDefault) {
    const colorInput = $(colorId);
    const noneInput = $(noneId);
    const current = () => noneInput.checked ? 'transparent' : colorInput.value;
    const onChange = () => {
      const v = current();
      state.defaults[alsoDefault] = v;
      applyStyleChange(el => {
        if (prop === 'stroke' && (el.type === 'text' || el.type === 'latex')) {
          el.fill = v === 'transparent' ? '#1e1e1e' : v;
        } else {
          el[prop] = v;
        }
      });
    };
    colorInput.addEventListener('input', onChange);
    noneInput.addEventListener('change', onChange);
  }

  bindColorInput('inp-stroke', 'inp-stroke-none', 'stroke', 'stroke');
  bindColorInput('inp-fill', 'inp-fill-none', 'fill', 'fill');

  $('inp-strokewidth').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    $('lbl-strokewidth').textContent = v;
    state.defaults.strokeWidth = v;
    applyStyleChange(el => { if (el.strokeWidth !== undefined) el.strokeWidth = v; });
  });

  $('inp-opacity').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    $('lbl-opacity').textContent = Math.round(v * 100) + '%';
    state.defaults.opacity = v;
    applyStyleChange(el => { el.opacity = v; });
  });

  $('sel-dash').addEventListener('change', (e) => {
    state.defaults.dash = e.target.value;
    applyStyleChange(el => { el.dash = e.target.value; });
  });

  $('inp-fontsize').addEventListener('change', (e) => {
    const v = Math.max(4, parseFloat(e.target.value) || 20);
    state.defaults.fontSize = v;
    applyStyleChange(el => {
      if (el.type === 'text' || el.type === 'latex') el.fontSize = v;
      else if (el.label !== undefined) el.labelSize = v;
    });
  });

  $('sel-start-head').addEventListener('change', (e) => {
    state.defaults.startArrowhead = e.target.value;
    applyStyleChange(el => { if (el.type === 'arrow') el.startArrowhead = e.target.value; });
  });
  $('sel-end-head').addEventListener('change', (e) => {
    state.defaults.endArrowhead = e.target.value;
    applyStyleChange(el => { if (el.type === 'arrow') el.endArrowhead = e.target.value; });
  });

  $('btn-front').addEventListener('click', () => {
    if (!state.selection.size) return;
    pushHistory();
    const sel = selectedElements();
    state.doc.elements = state.doc.elements.filter(el => !state.selection.has(el.id)).concat(sel);
    render();
  });
  $('btn-back').addEventListener('click', () => {
    if (!state.selection.size) return;
    pushHistory();
    const sel = selectedElements();
    state.doc.elements = sel.concat(state.doc.elements.filter(el => !state.selection.has(el.id)));
    render();
  });
  $('btn-delete').addEventListener('click', () => {
    if (!state.selection.size) return;
    pushHistory();
    state.doc.elements = state.doc.elements.filter(el => !state.selection.has(el.id));
    state.selection.clear();
    render();
  });
  $('btn-duplicate').addEventListener('click', duplicateSelection);

  function updateStylePanelFromSelection() {
    const sel = selectedElements();
    if (!sel.length) return;
    const el = sel[0];
    const setColor = (colorId, noneId, v) => {
      const none = !v || v === 'transparent';
      $(noneId).checked = none;
      if (!none && /^#[0-9a-f]{6}$/i.test(v)) $(colorId).value = v;
    };
    setColor('inp-stroke', 'inp-stroke-none', el.stroke ?? el.fill);
    setColor('inp-fill', 'inp-fill-none', el.fill);
    if (el.strokeWidth !== undefined) {
      $('inp-strokewidth').value = el.strokeWidth;
      $('lbl-strokewidth').textContent = el.strokeWidth;
    }
    $('inp-opacity').value = el.opacity ?? 1;
    $('lbl-opacity').textContent = Math.round((el.opacity ?? 1) * 100) + '%';
    if (typeof el.dash === 'string') $('sel-dash').value = el.dash;
    if (el.fontSize) $('inp-fontsize').value = el.fontSize;
    if (el.type === 'arrow') {
      $('sel-start-head').value = el.startArrowhead || 'none';
      $('sel-end-head').value = el.endArrowhead || 'triangle';
    }
  }

  /* ================= toolbar ================= */

  function setTool(tool) {
    state.tool = tool;
    document.querySelectorAll('[data-tool]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
    svg.style.cursor = '';
    const cursors = {
      hand: 'grab', text: 'text', latex: 'text',
      rect: 'crosshair', ellipse: 'crosshair', diamond: 'crosshair',
      line: 'crosshair', arrow: 'crosshair', freedraw: 'crosshair',
      eraser: 'crosshair',
    };
    if (cursors[tool]) svg.style.cursor = cursors[tool];
  }

  document.querySelectorAll('[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => setTool(btn.dataset.tool));
  });

  $('btn-image').addEventListener('click', () => $('file-image').click());
  $('file-image').addEventListener('change', (e) => {
    for (const f of e.target.files) if (f.type.startsWith('image/')) addImageFile(f);
    e.target.value = '';
  });

  $('btn-undo').addEventListener('click', undo);
  $('btn-redo').addEventListener('click', redo);
  $('btn-zoom-in').addEventListener('click', () => zoomCenter(1.2));
  $('btn-zoom-out').addEventListener('click', () => zoomCenter(1 / 1.2));
  $('btn-zoom-fit').addEventListener('click', zoomToFit);
  zoomLabel.addEventListener('click', () => { state.camera.zoom = 1; updateViewport(); });

  $('chk-grid').addEventListener('change', (e) => {
    state.gridOn = e.target.checked;
    renderGrid();
  });

  $('inp-bg').addEventListener('input', (e) => {
    state.doc.background = e.target.value;
    svg.style.background = e.target.value;
    scheduleSave();
    refreshJsonPanel();
  });

  $('btn-clear').addEventListener('click', () => {
    if (!state.doc.elements.length) return;
    if (!window.confirm('Clear the whole canvas?')) return;
    pushHistory();
    state.doc.elements = [];
    state.selection.clear();
    render();
  });

  /* ================= export ================= */

  function buildExportSVG() {
    let b = null;
    for (const el of state.doc.elements) {
      const eb = Render.bboxes.get(el.id);
      if (eb) b = U.bboxUnion(b, U.rotatedBBox(eb, el.angle || 0));
    }
    if (!b) b = { x: 0, y: 0, w: 800, h: 600 };
    b = U.inflate(b, 24);

    const out = U.svgEl('svg', {
      xmlns: 'http://www.w3.org/2000/svg',
      'xmlns:xlink': 'http://www.w3.org/1999/xlink',
      viewBox: `${b.x} ${b.y} ${b.w} ${b.h}`,
      width: Math.ceil(b.w), height: Math.ceil(b.h),
    });
    out.appendChild(U.svgEl('rect', {
      x: b.x, y: b.y, width: b.w, height: b.h,
      fill: state.doc.background || '#ffffff',
    }));
    out.appendChild(elementsLayer.cloneNode(true));
    return { svgNode: out, bbox: b };
  }

  $('btn-export-svg').addEventListener('click', () => {
    const { svgNode } = buildExportSVG();
    const text = new XMLSerializer().serializeToString(svgNode);
    U.download('canvas.svg', new Blob([text], { type: 'image/svg+xml' }));
    setStatus('SVG exported.');
  });

  $('btn-export-png').addEventListener('click', () => {
    const { svgNode, bbox } = buildExportSVG();
    const text = new XMLSerializer().serializeToString(svgNode);
    const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(bbox.w * scale);
      cv.height = Math.ceil(bbox.h * scale);
      const ctx = cv.getContext('2d');
      ctx.fillStyle = state.doc.background || '#ffffff';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      cv.toBlob((blob) => {
        if (blob) { U.download('canvas.png', blob); setStatus('PNG exported (2x).'); }
        else setStatus('PNG export failed (canvas tainted by a cross-origin image?). Try SVG export.');
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus('PNG export failed. Try SVG export instead.');
    };
    img.src = url;
  });

  /* ================= sidebar tabs ================= */

  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      $(tab.dataset.panel).classList.add('active');
    });
  });

  /* ================= init ================= */

  window.addEventListener('resize', () => { renderGrid(); });

  function init() {
    let loaded = false;
    try {
      // one-time migration from the old pre-rename storage key
      const legacy = localStorage.getItem('llm-canvas-doc-v1');
      if (legacy && !localStorage.getItem(STORAGE_KEY)) {
        localStorage.setItem(STORAGE_KEY, legacy);
        localStorage.removeItem('llm-canvas-doc-v1');
      }
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const { doc } = Schema.normalizeDocument(JSON.parse(saved));
        if (doc && doc.elements.length) { state.doc = doc; loaded = true; }
      }
    } catch (e) { /* corrupted save */ }

    if (!loaded) {
      const { doc } = Schema.normalizeDocument(EXAMPLES['Physics: inclined plane']);
      if (doc) state.doc = doc;
    }
    svg.style.background = state.doc.background || '#ffffff';
    $('inp-bg').value = /^#[0-9a-f]{6}$/i.test(state.doc.background) ? state.doc.background : '#ffffff';
    setTool('select');
    render();
    zoomToFit();
    setStatus('Ready. Paste LLM JSON in the panel on the right, or draw with the tools above.');
  }

  // MathJax loads async (deferred script); re-render once ready so math appears.
  if (!Render.mathAvailable()) {
    const t = setInterval(() => {
      if (Render.mathAvailable()) {
        clearInterval(t);
        Render.clearCaches();
        for (const el of state.doc.elements) delete el._measured;
        render();
      }
    }, 200);
    setTimeout(() => clearInterval(t), 20000);
  }

  /* Programmatic API (also handy for LLM/agent integrations and tests). */
  window.Sketchmind = {
    loadJSON: (obj, mode = 'replace') => applyJSONText(typeof obj === 'string' ? obj : JSON.stringify(obj), mode),
    getJSON: () => JSON.parse(docJSON()),
    getPrompt: () => Schema.LLM_PROMPT,
    zoomToFit,
    state,

    /*
     * Streaming: feed text as your own LLM call streams it in, and elements
     * are drawn the instant each one completes, instead of waiting for the
     * full JSON reply. Example:
     *
     *   Sketchmind.streamStart();
     *   for await (const chunk of llmResponseStream) Sketchmind.streamChunk(chunk);
     *   Sketchmind.streamEnd();
     *
     * streamChunk() returns how many elements that chunk completed.
     * mode: 'replace' (default) clears the canvas first and, once the JSON
     * is complete, does one authoritative re-parse so the final drawing is
     * pixel-identical to a non-streamed loadJSON(); 'append' adds onto
     * whatever is already on the canvas and skips that final step.
     */
    streamStart: (mode = 'replace') => { streamBegin(mode); },
    streamChunk: (text) => streamFeed(text),
    streamEnd: (fullText) => streamFinish(fullText),
  };

  init();
})();
