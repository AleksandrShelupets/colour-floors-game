export const COLOURS = ['white', 'yellow', 'orange', 'red', 'purple', 'blue', 'green', 'black'];

export function createTileSet() {
  const tiles = [];
  for (let i = 0; i < COLOURS.length; i++) {
    for (let j = i; j < COLOURS.length; j++) {
      tiles.push({ id: tiles.length, a: COLOURS[i], b: COLOURS[j], isDouble: i === j });
    }
  }
  return tiles;
}

const ALL = createTileSet();

export function tileById(id) {
  return ALL[id] ?? null;
}
