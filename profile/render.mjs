import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import sharp from "sharp";
import subsetFont from "subset-font";
import * as icons from "simple-icons";

const require = createRequire(import.meta.url);
const root = new URL("./", import.meta.url);
const config = JSON.parse(await readFile(new URL("config.json", root), "utf8"));
const fonts = {};
for (const w of [400, 700]) fonts[w] = await readFile(require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`));

function random(seed) {
  let s = seed;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}

function sampleData() {
  const next = random(7);
  const start = Date.UTC(2025, 11, 28);
  const weeks = [];
  let total = 0;
  for (let w = 0; w < 53; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const time = start + (w * 7 + d) * 86400000;
      if (time > Date.UTC(2026, 11, 27)) break;
      const count = (w >= 30 && w <= 31) || next() > 0.55 ? 1 + Math.floor(next() * 9) : 0;
      total += count;
      week.push([new Date(time).toISOString().slice(0, 10), count]);
    }
    weeks.push(week);
  }
  return { sample: true, commits: 320, prs: 24, issues: 9, stars: 12, repos: 18, followers: 30, total, weeks, languages: { TypeScript: 46, Python: 27, Go: 12, Astro: 8, CSS: 4, Shell: 3 } };
}

const dataFile = new URL("data/github.json", root);
const data = existsSync(dataFile) ? JSON.parse(await readFile(dataFile, "utf8")) : sampleData();

const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const rect = (x, y, size, fill, extra = "") => `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${+(size * 0.22).toFixed(1)}" fill="${fill}" ${extra}/>`;
const anim = (name, delay) => `class="${name}" style="animation-delay:${delay.toFixed(2)}s"`;

function createCard(width, height, theme, cycle) {
  const parts = [];
  const used = { 400: "", 700: "" };
  const backdrop = () => {
    const next = random(width * 7 + height);
    const glow = (id, color, cx, cy, dx) => `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><ellipse class="aurora" style="--dx:${dx}px" cx="${cx}" cy="${cy}" rx="${width * 0.3}" ry="${height * 0.55}" fill="url(#${id})"/>`;
    const dots = Array.from({ length: Math.round((width * height) / 14000) }, () => {
      const s = +(2 + next() * 3).toFixed(1);
      return `<rect class="dust" style="animation-delay:${(-next() * 9).toFixed(1)}s" x="${Math.round(10 + next() * (width - 24))}" y="${Math.round(10 + next() * (height - 24))}" width="${s}" height="${s}" rx="1" fill="${theme.squares[3 + Math.round(next())]}"/>`;
    }).join("");
    return `<clipPath id="frame"><rect width="${width}" height="${height}" rx="14"/></clipPath><g clip-path="url(#frame)">${glow("g1", theme.squares[3], width * 0.15, 0, width * 0.2)}${glow("g2", "#8B5CF6", width * 0.85, height, -width * 0.2)}${dots}</g>`;
  };
  const card = {
    add: (s) => parts.push(s),
    text(x, y, value, { size = 17, weight = 400, fill = theme.text, anchor = "start", extra = "" } = {}) {
      used[weight] += value;
      parts.push(`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" ${extra}>${escape(value)}</text>`);
    },
    sample() {
      if (data.sample) card.text(width - 20, 28, "Sample data", { size: 13, fill: theme.sub, anchor: "end" });
    },
    sweep(x, y, w, h, delay = 0, radius = 10) {
      const key = `s${parts.length}`;
      parts.push(`<clipPath id="${key}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}"/></clipPath><linearGradient id="${key}g"><stop offset="0" stop-color="${theme.squares[4]}" stop-opacity="0"/><stop offset=".5" stop-color="${theme.squares[4]}" stop-opacity=".32"/><stop offset="1" stop-color="${theme.squares[4]}" stop-opacity="0"/></linearGradient><g clip-path="url(#${key})"><g class="sweep" style="--w:${w * 2}px;animation-delay:${delay.toFixed(2)}s"><rect x="${x - w * 0.6}" y="${y}" width="${w * 0.6}" height="${h}" fill="url(#${key}g)"/></g></g>`);
    },
    async svg(label) {
      let faces = "";
      for (const w of [400, 700]) {
        if (!used[w]) continue;
        const font = await subsetFont(fonts[w], used[w], { targetFormat: "woff2" });
        faces += `@font-face{font-family:M;font-weight:${w};src:url(data:font/woff2;base64,${font.toString("base64")}) format("woff2")}`;
      }
      const frames = {
        pop: "0%{opacity:0;transform:scale(0)}5%{opacity:1;transform:scale(1.15)}8%{transform:scale(1)}88%{opacity:1;transform:scale(1)}93%,100%{opacity:0;transform:scale(0)}",
        fade: "0%{opacity:0}7%,88%{opacity:1}94%,100%{opacity:0}",
        flip: "0%{opacity:0;transform:scaleX(0)}8%,88%{opacity:1;transform:scaleX(1)}94%,100%{opacity:0;transform:scaleX(0)}",
        drop: "0%{opacity:0;transform:translateY(-70px)}7%{opacity:1;transform:translateY(3px)}10%,88%{opacity:1;transform:translateY(0)}94%,100%{opacity:0;transform:translateY(0)}",
        noise: "0%,10%{opacity:1}16%,86%{opacity:0}93%,100%{opacity:1}",
        rise: "0%{opacity:0;transform:scaleY(.02)}3%{opacity:1}12%{transform:scaleY(1.12)}16%,88%{opacity:1;transform:scaleY(1)}95%,100%{opacity:0;transform:scaleY(.02)}",
        twinkle: "0%,18%{opacity:.15}30%{opacity:1}46%{opacity:.25}62%{opacity:1}80%,100%{opacity:.6}",
        fly: "0%{opacity:0;transform:translate(0,0)}15%,80%{opacity:1}95%,100%{opacity:0;transform:translate(1040px,190px)}",
        scan: "0%{opacity:0;transform:translateY(0)}2%{opacity:1}23%{opacity:1;transform:translateY(356px)}26%,52%{opacity:0;transform:translateY(356px)}53%{opacity:0;transform:translateY(0)}56%{opacity:.8}72%{opacity:.8;transform:translateY(356px)}76%,100%{opacity:0;transform:translateY(356px)}",
        float: "0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}",
        flash: "0%,10%{opacity:0}14%{opacity:.85}22%,100%{opacity:0}"
      };
      const css = Object.entries(frames)
        .map(([n, f]) => `@keyframes ${n}{${f}}.${n}{animation:${n} ${cycle}s cubic-bezier(.22,1,.36,1) infinite backwards;transform-box:fill-box;transform-origin:center}`)
        .join("");
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(label)}"><style>${faces}text{font-family:M,monospace}.noise,.flash,.comet,.cover,.fly,.scan{opacity:0}.dust{opacity:.3;animation:dust 9s ease-in-out infinite}@keyframes dust{0%,100%{transform:translateY(0);opacity:.12}50%{transform:translateY(-14px);opacity:.65}}.aurora{animation:aurora 14s ease-in-out infinite}@keyframes aurora{50%{transform:translateX(var(--dx))}}.comet{animation:comet ${cycle / 2}s linear infinite}@keyframes comet{0%{opacity:.9;stroke-dashoffset:100}100%{opacity:.9;stroke-dashoffset:0}}${css}.sweep{opacity:0;animation:sweep 5s ease-in-out infinite}@keyframes sweep{0%{opacity:0;transform:translateX(0)}3%{opacity:1}40%{opacity:1;transform:translateX(var(--w))}41%,100%{opacity:0;transform:translateX(var(--w))}}.travel{opacity:0;animation:travel 3s ease-in-out infinite}@keyframes travel{0%{opacity:0;transform:translate(0,0)}10%,85%{opacity:1}100%{opacity:0;transform:translate(var(--x),var(--y))}}.ring{opacity:0;animation:ring 2s ease-out infinite;transform-box:fill-box;transform-origin:center}@keyframes ring{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(2.6)}}.scan{animation-timing-function:linear}.pulse{animation:pulse 3s ease-in-out infinite;transform-box:fill-box;transform-origin:center}@keyframes pulse{50%{opacity:.45}}.glitch{animation:glitch 6s steps(1) infinite}@keyframes glitch{0%,70%,100%{transform:translateX(0)}72%{transform:translateX(9px)}74%{transform:translateX(-7px)}76%{transform:translateX(0)}}.ember{opacity:0;animation:ember 6s linear infinite}@keyframes ember{0%{opacity:0;transform:translate(0,0)}20%{opacity:.9}100%{opacity:0;transform:translate(-70px,-60px)}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" fill="${theme.card}" stroke="${theme.border}" stroke-width="2"/>${backdrop()}${parts.join("")}<rect class="comet" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" pathLength="100" fill="none" stroke="${theme.squares[4]}" stroke-width="3" stroke-linecap="round" stroke-dasharray="9 91"/></svg>`;
    }
  };
  return card;
}

