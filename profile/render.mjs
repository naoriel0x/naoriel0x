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
  const card = {
    add: (s) => parts.push(s),
    text(x, y, value, { size = 17, weight = 400, fill = theme.text, anchor = "start", extra = "" } = {}) {
      used[weight] += value;
      parts.push(`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" ${extra}>${escape(value)}</text>`);
    },
    sample() {
      if (data.sample) card.text(width - 20, 28, "Sample data", { size: 13, fill: theme.sub, anchor: "end" });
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
        scan: "0%,30%{opacity:0;transform:translateY(0)}34%,52%{opacity:.5}58%,100%{opacity:0;transform:translateY(352px)}",
        float: "0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}",
        flash: "0%,10%{opacity:0}14%{opacity:.85}22%,100%{opacity:0}"
      };
      const css = Object.entries(frames)
        .map(([n, f]) => `@keyframes ${n}{${f}}.${n}{animation:${n} ${cycle}s cubic-bezier(.22,1,.36,1) infinite backwards;transform-box:fill-box;transform-origin:center}`)
        .join("");
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(label)}"><style>${faces}text{font-family:M,monospace}.noise,.flash,.comet,.cover,.fly,.scan{opacity:0}.comet{animation:comet ${cycle / 2}s linear infinite}@keyframes comet{0%{opacity:.9;stroke-dashoffset:100}100%{opacity:.9;stroke-dashoffset:0}}${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" fill="${theme.card}" stroke="${theme.border}" stroke-width="2"/>${parts.join("")}<rect class="comet" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" pathLength="100" fill="none" stroke="${theme.squares[4]}" stroke-width="3" stroke-linecap="round" stroke-dasharray="9 91"/></svg>`;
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

async function facePixels() {
  const file = new URL("avatar.jpeg", root);
  const size = 40;
  if (!existsSync(file)) {
    return Array.from({ length: size * size }, (_, i) => {
      const x = i % size, y = Math.floor(i / size);
      const head = Math.hypot(x - 19.5, y - 15) < 10;
      const body = ((x - 19.5) / 18) ** 2 + ((y - 41) / 13) ** 2 < 1;
      return head || body ? Math.max(0, Math.min(1, 0.25 + x / 60)) : null;
    });
  }
  let image = sharp(await readFile(file)).rotate();
  if (config.avatarCrop) {
    const meta = await sharp(await readFile(file)).metadata();
    const { x, y, size: s } = config.avatarCrop;
    image = image.extract({ left: Math.round(x * meta.width), top: Math.round(y * meta.height), width: Math.round(s * meta.width), height: Math.round(s * meta.width) });
  }
  const raw = await image.resize(size, size, { fit: "cover", position: sharp.strategy.attention }).sharpen({ sigma: 0.8, m1: 2, m2: 3 }).toColourspace("srgb").ensureAlpha().raw().toBuffer();
  const at = (i) => [raw[i * 4], raw[i * 4 + 1], raw[i * 4 + 2], raw[i * 4 + 3]];
  const edge = [];
  for (let i = 0; i < size; i++) edge.push(i, i * size, i * size + size - 1);
  const chroma = (i) => {
    const [r, g, b] = at(i);
    const sum = r + g + b || 1;
    return [r / sum, g / sum, b / sum];
  };
  const luma = (i) => 0.2126 * at(i)[0] + 0.7152 * at(i)[1] + 0.0722 * at(i)[2];
  const median = [0, 1, 2].map((c) => edge.map((i) => chroma(i)[c]).sort((a, b) => a - b)[edge.length >> 1]);
  const similar = (i) => luma(i) > 45 && Math.hypot(...median.map((v, c) => chroma(i)[c] - v)) < config.backgroundTolerance;
  const background = new Set();
  const transparent = edge.some((i) => at(i)[3] < 128);
  const queue = transparent ? [] : edge.filter(similar);
  while (queue.length) {
    const i = queue.pop();
    if (background.has(i)) continue;
    background.add(i);
    const x = i % size;
    for (const n of [i - size, i + size, x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1]) if (n >= 0 && n < size * size && !background.has(n) && similar(n)) queue.push(n);
  }
  const light = Array.from({ length: size * size }, (_, i) => {
    const [r, g, b, a] = at(i);
    return a < 128 || background.has(i) ? null : 0.2126 * r + 0.7152 * g + 0.0722 * b;
  });
  const sorted = light.filter((v) => v !== null).sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.03)] ?? 0;
  const high = sorted[Math.floor(sorted.length * 0.97)] ?? 255;
  return light.map((v) => (v === null ? null : Math.max(0, Math.min(1, (v - low) / (high - low || 1))) ** config.avatarGamma));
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
  face.forEach((v, i) => {
    const x = i % 40, y = Math.floor(i / 40);
    const px = 30 + x * 9, py = 30 + y * 9;
    c.add(rect(px, py, 8, theme.squares[0]));
    if (v === null) return;
    const strength = dark ? v : 1 - v;
    c.add(rect(px, py, 8, theme.face[Math.round(strength * 6)], anim("pop", (x + y) * 0.02 + next() * 0.3)));
  });
  c.add(`<rect class="scan" x="30" y="30" width="359" height="6" fill="${theme.squares[4]}"/>`);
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
  return c.svg(`${p.name}: ${p.description}`);
}

