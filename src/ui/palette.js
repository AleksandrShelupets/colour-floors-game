export const TILE_COLOURS = {
  white: { fill: '#f7f6f0', ink: '#2b3140' },
  yellow: { fill: '#f1c232', ink: '#3a2d00' },
  orange: { fill: '#ee7a24', ink: '#2e1500' },
  red: { fill: '#d63c42', ink: '#fff5f3' },
  purple: { fill: '#7447b0', ink: '#f6efff' },
  blue: { fill: '#2c6bd6', ink: '#eef4ff' },
  green: { fill: '#2b9a58', ink: '#effff4' },
  black: { fill: '#22232b', ink: '#f2f2f2' },
};

// Each colour has its own shape, so tiles stay distinguishable without colour vision.
export const GLYPHS = {
  white: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16ZM12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10Z',
  yellow: 'M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10Z',
  orange: 'M12 5 20 19H4Z',
  red: 'M6 6h12v12H6Z',
  purple: 'M12 3 21 12 12 21 3 12Z',
  blue: 'M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6Z',
  green: 'M7 4l5 5 5-5 3 3-5 5 5 5-3 3-5-5-5 5-3-3 5-5-5-5Z',
  black: 'M12 3l8 4.5v9L12 21l-8-4.5v-9Z',
};

const paths = new Map();

export function drawHalf(ctx, colour, x, y, size) {
  const { fill, ink } = TILE_COLOURS[colour];
  if (!paths.has(colour)) paths.set(colour, new Path2D(GLYPHS[colour]));
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, size, size);
  ctx.save();
  ctx.translate(x + size * 0.18, y + size * 0.18);
  ctx.scale((size * 0.64) / 24, (size * 0.64) / 24);
  ctx.fillStyle = ink;
  ctx.fill(paths.get(colour), 'evenodd');
  ctx.restore();
}

const SVG_NS = 'http://www.w3.org/2000/svg';

// Small SVG of a tile (two halves side by side) for hand buttons and dialogs.
export function tileSvg(tile) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 48 24');
  svg.setAttribute('class', 'tile-svg');
  svg.setAttribute('aria-hidden', 'true');
  [tile.a, tile.b].forEach((colour, i) => {
    const { fill, ink } = TILE_COLOURS[colour];
    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', String(i * 24));
    rect.setAttribute('width', '24');
    rect.setAttribute('height', '24');
    rect.setAttribute('fill', fill);
    const g = document.createElementNS(SVG_NS, 'path');
    g.setAttribute('d', GLYPHS[colour]);
    g.setAttribute('fill', ink);
    g.setAttribute('fill-rule', 'evenodd');
    g.setAttribute('transform', `translate(${i * 24 + 4} 4) scale(0.67)`);
    svg.append(rect, g);
  });
  return svg;
}