function logo(slug, x, y, size, color) {
  const icon = icons["si" + slug.charAt(0).toUpperCase() + slug.slice(1)];
  if (icon) return `<path transform="translate(${x} ${y}) scale(${size / 24})" d="${icon.path}" fill="${color}"/>`;
  const shapes = {
    linkedin: '<rect x="2" y="2" width="20" height="20" rx="4"/><path d="M7 10v7M7 7v.01M12 17v-7M12 13c0-4 6-4 6 0v4"/>',
    volatility: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3M8 13l2-3 3 5 3-4"/>',
    sleuthkit: '<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6M10 7v6"/>'
  };
  return `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${shapes[slug] ?? '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 9l3 3-3 3M13 15h4"/>'}</g>`;
}

const GRID = 80;

async function facePixels() {
  const file = new URL("avatar.png", root);
  const size = GRID;
  if (!existsSync(file)) return Array(size * size).fill(null);
  let image = sharp(await readFile(file)).rotate();
  if (config.avatarCrop) {
    const meta = await sharp(await readFile(file)).metadata();
    const { x, y, size: s } = config.avatarCrop;
    image = image.extract({ left: Math.round(x * meta.width), top: Math.round(y * meta.height), width: Math.round(s * meta.width), height: Math.round(s * meta.width) });
  }
  const big = size * 10;
  const raw = await image.resize(big, big, { fit: "cover" }).flatten({ background: "#ffffff" }).toColourspace("srgb").removeAlpha().raw().toBuffer();
  const light = Array.from({ length: size * size }, (_, i) => {
    let count = 0, sum = 0;
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const k = ((Math.floor(i / size) * 10 + y) * big + (i % size) * 10 + x) * 3;
        const v = 0.2126 * raw[k] + 0.7152 * raw[k + 1] + 0.0722 * raw[k + 2];
        if (v <= config.backgroundMinLuma) {
          count++;
          sum += v;
        }
      }
    }
    return count >= 48 ? sum / count : null;
  });
  const seen = new Set();
  let largest = [];
  for (let start = 0; start < light.length; start++) {
    if (light[start] === null || seen.has(start)) continue;
    const group = [start];
    seen.add(start);
    for (let k = 0; k < group.length; k++) {
      const x = group[k] % size, y = Math.floor(group[k] / size);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const n = (y + dy) * size + x + dx;
          if (x + dx >= 0 && x + dx < size && y + dy >= 0 && y + dy < size && light[n] !== null && !seen.has(n)) {
            seen.add(n);
            group.push(n);
          }
        }
      }
    }
    if (group.length > largest.length) largest = group;
  }
  const keep = new Set(largest);
  const sorted = largest.map((i) => light[i]).sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.02)] ?? 0;
  const high = sorted[Math.floor(sorted.length * 0.98)] ?? 255;
  return light.map((v, i) => (keep.has(i) ? Math.max(0, Math.min(1, (v - low) / (high - low || 1))) ** config.avatarGamma : null));
}

const face = await facePixels();