async function link(theme, l) {
  const c = createCard(300, 90, theme, 10);
  const width = 40 + l.label.length * 11.4;
  const x = (300 - width) / 2;
  c.add(`<g ${anim("pop", 0.1)}>${logo(l.icon, x, 32, 26, theme.squares[3])}</g>`);
  c.text(x + 40, 52, l.label, { size: 19, weight: 700 });
  for (let i = 0; i < 9; i++) c.add(rect(100 + i * 12, 70, 8, theme.squares[1 + (i % 4)], anim("pop", 0.3 + i * 0.08)));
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
  return c.svg("git push origin main. Everything up-to-date");
}

function mix(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  return "#" + [16, 8, 0].map((shift) => Math.round(((n >> shift) & 255) * factor).toString(16).padStart(2, "0")).join("");
}

async function city(theme, dark) {
  const c = createCard(1280, 620, theme, 14);
  const days = data.weeks.flat();
  const max = Math.max(1, ...days.map((d) => d[1]));
  const hw = 19, hh = 7.4, ox = 180, oy = 162;
  const cells = data.weeks.flatMap((week, w) => week.map(([date, count]) => ({ w, d: new Date(date + "T00:00:00Z").getUTCDay(), count })));
  cells.sort((a, b) => a.w + a.d - (b.w + b.d));
  const next = random(23);
  for (const { w, d, count } of cells) {
    const x = +(ox + (w - d) * hw).toFixed(1), y = +(oy + (w + d) * hh).toFixed(1);
    const h = count ? +(12 + Math.sqrt(count / max) * 92).toFixed(1) : 3;
    const color = theme.squares[count ? Math.max(1, Math.min(4, Math.ceil((count / max) * 4))) : 0];
    const top = `M${x} ${y - h - hh}l${hw - 2} ${hh}l${2 - hw} ${hh}l${2 - hw} ${-hh}z`;
    const west = `M${x - hw + 2} ${y - h}l${hw - 2} ${hh}v${h}l${2 - hw} ${-hh}z`;
    const east = `M${x} ${y - h + hh}l${hw - 2} ${-hh}v${h}l${2 - hw} ${hh}z`;
    c.add(`<g class="rise" style="animation-delay:${(w * 0.05 + d * 0.03).toFixed(2)}s;transform-origin:50% 100%"><path d="${west}" fill="${mix(color, dark ? 0.75 : 0.85)}"/><path d="${east}" fill="${mix(color, dark ? 0.5 : 0.68)}"/><path d="${top}" fill="${color}"/>`);
    for (let k = 14; k < h - 6; k += 13) {
      if (next() > 0.5) c.add(`<rect class="twinkle" style="animation-delay:${(next() * 4).toFixed(2)}s" x="${x - 12}" y="${+(y - h + k).toFixed(1)}" width="4" height="4" fill="${dark ? "#D6ECFF" : "#FFFFFF"}"/>`);
    }
    c.add("</g>");
  }
  for (let i = 0; i < 4; i++) c.add(`<rect class="fly" style="animation-delay:${i * 0.18}s" x="${150 - i * 16}" y="${92 - i * 3}" width="${12 - i * 2}" height="${12 - i * 2}" rx="3" fill="${theme.squares[4]}"/>`);
  c.text(1240, 66, "Contribution city", { size: 28, weight: 700, anchor: "end" });
  c.text(1240, 94, "Every building is one day of the past year", { size: 15, fill: theme.sub, anchor: "end" });
  c.text(40, 540, String(data.total), { size: 46, weight: 700, fill: theme.squares[3] });
  c.text(40, 568, "contributions", { size: 15, fill: theme.sub });
  c.text(40, 594, `Busiest day: ${max}`, { size: 15, fill: theme.sub });
  c.sample();
  return c.svg(`3D contribution city with ${data.total} contributions${data.sample ? " (sample data)" : ""}`);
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
  const c = createCard(1280, 470, theme, 14);
  const prompt = `[${t.user}@${t.host} ~]$`;
  for (let i = 0; i < 3; i++) c.add(rect(24 + i * 22, 18, 14, theme.squares[4 - i]));
  c.text(640, 31, `${t.user}@${t.host}: ~`, { size: 14, fill: theme.sub, anchor: "middle" });
  c.add(`<line x1="2" x2="1278" y1="48" y2="48" stroke="${theme.border}" stroke-width="2"/>`);
  const covers = [];
  const line = (y, start, end, segments) => {
    let x = 32;
    for (const [value, fill, weight] of segments) {
      c.text(x, y, value, { size: 16, fill, weight });
      x += (value.length + 1) * 9.6;
    }
    covers.push({ y, start, end, width: x, chars: Math.round(x / 9.6) });
  };
  line(88, 3, 11, [[prompt, theme.squares[3], 700], ["neofetch", theme.text, 700]]);
  arch.forEach((p) => c.add(rect(44 + p.x * 9, 112 + p.y * 9, 8, theme.squares[p.y < 11 ? 3 : 4], anim("pop", 1.7 + (p.x + p.y) * 0.035))));
  const info = [
    ["", `${t.user}@${t.host}`], ["OS", t.os], ["Role", t.role], ["Focus", t.focus], ["Location", config.location], ["Since", t.since],
    ["Stack", config.stack.slice(0, 5).map((s) => s[0]).join(", ")], ["Tools", config.stack.slice(11, 15).map((s) => s[0]).join(", ")]
  ];
  info.forEach(([key, value], i) => {
    c.add(`<g ${anim("fade", 1.9 + i * 0.22)}>`);
    if (key) c.text(290, 128 + i * 25, key, { size: 16, weight: 700, fill: theme.squares[3] });
    c.text(key ? 400 : 290, 128 + i * 25, value, { size: 16, weight: key ? 400 : 700 });
    c.add("</g>");
  });
  for (let i = 0; i < 8; i++) c.add(rect(290 + i * 26, 325, 20, i < 5 ? theme.squares[i] : theme.face[i - 2], anim("pop", 3.8 + i * 0.1)));
  line(382, 32, 42, [[prompt, theme.squares[3], 700], ["ls projects/", theme.text, 700]]);
  line(410, 46, 52, config.projects.map((p) => [p.name + "/", theme.squares[3], 700]));
  c.text(32, 444, prompt, { size: 16, weight: 700, fill: theme.squares[3] });
  c.add(`<rect x="${32 + (prompt.length + 1) * 9.6}" y="429" width="10" height="19" fill="${theme.text}"><animate attributeName="opacity" values="1;0" dur="1s" calcMode="discrete" repeatCount="indefinite"/></rect>`);
  let css = "";
  covers.forEach((v, i) => {
    css += `@keyframes type${i}{0%,${v.start}%{opacity:1;transform:scaleX(1);animation-timing-function:steps(${v.chars})}${v.end}%,92%{opacity:1;transform:scaleX(0)}96%,100%{opacity:1;transform:scaleX(1)}}`;
    c.add(`<rect class="cover" style="animation:type${i} 14s linear infinite;transform-box:fill-box;transform-origin:100% 50%" x="30" y="${v.y - 18}" width="${v.width}" height="26" fill="${theme.card}"/>`);
  });
  c.add(`<style>${css}</style>`);
  return c.svg(`Arch Linux terminal: ${t.user}, physics student, ${t.focus}, ${config.location}`);
}

