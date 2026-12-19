export const VARIANTS = ['classic', 'tandem', 'solitaire', 'whites', 'blacks', 'both'];

const TABLE = {
  classic: { mode: 'classic', colourRule: 'none', hand: 5 },
  tandem: { mode: 'tandem', colourRule: 'none', hand: 5 },
  solitaire: { mode: 'solitaire', colourRule: 'none', hand: 5 },
  whites: { mode: 'classic', colourRule: 'whites', hand: 4 },
  blacks: { mode: 'classic', colourRule: 'blacks', hand: 4 },
  both: { mode: 'classic', colourRule: 'both', hand: 0 },
};

export function resolveVariant(variant) {
  const v = TABLE[variant];
  if (!v) throw new Error(`unknown variant: ${variant}`);
  return { mode: v.mode, colourRule: v.colourRule };
}

export function handSize(variant) {
  const v = TABLE[variant];
  if (!v) throw new Error(`unknown variant: ${variant}`);
  return v.hand;
}

export function usesAiCount(variant) {
  return TABLE[variant]?.mode === 'classic';
}
