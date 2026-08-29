/*
 * Element -> SVG rendering.
 *
 * Each element renders into <g class="el" data-id="..."> so hit-testing can
 * rely on the browser's own event targeting. LaTeX is rendered with MathJax's
 * SVG output (pure paths — no foreignObject, no webfonts), which keeps PNG
 * and SVG export clean in every browser.
 */
'use strict';

const Render = (() => {

  /* id -> {x,y,w,h} unrotated bbox in scene coordinates */
  const bboxes = new Map();

  /* ---- MathJax (SVG output) ---- */

  const mathCache = new Map(); // key -> {node: <svg>, w, h} | {error: true}
  let measurer = null;

  function ensureMeasurer() {
    if (!measurer) {
      measurer = document.createElement('div');
      measurer.style.cssText =
        'position:absolute; left:-99999px; top:-99999px; visibility:hidden; white-space:nowrap;';
      document.body.appendChild(measurer);
    }
    return measurer;
  }

  function mathAvailable() {
    return !!(window.MathJax && typeof window.MathJax.tex2svg === 'function');
  }

  /*
   * Render latex -> a standalone <svg> template + pixel size at fontSize.
   * Returns null when MathJax isn't loaded yet or the input can't render;
   * callers then draw a plain-text fallback.
   */
  function buildMathSVG(latex, fontSize, displayMode) {
    const key = `${fontSize}|${displayMode ? 1 : 0}|${latex}`;
    const hit = mathCache.get(key);
    if (hit) return hit.error ? null : { node: hit.node.cloneNode(true), w: hit.w, h: hit.h };
    if (!mathAvailable()) return null;

    let container;
    try {
      container = MathJax.tex2svg(String(latex), { display: !!displayMode });
    } catch (e) {
      mathCache.set(key, { error: true });
      return null;
    }
    const svgNode = container.querySelector('svg');
    if (!svgNode) { mathCache.set(key, { error: true }); return null; }

    const m = ensureMeasurer();
    m.style.fontSize = fontSize + 'px';
    m.appendChild(container);
    const rect = svgNode.getBoundingClientRect();
    const w = Math.max(1, Math.ceil(rect.width)), h = Math.max(1, Math.ceil(rect.height));
    container.remove();

    svgNode.setAttribute('width', w);
    svgNode.setAttribute('height', h);
    svgNode.removeAttribute('style');

    mathCache.set(key, { node: svgNode, w, h });
    if (mathCache.size > 500) mathCache.clear();
    return { node: svgNode.cloneNode(true), w, h };
  }

  /* Render a live preview into an HTML container (used by the editor). */
  function renderPreview(latex, container, fontSizePx) {
    container.innerHTML = '';
    if (!mathAvailable()) {
      container.textContent = latex;
      return;
    }
    try {
      const node = MathJax.tex2svg(String(latex || '\\;'), { display: false });
      container.style.fontSize = fontSizePx + 'px';
      container.appendChild(node);
    } catch (e) {
      container.textContent = latex;
    }
  }

  /* ---- shared, hidden SVG root for one-off getBBox() measurements ---- */

  let measureSvg = null;
  function ensureMeasureSvg() {
    if (!measureSvg) {
      measureSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      measureSvg.setAttribute('width', '0');
      measureSvg.setAttribute('height', '0');
      measureSvg.style.cssText = 'position:absolute; overflow:hidden; left:-99999px; top:-99999px;';
      document.body.appendChild(measureSvg);
    }
    return measureSvg;
  }

  /* ---- text measurement ---- */

  let textCtx = null;
  function measureTextLine(line, font) {
    if (!textCtx) textCtx = document.createElement('canvas').getContext('2d');
    textCtx.font = font;
    return textCtx.measureText(line).width;
  }

  function fontString(el) {
    return `${el.italic ? 'italic ' : ''}${el.bold ? 'bold ' : ''}${el.fontSize}px ${el.fontFamily || Schema.DEFAULTS.fontFamily}`;
  }

  const LINE_HEIGHT = 1.3;

  function textMetrics(el) {
    const lines = String(el.text).split('\n');
    const font = fontString(el);
    let w = 0;
    for (const line of lines) w = Math.max(w, measureTextLine(line, font));
    return { lines, w: Math.ceil(w), h: Math.ceil(lines.length * el.fontSize * LINE_HEIGHT) };
  }

  function latexFallbackMetrics(latex, fontSize) {
    const w = Math.ceil(measureTextLine(latex, `italic ${fontSize}px serif`)) + 4;
    return { w: Math.max(8, w), h: Math.ceil(fontSize * 1.4) };
  }

  /* Place a math svg (or a plain-text fallback) with its top-left at (x, y). */
  function appendMath(g, latex, x, y, fontSize, displayMode, color) {
    const m = buildMathSVG(latex, fontSize, displayMode);
    if (m) {
      m.node.setAttribute('x', x);
      m.node.setAttribute('y', y);
      m.node.setAttribute('color', color || '#1e1e1e');
      g.appendChild(m.node);
      return { w: m.w, h: m.h };
    }
    const fm = latexFallbackMetrics(latex, fontSize);
    const t = U.svgEl('text', {
      x, y: y + fontSize,
      fill: color || '#1e1e1e',
      'font-size': fontSize,
      'font-family': 'serif',
      'font-style': 'italic',
    });
    t.textContent = latex;
    g.appendChild(t);
    return fm;
  }

  /* ---- style helpers ---- */

  function dashArray(el) {
    if (Array.isArray(el.dash)) return el.dash.join(' ');
    const sw = Math.max(1, el.strokeWidth || 1);
    if (el.dash === 'dashed') return `${sw * 4} ${sw * 3}`;
    if (el.dash === 'dotted') return `${sw * 0.1} ${sw * 2.5}`;
    return null;
  }

  function applyStroke(node, el) {
    node.setAttribute('stroke', el.stroke || 'none');
    node.setAttribute('stroke-width', el.strokeWidth ?? 2);
    const da = dashArray(el);
    if (da) node.setAttribute('stroke-dasharray', da);
    if (el.dash === 'dotted') node.setAttribute('stroke-linecap', 'round');
    node.setAttribute('fill', !el.fill || el.fill === 'transparent' ? 'none' : el.fill);
  }

  /* ---- arrowheads (drawn explicitly, not with markers) ---- */

  function arrowheadNodes(el, tip, dir) {
    // dir: unit vector pointing OUT of the line at this end
    const sw = Math.max(1, el.strokeWidth || 2);
    const size = Math.max(10, sw * 3.2);
    const [dx, dy] = dir;
    const px = -dy, py = dx; // perpendicular
    const nodes = [];
    const kind = tip.kind;
    const [tx, ty] = tip.p;

    if (kind === 'arrow') {
      const b1 = [tx - dx * size + px * size * 0.45, ty - dy * size + py * size * 0.45];
      const b2 = [tx - dx * size - px * size * 0.45, ty - dy * size - py * size * 0.45];
      nodes.push(U.svgEl('path', {
        d: `M ${b1[0]} ${b1[1]} L ${tx} ${ty} L ${b2[0]} ${b2[1]}`,
        fill: 'none', stroke: el.stroke, 'stroke-width': sw,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      }));
    } else if (kind === 'triangle') {
      const b1 = [tx - dx * size + px * size * 0.4, ty - dy * size + py * size * 0.4];
      const b2 = [tx - dx * size - px * size * 0.4, ty - dy * size - py * size * 0.4];
      nodes.push(U.svgEl('path', {
        d: `M ${tx} ${ty} L ${b1[0]} ${b1[1]} L ${b2[0]} ${b2[1]} Z`,
        fill: el.stroke, stroke: 'none',
      }));
    } else if (kind === 'dot') {
      nodes.push(U.svgEl('circle', {
        cx: tx, cy: ty, r: size * 0.35, fill: el.stroke, stroke: 'none',
      }));
    } else if (kind === 'bar') {
      const b1 = [tx + px * size * 0.5, ty + py * size * 0.5];
      const b2 = [tx - px * size * 0.5, ty - py * size * 0.5];
      nodes.push(U.svgEl('line', {
        x1: b1[0], y1: b1[1], x2: b2[0], y2: b2[1],
        stroke: el.stroke, 'stroke-width': sw, 'stroke-linecap': 'round',
      }));
    }
    return nodes;
  }

  function unit(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  }

  /* ---- per-type builders; append shape nodes into g ---- */

  function buildShape(g, el) {
    switch (el.type) {
      case 'rect': {
        const n = U.svgEl('rect', {
          x: el.x, y: el.y, width: el.width, height: el.height,
          rx: el.rx || 0,
        });
        applyStroke(n, el);
        g.appendChild(n);
        break;
      }
      case 'ellipse': {
        const n = U.svgEl('ellipse', {
          cx: el.x + el.width / 2, cy: el.y + el.height / 2,
          rx: el.width / 2, ry: el.height / 2,
        });
        applyStroke(n, el);
        g.appendChild(n);
        break;
      }
      case 'diamond': {
        const { x, y, width: w, height: h } = el;
        const n = U.svgEl('polygon', {
          points: `${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}`,
          'stroke-linejoin': 'round',
        });
        applyStroke(n, el);
        g.appendChild(n);
        break;
      }
      case 'triangle': {
        const { x, y, width: w, height: h } = el;
        const n = U.svgEl('polygon', {
          points: `${x + w / 2},${y} ${x + w},${y + h} ${x},${y + h}`,
          'stroke-linejoin': 'round',
        });
        applyStroke(n, el);
        g.appendChild(n);
        break;
      }
      case 'star': {
        const { x, y, width: w, height: h } = el;
        const cx = x + w / 2, cy = y + h / 2;
        const spikes = el.points || 5;
        const pts = [];
        for (let i = 0; i < spikes * 2; i++) {
          const r = i % 2 === 0 ? 1 : (el.innerRatio ?? 0.5);
          const a = -Math.PI / 2 + (i * Math.PI) / spikes;
          pts.push(`${cx + Math.cos(a) * (w / 2) * r},${cy + Math.sin(a) * (h / 2) * r}`);
        }
        const n = U.svgEl('polygon', { points: pts.join(' '), 'stroke-linejoin': 'round' });
        applyStroke(n, el);
        g.appendChild(n);
        break;
      }
      case 'line':
      case 'curve':
      case 'freedraw': {
        let d;
        if (el.type === 'curve') d = U.smoothPath(el.points);
        else if (el.type === 'freedraw') d = U.freedrawPath(el.points);
        else d = 'M ' + el.points.map(p => `${p[0]} ${p[1]}`).join(' L ');
        const n = U.svgEl('path', {
          d, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        });
        applyStroke(n, el);
        if (el.fill === 'transparent' || !el.fill) n.setAttribute('fill', 'none');
        g.appendChild(n);
        break;
      }
      case 'arrow': {
        const pts = el.points;
        const d = (el.curved && pts.length >= 2) ? U.smoothPath(pts)
          : 'M ' + pts.map(p => `${p[0]} ${p[1]}`).join(' L ');
        const n = U.svgEl('path', {
          d, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none',
        });
        applyStroke(n, el);
        n.setAttribute('fill', 'none');
        g.appendChild(n);
        // heads
        if (el.endArrowhead && el.endArrowhead !== 'none' && pts.length >= 2) {
          const a = pts[pts.length - 2], b = pts[pts.length - 1];
          const dir = unit(a[0], a[1], b[0], b[1]);
          for (const node of arrowheadNodes(el, { kind: el.endArrowhead, p: b }, dir)) g.appendChild(node);
        }
        if (el.startArrowhead && el.startArrowhead !== 'none' && pts.length >= 2) {
          const a = pts[1], b = pts[0];
          const dir = unit(a[0], a[1], b[0], b[1]);
          for (const node of arrowheadNodes(el, { kind: el.startArrowhead, p: b }, dir)) g.appendChild(node);
        }
        break;
      }
      case 'polygon': {
        const n = U.svgEl('polygon', {
          points: el.points.map(p => `${p[0]},${p[1]}`).join(' '),
          'stroke-linejoin': 'round',
        });
        applyStroke(n, el);
        g.appendChild(n);
        break;
      }
      case 'path': {
        const n = U.svgEl('path', {
          d: el.d, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        });
        applyStroke(n, el);
        g.appendChild(n);
        break;
      }
      case 'arc': {
        const a0 = U.deg2rad(el.startAngle), a1 = U.deg2rad(el.endAngle);
        const r = el.radius;
        const x0 = el.cx + Math.cos(a0) * r, y0 = el.cy + Math.sin(a0) * r;
        const x1 = el.cx + Math.cos(a1) * r, y1 = el.cy + Math.sin(a1) * r;
        let sweepDeg = (el.endAngle - el.startAngle) % 360;
        if (sweepDeg < 0) sweepDeg += 360;
        const large = sweepDeg > 180 ? 1 : 0;
        let d = `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`;
        if (el.closed) d += ` L ${el.cx} ${el.cy} Z`;
        const n = U.svgEl('path', { d, 'stroke-linecap': 'round' });
        applyStroke(n, el);
        g.appendChild(n);
        break;
      }
      case 'text': {
        const m = textMetrics(el);
        const t = U.svgEl('text', {
          x: el.x, y: el.y,
          fill: el.fill || '#1e1e1e',
          'font-size': el.fontSize,
          'font-family': el.fontFamily || Schema.DEFAULTS.fontFamily,
          'font-weight': el.bold ? 'bold' : 'normal',
          'font-style': el.italic ? 'italic' : 'normal',
        });
        const anchor = el.align === 'center' ? 'middle' : el.align === 'right' ? 'end' : 'start';
        t.setAttribute('text-anchor', anchor);
        const ax = el.align === 'center' ? el.x + m.w / 2 : el.align === 'right' ? el.x + m.w : el.x;
        m.lines.forEach((line, i) => {
          const ts = U.svgEl('tspan', {
            x: ax,
            y: el.y + el.fontSize * LINE_HEIGHT * i + el.fontSize * 0.95,
          });
          ts.textContent = line;
          t.appendChild(ts);
        });
        g.appendChild(t);
        // Invisible hit target so thin text is easy to click
        g.appendChild(U.svgEl('rect', {
          x: el.x, y: el.y, width: Math.max(m.w, 8), height: Math.max(m.h, 8),
          fill: 'transparent', stroke: 'none',
        }));
        el._measured = { w: m.w, h: m.h };
        break;
      }
      case 'latex': {
        const size = appendMath(g, el.latex, el.x, el.y, el.fontSize, el.displayMode, el.fill);
        g.appendChild(U.svgEl('rect', {
          x: el.x, y: el.y, width: size.w, height: size.h,
          fill: 'transparent', stroke: 'none',
        }));
        el._measured = size;
        break;
      }
      case 'image': {
        const n = U.svgEl('image', {
          x: el.x, y: el.y, width: el.width, height: el.height,
          href: el.src, preserveAspectRatio: 'none',
        });
        n.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', el.src);
        g.appendChild(n);
        break;
      }
      case 'group': {
        for (const child of el.children) {
          const cg = renderElement(child);
          cg.classList.remove('el');       // only top-level nodes are hit targets
          cg.removeAttribute('data-id');
          g.appendChild(cg);
        }
        break;
      }
    }
  }

  function buildLabel(g, el, bbox) {
    if (el.label === undefined || el.label === null || el.label === '') return;
    let [cx, cy] = U.bboxCenter(bbox);
    // Labels on connectors sit above the line instead of on it
    if (['line', 'arrow', 'curve', 'freedraw'].includes(el.type)) {
      cy -= (el.labelSize || Schema.DEFAULTS.labelSize) * 0.9;
    }
    const size = el.labelSize || Schema.DEFAULTS.labelSize;
    const color = el.labelColor || '#1e1e1e';
    if (el.labelLatex) {
      const m = buildMathSVG(el.label, size, false);
      if (m) {
        m.node.setAttribute('x', cx - m.w / 2);
        m.node.setAttribute('y', cy - m.h / 2);
        m.node.setAttribute('color', color);
        g.appendChild(m.node);
        return;
      }
      // fall through to plain text if MathJax isn't ready
    }
    const lines = String(el.label).split('\n');
    const t = U.svgEl('text', {
      fill: color, 'font-size': size,
      'font-family': Schema.DEFAULTS.fontFamily,
      'text-anchor': 'middle',
    });
    const totalH = lines.length * size * LINE_HEIGHT;
    lines.forEach((line, i) => {
      const ts = U.svgEl('tspan', {
        x: cx,
        y: cy - totalH / 2 + size * LINE_HEIGHT * i + size * 0.95,
      });
      ts.textContent = line;
      t.appendChild(ts);
    });
    g.appendChild(t);
  }

  /* Geometric bbox (no live DOM needed for most types). */
  function elementBBox(el) {
    switch (el.type) {
      case 'rect': case 'ellipse': case 'diamond': case 'triangle':
      case 'star': case 'image':
        return { x: el.x, y: el.y, w: el.width, h: el.height };
      case 'line': case 'arrow': case 'curve': case 'freedraw': case 'polygon':
        return U.bboxFromPoints(el.points);
      case 'arc': {
        // conservative: full circle bounds
        return { x: el.cx - el.radius, y: el.cy - el.radius, w: el.radius * 2, h: el.radius * 2 };
      }
      case 'text': {
        const m = el._measured || textMetrics(el);
        return { x: el.x, y: el.y, w: m.w, h: m.h };
      }
      case 'latex': {
        let m = el._measured;
        if (!m) {
          const built = buildMathSVG(el.latex, el.fontSize, el.displayMode);
          m = built ? { w: built.w, h: built.h } : latexFallbackMetrics(el.latex, el.fontSize);
        }
        return { x: el.x, y: el.y, w: m.w, h: m.h };
      }
      case 'group': {
        let b = null;
        for (const c of el.children) b = U.bboxUnion(b, U.rotatedBBox(elementBBox(c), c.angle || 0));
        return b || { x: 0, y: 0, w: 0, h: 0 };
      }
      case 'path': {
        // measure via a throwaway node in a private, always-available SVG
        // root (not the app's own canvas — this file is also used standalone
        // by the embeddable widget, where no particular id is guaranteed)
        const tmp = U.svgEl('path', { d: el.d });
        ensureMeasureSvg().appendChild(tmp);
        let b;
        try { b = tmp.getBBox(); } catch (e) { b = { x: 0, y: 0, width: 0, height: 0 }; }
        tmp.remove();
        return { x: b.x, y: b.y, w: b.width, h: b.height };
      }
    }
    return { x: 0, y: 0, w: 0, h: 0 };
  }

  function renderElement(el) {
    const g = U.svgEl('g', { class: 'el', 'data-id': el.id });
    if (el.opacity !== undefined && el.opacity < 1) g.setAttribute('opacity', el.opacity);
    buildShape(g, el);
    const bbox = elementBBox(el);
    buildLabel(g, el, bbox);
    if (el.angle) {
      const [cx, cy] = U.bboxCenter(bbox);
      g.setAttribute('transform', `rotate(${el.angle} ${cx} ${cy})`);
    }
    bboxes.set(el.id, bbox);
    return g;
  }

  /* Full re-render of the elements layer. */
  function renderDocument(doc, layer) {
    bboxes.clear();
    while (layer.firstChild) layer.removeChild(layer.firstChild);
    for (const el of doc.elements) {
      try {
        layer.appendChild(renderElement(el));
      } catch (e) {
        console.warn('Failed to render element', el, e);
      }
    }
  }

  function clearCaches() { mathCache.clear(); }

  return {
    renderDocument, renderElement, elementBBox, bboxes,
    mathAvailable, renderPreview, clearCaches,
  };
})();