const glyphs = {
  A: "01110 10001 10001 11111 10001 10001 10001", B: "11110 10001 10001 11110 10001 10001 11110", C: "01111 10000 10000 10000 10000 10000 01111",
  D: "11110 10001 10001 10001 10001 10001 11110", E: "11111 10000 10000 11110 10000 10000 11111", F: "11111 10000 10000 11110 10000 10000 10000",
  G: "01111 10000 10000 10111 10001 10001 01111", H: "10001 10001 10001 11111 10001 10001 10001", I: "11111 00100 00100 00100 00100 00100 11111",
  J: "00111 00010 00010 00010 00010 10010 01100", K: "10001 10010 10100 11000 10100 10010 10001", L: "10000 10000 10000 10000 10000 10000 11111",
  M: "10001 11011 10101 10101 10001 10001 10001", N: "10001 11001 10101 10011 10001 10001 10001", O: "01110 10001 10001 10001 10001 10001 01110",
  P: "11110 10001 10001 11110 10000 10000 10000", Q: "01110 10001 10001 10001 10101 10010 01101", R: "11110 10001 10001 11110 10100 10010 10001",
  S: "01111 10000 10000 01110 00001 00001 11110", T: "11111 00100 00100 00100 00100 00100 00100", U: "10001 10001 10001 10001 10001 10001 01110",
  V: "10001 10001 10001 10001 10001 01010 00100", W: "10001 10001 10001 10101 10101 11011 10001", X: "10001 10001 01010 00100 01010 10001 10001",
  Y: "10001 10001 01010 00100 00100 00100 00100", Z: "11111 00001 00010 00100 01000 10000 11111", " ": "00000 00000 00000 00000 00000 00000 00000"
};

const bigGlyphs = {
  D: "111111000 111111110 110001110 110000111 110000011 110000011 110000011 110000011 110000011 110000111 110001110 111111110 111111000",
  E: "001111111 011111111 111000000 110000000 110000000 111111100 111111100 110000000 110000000 110000000 111000000 011111111 001111111",
  V: "110000011 110000011 110000011 110000011 111000111 011000110 011000110 011101110 001101100 001101100 000111000 000111000 000010000",
  A: "000111000 001111100 011101110 111000111 110000011 110000011 110000011 111111111 111111111 110000011 110000011 110000011 110000011",
  N: "110000011 111000011 111000011 111100011 110110011 110110011 110011011 110011011 110001111 110000111 110000111 110000011 110000011",
  R: "111111100 111111110 110000111 110000011 110000011 110000111 111111110 111111100 110011000 110001100 110001110 110000111 110000011"
};

function bigLetter(letter) {
  if (bigGlyphs[letter]) return bigGlyphs[letter].split(" ");
  const small = (glyphs[letter] ?? glyphs[" "]).split(" ");
  const wide = small.map((row) => [...row].map((bit) => bit + bit).join(""));
  return Array.from({ length: 13 }, (_, y) => wide[Math.min(6, Math.floor(y / 2))]);
}

async function header(theme, dark) {
  const c = createCard(1280, 420, theme, 12);
  const next = random(11);
  const cell = 360 / GRID;
  const size = cell - 0.6;
  c.add(`<defs><pattern id="tile" x="30" y="30" width="${cell}" height="${cell}" patternUnits="userSpaceOnUse">${rect(0, 0, size, theme.squares[0])}</pattern><radialGradient id="halo"><stop offset="0" stop-color="${theme.squares[dark ? 3 : 2]}" stop-opacity=".55"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient></defs><rect x="30" y="30" width="360" height="360" fill="url(#tile)"/><circle class="pulse" cx="210" cy="200" r="180" fill="url(#halo)"/>`);
  const empty = (x, y) => x < 0 || y < 0 || x >= GRID || y >= GRID ? false : face[y * GRID + x] === null;
  const bands = [];
  const rim = [];
  const shine = [];
  face.forEach((v, i) => {
    if (v === null) return;
    const x = i % GRID, y = Math.floor(i / GRID);
    const px = +(30 + x * cell).toFixed(1), py = +(30 + y * cell).toFixed(1);
    const strength = dark ? v : 0.3 + 0.7 * (1 - v);
    const band = Math.floor(y / 4);
    (bands[band] ??= []).push(rect(px, py, size, theme.face[Math.round(strength * 6)]));
    if (empty(x - 1, y) || empty(x + 1, y) || empty(x, y - 1)) rim.push(rect(px, py, size, dark ? "#7DD3FC" : "#1D4ED8"));
    if ((x + y) % 3 === 0) (shine[Math.floor((x + y) / 8)] ??= []).push(rect(px, py, size, "#FFFFFF"));
  });
  bands.forEach((tiles, k) => {
    const glitch = k % 6 === 2 ? `<g class="glitch" style="animation-delay:${(k * 0.07).toFixed(2)}s">` : "<g>";
    c.add(`<g ${anim("pop", k * 4 * 0.028)}>${glitch}${tiles.join("")}</g></g>`);
  });
  c.add(`<g ${anim("fade", 2.6)}><g class="pulse">${rim.join("")}</g></g>`);
  shine.forEach((tiles, k) => c.add(`<g class="flash" style="animation-delay:${(3 + k * 0.07).toFixed(2)}s">${tiles.join("")}</g>`));
  for (let i = 0; i < 26; i++) c.add(`<rect class="ember" style="animation-delay:${(-next() * 6).toFixed(1)}s" x="${Math.round(40 + next() * 320)}" y="${Math.round(60 + next() * 320)}" width="${i % 3 ? 4 : 6}" height="${i % 3 ? 4 : 6}" rx="1" fill="${i % 2 ? "#A78BFA" : theme.squares[3]}"/>`);
  c.add(`<defs><linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${theme.squares[4]}" stop-opacity="0"/><stop offset="1" stop-color="${theme.squares[4]}" stop-opacity=".7"/></linearGradient></defs><g class="scan"><rect x="24" y="-4" width="372" height="34" fill="url(#beam)"/><rect x="24" y="30" width="372" height="3" fill="${dark ? "#D6ECFF" : "#0A4899"}"/></g>`);
  for (const [x, y, dx, dy] of [[20, 20, 1, 1], [400, 20, -1, 1], [20, 400, 1, -1], [400, 400, -1, -1]]) c.add(`<path class="twinkle" d="M${x} ${y + dy * 28}v${-dy * 28}h${dx * 28}" fill="none" stroke="${theme.squares[3]}" stroke-width="3"/>`);
  for (let i = 0; i < 14; i++) c.add(`<g class="float" style="animation-delay:${(-i * 0.9).toFixed(1)}s">${rect(430 + i * 61, i % 2 ? 358 : 382, i % 3 ? 8 : 12, theme.squares[1 + (i % 4)])}</g>`);
  const letters = [...config.name.toUpperCase()].map(bigLetter);
  const lit = new Map();
  let offset = 0;
  for (const rows of letters) {
    rows.forEach((row, y) => [...row].forEach((bit, x) => {
      if (bit === "1") lit.set(`${offset + x + Math.floor((12 - y) / 5)},${y}`, y);
    }));
    offset += rows[0].length + 2;
  }
  const cols = offset + 6;
  const pitch = 820 / cols;
  const left = 430;
  const top = 160 - (17 * pitch) / 2;
  const tones = dark ? ["#D6ECFF", "#A8D8FF", "#5AB4FF", "#2F97F0", "#1A7FE0"] : ["#2F86F0", "#1A6FE0", "#1260C4", "#0C52AC", "#0A4899"];
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < 17; y++) {
      const tx = x - 2, ty = y - 2;
      const on = lit.has(`${tx},${ty}`);
      const shadow = !on && lit.has(`${tx - 1},${ty - 1}`);
      const px = +(left + x * pitch).toFixed(1), py = +(top + y * pitch).toFixed(1), size = +(pitch - 1.6).toFixed(1);
      const noise = theme.squares[Math.floor(next() ** 1.6 * 5)];
      const fill = on ? tones[Math.min(4, Math.floor((ty * 5) / 13))] : theme.squares[shadow ? 1 : 0];
      c.add(rect(px, py, size, fill, !on && !shadow ? 'opacity="0.55"' : ""));
      c.add(rect(px, py, size, noise, anim("noise", x * 0.022)));
      if (on) c.add(rect(px, py, size, dark ? "#FFFFFF" : "#BFD7F7", anim("flash", x * 0.022 + 0.5)));
    }
  }
  c.text(left, 285, config.role, { size: Math.min(20, 820 / (config.role.length * 0.6)), weight: 700 });
  c.text(left, 325, config.location, { fill: theme.sub });
  return c.svg(`${config.name}, ${config.role}, ${config.location}`);
}

