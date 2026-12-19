export const SIZE = 6;

export function createBoard() {
  return [];
}

export function emptyLayer() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
}

export function cellAt(board, layer, r, c) {
  return board[layer - 1]?.[r]?.[c] ?? null;
}

export function heightAt(board, r, c) {
  let h = 0;
  while (cellAt(board, h + 1, r, c)) h++;
  return h;
}

export function topAt(board, r, c) {
  const h = heightAt(board, r, c);
  if (h === 0) return null;
  const cell = cellAt(board, h, r, c);
  return { tileId: cell.tileId, colour: cell.colour, layer: h };
}

export function inBounds(r, c) {
  return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
}

export function neighbours(r, c) {
  return [
    [r - 1, c],
    [r + 1, c],
    [r, c - 1],
    [r, c + 1],
  ].filter(([nr, nc]) => inBounds(nr, nc));
}

export function isCorner(r, c) {
  return (r === 0 || r === SIZE - 1) && (c === 0 || c === SIZE - 1);
}

export function areAdjacent([r1, c1], [r2, c2]) {
  return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
}

export function applyPlacement(board, placement) {
  const next = structuredClone(board);
  while (next.length < placement.layer) next.push(emptyLayer());
  placement.cells.forEach(([r, c], i) => {
    next[placement.layer - 1][r][c] = { tileId: placement.tileId, colour: placement.colours[i] };
  });
  return next;
}

// Connected (by side) regions of free first-layer cells.
export function freeRegionsLayer1(board, extraOccupied = []) {
  const taken = new Set(extraOccupied.map(([r, c]) => r * SIZE + c));
  const seen = new Set();
  const regions = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const key = r * SIZE + c;
      if (seen.has(key) || taken.has(key) || cellAt(board, 1, r, c)) continue;
      const region = [];
      const stack = [[r, c]];
      seen.add(key);
      while (stack.length) {
        const [cr, cc] = stack.pop();
        region.push([cr, cc]);
        for (const [nr, nc] of neighbours(cr, cc)) {
          const nk = nr * SIZE + nc;
          if (seen.has(nk) || taken.has(nk) || cellAt(board, 1, nr, nc)) continue;
          seen.add(nk);
          stack.push([nr, nc]);
        }
      }
      regions.push(region);
    }
  }
  return regions;
}

// The single place that decides whether a free region can still be filled (proposal 2):
// simplified rule - an even number of cells. Replace the body for exact domino tiling.
export function isRegionFillable(region) {
  return region.length % 2 === 0;
}

export function createsHole(board, placement) {
  if (placement.layer !== 1) return false;
  return freeRegionsLayer1(board, placement.cells).some((region) => !isRegionFillable(region));
}
