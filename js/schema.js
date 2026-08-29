/*
 * Document schema, defaults, and a forgiving normalizer.
 *
 * The normalizer is deliberately tolerant: LLM output varies (aliases,
 * point formats, missing fields), so we accept many spellings and coerce
 * everything into one canonical element shape before rendering.
 */
'use strict';

const Schema = (() => {

  const ELEMENT_TYPES = [
    'rect', 'ellipse', 'diamond', 'triangle', 'star', 'polygon',
    'line', 'arrow', 'curve', 'freedraw', 'path', 'arc',
    'text', 'latex', 'image', 'group',
  ];

  const TYPE_ALIASES = {
    rectangle: 'rect', box: 'rect', square: 'rect',
    circle: 'ellipse', oval: 'ellipse',
    rhombus: 'diamond',
    poly: 'polygon', polyline: 'line',
    pencil: 'freedraw', pen: 'freedraw', draw: 'freedraw', scribble: 'freedraw',
    spline: 'curve', bezier: 'curve',
    math: 'latex', equation: 'latex', tex: 'latex', formula: 'latex', katex: 'latex',
    label: 'text', textbox: 'text', caption: 'text',
    img: 'image', picture: 'image', photo: 'image',
    connector: 'arrow', edge: 'arrow',
    segment: 'line',
  };

  const DEFAULTS = {
    stroke: '#1e1e1e',
    fill: 'transparent',
    strokeWidth: 2,
    opacity: 1,
    dash: 'solid',          // solid | dashed | dotted | number[]
    fontSize: 20,
    fontFamily: 'Helvetica, Arial, sans-serif',
    labelSize: 16,
  };

  const ARROWHEADS = ['none', 'arrow', 'triangle', 'dot', 'bar'];

  function num(v, fallback) {
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return typeof n === 'number' && isFinite(n) ? n : fallback;
  }

  function str(v, fallback) {
    return typeof v === 'string' && v.length ? v : fallback;
  }

  /* Accept [[x,y],...], [{x,y},...], or flat [x1,y1,x2,y2,...]. */
  function parsePoints(raw) {
    if (!Array.isArray(raw) || raw.length === 0) return null;
    if (Array.isArray(raw[0])) {
      const pts = raw
        .filter(p => Array.isArray(p) && p.length >= 2)
        .map(p => [num(p[0], 0), num(p[1], 0)]);
      return pts.length >= 1 ? pts : null;
    }
    if (typeof raw[0] === 'object' && raw[0] !== null) {
      const pts = raw
        .filter(p => p && (p.x !== undefined || p.y !== undefined))
        .map(p => [num(p.x, 0), num(p.y, 0)]);
      return pts.length >= 1 ? pts : null;
    }
    if (typeof raw[0] === 'number' || typeof raw[0] === 'string') {
      const flat = raw.map(v => num(v, 0));
      if (flat.length < 2) return null;
      const pts = [];
      for (let i = 0; i + 1 < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
      return pts;
    }
    return null;
  }

  function parseDash(v) {
    if (Array.isArray(v)) return v.map(n => num(n, 0));
    if (typeof v !== 'string') return 'solid';
    const s = v.toLowerCase();
    if (s === 'dashed' || s === 'dash') return 'dashed';
    if (s === 'dotted' || s === 'dot') return 'dotted';
    return 'solid';
  }

  function parseColor(v, fallback) {
    if (typeof v !== 'string' || !v.length) return fallback;
    const s = v.trim().toLowerCase();
    if (s === 'none' || s === 'transparent') return 'transparent';
    return v.trim();
  }

  /*
   * Normalize one raw element into canonical form.
   * Returns null (and pushes a warning) if it cannot be salvaged.
   */
  function normalizeElement(raw, ctx) {
    if (raw == null) return null;
    if (typeof raw !== 'object' || Array.isArray(raw)) {
      ctx.warnings.push('Skipped a non-object element.');
      return null;
    }

    let type = String(raw.type || raw.kind || raw.shape || '').toLowerCase().trim();
    type = TYPE_ALIASES[type] || type;

    // Heuristics for missing type
    if (!ELEMENT_TYPES.includes(type)) {
      if (raw.latex || raw.tex || raw.formula) type = 'latex';
      else if (raw.d) type = 'path';
      else if (raw.src || raw.href || raw.url) type = 'image';
      else if (raw.text !== undefined || raw.content !== undefined) type = 'text';
      else if (raw.points || (raw.x1 !== undefined && raw.x2 !== undefined)) type = 'line';
      else if (raw.r !== undefined || raw.radius !== undefined || raw.cx !== undefined) type = 'ellipse';
      else if (raw.width !== undefined || raw.w !== undefined) type = 'rect';
      else {
        ctx.warnings.push(`Skipped element with unknown type "${raw.type ?? '?'}".`);
        return null;
      }
    }

    const el = {
      id: str(raw.id, null) || U.uid(),
      type,
    };
    if (ctx.usedIds.has(el.id)) el.id = U.uid();
    ctx.usedIds.add(el.id);

    // Common style props
    el.stroke = parseColor(raw.stroke ?? raw.strokeColor ?? raw.color, DEFAULTS.stroke);
    el.fill = parseColor(raw.fill ?? raw.fillColor ?? raw.background ?? raw.backgroundColor, DEFAULTS.fill);
    el.strokeWidth = Math.max(0, num(raw.strokeWidth ?? raw.lineWidth ?? raw.thickness, DEFAULTS.strokeWidth));
    el.opacity = U.clamp(num(raw.opacity, 1), 0, 1);
    el.dash = parseDash(raw.dash ?? raw.strokeStyle ?? raw.lineStyle);
    el.angle = num(raw.angle ?? raw.rotation ?? raw.rotate, 0);

    // Optional centered label on any shape
    const labelText = raw.label !== undefined && typeof raw.label === 'object'
      ? raw.label : null;
    if (typeof raw.label === 'string' && type !== 'text') el.label = raw.label;
    if (labelText) {
      el.label = str(labelText.text, '');
      el.labelSize = num(labelText.fontSize ?? labelText.size, DEFAULTS.labelSize);
      el.labelColor = parseColor(labelText.color ?? labelText.fill, '#1e1e1e');
      if (labelText.latex || labelText.isLatex) el.labelLatex = true;
    }
    if (el.label !== undefined && el.labelSize === undefined) {
      el.labelSize = num(raw.labelSize ?? raw.labelFontSize, DEFAULTS.labelSize);
      el.labelColor = parseColor(raw.labelColor, '#1e1e1e');
      if (raw.labelLatex) el.labelLatex = true;
    }

    const w = num(raw.width ?? raw.w, undefined);
    const h = num(raw.height ?? raw.h, undefined);
    const x = num(raw.x ?? raw.left, undefined);
    const y = num(raw.y ?? raw.top, undefined);

    switch (type) {
      case 'rect':
      case 'diamond':
      case 'triangle':
      case 'image': {
        el.x = x ?? 0; el.y = y ?? 0;
        el.width = Math.abs(w ?? 120);
        el.height = Math.abs(h ?? 80);
        if (type === 'rect') el.rx = Math.max(0, num(raw.rx ?? raw.radius ?? raw.cornerRadius, 0));
        if (type === 'image') {
          el.src = str(raw.src ?? raw.href ?? raw.url ?? raw.image, '');
          if (!el.src) { ctx.warnings.push('Skipped image element without src.'); return null; }
        }
        break;
      }
      case 'star': {
        el.x = x ?? 0; el.y = y ?? 0;
        el.width = Math.abs(w ?? 100);
        el.height = Math.abs(h ?? 100);
        el.points = Math.max(3, Math.round(num(raw.spikes ?? raw.pointCount ?? raw.numPoints, 5)));
        el.innerRatio = U.clamp(num(raw.innerRatio ?? raw.inset, 0.5), 0.05, 0.95);
        break;
      }
      case 'ellipse': {
        const r = num(raw.r ?? raw.radius, undefined);
        const rx = num(raw.rx, r);
        const ry = num(raw.ry, r);
        const cx = num(raw.cx, undefined);
        const cy = num(raw.cy, undefined);
        if (cx !== undefined && cy !== undefined && (rx !== undefined || w !== undefined)) {
          const rxx = rx ?? (w / 2);
          const ryy = ry ?? (h !== undefined ? h / 2 : rxx);
          el.x = cx - rxx; el.y = cy - ryy;
          el.width = rxx * 2; el.height = ryy * 2;
        } else if (r !== undefined && x !== undefined) {
          el.x = x; el.y = y ?? 0; el.width = r * 2; el.height = r * 2;
        } else {
          el.x = x ?? 0; el.y = y ?? 0;
          el.width = Math.abs(w ?? 100);
          el.height = Math.abs(h ?? (w ?? 100));
        }
        break;
      }
      case 'line':
      case 'arrow':
      case 'curve':
      case 'freedraw':
      case 'polygon': {
        let pts = parsePoints(raw.points ?? raw.vertices ?? raw.pts);
        if (!pts) {
          const x1 = num(raw.x1 ?? raw.startX ?? (raw.start && raw.start.x) ?? (Array.isArray(raw.start) ? raw.start[0] : undefined), undefined);
          const y1 = num(raw.y1 ?? raw.startY ?? (raw.start && raw.start.y) ?? (Array.isArray(raw.start) ? raw.start[1] : undefined), undefined);
          const x2 = num(raw.x2 ?? raw.endX ?? (raw.end && raw.end.x) ?? (Array.isArray(raw.end) ? raw.end[0] : undefined), undefined);
          const y2 = num(raw.y2 ?? raw.endY ?? (raw.end && raw.end.y) ?? (Array.isArray(raw.end) ? raw.end[1] : undefined), undefined);
          if (x1 !== undefined && y1 !== undefined && x2 !== undefined && y2 !== undefined) {
            pts = [[x1, y1], [x2, y2]];
          }
        }
        if (!pts || pts.length < 2) {
          ctx.warnings.push(`Skipped ${type} element without valid points.`);
          return null;
        }
        el.points = pts;
        if (type === 'arrow') {
          const head = (v, dflt) => {
            const s = String(v ?? dflt).toLowerCase();
            return ARROWHEADS.includes(s) ? s : dflt;
          };
          el.startArrowhead = head(raw.startArrowhead ?? raw.startHead, 'none');
          el.endArrowhead = head(raw.endArrowhead ?? raw.endHead ?? raw.arrowhead ?? raw.head, 'triangle');
          if (raw.curved || raw.curve || raw.smooth) el.curved = true;
        }
        if (type === 'polygon' && el.fill === 'transparent' && raw.fill === undefined) {
          // leave transparent; explicit choice
        }
        break;
      }
      case 'path': {
        el.d = str(raw.d ?? raw.path ?? raw.data, '');
        if (!el.d) { ctx.warnings.push('Skipped path element without "d" data.'); return null; }
        break;
      }
      case 'arc': {
        el.cx = num(raw.cx ?? x, 0);
        el.cy = num(raw.cy ?? y, 0);
        el.radius = Math.abs(num(raw.radius ?? raw.r, 50));
        el.startAngle = num(raw.startAngle ?? raw.from, 0);
        el.endAngle = num(raw.endAngle ?? raw.to, 90);
        el.closed = !!(raw.closed ?? raw.pie);
        break;
      }
      case 'text': {
        el.x = x ?? 0; el.y = y ?? 0;
        const t = raw.text ?? raw.content ?? raw.value ?? raw.label ?? '';
        el.text = String(t);
        if (!el.text.length) { ctx.warnings.push('Skipped empty text element.'); return null; }
        el.fontSize = Math.max(4, num(raw.fontSize ?? raw.size, DEFAULTS.fontSize));
        el.fontFamily = str(raw.fontFamily ?? raw.font, DEFAULTS.fontFamily);
        el.fill = parseColor(raw.fill ?? raw.color ?? raw.fontColor, '#1e1e1e');
        el.align = ['left', 'center', 'right'].includes(raw.align) ? raw.align : 'left';
        el.bold = !!raw.bold;
        el.italic = !!raw.italic;
        delete el.stroke;
        break;
      }
      case 'latex': {
        el.x = x ?? 0; el.y = y ?? 0;
        const t = raw.latex ?? raw.tex ?? raw.formula ?? raw.math ?? raw.equation ?? raw.text ?? raw.content ?? '';
        el.latex = String(t);
        if (!el.latex.length) { ctx.warnings.push('Skipped empty latex element.'); return null; }
        el.fontSize = Math.max(4, num(raw.fontSize ?? raw.size, DEFAULTS.fontSize));
        el.fill = parseColor(raw.fill ?? raw.color ?? raw.fontColor, '#1e1e1e');
        el.displayMode = !!(raw.displayMode ?? raw.display ?? raw.block);
        delete el.stroke;
        break;
      }
      case 'group': {
        const kids = Array.isArray(raw.children ?? raw.elements ?? raw.items)
          ? (raw.children ?? raw.elements ?? raw.items) : [];
        el.children = kids
          .map(k => normalizeElement(k, ctx))
          .filter(Boolean);
        if (!el.children.length) { ctx.warnings.push('Skipped empty group.'); return null; }
        break;
      }
    }
    return el;
  }

  /*
   * Normalize a whole document. Accepts:
   *  - {version, background, elements: [...]}
   *  - {elements|shapes|objects|items|drawing: [...]}
   *  - a bare array of elements
   * Returns { doc, warnings }.
   */
  function normalizeDocument(input) {
    const warnings = [];
    let rawElements = null;
    let background = '#ffffff';

    if (Array.isArray(input)) {
      rawElements = input;
    } else if (input && typeof input === 'object') {
      rawElements = input.elements ?? input.shapes ?? input.objects ?? input.items ?? input.drawing ?? input.canvas;
      if (rawElements && !Array.isArray(rawElements) && Array.isArray(rawElements.elements)) {
        rawElements = rawElements.elements;
      }
      background = parseColor(input.background ?? input.backgroundColor, '#ffffff');
    }

    if (!Array.isArray(rawElements)) {
      return {
        doc: null,
        warnings: ['Could not find an element array. Expected {"elements": [...]} or a JSON array of elements.'],
      };
    }

    const ctx = { warnings, usedIds: new Set() };
    const elements = rawElements.map(e => normalizeElement(e, ctx)).filter(Boolean);

    return {
      doc: { type: 'sketchmind', version: 1, background, elements },
      warnings,
    };
  }

  function emptyDocument() {
    return { type: 'sketchmind', version: 1, background: '#ffffff', elements: [] };
  }

  /*
   * ---- streaming ----
   *
   * A tolerant, incremental scanner for the document shape produced while an
   * LLM is *still generating* its JSON reply token-by-token. Feed it text as
   * it arrives (in any chunk size, split anywhere — mid-string, mid-number,
   * mid-escape) and it hands back each element object the moment its closing
   * brace appears, without waiting for the rest of the document (the closing
   * "]}" may not exist yet). This is what lets the canvas draw elements as
   * an LLM streams them, instead of waiting for the whole reply.
   *
   * Only the standard shape is understood for incremental parsing:
   *   {"background": "...", "elements": [ {...}, {...}, ... ] }
   * (or the "shapes"/"objects"/"items"/"drawing" key aliases). Once the
   * document is complete, re-parse the full text with normalizeDocument()
   * for authoritative results — the incremental pass is a preview only.
   *
   * Usage:
   *   const p = Schema.createStreamParser();
   *   const { elements, background } = p.push(nextChunk); // raw (un-normalized) objects
   *   // ...run each through Schema.normalizeElement(raw, ctx) and render...
   */
  function createStreamParser() {
    const ELEMENTS_KEY_RE = /"(elements|shapes|objects|items|drawing)"\s*:\s*\[/;
    const BACKGROUND_RE = /"(background|backgroundColor)"\s*:\s*"((?:[^"\\]|\\.)*)"/;

    let buffer = '';
    let arrayStart = -1;   // index just past the elements array's '[', or -1 until found
    let cursor = 0;        // next index to resume scanning from
    let depth = 0;         // brace depth within the current candidate object
    let inString = false;
    let escapeNext = false;
    let objStart = -1;     // start index of the object currently being scanned, or -1
    let closed = false;    // the elements array's ']' has been seen
    let background = null;

    function locateArrayStart() {
      if (arrayStart !== -1 || closed) return;
      const m = ELEMENTS_KEY_RE.exec(buffer);
      if (m) { arrayStart = cursor = m.index + m[0].length; }
      if (background === null) {
        const prefix = arrayStart === -1 ? buffer : buffer.slice(0, arrayStart);
        const bm = BACKGROUND_RE.exec(prefix);
        if (bm) { try { background = JSON.parse(`"${bm[2]}"`); } catch (e) { /* ignore */ } }
      }
    }

    /* Feed a chunk of text; returns newly-completed raw element objects. */
    function push(chunk) {
      buffer += chunk;
      locateArrayStart();
      const found = [];
      if (arrayStart === -1 || closed) return { elements: found, background };

      let i = cursor;
      for (; i < buffer.length; i++) {
        const ch = buffer[i];
        if (inString) {
          if (escapeNext) escapeNext = false;
          else if (ch === '\\') escapeNext = true;
          else if (ch === '"') inString = false;
          continue;
        }
        if (ch === '"') { inString = true; continue; }
        if (ch === '{') {
          if (depth === 0) objStart = i;
          depth++;
          continue;
        }
        if (ch === '}') {
          depth = Math.max(0, depth - 1);
          if (depth === 0 && objStart !== -1) {
            const raw = buffer.slice(objStart, i + 1);
            objStart = -1;
            try { found.push(JSON.parse(raw)); } catch (e) { /* malformed; skip */ }
          }
          continue;
        }
        if (depth === 0 && ch === ']') { closed = true; i++; break; }
      }
      cursor = i;
      // Free memory once nothing earlier than the scan point can be needed again.
      if (objStart === -1 && cursor > 2000) {
        buffer = buffer.slice(cursor);
        cursor = 0;
        arrayStart = 0; // already located; only used for the "found?" check above
      }
      return { elements: found, background };
    }

    /* True if the array was left open (stream ended mid-document). */
    function isTruncated() { return !closed; }

    return { push, isTruncated };
  }

  /* Prompt handed to any LLM so its structured output plots directly. */
  const LLM_PROMPT = `You generate drawings for a JSON canvas. Respond ONLY with a single JSON object, no markdown fences, no commentary.

Top-level format:
{ "background": "#ffffff", "elements": [ ...elements ] }

Coordinate system: x grows right, y grows down, origin at top-left. Use roughly a 1200x800 area. All sizes are in pixels.

Common properties on every element (all optional): "id" (string), "stroke" (CSS color, default "#1e1e1e"), "fill" (CSS color or "transparent"), "strokeWidth" (number, default 2), "opacity" (0..1), "dash" ("solid"|"dashed"|"dotted"), "angle" (rotation in degrees around the element center), "label" (short text drawn centered on the shape), "labelSize", "labelColor".

Element types:
- {"type":"rect","x":0,"y":0,"width":120,"height":80,"rx":8}
- {"type":"ellipse","x":0,"y":0,"width":100,"height":60}  (bounding box; or use "cx","cy","rx","ry")
- {"type":"diamond","x":0,"y":0,"width":120,"height":80}
- {"type":"triangle","x":0,"y":0,"width":100,"height":90}  (isoceles, apex on top)
- {"type":"star","x":0,"y":0,"width":100,"height":100,"points":5,"innerRatio":0.5}
- {"type":"line","points":[[x1,y1],[x2,y2],...]}  (polyline)
- {"type":"arrow","points":[[x1,y1],[x2,y2]],"endArrowhead":"triangle","startArrowhead":"none","curved":false}  (arrowheads: "none"|"arrow"|"triangle"|"dot"|"bar"; set "curved":true for a smooth curve through the points)
- {"type":"curve","points":[[...],[...],...]}  (smooth spline through the points)
- {"type":"polygon","points":[[...],...]}  (closed; set "fill" to shade it)
- {"type":"path","d":"M 0 0 C 20 40, 60 40, 80 0 Z"}  (any SVG path data — use this for arbitrary/complex shapes; set "fill" to shade)
- {"type":"arc","cx":100,"cy":100,"radius":40,"startAngle":0,"endAngle":90,"closed":false}  (angles in degrees, 0 = +x axis, growing clockwise; "closed":true makes a pie wedge)
- {"type":"text","x":0,"y":0,"text":"Hello","fontSize":20,"fill":"#1e1e1e","align":"left","bold":false,"italic":false}  (x,y = top-left; use \\n for line breaks)
- {"type":"latex","x":0,"y":0,"latex":"\\\\int_0^1 x^2\\\\,dx","fontSize":20,"fill":"#1e1e1e","displayMode":false}  (KaTeX-rendered math; x,y = top-left)
- {"type":"image","x":0,"y":0,"width":200,"height":150,"src":"https://... or data URL"}
- {"type":"group","children":[ ...elements ]}  (moves/rotates as one unit; children use absolute coordinates)

Guidelines:
- Prefer "latex" elements for any mathematical notation, and "label" for text centered inside shapes (flowchart boxes etc.).
- Use "path" freely for complex or organic shapes.
- Lay elements out carefully so nothing important overlaps; leave breathing room between shapes.
- Arrows connecting boxes should start/end just outside the box edges, not at box centers.`;

  return {
    ELEMENT_TYPES, DEFAULTS, ARROWHEADS,
    normalizeDocument, normalizeElement, emptyDocument,
    createStreamParser,
    LLM_PROMPT,
  };
})();
