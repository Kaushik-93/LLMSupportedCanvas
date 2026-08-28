/* Geometry + misc helpers. No DOM dependencies except where noted. */
'use strict';

const U = {
  clamp(v, a, b) { return Math.min(b, Math.max(a, v)); },

  deg2rad(d) { return (d * Math.PI) / 180; },

  round(v, p = 2) {
    const m = Math.pow(10, p);
    return Math.round(v * m) / m;
  },

  uid(prefix = 'el') {
    return prefix + '-' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  },

  deepClone(obj) { return JSON.parse(JSON.stringify(obj)); },

  /* ---- bbox helpers. bbox = {x, y, w, h} ---- */

  bboxFromPoints(pts) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of pts) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    if (!isFinite(minX)) return { x: 0, y: 0, w: 0, h: 0 };
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  },

  bboxUnion(a, b) {
    if (!a) return b;
    if (!b) return a;
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return {
      x, y,
      w: Math.max(a.x + a.w, b.x + b.w) - x,
      h: Math.max(a.y + a.h, b.y + b.h) - y,
    };
  },

  bboxCenter(b) { return [b.x + b.w / 2, b.y + b.h / 2]; },

  bboxContains(b, x, y) {
    return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  },

  bboxIntersects(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  },

  inflate(b, m) { return { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m }; },

  /* Rotate point (x,y) around (cx,cy) by angle degrees. */
  rotatePoint(x, y, cx, cy, deg) {
    const a = U.deg2rad(deg);
    const cos = Math.cos(a), sin = Math.sin(a);
    const dx = x - cx, dy = y - cy;
    return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
  },

  /* Axis-aligned bbox of a rotated bbox. */
  rotatedBBox(b, deg) {
    if (!deg) return b;
    const [cx, cy] = U.bboxCenter(b);
    const corners = [
      [b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h],
    ].map(([x, y]) => U.rotatePoint(x, y, cx, cy, deg));
    return U.bboxFromPoints(corners);
  },

  /* ---- curves ---- */

  /* Catmull-Rom spline through pts -> SVG path string (open curve). */
  smoothPath(pts, closed = false) {
    if (pts.length < 2) return '';
    if (pts.length === 2) {
      return `M ${pts[0][0]} ${pts[0][1]} L ${pts[1][0]} ${pts[1][1]}`;
    }
    const p = closed ? [...pts, pts[0]] : pts;
    let d = `M ${U.round(p[0][0])} ${U.round(p[0][1])}`;
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[i - 1] || (closed ? pts[pts.length - 1] : p[i]);
      const p1 = p[i];
      const p2 = p[i + 1];
      const p3 = p[i + 2] || (closed ? pts[(i + 2) % pts.length] : p2);
      const c1x = p1[0] + (p2[0] - p0[0]) / 6;
      const c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6;
      const c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ` C ${U.round(c1x)} ${U.round(c1y)}, ${U.round(c2x)} ${U.round(c2y)}, ${U.round(p2[0])} ${U.round(p2[1])}`;
    }
    if (closed) d += ' Z';
    return d;
  },

  /* Quadratic-midpoint smoothing for freedraw strokes. */
  freedrawPath(pts) {
    if (pts.length < 2) return '';
    if (pts.length === 2) return `M ${pts[0][0]} ${pts[0][1]} L ${pts[1][0]} ${pts[1][1]}`;
    let d = `M ${U.round(pts[0][0])} ${U.round(pts[0][1])}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += ` Q ${U.round(pts[i][0])} ${U.round(pts[i][1])}, ${U.round(mx)} ${U.round(my)}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${U.round(last[0])} ${U.round(last[1])}`;
    return d;
  },

  /* ---- SVG path data transform (translate + scale, axis aligned) ---- */

  parsePath(d) {
    const cmds = [];
    const re = /([achlmqstvzACHLMQSTVZ])([^achlmqstvzACHLMQSTVZ]*)/g;
    let m;
    while ((m = re.exec(d)) !== null) {
      const nums = (m[2].match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []).map(Number);
      cmds.push({ cmd: m[1], nums });
    }
    return cmds;
  },

  serializePath(cmds) {
    return cmds.map(c => c.cmd + (c.nums.length ? ' ' + c.nums.map(n => U.round(n, 3)).join(' ') : '')).join(' ');
  },

  /* Apply x' = x*sx + tx, y' = y*sy + ty to path data. */
  transformPath(d, sx, sy, tx, ty) {
    const cmds = U.parsePath(d);
    for (const c of cmds) {
      const abs = c.cmd === c.cmd.toUpperCase();
      const cmd = c.cmd.toUpperCase();
      const n = c.nums;
      const X = (v) => abs ? v * sx + tx : v * sx;
      const Y = (v) => abs ? v * sy + ty : v * sy;
      switch (cmd) {
        case 'M': case 'L': case 'T':
          for (let i = 0; i < n.length; i += 2) { n[i] = X(n[i]); n[i + 1] = Y(n[i + 1]); }
          break;
        case 'H':
          for (let i = 0; i < n.length; i++) n[i] = X(n[i]);
          break;
        case 'V':
          for (let i = 0; i < n.length; i++) n[i] = Y(n[i]);
          break;
        case 'C':
          for (let i = 0; i < n.length; i += 2) { n[i] = X(n[i]); n[i + 1] = Y(n[i + 1]); }
          break;
        case 'S': case 'Q':
          for (let i = 0; i < n.length; i += 2) { n[i] = X(n[i]); n[i + 1] = Y(n[i + 1]); }
          break;
        case 'A':
          for (let i = 0; i + 6 < n.length + 1; i += 7) {
            n[i] = n[i] * Math.abs(sx);       // rx
            n[i + 1] = n[i + 1] * Math.abs(sy); // ry
            if (sx * sy < 0) n[i + 4] = n[i + 4] ? 0 : 1; // flip sweep on mirror
            n[i + 5] = X(n[i + 5]);
            n[i + 6] = Y(n[i + 6]);
          }
          break;
        case 'Z':
          break;
      }
    }
    return U.serializePath(cmds);
  },

  /* ---- misc DOM ---- */

  svgEl(tag, attrs = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) el.setAttribute(k, v);
    }
    return el;
  },

  download(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  },
};
