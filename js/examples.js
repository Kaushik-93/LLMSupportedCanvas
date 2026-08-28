/* Built-in example documents (embedded so they load from file:// too). */
'use strict';

const EXAMPLES = {
  'Physics: inclined plane': {
    background: '#ffffff',
    elements: [
      { type: 'latex', x: 120, y: 60, fontSize: 24, displayMode: true,
        latex: '\\text{Block on an incline:}\\quad ma = mg\\sin\\theta - \\mu\\, mg\\cos\\theta' },
      { type: 'polygon', points: [[100, 500], [600, 500], [600, 260]],
        stroke: '#1e1e1e', fill: '#f1e8d8', strokeWidth: 2.5 },
      { type: 'rect', x: 299, y: 332, width: 80, height: 50, angle: -25.6,
        stroke: '#8a4b08', fill: '#e8b06a', strokeWidth: 2.5, label: 'm', labelSize: 20 },
      { type: 'arrow', points: [[339, 357], [339, 480]], stroke: '#c0392b',
        strokeWidth: 3, endArrowhead: 'triangle' },
      { type: 'arrow', points: [[339, 357], [287, 249]], stroke: '#2471a3',
        strokeWidth: 3, endArrowhead: 'triangle' },
      { type: 'arrow', points: [[339, 357], [430, 313]], stroke: '#1e8449',
        strokeWidth: 3, endArrowhead: 'triangle' },
      { type: 'latex', x: 348, y: 462, latex: 'mg', fontSize: 22, fill: '#c0392b' },
      { type: 'latex', x: 258, y: 228, latex: '\\vec{N}', fontSize: 22, fill: '#2471a3' },
      { type: 'latex', x: 438, y: 292, latex: '\\vec{f}', fontSize: 22, fill: '#1e8449' },
      { type: 'arc', cx: 100, cy: 500, radius: 70, startAngle: -25.6, endAngle: 0,
        stroke: '#7d3c98', strokeWidth: 2 },
      { type: 'latex', x: 178, y: 470, latex: '\\theta', fontSize: 22, fill: '#7d3c98' },
      { type: 'line', points: [[40, 500], [660, 500]], stroke: '#909497',
        strokeWidth: 1.5, dash: 'dashed' },
    ],
  },

  'Flowchart': {
    background: '#ffffff',
    elements: [
      { type: 'ellipse', x: 260, y: 40, width: 180, height: 64, stroke: '#1a5276',
        fill: '#d6eaf8', strokeWidth: 2, label: 'Start' },
      { type: 'arrow', points: [[350, 104], [350, 160]], endArrowhead: 'triangle' },
      { type: 'rect', x: 250, y: 160, width: 200, height: 70, rx: 10, stroke: '#1e8449',
        fill: '#d5f5e3', strokeWidth: 2, label: 'Read input x' },
      { type: 'arrow', points: [[350, 230], [350, 290]], endArrowhead: 'triangle' },
      { type: 'diamond', x: 240, y: 290, width: 220, height: 110, stroke: '#9a7d0a',
        fill: '#fcf3cf', strokeWidth: 2, label: 'x > 0 ?', labelLatex: true },
      { type: 'arrow', points: [[460, 345], [580, 345]], endArrowhead: 'triangle',
        label: 'yes', labelSize: 14, labelColor: '#1e8449' },
      { type: 'rect', x: 580, y: 310, width: 190, height: 70, rx: 10, stroke: '#1e8449',
        fill: '#d5f5e3', strokeWidth: 2, label: 'y = \\sqrt{x}', labelLatex: true },
      { type: 'arrow', points: [[240, 345], [190, 345]], endArrowhead: 'triangle',
        label: 'no', labelSize: 14, labelColor: '#c0392b' },
      { type: 'rect', x: 20, y: 310, width: 170, height: 70, rx: 10, stroke: '#c0392b',
        fill: '#fadbd8', strokeWidth: 2, label: 'y = 0' },
      { type: 'arrow', points: [[105, 380], [105, 480], [330, 500]], curved: true,
        endArrowhead: 'triangle' },
      { type: 'arrow', points: [[675, 380], [675, 480], [470, 500]], curved: true,
        endArrowhead: 'triangle' },
      { type: 'ellipse', x: 310, y: 470, width: 180, height: 64, stroke: '#1a5276',
        fill: '#d6eaf8', strokeWidth: 2, label: 'Return y' },
    ],
  },

  'Calculus: area under a curve': {
    background: '#ffffff',
    elements: [
      { type: 'latex', x: 190, y: 90, fontSize: 26, displayMode: true,
        latex: '\\int_a^b f(x)\\,dx \\;=\\; F(b) - F(a)' },
      { type: 'path',
        d: 'M 240 520 L 240 430 C 300 360, 420 360, 480 430 L 480 520 Z',
        stroke: 'none', fill: '#aed6f1', opacity: 0.7 },
      { type: 'arrow', points: [[70, 520], [640, 520]], strokeWidth: 2,
        endArrowhead: 'triangle' },
      { type: 'arrow', points: [[100, 560], [100, 150]], strokeWidth: 2,
        endArrowhead: 'triangle' },
      { type: 'path', d: 'M 160 500 C 280 330, 440 330, 560 500',
        stroke: '#1a5276', strokeWidth: 3, fill: 'transparent' },
      { type: 'line', points: [[240, 520], [240, 430]], stroke: '#5d6d7e',
        strokeWidth: 1.5, dash: 'dashed' },
      { type: 'line', points: [[480, 520], [480, 430]], stroke: '#5d6d7e',
        strokeWidth: 1.5, dash: 'dashed' },
      { type: 'latex', x: 233, y: 528, latex: 'a', fontSize: 20 },
      { type: 'latex', x: 474, y: 528, latex: 'b', fontSize: 20 },
      { type: 'latex', x: 616, y: 532, latex: 'x', fontSize: 20 },
      { type: 'latex', x: 76, y: 152, latex: 'y', fontSize: 20 },
      { type: 'latex', x: 500, y: 350, latex: 'y = f(x)', fontSize: 22, fill: '#1a5276' },
    ],
  },

  'Neural network': (() => {
    const els = [
      { type: 'latex', x: 170, y: 40, fontSize: 24, displayMode: true,
        latex: 'a_j^{(2)} = \\sigma\\!\\left(\\textstyle\\sum_i w_{ij}\\, x_i + b_j\\right)' },
    ];
    const inputs = [180, 300, 420].map(cy => [170, cy]);
    const hidden = [140, 260, 380, 500].map(cy => [390, cy]);
    const outputs = [230, 430].map(cy => [610, cy]);
    for (const [ix, iy] of inputs) for (const [hx, hy] of hidden) {
      els.push({ type: 'line', points: [[ix + 26, iy], [hx - 26, hy]],
        stroke: '#b2babb', strokeWidth: 1.2 });
    }
    for (const [hx, hy] of hidden) for (const [ox, oy] of outputs) {
      els.push({ type: 'line', points: [[hx + 26, hy], [ox - 26, oy]],
        stroke: '#b2babb', strokeWidth: 1.2 });
    }
    inputs.forEach(([cx, cy], i) => {
      els.push({ type: 'ellipse', cx, cy, r: 26, stroke: '#1a5276', fill: '#d6eaf8',
        strokeWidth: 2, label: `x_{${i + 1}}`, labelLatex: true });
    });
    hidden.forEach(([cx, cy], i) => {
      els.push({ type: 'ellipse', cx, cy, r: 26, stroke: '#7d6608', fill: '#fcf3cf',
        strokeWidth: 2, label: `a_{${i + 1}}`, labelLatex: true });
    });
    outputs.forEach(([cx, cy], i) => {
      els.push({ type: 'ellipse', cx, cy, r: 26, stroke: '#78281f', fill: '#fadbd8',
        strokeWidth: 2, label: `\\hat{y}_{${i + 1}}`, labelLatex: true });
    });
    els.push({ type: 'text', x: 120, y: 560, text: 'input layer', fontSize: 16, fill: '#5d6d7e' });
    els.push({ type: 'text', x: 340, y: 560, text: 'hidden layer', fontSize: 16, fill: '#5d6d7e' });
    els.push({ type: 'text', x: 565, y: 560, text: 'output layer', fontSize: 16, fill: '#5d6d7e' });
    return { background: '#ffffff', elements: els };
  })(),
};
