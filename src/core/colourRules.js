export const COLOUR_RULES = ['none', 'whites', 'blacks', 'both'];

// halfColours[i] is the colour of the new tile half lying on the cell with colour underColours[i].
export function canCover(rule, halfColours, underColours, isDouble) {
  const [c0, c1] = halfColours;
  const [d0, d1] = underColours;

  if (rule === 'none') return c0 === d0 && c1 === d1;

  const whiteRule = rule === 'whites' || rule === 'both';
  const blackRule = rule === 'blacks' || rule === 'both';

  let weak = false;
  let strong = false;
  for (let i = 0; i < 2; i++) {
    const c = halfColours[i];
    const d = underColours[i];
    if (c === d) continue;
    const isWeak = whiteRule && d === 'white' && (rule !== 'both' || c !== 'black');
    const isStrong = blackRule && c === 'black' && (rule !== 'both' || d !== 'white');
    if (isWeak) weak = true;
    else if (isStrong) strong = true;
    else return false;
  }
  if (rule === 'both' && weak && strong) return false;

  if (whiteRule && d0 === 'white' && d1 === 'white' && !isDouble) return false;
  if (blackRule) {
    if (c0 === 'black' && c1 === 'black' && d0 !== d1) return false;
    const mixedBlackWhite = (c0 === 'black' && c1 === 'white') || (c0 === 'white' && c1 === 'black');
    if (mixedBlackWhite && d0 === 'white' && d1 === 'white') return false;
  }
  return true;
}
