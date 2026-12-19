import { SIZE, cellAt, isCorner } from '../core/board.js';
import { drawHalf } from './palette.js';

const GRID = '#c9d1dc';
const ACCENT = '#e0287d';
const MAX_OFFSET_LAYERS = 4;

function roundedPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createBoardCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  let cssSize = 0;
  let cell = 0;
  let last = null;

  const offsetOf = (layer) => -Math.min(layer - 1, MAX_OFFSET_LAYERS) * Math.max(2, cell * 0.06);

  function drawTileHalf(layer, r, c, cellData, partner) {
    const off = offsetOf(layer);
    const x = c * cell + off;
    const y = r * cell + off;
    const pad = Math.max(1.5, cell * 0.04);
    const left = partner && partner[1] < c ? 0 : pad;
    const right = partner && partner[1] > c ? 0 : pad;
    const top = partner && partner[0] < r ? 0 : pad;
    const bottom = partner && partner[0] > r ? 0 : pad;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + left, y + top, cell - left - right, cell - top - bottom);
    ctx.clip();
    drawHalf(ctx, cellData.colour, x, y, cell);
    ctx.restore();
  }

  function outlineTile(layer, cells, stroke, width, dash) {
    const off = offsetOf(layer);
    const [[r0, c0], [r1, c1]] = cells;
    const pad = Math.max(1.5, cell * 0.04);
    const x = Math.min(c0, c1) * cell + off + pad;
    const y = Math.min(r0, r1) * cell + off + pad;
    const w = (Math.abs(c1 - c0) + 1) * cell - pad * 2;
    const h = (Math.abs(r1 - r0) + 1) * cell - pad * 2;
    roundedPath(ctx, x, y, w, h, cell * 0.12);
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.setLineDash(dash ?? []);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawLayerBadge(layer, cells) {
    const off = offsetOf(layer);
    const [r, c] = cells[0];
    const rad = Math.max(7, cell * 0.17);
    const cx = c * cell + off + rad + 3;
    const cy = r * cell + off + rad + 3;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,24,36,0.82)';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.round(rad * 1.25)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(layer), cx, cy + 0.5);
  }

  function drawGhost(p) {
    const off = offsetOf(p.layer);
    ctx.save();
    ctx.globalAlpha = 0.85;
    p.cells.forEach(([r, c], i) => {
      
      const pad = Math.max(1.5, cell * 0.04);
      ctx.save();
      ctx.beginPath();
      ctx.rect(c * cell + off + pad, r * cell + off + pad, cell - pad * 2, cell - pad * 2);
      ctx.clip();
      drawHalf(ctx, p.colours[i], c * cell + off, r * cell + off, cell);
      ctx.restore();
    });
    ctx.restore();
    outlineTile(p.layer, p.cells, ACCENT, 3);
  }

  function render(view, uiState = { highlights: [], preview: null }) {
    last = [view, uiState];
    if (!cell) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize, cssSize);

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        ctx.fillStyle = (r + c) % 2 ? '#e4e9f0' : '#edf0f5';
        ctx.fillRect(c * cell, r * cell, cell, cell);
        if (view.cornersOpen && isCorner(r, c) && !cellAt(view.board, 1, r, c)) {
          ctx.strokeStyle = GRID;
          ctx.lineWidth = 2;
          ctx.strokeRect(c * cell + 5, r * cell + 5, cell - 10, cell - 10);
        }
      }
    }

    view.board.forEach((layerCells, li) => {
      const layer = li + 1;
      const badged = new Set();
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const d = layerCells[r][c];
          if (!d) continue;
          let partner = null;
          for (const [nr, nc] of [[r, c + 1], [r + 1, c], [r, c - 1], [r - 1, c]]) {
            if (layerCells[nr]?.[nc]?.tileId === d.tileId) partner = [nr, nc];
          }
          if (layer > 1) {
            ctx.save();
            ctx.shadowColor = 'rgba(15,20,35,0.45)';
            ctx.shadowBlur = 8 * dpr;
            ctx.shadowOffsetY = 3 * dpr;
            ctx.fillStyle = '#000';
            const off = offsetOf(layer);
            ctx.fillRect(c * cell + off + 2, r * cell + off + 2, cell - 4, cell - 4);
            ctx.restore();
          }
          drawTileHalf(layer, r, c, d, partner);
          if (layer > 1 && partner && !badged.has(d.tileId)) {
            badged.add(d.tileId);
            const cells = [[r, c], partner].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
            drawLayerBadge(layer, cells);
          }
        }
      }
    });

    if (view.lastMove) {
      for (const p of view.lastMove.placements) outlineTile(p.layer, p.cells, 'rgba(224,40,125,0.9)', 2);
    }
    for (const p of uiState.highlights) {
      const [[r0, c0], [r1, c1]] = p.cells;
      const off = offsetOf(p.layer);
      ctx.fillStyle = 'rgba(224,40,125,0.2)';
      ctx.fillRect(Math.min(c0, c1) * cell + off, Math.min(r0, r1) * cell + off, (Math.abs(c1 - c0) + 1) * cell, (Math.abs(r1 - r0) + 1) * cell);
      outlineTile(p.layer, p.cells, ACCENT, 2, [6, 4]);
    }
    for (const p of uiState.preview ?? []) drawGhost(p);
  }

  function resize() {
    const box = getComputedStyle(canvas.parentElement);
    const width = Math.floor(canvas.parentElement.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight));
    if (width <= 0) return;
    cell = Math.floor(width / SIZE);
    cssSize = cell * SIZE;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssSize * dpr);
    canvas.height = Math.round(cssSize * dpr);
    canvas.style.width = `${cssSize}px`;
    canvas.style.height = `${cssSize}px`;
    if (last) render(...last);
  }

  function cellAtPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return null;
    const x = ((clientX - rect.left) / rect.width) * cssSize;
    const y = ((clientY - rect.top) / rect.height) * cssSize;
    const c = Math.floor(x / cell);
    const r = Math.floor(y / cell);
    return r >= 0 && r < SIZE && c >= 0 && c < SIZE ? [r, c] : null;
  }

  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(canvas.parentElement);
  window.addEventListener('resize', resize);
  const watchDpr = () => {
    const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    mq.addEventListener('change', () => {
      resize();
      watchDpr();
    }, { once: true });
  };
  watchDpr();
  resize();

  return { render, cellAt: cellAtPoint, resize };
}
