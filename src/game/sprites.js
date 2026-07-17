// Pixel art của game — sprite nhỏ định nghĩa bằng pixel map chữ,
// cây to vẽ procedural (đĩa lá + thân + viền). Mọi sprite build 1 lần vào offscreen canvas.

const PAL = {
  k: '#1a1c2c', // viền/đen
  w: '#f4f4f4', // trắng
  B: '#4a2d12', b: '#7a4a2b', t: '#a5683a', T: '#c98d5a', // nâu (thân cây, phân, rào)
  g: '#1e6f50', G: '#38b764', L: '#a7f070', // xanh lá
  y: '#ffd866', o: '#ef7d57', O: '#ff9b54', // vàng/cam
  u: '#41a6f6', U: '#73eff7', // xanh nước
  p: '#f4a4b0', P: '#e56b8c', // hồng (lợn)
  e: '#94b0c2', E: '#566c86', // xám (voi)
  r: '#b13e53', // đỏ (mào gà)
  s: '#c2c3c7', // thép (chông)
};

const MAPS = {
  drop: [
    '...k...',
    '...k...',
    '..kuk..',
    '..kuk..',
    '.kuUuk.',
    '.kuUuk.',
    'kuuUuuk',
    'kuuuuuk',
    '.kuuuk.',
    '..kkk..',
  ],
  splash: [
    '..u.....u..',
    '.u..uuu..u.',
    'u..uUUUu..u',
    '...uuuuu...',
    '.....u.....',
  ],
  fert: [
    '.....y......',
    '....kkk.....',
    '...kbbbk....',
    '..kbBbbbk...',
    '.kbbBBbbbk..',
    '.kBbbbbBbk..',
    'kbbBbbbbbbk.',
    'kBbbbbBbbbk.',
    '.kkkkkkkkk..',
  ],
  seed: [
    '............',
    '....kkkk....',
    '...kTbbbk...',
    '..kTtbbbbk..',
    '..ktbbbBbk..',
    '..kbbbBBbk..',
    '...kbbbbk...',
    '....kkkk....',
  ],
  sprout: [
    '............',
    '.....kk.....',
    '....kLGk....',
    '...kLLGGk...',
    '...kGGGGk...',
    '....kGGk....',
    '.kk..kgk....',
    'kGLk.kgk....',
    'kGGGkkgk....',
    '.kGGGkgk....',
    '..kkkGgk....',
    '.....kgk....',
    '....kkgkk...',
    '...kbtttbk..',
    '...kbbbbbk..',
    '....kkkkk...',
  ],
  chickenA: [
    '....rr........',
    '...krrk.......',
    '..kwkwk.......',
    '.okwwwwk......',
    '..kwwwwwkkk...',
    '..kwwwwwwwwk..',
    '...kwwwwwwwk..',
    '...kwwwwwwk...',
    '....kwwwwk....',
    '.....kkkk.....',
    '.....ko.k.....',
    '.....ko.k.....',
    '....kkokok....',
    '..............',
  ],
  chickenB: [
    '....rr........',
    '...krrk.......',
    '..kwkwk.......',
    '.okwwwwk......',
    '..kwwwwwkkk...',
    '..kwwwwwwwwk..',
    '...kwwwwwwwk..',
    '...kwwwwwwk...',
    '....kwwwwk....',
    '.....kkkk.....',
    '....ko..ok....',
    '...ko....ok...',
    '..kok....kok..',
    '..............',
  ],
  pigA: [
    '..................',
    '...kk........kk...',
    '..kppk......kppk..',
    '..kpppkkkkkkpppk..',
    '.kppkppppppppppk..',
    'kPkpppppppppppppk.',
    'kPPkppppppppppppk.',
    'kPkpppppppppppppk.',
    '.kppppppppppppppk.',
    '..kppppppppppppk..',
    '...kppk....kppk...',
    '...kppk....kppk...',
    '...kkkk....kkkk...',
  ],
  pigB: [
    '..................',
    '...kk........kk...',
    '..kppk......kppk..',
    '..kpppkkkkkkpppk..',
    '.kppkppppppppppk..',
    'kPkpppppppppppppk.',
    'kPPkppppppppppppk.',
    'kPkpppppppppppppk.',
    '.kppppppppppppppk.',
    '..kppppppppppppk..',
    '..kppk......kppk..',
    '.kppk........kppk.',
    '.kkkk........kkkk.',
  ],
  elephantA: [
    '..........................',
    '.....kkkkkk...............',
    '....keeeeeekkkkkkkkkk.....',
    '...keeeeeeeeeeeeeeeeek....',
    '..kekeeeeEEEEeeeeeeeeek...',
    '..keeeeeEEEEEEeeeeeeeeek..',
    '.keeeeeeEEEEEEeeeeeeeeek..',
    '.keeeeeeeEEEEeeeeeeeeeek..',
    '.keekkeeeeeeeeeeeeeeeeek..',
    '.kee..keeeeeeeeeeeeeeek...',
    '.kee..keeeeeeeeeeeeeeek...',
    '.kee..keeekeeeeekeeeeek...',
    '..kk..keeekeeeeekeeeek....',
    '......keeekeeeeekeeeek....',
    '......kkkk.kkkkk.kkkk.....',
  ],
  elephantB: [
    '..........................',
    '.....kkkkkk...............',
    '....keeeeeekkkkkkkkkk.....',
    '...keeeeeeeeeeeeeeeeek....',
    '..kekeeeeEEEEeeeeeeeeek...',
    '..keeeeeEEEEEEeeeeeeeeek..',
    '.keeeeeeEEEEEEeeeeeeeeek..',
    '.keeeeeeeEEEEeeeeeeeeeek..',
    '..keekeeeeeeeeeeeeeeeeek..',
    '..kee.keeeeeeeeeeeeeeek...',
    '..kee.keeeeeeeeeeeeeeek...',
    '..kee.kekeeekeeeekeeeek...',
    '..kk..kekeeekeeeekeeeek...',
    '.....keek.keek..keek......',
    '.....kkkk.kkkk..kkkk......',
  ],
  fence: [
    '..kk........kk..',
    '.kTtk......kTtk.',
    '.kttk......kttk.',
    'kkttkkkkkkkkttkk',
    'kTttttttttttttTk',
    'kkttkkkkkkkkttkk',
    '.kttk......kttk.',
    'kkttkkkkkkkkttkk',
    'kTttttttttttttTk',
    'kkttkkkkkkkkttkk',
    '.kttk......kttk.',
    '.kttk......kttk.',
    '.kkkk......kkkk.',
  ],
  spikes: [
    '..k.....k.....k.....k...',
    '.ksk...ksk...ksk...ksk..',
    '.ksk...ksk...ksk...ksk..',
    'ksssk.ksssk.ksssk.ksssk.',
    'kkkkkkkkkkkkkkkkkkkkkkkk',
  ],
  coin: [
    '.kkkk.',
    'kyyyyk',
    'kyOyyk',
    'kyOyyk',
    'kyyyyk',
    '.kkkk.',
  ],
  bucket: [
    '...k......k...',
    '..k.k....k.k..',
    '..k..kkkk..k..',
    '.kkkkkkkkkkkk.',
    '.ksUUUUUUUUsk.',
    '.kEuuuuuuuuEk.',
    '..kEuuuuuuEk..',
    '..kEuuuuuuEk..',
    '...kEuuuuEk...',
    '...kEuuuuEk...',
    '....kEuuEk....',
    '....kEEEEk....',
    '.....kkkk.....',
  ],
};