async function about(theme) {
  const rows = config.about;
  const height = 60 + rows.length * 56;
  const c = createCard(1280, height, theme, 12);
  const steps = (rows.length - 1) * 4;
  for (let i = 0; i <= steps; i++) c.add(rect(45, 52 + i * 14, 8, theme.squares[2], anim("pop", i * 0.12)));
  rows.forEach((row, i) => {
    const y = 56 + i * 56;
    const delay = i * 0.48;
    c.add(rect(39, y - 10, 20, theme.squares[i === 0 ? 4 : 3], anim("pop", delay)));
    c.add(`<g ${anim("fade", delay + 0.15)}>`);
    c.text(82, y + 6, createHash("sha1").update(row.message).digest("hex").slice(0, 7), { fill: theme.squares[3], weight: 700 });
    let x = 180;
    if (i === 0) {
      c.text(x, y + 6, "(HEAD -> main)", { fill: theme.squares[3], weight: 700 });
      x += 158;
    }
    c.text(x, y + 6, row.message);
    c.text(1248, y + 6, row.date, { size: 15, fill: theme.sub, anchor: "end" });
    c.add("</g>");
  });
  c.add(`<rect class="ring" x="39" y="46" width="20" height="20" rx="4" fill="none" stroke="${theme.squares[4]}" stroke-width="2"/>`);
  c.add(`<rect class="travel" style="--x:0px;--y:${(rows.length - 1) * 56}px" x="43" y="50" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>`);
  rows.forEach((_, i) => c.sweep(72, 34 + i * 56, 1188, 44, i * 0.5));
  return c.svg("About: " + rows.map((r) => `${r.message} (${r.date})`).join(". "));
}

async function stack(theme) {
  const rows = Math.ceil(config.stack.length / 8);
  const c = createCard(1280, 32 + rows * 156, theme, 13);
  config.stack.forEach(([name, slug], i) => {
    const x = 24 + (i % 8) * 156, y = 24 + Math.floor(i / 8) * 156;
    c.add(`<g ${anim("flip", i * 0.14)}>`);
    c.add(rect(x, y, 140, theme.squares[0]));
    c.add(logo(slug, x + 44, y + 28, 52, theme.text));
    c.text(x + 70, y + 118, name, { size: 15, anchor: "middle" });
    c.add("</g>");
  });
  config.stack.forEach((_, i) => c.sweep(24 + (i % 8) * 156, 24 + Math.floor(i / 8) * 156, 140, 140, ((i % 8) + Math.floor(i / 8)) * 0.18, 30));
  return c.svg("Stack: " + config.stack.map((s) => s[0]).join(", "));
}

async function stats(theme) {
  const c = createCard(630, 320, theme, 11);
  c.text(24, 34, "GitHub stats", { weight: 700 });
  c.sample();
  const items = [["Commits, 1 yr", data.commits], ["PRs", data.prs], ["Issues", data.issues], ["Stars", data.stars], ["Repos", data.repos]];
  const max = Math.max(1, ...items.map((i) => i[1]));
  items.forEach(([label, value], i) => {
    const x = 40 + i * 118;
    const blocks = value ? Math.max(1, Math.round((Math.log10(value + 1) / Math.log10(max + 1)) * 10)) : 0;
    c.add(rect(x + 30, 276, 16, theme.squares[0]));
    for (let b = 0; b < blocks; b++) {
      for (let k = 0; k < 3; k++) c.add(rect(x + 12 + k * 18, 262 - b * 18, 16, theme.squares[2 + (i % 3)], anim("drop", i * 0.15 + b * 0.09)));
    }
    c.text(x + 38, 250 - blocks * 18, String(value), { size: 20, weight: 700, anchor: "middle" });
    c.text(x + 38, 308, label, { size: 13, fill: theme.sub, anchor: "middle" });
  });
  items.forEach(([, value], i) => {
    if (value) for (let k = 0; k < 3; k++) c.add(`<rect class="travel" style="--x:0px;--y:-46px;animation-delay:${(2 + i * 0.3 + k * 0.7).toFixed(1)}s" x="${62 + i * 118 + k * 14}" y="${262 - Math.max(1, Math.round((Math.log10(value + 1) / Math.log10(max + 1)) * 10)) * 18}" width="5" height="5" fill="${theme.squares[4]}"/>`);
  });
  c.sweep(2, 2, 626, 316, 1);
  return c.svg(items.map(([l, v]) => `${l}: ${v}`).join(", ") + (data.sample ? " (sample data)" : ""));
}

