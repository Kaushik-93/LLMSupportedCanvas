/*
 * Sketchmind — embeddable widget.
 *
 * The piece that answers "I just want to call draw(json) and have it show
 * up in my app": a canvas-only widget (no toolbar, no sidebar) you mount
 * into any element, on any page, with or without a bundler.
 *
 *   Sketchmind.draw(json, '#my-div');                 // one-liner
 *   const canvas = Sketchmind.create('#my-div');       // or keep a handle
 *   canvas.draw(json);
 *   canvas.streamChunk(chunkFromYourLLMCall);          // progressive draw
 *
 * Built on the same schema/renderer as the full app (js/schema.js,
 * js/render.js, js/util.js — concatenated into this file by
 * tools/build-embed.mjs so it's a single, dependency-free script).
 */
(function () {
  'use strict';

  const instances = new WeakMap(); // container element -> Canvas instance

  /* ---- MathJax: load once, lazily, shared by every instance ---- */

  let mathjaxRequested = false;
  function ensureMathJax(customUrl) {
    if (mathjaxRequested || Render.mathAvailable()) return;
    mathjaxRequested = true;
    window.MathJax = window.MathJax || {
      startup: { typeset: false },
      svg: { fontCache: 'none' },
      options: { enableMenu: false },
    };
    const s = document.createElement('script');
    s.src = customUrl || 'https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js';
    document.head.appendChild(s);
  }

  /* Re-render every live instance once MathJax finishes loading async. */
  function pollMathJax() {
    if (Render.mathAvailable()) return;
    const t = setInterval(() => {
      if (Render.mathAvailable()) {
        clearInterval(t);
        Render.clearCaches();
        for (const inst of liveInstances) inst._render();
      }
    }, 200);
    setTimeout(() => clearInterval(t), 20000);
  }
  const liveInstances = new Set();

  /* ---- forgiving JSON parsing (mirrors the main app's JSON panel) ---- */

  function parseLoose(text) {
    let t = String(text).trim();
    const fence = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```\s*$/);
    if (fence) t = fence[1];
    if (!(t.startsWith('{') || t.startsWith('['))) {
      const first = t.search(/[{[]/);
      if (first === -1) return null;
      t = t.slice(first);
    }
    try { return JSON.parse(t); } catch (e) {
      const lastBrace = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
      if (lastBrace > 0) { try { return JSON.parse(t.slice(0, lastBrace + 1)); } catch (e2) { return null; } }
      return null;
    }
  }

  /* ---- the widget itself ---- */

  class Canvas {
    constructor(container, options) {
      this.container = container;
      this.options = options || {};
      this.doc = Schema.emptyDocument();
      this.camera = { x: 0, y: 0, zoom: 1 };
      this._stream = null;
      this._lastWarnings = [];

      container.innerHTML = '';
      const svg = U.svgEl('svg', {
        width: '100%', height: '100%',
        style: 'display:block; touch-action:none; background:' + (this.options.background || '#ffffff') + ';',
      });
      const viewport = U.svgEl('g');
      const elementsLayer = U.svgEl('g');
      viewport.appendChild(elementsLayer);
      svg.appendChild(viewport);
      container.appendChild(svg);

      this.svg = svg;
      this.viewport = viewport;
      this.elementsLayer = elementsLayer;

      if (this.options.interactive !== false) this._wireInteraction();
      liveInstances.add(this);
    }

    /* ---- camera / rendering ---- */

    _updateViewport() {
      const { x, y, zoom } = this.camera;
      this.viewport.setAttribute('transform', `translate(${-x * zoom} ${-y * zoom}) scale(${zoom})`);
    }

    _render() {
      Render.renderDocument(this.doc, this.elementsLayer);
    }

    _fit() {
      let b = null;
      for (const el of this.doc.elements) {
        const eb = Render.bboxes.get(el.id);
        if (eb) b = U.bboxUnion(b, U.rotatedBBox(eb, el.angle || 0));
      }
      const r = this.svg.getBoundingClientRect();
      if (!b || !r.width) { this.camera = { x: 0, y: 0, zoom: 1 }; this._updateViewport(); return; }
      b = U.inflate(b, 32);
      const zoom = U.clamp(Math.min(r.width / b.w, r.height / b.h), 0.05, 2);
      this.camera = {
        zoom,
        x: b.x + b.w / 2 - r.width / 2 / zoom,
        y: b.y + b.h / 2 - r.height / 2 / zoom,
      };
      this._updateViewport();
    }

    _wireInteraction() {
      const svg = this.svg;
      let pan = null;
      svg.style.cursor = 'grab';
      svg.addEventListener('pointerdown', (e) => {
        pan = { x: e.clientX, y: e.clientY };
        svg.setPointerCapture(e.pointerId);
        svg.style.cursor = 'grabbing';
      });
      svg.addEventListener('pointermove', (e) => {
        if (!pan) return;
        const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
        pan = { x: e.clientX, y: e.clientY };
        this.camera.x -= dx / this.camera.zoom;
        this.camera.y -= dy / this.camera.zoom;
        this._updateViewport();
      });
      const endPan = () => { pan = null; svg.style.cursor = 'grab'; };
      svg.addEventListener('pointerup', endPan);
      svg.addEventListener('pointerleave', endPan);
      svg.addEventListener('pointercancel', endPan);
      svg.addEventListener('wheel', (e) => {
        e.preventDefault();
        const r = svg.getBoundingClientRect();
        if (e.ctrlKey || e.metaKey) {
          const factor = Math.exp(-e.deltaY * 0.0015);
          const newZoom = U.clamp(this.camera.zoom * factor, 0.05, 8);
          const sx = (e.clientX - r.left) / this.camera.zoom + this.camera.x;
          const sy = (e.clientY - r.top) / this.camera.zoom + this.camera.y;
          this.camera.zoom = newZoom;
          this.camera.x = sx - (e.clientX - r.left) / newZoom;
          this.camera.y = sy - (e.clientY - r.top) / newZoom;
        } else {
          this.camera.x += e.deltaX / this.camera.zoom;
          this.camera.y += e.deltaY / this.camera.zoom;
        }
        this._updateViewport();
      }, { passive: false });
    }

    /* ---- public: static draw ---- */

    draw(json, mode) {
      mode = mode || 'replace';
      const input = typeof json === 'string' ? parseLoose(json) : json;
      if (input == null) throw new Error('Sketchmind: could not parse JSON passed to draw().');
      const { doc, warnings } = Schema.normalizeDocument(input);
      if (!doc) throw new Error('Sketchmind: ' + (warnings[0] || 'not a valid Sketchmind document.'));
      this._lastWarnings = warnings;
      if (mode === 'append') {
        const existing = new Set(this.doc.elements.map((e) => e.id));
        for (const el of doc.elements) {
          if (existing.has(el.id)) el.id = U.uid();
          this.doc.elements.push(el);
        }
      } else {
        this.doc = doc;
        this.svg.style.background = doc.background || this.options.background || '#ffffff';
      }
      if (hasLatex(this.doc)) { ensureMathJax(this.options.mathjaxUrl); pollMathJax(); }
      this._render();
      if (this.options.autoFit !== false) this._fit();
      return { warnings };
    }

    appendJSON(json) { return this.draw(json, 'append'); }
    getJSON() { return JSON.parse(JSON.stringify(this.doc, (k, v) => (k.startsWith('_') ? undefined : v))); }
    getWarnings() { return this._lastWarnings.slice(); }
    zoomToFit() { this._fit(); }
    clear() { this.doc = Schema.emptyDocument(); this._render(); }

    destroy() {
      liveInstances.delete(this);
      instances.delete(this.container);
      this.container.innerHTML = '';
    }

    /* ---- public: streaming (mirrors window.Sketchmind's session API) ---- */

    streamStart(mode) {
      mode = mode || 'replace';
      this._stream = { parser: Schema.createStreamParser(), mode, active: true, fullText: '' };
      if (mode === 'replace') this.doc = Schema.emptyDocument();
      this._render();
      return this;
    }

    streamChunk(text) {
      if (!this._stream || !this._stream.active) this.streamStart('replace');
      const s = this._stream;
      text = String(text);
      s.fullText += text;
      const { elements } = s.parser.push(text);
      let added = 0;
      if (elements.length) {
        const ctx = { warnings: [], usedIds: new Set(this.doc.elements.map((e) => e.id)) };
        for (const raw of elements) {
          const el = Schema.normalizeElement(raw, ctx);
          if (el) { this.doc.elements.push(el); added++; }
        }
        if (hasLatex(this.doc)) { ensureMathJax(this.options.mathjaxUrl); pollMathJax(); }
        this._render();
        if (this.options.autoFit !== false) this._fit();
      }
      if (s.mode === 'replace' && !s.parser.isTruncated()) {
        const parsed = parseLoose(s.fullText);
        const normalized = parsed && Schema.normalizeDocument(parsed);
        if (normalized && normalized.doc) { this.streamEnd(s.fullText); }
      }
      return added;
    }

    streamEnd(fullText) {
      const s = this._stream;
      if (!s) return;
      fullText = fullText || s.fullText;
      const wasReplace = s.mode === 'replace';
      s.active = false;
      if (wasReplace && fullText) {
        const parsed = parseLoose(fullText);
        const normalized = parsed && Schema.normalizeDocument(parsed);
        if (normalized && normalized.doc) {
          this.doc = normalized.doc;
          this._lastWarnings = normalized.warnings;
          this.svg.style.background = normalized.doc.background || this.options.background || '#ffffff';
          if (hasLatex(this.doc)) { ensureMathJax(this.options.mathjaxUrl); pollMathJax(); }
          this._render();
          if (this.options.autoFit !== false) this._fit();
        }
      }
      this._stream = null;
    }
  }

  function hasLatex(doc) {
    return doc.elements.some((el) => el.type === 'latex' ||
      (el.type === 'group' && hasLatex({ elements: el.children })));
  }

  /* ---- module-level API ---- */

  function resolveContainer(target) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) throw new Error('Sketchmind: container "' + target + '" not found.');
    return el;
  }

  function create(target, options) {
    const container = resolveContainer(target);
    const inst = new Canvas(container, options);
    instances.set(container, inst);
    return inst;
  }

  function draw(json, target, options) {
    const container = resolveContainer(target);
    let inst = instances.get(container);
    if (!inst) inst = create(container, options);
    inst.draw(json);
    return inst;
  }

  function getInstance(target) {
    return instances.get(resolveContainer(target)) || null;
  }

  var PublicAPI = {
    create, draw, getInstance,
    normalizeDocument: Schema.normalizeDocument,
    getPrompt: () => Schema.LLM_PROMPT,
    VERSION: '1.0.0',
  };

  /* UMD-ish export: CommonJS/bundlers get module.exports; a bare <script>
     tag falls back to a single window.Sketchmind global. */
  if (typeof module === 'object' && typeof module.exports === 'object') {
    module.exports = PublicAPI;
  } else if (typeof window !== 'undefined') {
    window.Sketchmind = PublicAPI;
  }
})();