// --- validation thuần (chạy được cả trong node, không cần canvas) ---
export function validateMaps() {
  const errors = [];
  for (const [name, rows] of Object.entries(MAPS)) {
    const w = rows[0].length;
    rows.forEach((row, i) => {
      if (row.length !== w) errors.push(`${name} row ${i}: ${row.length} != ${w}`);
      for (const ch of row) {
        if (ch !== '.' && !PAL[ch]) errors.push(`${name} row ${i}: ký tự lạ '${ch}'`);
      }
    });
  }
  return errors;
}

// --- build sprite từ pixel map ---
function buildFromMap(rows) {
  const w = rows[0].length;
  const h = rows.length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      g.fillStyle = PAL[ch];
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

// --- cây giai đoạn 2-4 vẽ procedural: grid ký tự → đĩa lá + thân + viền tự động ---
function makeGrid(w, h) {
  return Array.from({ length: h }, () => new Array(w).fill('.'));
}
function disk(grid, cx, cy, r, ch) {
  const h = grid.length, w = grid[0].length;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r * r) grid[y][x] = ch;
    }
  }
}
function rect(grid, x0, y0, w0, h0, ch) {
  for (let y = y0; y < y0 + h0; y++) {
    for (let x = x0; x < x0 + w0; x++) {
      if (grid[y] && grid[y][x] !== undefined) grid[y][x] = ch;
    }
  }
}
function outline(grid) {
  const h = grid.length, w = grid[0].length;
  const out = grid.map((r) => r.slice());
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x] === '.') continue;
      const nbs = [grid[y - 1]?.[x], grid[y + 1]?.[x], grid[y][x - 1], grid[y][x + 1]];
      if (nbs.some((n) => n === '.' || n === undefined)) out[y][x] = 'k';
    }
  }
  return out;
}
function gridToRows(grid) {
  return grid.map((r) => r.join(''));
}