function languageShares() {
  const all = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
  const top = all.slice(0, 5);
  const rest = all.slice(5).reduce((s, [, v]) => s + v, 0);
  if (rest) top.push(["Other", rest]);
  const sum = top.reduce((s, [, v]) => s + v, 0);
  if (!sum) return [];
  const shares = top.map(([name, v]) => ({ name, exact: (v / sum) * 100, squares: Math.floor((v / sum) * 100) }));
  let left = 100 - shares.reduce((s, x) => s + x.squares, 0);
  for (const s of [...shares].sort((a, b) => b.exact - b.squares - (a.exact - a.squares))) if (left-- > 0) s.squares++;
  return shares;
}

async function languages(theme) {
  const c = createCard(630, 320, theme, 12);
  c.text(24, 34, "Languages", { weight: 700 });
  c.sample();
  const shares = languageShares();
  const colors = [theme.squares[4], theme.squares[3], theme.squares[2], theme.squares[1], theme.sub, theme.border];
  const cells = shares.flatMap((s, i) => Array(s.squares).fill(colors[i]));
  for (let i = 0; i < 100; i++) c.add(rect(24 + (i % 10) * 25, 54 + Math.floor(i / 10) * 25, 22, cells[i] ?? theme.squares[0], anim("pop", i * 0.022)));
  shares.forEach((s, i) => {
    const y = 76 + i * 40;
    c.add(rect(310, y - 13, 16, colors[i]));
    c.text(338, y, s.name, { size: 16 });
    c.text(606, y, `${s.exact.toFixed(1)}%`, { size: 16, fill: theme.sub, anchor: "end" });
  });
  if (!shares.length) c.text(310, 76, "No public code yet", { fill: theme.sub });
  c.sweep(24, 54, 247, 247, 0.5, 6);
  c.sweep(300, 56, 316, 246, 2, 6);
  return c.svg("Languages: " + shares.map((s) => `${s.name} ${s.exact.toFixed(1)}%`).join(", ") + (data.sample ? " (sample data)" : ""));
}

function streaks(days) {
  let longest = { length: 0, end: -1 }, run = 0;
  days.forEach(([, n], i) => {
    run = n ? run + 1 : 0;
    if (run > longest.length) longest = { length: run, end: i };
  });
  let end = days.length - 1;
  if (days[end] && !days[end][1]) end--;
  let current = 0;
  while (end - current >= 0 && days[end - current][1]) current++;
  return { longest, current: { length: current, end } };
}

const shortDate = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

async function streak(theme, dark) {
  const c = createCard(1280, 290, theme, 14);
  const days = data.weeks.flat();
  const { longest, current } = streaks(days);
  const range = (s) => (s.length ? `${shortDate(days[s.end - s.length + 1][0])} to ${shortDate(days[s.end][0])}` : "No active streak");
  c.text(24, 34, "Contributions in the past year", { weight: 700 });
  c.sample();
  const max = Math.max(1, ...days.map((d) => d[1]));
  const first = longest.end - longest.length + 1;
  let index = 0;
  data.weeks.forEach((week, w) => {
    for (const [date, count] of week) {
      const x = 24 + w * 17, y = 88 + new Date(date + "T00:00:00Z").getUTCDay() * 17;
      const level = count ? Math.min(4, Math.ceil((count / max) * 4)) : 0;
      c.add(rect(x, y, 14, theme.squares[level], anim("pop", w * 0.03)));
      if (longest.length && index >= first && index <= longest.end) {
        const step = Math.min(0.2, 4 / longest.length);
        c.add(rect(x, y, 14, dark ? "#A8D8FF" : "#0A4899", `stroke="${theme.text}" stroke-width="1.5" ${anim("pop", 2 + (index - first) * step)}`));
      }
      index++;
    }
  });
  [["Total contributions", data.total, "past year"], ["Current streak", `${current.length} days`, range(current)], ["Longest streak", `${longest.length} days`, range(longest)]].forEach(([label, value, note], i) => {
    const y = 74 + i * 72;
    c.text(950, y, label, { size: 13, fill: theme.sub });
    c.text(950, y + 27, String(value), { size: 24, weight: 700 });
    c.text(950, y + 46, note, { size: 12, fill: theme.sub });
  });
  c.sweep(24, 88, 901, 119, 1.5, 4);
  return c.svg(`${data.total} contributions, current streak ${current.length} days, longest streak ${longest.length} days${data.sample ? " (sample data)" : ""}`);
}

async function projectHeading(theme) {
  const c = createCard(1280, 90, theme, 10);
  for (let i = 0; i < 3; i++) c.add(rect(24 + i * 26, 35, 20, theme.squares[2 + i], anim("pop", i * 0.2)));
  c.text(116, 53, "Projects", { size: 24, weight: 700 });
  return c.svg("Projects");
}

function wrap(value, limit) {
  const lines = [""];
  for (const word of value.split(" ")) {
    const last = lines.length - 1;
    if (lines[last] && (lines[last] + " " + word).length > limit) lines.push(word);
    else lines[last] = lines[last] ? `${lines[last]} ${word}` : word;
  }
  return lines;
}

async function project(theme, p, i) {
  const c = createCard(630, 230, theme, 11);
  for (let k = 0; k < 9; k++) c.add(rect(558 + (k % 3) * 17, 22 + Math.floor(k / 3) * 17, 14, theme.squares[(k * 2 + i) % 5], anim("pop", k * 0.1)));
  c.text(24, 46, p.name, { size: 24, weight: 700 });
  wrap(p.description, 56).forEach((line, k) => c.text(24, 98 + k * 26, line, { size: 16, fill: theme.sub }));
  let x = 24;
  if (p.language) {
    c.add(rect(x, 188, 14, theme.squares[3], anim("pop", 0.5)));
    c.text(x + 22, 200, p.language, { size: 14 });
    x += 44 + p.language.length * 8.4;
  }
  p.tags.forEach((tag, k) => {
    const width = tag.length * 7.8 + 20;
    c.add(`<g ${anim("fade", 0.7 + k * 0.2)}><rect x="${x}" y="181" width="${width}" height="28" rx="6" fill="${theme.squares[0]}"/>`);
    c.text(x + 10, 200, tag, { size: 13 });
    c.add("</g>");
    x += width + 8;
  });
  c.sweep(2, 2, 626, 226, i * 0.6, 14);
  c.add(`<rect class="travel" style="--x:582px;--y:0px;animation-delay:${(i * 0.4).toFixed(1)}s" x="14" y="2" width="22" height="5" rx="2" fill="${theme.squares[4]}"/>`);
  return c.svg(`${p.name}: ${p.description}`);
}