const cards = [
  ["header", header], ["terminal", terminal], ["city", city], ["about", about], ["stack", stack], ["stats", stats], ["languages", languages], ["streak", streak], ["projects", projectHeading],
  ...config.projects.map((p, i) => [`project-${i + 1}`, (t) => project(t, p, i)]),
  ...config.links.map((l, i) => [`link-${i + 1}`, (t) => link(t, l)]),
  ["footer", footer]
];

await mkdir(new URL("cards/", root), { recursive: true });
for (const [name, draw] of cards) {
  for (const mode of ["light", "dark"]) await writeFile(new URL(`cards/${name}-${mode}.svg`, root), await draw(config.themes[mode], mode === "dark"));
}

const picture = (name, width, alt) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${width}" alt="${escape(alt)}"></picture>`;
const anchor = (url, inner) => `<a href="${escape(url)}">${inner}</a>`;
const block = (...items) => `<p align="center">\n${items.join("\n")}\n</p>`;
const projects = config.projects.map((p, i) => anchor(p.url, picture(`project-${i + 1}`, "49%", `${p.name}: ${p.description}`)));

const readme = [
  block(picture("header", "100%", `${config.name}, ${config.role}, ${config.location}`)),
  block(picture("terminal", "100%", "Arch Linux terminal showing my profile and projects")),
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
