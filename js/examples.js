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

  'Biology: digestive system (labeled image)': {
  "background": "#ffffff",
  "elements": [
    {
      "type": "text",
      "x": 60,
      "y": 24,
      "text": "The Digestive System",
      "fontSize": 30,
      "bold": true,
      "fill": "#1e2530"
    },
    {
      "type": "text",
      "x": 60,
      "y": 60,
      "text": "Imported image, annotated with numbered markers + a key — the same workflow works for any diagram or photo.",
      "fontSize": 14,
      "fill": "#6b7482"
    },
    {
      "type": "image",
      "x": 60,
      "y": 90,
      "width": 420,
      "height": 660,
      "src": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0MjAgNjYwIiB3aWR0aD0iNDIwIiBoZWlnaHQ9IjY2MCI+CiAgPHJlY3QgeD0iMCIgeT0iMCIgd2lkdGg9IjQyMCIgaGVpZ2h0PSI2NjAiIGZpbGw9IiNmYmY3ZjAiLz4KICA8Y2lyY2xlIGN4PSIyMTAiIGN5PSI1NSIgcj0iNDgiIGZpbGw9IiNmNGRjYzQiIHN0cm9rZT0iI2M5YTY3ZSIgc3Ryb2tlLXdpZHRoPSIzIi8+CiAgPHBhdGggZD0iTSAxMDAgMTUwIEMgMTAwIDEwOCwgMTU4IDkyLCAyMTAgOTIgQyAyNjIgOTIsIDMyMCAxMDgsIDMyMCAxNTAgTCAzNDAgNTk4IEMgMzQwIDYzMCwgMjgwIDY0NiwgMjEwIDY0NiBDIDE0MCA2NDYsIDgwIDYzMCwgODAgNTk4IFoiIGZpbGw9IiNmNGRjYzQiIHN0cm9rZT0iI2M5YTY3ZSIgc3Ryb2tlLXdpZHRoPSIzIi8+CiAgPHBhdGggZD0iTSAyMTAgNjAgQyAyMTAgMTAwLCAyMDUgMTUwLCAyMDggMTk3IiBmaWxsPSJub25lIiBzdHJva2U9IiNlMjlhYTQiIHN0cm9rZS13aWR0aD0iMTQiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgogIDxwYXRoIGQ9Ik0gMzAwIDQ2MiBDIDMwMCA0MDAsIDMwMCAzNDAsIDMwMCAzMDAgQyAzMDAgMjg4LCAyNTAgMjc5LCAyMDAgMjgxIEMgMTYwIDI4MiwgMTMwIDI4OCwgMTMwIDMwMCBDIDEzMCAzNDAsIDEzMCA0MDAsIDEzMCA0NjIgQyAxMzAgNTAyLCAxNjAgNTIyLCAyMDAgNTE5IEMgMjA1IDUxOSwgMjA4IDUxOSwgMjEwIDUxOSBDIDIxMCA1NTAsIDIxMCA1ODIsIDIxMCA2MTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2M5NzczZiIgc3Ryb2tlLXdpZHRoPSIyMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8+CiAgPHBhdGggZD0iTSAxNTggMzE2IEMgMTU4IDMzMC40LCAyNjIgMzMwLjQsIDI2MiAzNDAuMCBDIDI3Mi4wIDM0My4wLCAyNzIuMCAzNDUuNCwgMjYyIDM0OC40IEMgMjYyIDM2Mi44LCAxNTggMzYyLjgsIDE1OCAzNzIuNCBDIDE0OC4wIDM3NS40LCAxNDguMCAzNzcuOCwgMTU4IDM4MC44IEMgMTU4IDM5NS4yLCAyNjIgMzk1LjIsIDI2MiA0MDQuOCBDIDI3Mi4wIDQwNy44LCAyNzIuMCA0MTAuMiwgMjYyIDQxMy4yIEMgMjYyIDQyNy42LCAxNTggNDI3LjYsIDE1OCA0MzcuMiBDIDE0OC4wIDQ0MC4yLCAxNDguMCA0NDIuNiwgMTU4IDQ0NS42IEMgMTU4IDQ2MC4wLCAyNjIgNDYwLjAsIDI2MiA0NjkuNiBDIDI3Mi4wIDQ3Mi42LCAyNzIuMCA0NzUuMCwgMjYyIDQ3OC4wIEMgMjYyIDQ5Mi40LCAxNTggNDkyLjQsIDE1OCA1MDIuMCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZWFhOTdjIiBzdHJva2Utd2lkdGg9IjE3IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KICA8cGF0aCBkPSJNIDIwOCAxOTUgQyAxNzUgMTk1LCAxNTAgMjE1LCAxNDggMjUwIEMgMTQ2IDI4MCwgMTc1IDMwMCwgMjA1IDI5MiBDIDIzMiAyODUsIDI0NSAyNjAsIDIzNSAyMzUgQyAyMjggMjE4LCAyMTggMjAyLCAyMDggMTk1IFoiIGZpbGw9IiNlMDhhNGEiIHN0cm9rZT0iI2E4NWYyYSIgc3Ryb2tlLXdpZHRoPSIzIi8+CiAgPHBhdGggZD0iTSAxOTAgMjg1IEMgMjEwIDI3NywgMjM2IDI3OSwgMjU3IDI5MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZTJjNDZhIiBzdHJva2Utd2lkdGg9IjEzIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KICA8cGF0aCBkPSJNIDI1MCAxNzUgQyAyOTIgMTY0LCAzNDIgMTc1LCAzNDYgMjA2IEMgMzQ5IDIyNywgMzE2IDI0MSwgMjgwIDIzNiBDIDI1NyAyMzMsIDI0NSAyMDYsIDI1MCAxNzUgWiIgZmlsbD0iIzhiM2EzYSIgc3Ryb2tlPSIjNWUyMzIzIiBzdHJva2Utd2lkdGg9IjMiLz4KICA8ZWxsaXBzZSBjeD0iMzAwIiBjeT0iMjQwIiByeD0iOSIgcnk9IjE0IiBmaWxsPSIjNGY3ZDVhIiBzdHJva2U9IiMzNDVhM2MiIHN0cm9rZS13aWR0aD0iMiIvPgogIDxlbGxpcHNlIGN4PSIyMTAiIGN5PSI0NSIgcng9IjkiIHJ5PSI0IiBmaWxsPSIjNWUyMzIzIi8+CiAgPGVsbGlwc2UgY3g9IjIxMCIgY3k9IjYxNSIgcng9IjciIHJ5PSI1IiBmaWxsPSIjNWUyMzIzIi8+Cjwvc3ZnPg=="
    },
    {
      "type": "ellipse",
      "cx": 270,
      "cy": 220,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#c0537a",
      "strokeWidth": 3,
      "label": "1",
      "labelColor": "#c0537a",
      "labelSize": 15
    },
    {
      "type": "ellipse",
      "cx": 250,
      "cy": 335,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#c9642a",
      "strokeWidth": 3,
      "label": "2",
      "labelColor": "#c9642a",
      "labelSize": 15
    },
    {
      "type": "ellipse",
      "cx": 357,
      "cy": 295,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#7a2f2f",
      "strokeWidth": 3,
      "label": "3",
      "labelColor": "#7a2f2f",
      "labelSize": 15
    },
    {
      "type": "ellipse",
      "cx": 360,
      "cy": 330,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#2f5039",
      "strokeWidth": 3,
      "label": "4",
      "labelColor": "#2f5039",
      "labelSize": 15
    },
    {
      "type": "ellipse",
      "cx": 280,
      "cy": 375,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#a6802a",
      "strokeWidth": 3,
      "label": "5",
      "labelColor": "#a6802a",
      "labelSize": 15
    },
    {
      "type": "ellipse",
      "cx": 270,
      "cy": 480,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#c97a3f",
      "strokeWidth": 3,
      "label": "6",
      "labelColor": "#c97a3f",
      "labelSize": 15
    },
    {
      "type": "ellipse",
      "cx": 190,
      "cy": 470,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#9c5423",
      "strokeWidth": 3,
      "label": "7",
      "labelColor": "#9c5423",
      "labelSize": 15
    },
    {
      "type": "ellipse",
      "cx": 270,
      "cy": 708,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#5e2323",
      "strokeWidth": 3,
      "label": "8",
      "labelColor": "#5e2323",
      "labelSize": 15
    },
    {
      "type": "ellipse",
      "cx": 540,
      "cy": 108,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#c0537a",
      "strokeWidth": 3,
      "label": "1",
      "labelColor": "#c0537a",
      "labelSize": 15
    },
    {
      "type": "text",
      "x": 566,
      "y": 94,
      "text": "Mouth & esophagus",
      "fontSize": 18,
      "bold": true,
      "fill": "#c0537a"
    },
    {
      "type": "text",
      "x": 566,
      "y": 118,
      "text": "Chewing breaks food down and saliva’s amylase starts starch\ndigestion; swallowing sends it down by peristalsis.",
      "fontSize": 13.5,
      "fill": "#3a3f47"
    },
    {
      "type": "ellipse",
      "cx": 540,
      "cy": 190.5,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#c9642a",
      "strokeWidth": 3,
      "label": "2",
      "labelColor": "#c9642a",
      "labelSize": 15
    },
    {
      "type": "text",
      "x": 566,
      "y": 176.5,
      "text": "Stomach",
      "fontSize": 18,
      "bold": true,
      "fill": "#c9642a"
    },
    {
      "type": "text",
      "x": 566,
      "y": 200.5,
      "text": "Churning plus acid and pepsin break proteins down\ninto a semi-liquid mix called chyme.",
      "fontSize": 13.5,
      "fill": "#3a3f47"
    },
    {
      "type": "ellipse",
      "cx": 540,
      "cy": 273,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#7a2f2f",
      "strokeWidth": 3,
      "label": "3",
      "labelColor": "#7a2f2f",
      "labelSize": 15
    },
    {
      "type": "text",
      "x": 566,
      "y": 259,
      "text": "Liver",
      "fontSize": 18,
      "bold": true,
      "fill": "#7a2f2f"
    },
    {
      "type": "text",
      "x": 566,
      "y": 283,
      "text": "Produces bile, which emulsifies fats so they can\nbe digested more easily further down.",
      "fontSize": 13.5,
      "fill": "#3a3f47"
    },
    {
      "type": "ellipse",
      "cx": 540,
      "cy": 355.5,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#2f5039",
      "strokeWidth": 3,
      "label": "4",
      "labelColor": "#2f5039",
      "labelSize": 15
    },
    {
      "type": "text",
      "x": 566,
      "y": 341.5,
      "text": "Gallbladder",
      "fontSize": 18,
      "bold": true,
      "fill": "#2f5039"
    },
    {
      "type": "text",
      "x": 566,
      "y": 365.5,
      "text": "Stores and concentrates bile, releasing it into\nthe small intestine when fatty food arrives.",
      "fontSize": 13.5,
      "fill": "#3a3f47"
    },
    {
      "type": "ellipse",
      "cx": 540,
      "cy": 438,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#a6802a",
      "strokeWidth": 3,
      "label": "5",
      "labelColor": "#a6802a",
      "labelSize": 15
    },
    {
      "type": "text",
      "x": 566,
      "y": 424,
      "text": "Pancreas",
      "fontSize": 18,
      "bold": true,
      "fill": "#a6802a"
    },
    {
      "type": "text",
      "x": 566,
      "y": 448,
      "text": "Secretes digestive enzymes and bicarbonate that\nneutralizes stomach acid in the small intestine.",
      "fontSize": 13.5,
      "fill": "#3a3f47"
    },
    {
      "type": "ellipse",
      "cx": 540,
      "cy": 520.5,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#c97a3f",
      "strokeWidth": 3,
      "label": "6",
      "labelColor": "#c97a3f",
      "labelSize": 15
    },
    {
      "type": "text",
      "x": 566,
      "y": 506.5,
      "text": "Small intestine",
      "fontSize": 18,
      "bold": true,
      "fill": "#c97a3f"
    },
    {
      "type": "text",
      "x": 566,
      "y": 530.5,
      "text": "Enzymes finish digestion; nutrients are absorbed\nthrough the intestinal wall into the blood.",
      "fontSize": 13.5,
      "fill": "#3a3f47"
    },
    {
      "type": "ellipse",
      "cx": 540,
      "cy": 603,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#9c5423",
      "strokeWidth": 3,
      "label": "7",
      "labelColor": "#9c5423",
      "labelSize": 15
    },
    {
      "type": "text",
      "x": 566,
      "y": 589,
      "text": "Large intestine",
      "fontSize": 18,
      "bold": true,
      "fill": "#9c5423"
    },
    {
      "type": "text",
      "x": 566,
      "y": 613,
      "text": "Absorbs water and electrolytes; resident bacteria\nferment leftover fiber; waste is compacted.",
      "fontSize": 13.5,
      "fill": "#3a3f47"
    },
    {
      "type": "ellipse",
      "cx": 540,
      "cy": 685.5,
      "r": 14,
      "fill": "#ffffff",
      "stroke": "#5e2323",
      "strokeWidth": 3,
      "label": "8",
      "labelColor": "#5e2323",
      "labelSize": 15
    },
    {
      "type": "text",
      "x": 566,
      "y": 671.5,
      "text": "Rectum & anus",
      "fontSize": 18,
      "bold": true,
      "fill": "#5e2323"
    },
    {
      "type": "text",
      "x": 566,
      "y": 695.5,
      "text": "Stores feces until elimination (defecation).",
      "fontSize": 13.5,
      "fill": "#3a3f47"
    }
  ]
},

  'Science: the water cycle': {
  "background": "#dff1fb",
  "elements": [
    {
      "type": "text",
      "x": 430,
      "y": 30,
      "text": "The Water Cycle",
      "fontSize": 32,
      "bold": true,
      "fill": "#1e5170",
      "align": "center"
    },
    {
      "type": "line",
      "points": [
        [
          203,
          110
        ],
        [
          227,
          110
        ]
      ],
      "stroke": "#f6c945",
      "strokeWidth": 6
    },
    {
      "type": "line",
      "points": [
        [
          185,
          155
        ],
        [
          202,
          172
        ]
      ],
      "stroke": "#f6c945",
      "strokeWidth": 6
    },
    {
      "type": "line",
      "points": [
        [
          140,
          173
        ],
        [
          140,
          197
        ]
      ],
      "stroke": "#f6c945",
      "strokeWidth": 6
    },
    {
      "type": "line",
      "points": [
        [
          95,
          155
        ],
        [
          78,
          172
        ]
      ],
      "stroke": "#f6c945",
      "strokeWidth": 6
    },
    {
      "type": "line",
      "points": [
        [
          77,
          110
        ],
        [
          53,
          110
        ]
      ],
      "stroke": "#f6c945",
      "strokeWidth": 6
    },
    {
      "type": "line",
      "points": [
        [
          95,
          65
        ],
        [
          78,
          48
        ]
      ],
      "stroke": "#f6c945",
      "strokeWidth": 6
    },
    {
      "type": "line",
      "points": [
        [
          140,
          47
        ],
        [
          140,
          23
        ]
      ],
      "stroke": "#f6c945",
      "strokeWidth": 6
    },
    {
      "type": "line",
      "points": [
        [
          185,
          65
        ],
        [
          202,
          48
        ]
      ],
      "stroke": "#f6c945",
      "strokeWidth": 6
    },
    {
      "type": "ellipse",
      "cx": 140,
      "cy": 110,
      "r": 55,
      "fill": "#f6c945",
      "stroke": "#d69f14",
      "strokeWidth": 3
    },
    {
      "type": "polygon",
      "points": [
        [
          0,
          560
        ],
        [
          160,
          430
        ],
        [
          260,
          520
        ],
        [
          380,
          410
        ],
        [
          520,
          560
        ]
      ],
      "fill": "#8bab7c",
      "stroke": "#5c7a52",
      "strokeWidth": 2
    },
    {
      "type": "polygon",
      "points": [
        [
          360,
          560
        ],
        [
          520,
          470
        ],
        [
          660,
          560
        ]
      ],
      "fill": "#6c9260",
      "stroke": "#4d6b45",
      "strokeWidth": 2
    },
    {
      "type": "rect",
      "x": 0,
      "y": 560,
      "width": 1200,
      "height": 190,
      "fill": "#3d7ea6"
    },
    {
      "type": "curve",
      "points": [
        [
          0,
          582
        ],
        [
          100,
          598
        ],
        [
          200,
          582
        ],
        [
          300,
          598
        ],
        [
          400,
          582
        ],
        [
          500,
          598
        ],
        [
          600,
          582
        ],
        [
          700,
          598
        ],
        [
          800,
          582
        ],
        [
          900,
          598
        ],
        [
          1000,
          582
        ],
        [
          1100,
          598
        ],
        [
          1200,
          582
        ]
      ],
      "stroke": "#7fc4e8",
      "strokeWidth": 3
    },
    {
      "type": "curve",
      "points": [
        [
          0,
          622
        ],
        [
          100,
          638
        ],
        [
          200,
          622
        ],
        [
          300,
          638
        ],
        [
          400,
          622
        ],
        [
          500,
          638
        ],
        [
          600,
          622
        ],
        [
          700,
          638
        ],
        [
          800,
          622
        ],
        [
          900,
          638
        ],
        [
          1000,
          622
        ],
        [
          1100,
          638
        ],
        [
          1200,
          622
        ]
      ],
      "stroke": "#7fc4e8",
      "strokeWidth": 3
    },
    {
      "type": "curve",
      "points": [
        [
          0,
          662
        ],
        [
          100,
          678
        ],
        [
          200,
          662
        ],
        [
          300,
          678
        ],
        [
          400,
          662
        ],
        [
          500,
          678
        ],
        [
          600,
          662
        ],
        [
          700,
          678
        ],
        [
          800,
          662
        ],
        [
          900,
          678
        ],
        [
          1000,
          662
        ],
        [
          1100,
          678
        ],
        [
          1200,
          662
        ]
      ],
      "stroke": "#7fc4e8",
      "strokeWidth": 3
    },
    {
      "type": "rect",
      "x": 980,
      "y": 430,
      "width": 14,
      "height": 60,
      "fill": "#7a5230",
      "stroke": "none"
    },
    {
      "type": "ellipse",
      "cx": 987,
      "cy": 405,
      "r": 42,
      "fill": "#4f7d4a",
      "stroke": "#345c33",
      "strokeWidth": 2
    },
    {
      "type": "ellipse",
      "cx": 650,
      "cy": 178,
      "r": 42,
      "fill": "#ffffff",
      "stroke": "#cfd9e0",
      "strokeWidth": 2
    },
    {
      "type": "ellipse",
      "cx": 700,
      "cy": 155,
      "r": 55,
      "fill": "#ffffff",
      "stroke": "#cfd9e0",
      "strokeWidth": 2
    },
    {
      "type": "ellipse",
      "cx": 762,
      "cy": 172,
      "r": 45,
      "fill": "#ffffff",
      "stroke": "#cfd9e0",
      "strokeWidth": 2
    },
    {
      "type": "ellipse",
      "cx": 706,
      "cy": 198,
      "r": 50,
      "fill": "#ffffff",
      "stroke": "#cfd9e0",
      "strokeWidth": 2
    },
    {
      "type": "ellipse",
      "cx": 612,
      "cy": 196,
      "r": 32,
      "fill": "#ffffff",
      "stroke": "#cfd9e0",
      "strokeWidth": 2
    },
    {
      "type": "arrow",
      "points": [
        [
          260,
          555
        ],
        [
          300,
          420
        ],
        [
          380,
          300
        ]
      ],
      "curved": true,
      "stroke": "#4aa8d8",
      "strokeWidth": 3,
      "dash": "dashed",
      "endArrowhead": "triangle"
    },
    {
      "type": "arrow",
      "points": [
        [
          520,
          555
        ],
        [
          560,
          420
        ],
        [
          600,
          300
        ]
      ],
      "curved": true,
      "stroke": "#4aa8d8",
      "strokeWidth": 3,
      "dash": "dashed",
      "endArrowhead": "triangle"
    },
    {
      "type": "arrow",
      "points": [
        [
          987,
          365
        ],
        [
          900,
          300
        ],
        [
          820,
          245
        ]
      ],
      "curved": true,
      "stroke": "#4f9d4a",
      "strokeWidth": 3,
      "dash": "dashed",
      "endArrowhead": "triangle"
    },
    {
      "type": "arrow",
      "points": [
        [
          650,
          228
        ],
        [
          605,
          340
        ]
      ],
      "stroke": "#4aa8d8",
      "strokeWidth": 2.5,
      "dash": "dashed",
      "endArrowhead": "arrow"
    },
    {
      "type": "arrow",
      "points": [
        [
          700,
          238
        ],
        [
          680,
          360
        ]
      ],
      "stroke": "#4aa8d8",
      "strokeWidth": 2.5,
      "dash": "dashed",
      "endArrowhead": "arrow"
    },
    {
      "type": "arrow",
      "points": [
        [
          742,
          232
        ],
        [
          762,
          350
        ]
      ],
      "stroke": "#4aa8d8",
      "strokeWidth": 2.5,
      "dash": "dashed",
      "endArrowhead": "arrow"
    },
    {
      "type": "arrow",
      "points": [
        [
          460,
          470
        ],
        [
          430,
          520
        ],
        [
          400,
          558
        ]
      ],
      "curved": true,
      "stroke": "#3d7ea6",
      "strokeWidth": 6,
      "endArrowhead": "arrow"
    },
    {
      "type": "text",
      "x": 300,
      "y": 470,
      "text": "① Evaporation",
      "fontSize": 17,
      "bold": true,
      "fill": "#1e5170"
    },
    {
      "type": "text",
      "x": 630,
      "y": 108,
      "text": "② Condensation",
      "fontSize": 17,
      "bold": true,
      "fill": "#1e5170"
    },
    {
      "type": "text",
      "x": 770,
      "y": 290,
      "text": "③ Precipitation",
      "fontSize": 17,
      "bold": true,
      "fill": "#1e5170"
    },
    {
      "type": "text",
      "x": 415,
      "y": 505,
      "text": "④ Collection",
      "fontSize": 17,
      "bold": true,
      "fill": "#1e5170"
    },
    {
      "type": "text",
      "x": 818,
      "y": 255,
      "text": "⑤ Transpiration",
      "fontSize": 17,
      "bold": true,
      "fill": "#2e5c2b"
    },
    {
      "type": "rect",
      "x": 780,
      "y": 578,
      "width": 400,
      "height": 172,
      "rx": 10,
      "fill": "rgba(255,255,255,0.9)",
      "stroke": "#c7d4dc",
      "strokeWidth": 1.5
    },
    {
      "type": "text",
      "x": 796,
      "y": 594,
      "fontSize": 14,
      "fill": "#1e2530",
      "text": "① Evaporation — the sun warms water; it rises as vapor.\n② Condensation — vapor cools into cloud droplets.\n③ Precipitation — rain or snow falls back to the ground.\n④ Collection — runoff gathers in rivers, lakes, oceans.\n⑤ Transpiration — plants release water vapor too."
    }
  ]
},
};