async function link(theme, l) {
  const c = createCard(300, 90, theme, 10);
  const width = 40 + l.label.length * 11.4;
  const x = (300 - width) / 2;
  c.add(`<g ${anim("pop", 0.1)}>${logo(l.icon, x, 32, 26, theme.squares[3])}</g>`);
  c.text(x + 40, 52, l.label, { size: 19, weight: 700 });
  for (let i = 0; i < 9; i++) c.add(rect(100 + i * 12, 70, 8, theme.squares[1 + (i % 4)], anim("pop", 0.3 + i * 0.08)));
  c.sweep(2, 2, 296, 86, l.label.length * 0.2, 14);
  return c.svg(l.label);
}

async function footer(theme) {
  const c = createCard(1280, 150, theme, 12);
  c.text(40, 44, "$ git push origin main", { weight: 700 });
  for (let i = 0; i < 60; i++) {
    c.add(rect(40 + i * 20, 66, 16, theme.squares[0]));
    c.add(rect(40 + i * 20, 66, 16, theme.squares[3], anim("pop", 0.3 + i * 0.07)));
  }
  c.add(`<g ${anim("fade", 4.8)}>`);
  c.text(40, 122, "Everything up-to-date", { fill: theme.sub });
  c.add("</g>");
  for (let i = 0; i < 4; i++) c.add(`<rect class="travel" style="--x:1180px;--y:0px;animation-delay:${i * 0.12}s" x="${40 - i * 10}" y="${68 + i}" width="${12 - i * 2}" height="${12 - i * 2}" rx="3" fill="${theme.squares[4]}"/>`);
  c.sweep(40, 66, 1196, 16, 1, 4);
  return c.svg("git push origin main. Everything up-to-date");
}

function mix(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  return "#" + [16, 8, 0].map((shift) => Math.round(((n >> shift) & 255) * factor).toString(16).padStart(2, "0")).join("");
}

async function city(theme, dark) {
  const c = createCard(1280, 696, theme, 14);
  const days = data.weeks.flat();
  const max = Math.max(1, ...days.map((d) => d[1]));
  const hw = 18.5, hh = 7.4, ox = 216, oy = 190;
  const at = (w, d, lift = 0) => [+(ox + (w - d) * hw).toFixed(1), +(oy + (w + d) * hh - lift).toFixed(1)];
  const poly = (points, fill, extra = "") => `<polygon points="${points.map((p) => p.join(",")).join(" ")}" fill="${fill}" ${extra}/>`;
  const next = random(23);
  const skyline = dark ? ["#22D3EE", "#3B82F6", "#8B5CF6", "#EC4899"] : ["#0891B2", "#2563EB", "#7C3AED", "#DB2777"];
  for (let i = 0; i < 70; i++) c.add(`<rect class="twinkle" style="animation-delay:${(next() * 6).toFixed(1)}s" x="${Math.round(20 + next() * 1230)}" y="${Math.round(20 + next() * 250)}" width="3" height="3" fill="${theme.sub}"/>`);
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) if (Math.hypot(x - 2, y - 2) < 2.6) c.add(rect(470 + x * 13, 34 + y * 13, 11, dark ? "#FDE68A" : "#F59E0B", anim("pop", (x + y) * 0.08)));
  const corners = [at(-1.8, -1.8), at(54.8, -1.8), at(54.8, 8.8), at(-1.8, 8.8)];
  const drop = ([x, y]) => [x, y + 18];
  c.add(poly([corners[3], corners[2], drop(corners[2]), drop(corners[3])], mix(theme.border, 0.8)));
  c.add(poly([corners[2], corners[1], drop(corners[1]), drop(corners[2])], mix(theme.border, 0.6)));
  c.add(poly(corners, theme.squares[0]));
  const road = (d, delay, color, reverse) => {
    const from = at(reverse ? 53 : 0, d), to = at(reverse ? 0 : 53, d);
    c.add(`<line x1="${at(-1.8, d)[0]}" y1="${at(-1.8, d)[1]}" x2="${at(54.8, d)[0]}" y2="${at(54.8, d)[1]}" stroke="${theme.sub}" stroke-width="2" stroke-dasharray="10 12" opacity=".6"/>`);
    c.add(`<g transform="translate(${from[0]} ${from[1]})"><g style="animation:drive${reverse ? "B" : "A"} 7s linear infinite;animation-delay:${delay}s"><rect x="-8" y="-6" width="16" height="10" rx="3" fill="${color}"/><rect x="${reverse ? -8 : 4}" y="-4" width="4" height="4" fill="#FDE68A"/></g></g>`);
    return [to[0] - from[0], to[1] - from[1]];
  };
  const back = road(-1.2, -2, skyline[3], true);
  const streakInfo = streaks(days);
  const first = streakInfo.longest.end - streakInfo.longest.length + 1;
  const best = new Set(days.slice(Math.max(0, first), streakInfo.longest.end + 1).map((d) => d[0]));
  const cells = data.weeks.flatMap((week, w) => week.map(([date, count]) => ({ w, d: new Date(date + "T00:00:00Z").getUTCDay(), count, date })));
  cells.sort((a, b) => a.w + a.d - (b.w + b.d));
  for (const { w, d, count, date } of cells) {
    const [x, y] = at(w, d);
    if (!count) {
      c.add(poly([[x, y - hh + 2], [x + hw - 5, y], [x, y + hh - 2], [x - hw + 5, y]], next() > 0.85 ? "#10B981" : theme.border, 'opacity=".55"'));
      continue;
    }
    const ratio = count / max;
    const h = +(14 + Math.sqrt(ratio) * 76 + next() * 14).toFixed(1);
    const color = best.has(date) ? (dark ? "#FBBF24" : "#D97706") : skyline[Math.min(3, Math.floor(ratio * 3.99))];
    const inset = next() > 0.6 ? 0.72 : 0.92;
    const rx = +(hw * inset).toFixed(1), ry = +(hh * inset).toFixed(1);
    const block = (base, height) => `<path d="M${x - rx} ${y - base - height}l${rx} ${ry}v${height}l${-rx} ${-ry}z" fill="${mix(color, 0.72)}"/><path d="M${x} ${y - base - height + ry}l${rx} ${-ry}v${height}l${-rx} ${ry}z" fill="${mix(color, 0.48)}"/><path d="M${x} ${y - base - height - ry}l${rx} ${ry}l${-rx} ${ry}l${-rx} ${-ry}z" fill="${color}"/>`;
    c.add(`<g class="rise" style="animation-delay:${(w * 0.05 + d * 0.03).toFixed(2)}s;transform-origin:50% 100%">${block(0, h)}`);
    const roof = next();
    if (roof > 0.75 && h > 50) c.add(`<line x1="${x}" x2="${x}" y1="${y - h}" y2="${y - h - 18}" stroke="${theme.sub}" stroke-width="1.5"/><rect class="twinkle" x="${x - 2}" y="${y - h - 22}" width="4" height="4" fill="#F43F5E"/>`);
    else if (roof > 0.55 && h > 40) c.add(block(h, 9));
    for (let k = 12; k < h - 6; k += 10) {
      for (const side of [-1, 1]) if (next() > 0.62) c.add(`<rect class="twinkle" style="animation-delay:${(next() * 5).toFixed(2)}s" x="${+(x + side * rx * 0.55 - 2).toFixed(1)}" y="${+(y - h + k).toFixed(1)}" width="3.5" height="4" fill="#FEF3C7"/>`);
    }
    c.add("</g>");
  }
  const front = road(7.8, 0, skyline[0], false);
  road(7.8, -3.5, skyline[2], false);
  c.add(`<style>@keyframes driveA{to{transform:translate(${front[0]}px,${front[1]}px)}}@keyframes driveB{to{transform:translate(${back[0]}px,${back[1]}px)}}</style>`);
  for (let i = 0; i < 4; i++) c.add(`<rect class="fly" style="animation-delay:${i * 0.18}s" x="${150 - i * 16}" y="${92 - i * 3}" width="${12 - i * 2}" height="${12 - i * 2}" rx="3" fill="${theme.squares[4]}"/>`);
  c.text(1240, 66, "Contribution city", { size: 28, weight: 700, anchor: "end" });
  c.text(1240, 94, "Every building is one active day", { size: 15, fill: theme.sub, anchor: "end" });
  c.text(1240, 116, "Gold marks the longest streak", { size: 15, fill: theme.sub, anchor: "end" });
  c.text(40, 562, String(data.total), { size: 46, weight: 700, fill: theme.squares[3] });
  c.text(40, 590, "contributions", { size: 15, fill: theme.sub });
  c.text(40, 618, `Busiest day: ${max}`, { size: 15, fill: theme.sub });
  c.sample();
  return c.svg(`3D contribution city with ${data.total} contributions${data.sample ? " (sample data)" : ""}`);
}

