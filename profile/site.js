"use strict";
const data = __DATA__;
const $ = (id) => document.getElementById(id);
const make = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
$("name").textContent = data.name;
$("role").textContent = `${data.role}. ${data.location}.`;
$("title").textContent = `${data.user}@${data.host}`;

const home = `/home/${data.user}`;
const dirs = new Map([[home, ["projects", "links"]], [`${home}/projects`, data.projects.map((p) => p.name)], [`${home}/links`, []]]);
for (const p of data.projects) dirs.set(`${home}/projects/${p.name}`, []);
let cwd = home;
const short = () => cwd.replace(home, "~");
const prompt = () => `[${data.user}@${data.host} ${short()}]$`;

function print(text) {
  $("out").append(make("div", text));
}

function resolve(path) {
  let parts = path.startsWith("/") ? [] : cwd.split("/").filter(Boolean);
  if (path === "~" || path.startsWith("~/")) {
    parts = home.split("/").filter(Boolean);
    path = path.slice(2);
  }
  for (const part of path.split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return "/" + parts.join("/");
}

function list(path) {
  if (path === `${home}/links`) return data.links.map((l) => `${l.label}: ${l.url}`).join("\n");
  const project = data.projects.find((p) => path === `${home}/projects/${p.name}`);
  if (project) return [project.description, project.tags.join(", "), project.url].join("\n");
  return dirs.get(path).map((name) => name + "/").join("  ");
}

const commands = new Map([
  ["ls", (arg) => {
    const path = resolve(arg ?? ".");
    print(dirs.has(path) ? list(path) : `ls: ${arg}: No such file or directory`);
  }],
  ["cd", (arg) => {
    const path = resolve(arg ?? "~");
    if (dirs.has(path)) cwd = path;
    else print(`cd: ${arg}: No such file or directory`);
  }],
  ["pwd", () => print(cwd)],
  ["whoami", () => print(`${data.user}\n${data.role}`)],
  ["help", () => print("Commands: ls, cd, pwd, whoami, help, clear")],
  ["clear", () => $("out").replaceChildren()]
]);

function run(line) {
  const echo = make("div");
  echo.append(make("span", prompt() + " ", "p"), line);
  $("out").append(echo);
  const [name, ...args] = line.trim().split(/\s+/);
  if (name) {
    const command = commands.get(name);
    if (!command) print(`bash: ${name}: command not allowed. Type help.`);
    else if (args.length > 1) print(`bash: ${name}: too many arguments`);
    else command(args[0]);
  }
  while ($("out").childElementCount > 120) $("out").firstElementChild.remove();
  $("prompt").textContent = prompt();
  $("screen").scrollTop = $("screen").scrollHeight;
}

const history = [];
let cursor = 0;
$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const line = $("cmd").value.slice(0, 80);
  if (line.trim()) history.push(line);
  cursor = history.length;
  $("cmd").value = "";
  run(line);
});
$("cmd").addEventListener("keydown", (e) => {
  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
  e.preventDefault();
  cursor = Math.max(0, Math.min(history.length, cursor + (e.key === "ArrowUp" ? -1 : 1)));
  $("cmd").value = history[cursor] ?? "";
});
for (const text of ["whoami", "pwd", "ls", "ls projects", "cd projects", "cd ..", "help", "clear"]) {
  const chip = make("button", text);
  chip.type = "button";
  chip.addEventListener("click", () => run(text));
  $("chips").append(chip);
}
$("prompt").textContent = prompt();
run("help");

const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let dots = [];
const mouse = { x: -999, y: -999 };
function size() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  dots = Array.from({ length: Math.min(90, Math.floor(innerWidth / 14)) }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35, s: 2 + Math.random() * 3 }));
}
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  dots.forEach((d, i) => {
    d.x = (d.x + d.vx + canvas.width) % canvas.width;
    d.y = (d.y + d.vy + canvas.height) % canvas.height;
    ctx.fillStyle = "rgba(90,180,255,.7)";
    ctx.fillRect(d.x, d.y, d.s, d.s);
    for (const o of [...dots.slice(i + 1), mouse]) {
      const dist = Math.hypot(d.x - o.x, d.y - o.y);
      if (dist < 120) {
        ctx.strokeStyle = `rgba(90,180,255,${(1 - dist / 120) * 0.3})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(o.x, o.y);
        ctx.stroke();
      }
    }
  });
  if (!still) requestAnimationFrame(draw);
}
addEventListener("resize", () => { size(); if (still) draw(); });
addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
size();
draw();