function makeTreeMap(stage) {
  if (stage === 2) {
    // Cây non 22×30
    const g = makeGrid(22, 30);
    rect(g, 9, 18, 4, 11, 't');
    rect(g, 9, 18, 1, 11, 'b');
    disk(g, 11, 10, 7, 'G');
    disk(g, 8, 7, 3.4, 'L');
    disk(g, 14, 13, 3.6, 'g');
    return gridToRows(outline(g));
  }
  if (stage === 3) {
    // Cây trưởng thành 30×42, có quả
    const g = makeGrid(30, 42);
    rect(g, 12, 26, 6, 15, 't');
    rect(g, 12, 26, 2, 15, 'b');
    rect(g, 8, 38, 3, 3, 'b'); // rễ trái
    rect(g, 19, 38, 3, 3, 'b'); // rễ phải
    disk(g, 15, 13, 10, 'G');
    disk(g, 8, 16, 5.5, 'G');
    disk(g, 22, 16, 5.5, 'G');
    disk(g, 11, 9, 4.2, 'L');
    disk(g, 19, 18, 4.5, 'g');
    const o = outline(g);
    [[9, 14], [20, 11], [15, 19], [24, 17]].forEach(([x, y]) => { o[y][x] = 'y'; });
    return gridToRows(o);
  }
  // Cổ thụ 42×58 — to, rực rỡ, quả vàng + lấp lánh
  const g = makeGrid(42, 58);
  rect(g, 17, 34, 8, 23, 't');
  rect(g, 17, 34, 3, 23, 'b');
  rect(g, 19, 48, 2, 5, 'B'); // hốc cây
  rect(g, 11, 53, 5, 4, 'b'); // rễ trái
  rect(g, 26, 53, 5, 4, 'b'); // rễ phải
  disk(g, 21, 16, 14, 'G');
  disk(g, 9, 21, 7.5, 'G');
  disk(g, 33, 21, 7.5, 'G');
  disk(g, 21, 27, 8, 'G');
  disk(g, 14, 10, 5.5, 'L');
  disk(g, 27, 24, 6, 'g');
  disk(g, 8, 24, 3.4, 'g');
  const o = outline(g);
  [[11, 18], [26, 12], [17, 25], [33, 19], [21, 8], [7, 21], [30, 28]].forEach(([x, y]) => {
    o[y][x] = 'y';
    if (o[y - 1]?.[x - 1] && o[y - 1][x - 1] !== 'k') o[y - 1][x - 1] = 'O';
  });
  [[4, 12], [37, 9], [19, 2], [39, 26]].forEach(([x, y]) => { o[y][x] = 'w'; });
  return gridToRows(o);
}

// --- API ---
let cache = null;
export function getSprites() {
  if (cache) return cache;
  const errors = validateMaps();
  if (errors.length) throw new Error('Sprite map lỗi:\n' + errors.join('\n'));
  cache = {};
  for (const [name, rows] of Object.entries(MAPS)) cache[name] = buildFromMap(rows);
  cache.tree0 = cache.seed;
  cache.tree1 = cache.sprout;
  cache.tree2 = buildFromMap(makeTreeMap(2));
  cache.tree3 = buildFromMap(makeTreeMap(3));
  cache.tree4 = buildFromMap(makeTreeMap(4));
  return cache;
}