async function console_(theme) {
  const c = createCard(1280, 110, theme, 10);
  c.text(40, 64, "$ ./open-interactive-terminal", { size: 24, weight: 700, fill: theme.squares[3] });
  c.text(1240, 62, "Try ls, cd, pwd, whoami", { size: 16, fill: theme.sub, anchor: "end" });
  for (let i = 0; i < 12; i++) c.add(rect(500 + i * 26, 47, 18, theme.squares[1 + (i % 4)], anim("pop", i * 0.1)));
  return c.svg("Open the interactive terminal");
}

async function archSquares() {
  const size = 22;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 24 24"><path d="${icons.siArchlinux.path}"/></svg>`;
  const raw = await sharp(Buffer.from(svg)).resize(size, size).ensureAlpha().raw().toBuffer();
  return Array.from({ length: size * size }, (_, i) => ({ x: i % size, y: Math.floor(i / size), a: raw[i * 4 + 3] })).filter((p) => p.a > 70);
}

const arch = await archSquares();

async function terminal(theme) {
  const t = config.terminal;
  const total = 18;
  const c = createCard(1280, 470, theme, total);
  const prompt = `[${t.user}@${t.host} ~]$`;
  const inside = `[${t.user}@${t.host} projects]$`;
  const percent = (seconds) => +((seconds / total) * 100).toFixed(2);
  let css = "";
  let id = 0;
  const shown = (from, to) => {
    const name = `t${id++}`;
    const open = from ? `0%{opacity:0}${percent(from)}%{opacity:1}` : "0%{opacity:1}";
    css += `@keyframes ${name}{${open}${percent(to)}%,100%{opacity:0}}`;
    return `style="animation:${name} ${total}s step-end infinite"`;
  };
  const command = (y, label, value, appear, start, end, until) => {
    const x = 32 + (label.length + 1) * 9.6;
    const width = +(value.length * 9.6).toFixed(1);
    const name = `k${id++}`;
    c.add(`<g ${shown(appear, until.screen)}>`);
    c.text(32, y, label, { size: 16, weight: 700, fill: theme.squares[3] });
    c.text(x, y, value, { size: 16, weight: 700 });
    css += `@keyframes ${name}c{0%,${percent(start)}%{opacity:1;transform:scaleX(1);animation-timing-function:steps(${value.length})}${percent(end)}%,100%{opacity:1;transform:scaleX(0)}}@keyframes ${name}m{0%,${percent(start)}%{transform:translateX(0);animation-timing-function:steps(${value.length})}${percent(end)}%,100%{transform:translateX(${width}px)}}`;
    c.add(`<rect class="cover" style="animation:${name}c ${total}s linear infinite;transform-box:fill-box;transform-origin:100% 50%" x="${x - 1}" y="${y - 17}" width="${width + 3}" height="23" fill="${theme.card}"/>`);
    c.add(`<g class="cover" ${shown(appear, until.cursor)}><rect style="animation:${name}m ${total}s linear infinite" x="${x}" y="${y - 15}" width="10" height="19" fill="${theme.text}"/></g></g>`);
  };
  for (let i = 0; i < 3; i++) c.add(rect(24 + i * 22, 18, 14, theme.squares[4 - i]));
  c.text(640, 31, `${t.user}@${t.host}: ~`, { size: 14, fill: theme.sub, anchor: "middle" });
  c.add(`<line x1="2" x2="1278" y1="48" y2="48" stroke="${theme.border}" stroke-width="2"/>`);

  c.add(`<g ${shown(0, 7)}>`);
  command(88, prompt, "neofetch", 0, 0.4, 1.3, { screen: 7, cursor: 1.6 });
  arch.forEach((p) => c.add(rect(44 + p.x * 9, 112 + p.y * 9, 8, theme.squares[p.y < 11 ? 3 : 4], anim("pop", 1.4 + (p.x + p.y) * 0.03))));
  const info = [
    ["", `${t.user}@${t.host}`], ["OS", t.os], ["Role", t.role], ["Focus", t.focus], ["Location", config.location], ["Since", t.since],
    ["Stack", config.stack.slice(0, 5).map((s) => s[0]).join(", ")], ["Tools", config.stack.slice(11, 15).map((s) => s[0]).join(", ")]
  ];
  info.forEach(([key, value], i) => {
    c.add(`<g ${anim("fade", 1.5 + i * 0.18)}>`);
    if (key) c.text(290, 128 + i * 25, key, { size: 16, weight: 700, fill: theme.squares[3] });
    c.text(key ? 400 : 290, 128 + i * 25, value, { size: 16, weight: key ? 400 : 700 });
    c.add("</g>");
  });
  for (let i = 0; i < 8; i++) c.add(rect(290 + i * 26, 325, 20, i < 5 ? theme.squares[i] : theme.face[i - 2], anim("pop", 2.6 + i * 0.1)));
  command(384, prompt, "clear", 4, 6, 6.6, { screen: 7, cursor: 7 });
  c.add("</g>");

  c.add(`<g class="cover" ${shown(7.1, 17.3)}>`);
  const out = (y, at, segments) => {
    let x = 32;
    c.add(`<g ${shown(at, 17.3)}>`);
    for (const [value, fill] of segments) {
      c.text(x, y, value, { size: 16, fill });
      x += (value.length + 2) * 9.6;
    }
    c.add("</g>");
  };
  command(86, prompt, "whoami", 7.1, 7.4, 8, { screen: 17.3, cursor: 8.5 });
  out(114, 8.2, [[t.user, theme.text]]);
  out(142, 8.3, [[config.role, theme.sub]]);
  command(174, prompt, "pwd", 8.5, 9, 9.4, { screen: 17.3, cursor: 10 });
  out(202, 9.6, [[`/home/${t.user}`, theme.text]]);
  command(234, prompt, "ls", 10, 10.4, 10.7, { screen: 17.3, cursor: 11.2 });
  out(262, 10.9, [["projects/", theme.squares[3]], ["links/", theme.squares[3]]]);
  command(294, prompt, "cd projects", 11.2, 11.6, 12.6, { screen: 17.3, cursor: 12.9 });
  command(326, inside, "ls", 12.9, 13.4, 13.7, { screen: 17.3, cursor: 14.4 });
  out(354, 13.9, config.projects.map((p) => [p.name + "/", theme.squares[3]]));
  command(386, inside, "clear", 14.4, 16.2, 16.9, { screen: 17.3, cursor: 17.3 });
  c.add("</g>");
  c.add(`<style>${css}</style>`);
  return c.svg(`Animated Arch Linux terminal running neofetch, whoami, pwd, ls, cd projects and clear for ${t.user}`);
}

