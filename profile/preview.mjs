import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";

const root = new URL("../", import.meta.url);
let readme = await readFile(new URL("README.md", root), "utf8");
readme = readme.replace(/<source[^>]*>/g, "").replace(/<\/?picture>/g, "");

const files = new Map();
for (const [, name] of readme.matchAll(/src="profile\/cards\/([\w-]+)-light\.svg"/g)) {
  for (const mode of ["light", "dark"]) {
    const svg = await readFile(new URL(`profile/cards/${name}-${mode}.svg`, root));
    files.set(`${name}-${mode}`, `data:image/svg+xml;base64,${svg.toString("base64")}`);
  }
}

if (process.env.SITE_URL) {
  const { siteUrl } = JSON.parse(await readFile(new URL("profile/config.json", root), "utf8"));
  readme = readme.replaceAll(`href="${siteUrl}"`, `target="_blank" href="${process.env.SITE_URL}"`);
}

const column = (mode) => `<section class="${mode}"><h2>${mode === "light" ? "Light" : "Dark"}</h2>${readme.replace(/profile\/cards\/([\w-]+)-light\.svg/g, (_, name) => files.get(`${name}-${mode}`))}</section>`;
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Profile README preview</title><meta name="claude:search" content="Preview of an animated GitHub profile README made of square tile cards, shown in light and dark themes."><style>body{margin:0;background:#888;font-family:system-ui,sans-serif}section{padding:24px 12px}.light{background:#fff;color:#1f2328}.dark{background:#0d1117;color:#f0f6fc}section>*{max-width:846px;margin-left:auto;margin-right:auto}p{line-height:1.5}</style></head><body>${column("light")}${column("dark")}</body></html>`;
await writeFile(new URL("profile/preview.html", root), html);

if (!process.argv.includes("--no-serve")) {
  createServer((_, res) => res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html)).listen(4173, () => console.log("Preview: http://localhost:4173"));
}
