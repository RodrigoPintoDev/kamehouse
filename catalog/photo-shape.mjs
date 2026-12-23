// Tells from the pixels whether a photo shows a figure, its box, or both next to each other.
// Works on a small RGB image with a plain background, which is what shops and the wiki use.
const DIFFERENT = 26; // how far a colour has to be from the background to count
const BIG_PART = 0.04; // of the picture
const isGrey = (p) => Math.max(...p) - Math.min(...p) < 30 && Math.max(...p) < 195 && Math.max(...p) > 40; // glowing figures are shown on a grey or black panel

const median = (list) => list.sort((a, b) => a - b)[list.length >> 1];
const differ = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

/** The colour along the edge of a rectangle, and how much of the edge has it. */
function edgeOf(at, { x0, y0, x1, y1 }) {
  const edge = [];
  for (let x = x0; x <= x1; x++) edge.push(at(x, y0), at(x, y1));
  for (let y = y0; y <= y1; y++) edge.push(at(x0, y), at(x1, y));
  const colour = [0, 1, 2].map((i) => median(edge.map((p) => p[i])));
  const share = (test) => edge.filter(test).length / edge.length;
  return { colour, plain: share((p) => differ(p, colour) < DIFFERENT), grey: share(isGrey) };
}

/** Groups of touching pixels that are not background. */
function partsOf(filled, w, h) {
  const seen = new Uint8Array(w * h);
  const parts = [];
  for (let start = 0; start < w * h; start++) {
    if (!filled[start] || seen[start]) continue;
    const part = { x0: w, y0: h, x1: 0, y1: 0, size: 0, left: new Map(), right: new Map() };
    const queue = [start];
    seen[start] = 1;
    while (queue.length) {
      const i = queue.pop(), x = i % w, y = (i - x) / w;
      part.size++;
      part.x0 = Math.min(part.x0, x); part.x1 = Math.max(part.x1, x); part.y0 = Math.min(part.y0, y); part.y1 = Math.max(part.y1, y);
      part.left.set(y, Math.min(part.left.get(y) ?? w, x)); part.right.set(y, Math.max(part.right.get(y) ?? 0, x));
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, n = ny * w + nx;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h && filled[n] && !seen[n]) { seen[n] = 1; queue.push(n); }
      }
    }
    parts.push(part);
  }
  return parts;
}

const width = (p) => p.x1 - p.x0 + 1, height = (p) => p.y1 - p.y0 + 1;
/** How much of its rectangle the outline of a part fills. A box nearly all of it, a figure much less. */
const fullness = (p) => [...p.left].reduce((sum, [y, x]) => sum + p.right.get(y) - x + 1, 0) / (width(p) * height(p));
const isBox = (p) => fullness(p) > 0.86 || (fullness(p) > 0.8 && width(p) > 0.6 * height(p) && width(p) < height(p));
const isSliver = (p) => Math.min(width(p), height(p)) < 0.3 * Math.max(width(p), height(p));

/** Percentages to cut off the top, right, bottom and left, with a little air around the figure. */
function cropTo(parts, w, h, air = 0.03) {
  const x0 = Math.min(...parts.map((p) => p.x0)) - air * w, x1 = Math.max(...parts.map((p) => p.x1)) + 1 + air * w;
  const y0 = Math.min(...parts.map((p) => p.y0)) - air * h, y1 = Math.max(...parts.map((p) => p.y1)) + 1 + air * h;
  return [y0 / h, 1 - x1 / w, 1 - y1 / h, x0 / w].map((v) => Math.round(Math.max(0, v) * 1000) / 10);
}

/**
 * Returns { kind, crop, glow }. `kind` is figure, both, box or unclear. `crop` leaves only the figure
 * where a box is next to it. `glow` leaves only the panel that shows it glowing, [] being the whole photo.
 */
export function shapeOf(pixels, w, h) {
  return shapeIn((x, y) => { const i = (y * w + x) * 3; return [pixels[i], pixels[i + 1], pixels[i + 2]]; }, w, h);
}

function shapeIn(at, w, h) {
  const { colour, plain, grey } = edgeOf(at, { x0: 0, y0: 0, x1: w - 1, y1: h - 1 });
  const filled = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) filled[y * w + x] = differ(at(x, y), colour) > DIFFERENT ? 1 : 0;
  const dark = grey > 0.9;
  // A panel can reach the edge of a white photo.
  if (plain < 0.7 && !dark && !(plain > 0.4 && Math.min(...colour) > 235)) return { kind: 'unclear' };

  const parts = partsOf(filled, w, h).filter((p) => p.size > BIG_PART * w * h && !isSliver(p));
  if (!parts.length) return { kind: 'unclear' };
  const panels = parts.filter((p) => {
    if (dark || fullness(p) < 0.9 || width(p) < 0.2 * w) return false;
    // Some panels hold a boxed figure instead of a glowing one.
    return edgeOf(at, { x0: p.x0 + 2, y0: p.y0 + 2, x1: p.x1 - 2, y1: p.y1 - 2 }).grey > 0.85
      && shapeIn((x, y) => at(p.x0 + 2 + x, p.y0 + 2 + y), width(p) - 4, height(p) - 4).kind !== 'box';
  });
  const boxes = parts.filter((p) => !panels.includes(p) && isBox(p));
  const figures = parts.filter((p) => !panels.includes(p) && !boxes.includes(p));
  const glow = panels.length ? cropTo([panels.at(-1)], w, h, -0.008) : dark && figures.length && !boxes.length ? [] : undefined;
  if (boxes.length + panels.length && figures.length) return { kind: 'both', crop: cropTo(figures, w, h), glow };
  if (boxes.length && panels.length) return { kind: 'both', crop: glow, glow };
  if (boxes.length) return { kind: 'box' };
  if (panels.length) return { kind: 'figure', crop: glow, glow };
  // A figure touching its box makes one wide shape.
  const [main] = figures;
  if (figures.length === 1 && width(main) > 0.95 * height(main) && fullness(main) > 0.68) return { kind: 'unclear' };
  return { kind: 'figure', glow };
}