const cards = [
  ["header", header], ["terminal", terminal], ["console", console_], ["city", city], ["about", about], ["stack", stack], ["stats", stats], ["languages", languages], ["streak", streak], ["projects", projectHeading],
  ...config.projects.map((p, i) => [`project-${i + 1}`, (t) => project(t, p, i)]),
  ...config.links.map((l, i) => [`link-${i + 1}`, (t) => link(t, l)]),
  ["footer", footer]
];

await mkdir(new URL("cards/", root), { recursive: true });
for (const [name, draw] of cards) {
  for (const mode of ["light", "dark"]) await writeFile(new URL(`cards/${name}-${mode}.svg`, root), await draw(config.themes[mode], mode === "dark"));
}

const docs = new URL("../docs/", root);
await mkdir(docs, { recursive: true });
const siteData = { name: config.name, role: config.role, location: config.location, user: config.terminal.user, host: config.terminal.host, links: config.links, projects: config.projects.map((p) => ({ name: p.name, url: p.url, description: p.description, tags: p.tags })) };
const script = (await readFile(new URL("site.js", root), "utf8")).replace("__DATA__", () => JSON.stringify(siteData).replace(/</g, "\\u003c"));
const page = (await readFile(new URL("site.html", root), "utf8"))
  .replace("__TITLE__", () => escape(`${config.name} terminal`))
  .replace("__HASH__", () => createHash("sha256").update(script).digest("base64"))
  .replace("__SCRIPT__", () => script);
await writeFile(new URL("index.html", docs), page);

const picture = (name, width, alt) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${width}" alt="${escape(alt)}"></picture>`;
const anchor = (url, inner) => `<a href="${escape(url)}">${inner}</a>`;
const block = (...items) => `<p align="center">\n${items.join("\n")}\n</p>`;
const projects = config.projects.map((p, i) => anchor(p.url, picture(`project-${i + 1}`, "49%", `${p.name}: ${p.description}`)));

const readme = [
  block(picture("header", "100%", `${config.name}, ${config.role}, ${config.location}`)),
  block(picture("terminal", "100%", "Arch Linux terminal showing my profile and projects")),
  block(anchor(config.siteUrl, picture("console", "100%", "Open the interactive terminal"))),
  block(picture("about", "100%", "About me: " + config.about.map((a) => `${a.message} (${a.date})`).join(". "))),
  block(picture("stack", "100%", "My stack: " + config.stack.map((s) => s[0]).join(", "))),
  block(picture("city", "100%", "3D contribution city for the past year")),
  block(picture("stats", "49%", "My GitHub commits, pull requests, issues, stars and repositories"), picture("languages", "49%", "Share of languages in my public repositories")),
  block(picture("streak", "100%", "My contribution graph and streaks for the past year")),
  block(picture("projects", "100%", "Projects")),
  block(...projects),
  block(...config.links.map((l, i) => anchor(l.url, picture(`link-${i + 1}`, "23%", l.label)))),
  block(picture("footer", "100%", "git push origin main. Everything up-to-date"))
].join("\n\n");

await writeFile(new URL("../README.md", root), readme + "\n");
console.log(`Rendered ${cards.length * 2} cards${data.sample ? " with sample data" : ""}.`);
