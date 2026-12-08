// Regenera el favicon (assets/img/trino.svg) y los PNG de la PWA a partir del dibujo de trino.js.
// Los PNG los saca Microsoft Edge (o Chrome) en modo headless: node tools/make_icons.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const box = { Musi: {} };
vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(ROOT, "trino.js"), "utf8"), box);
const T = box.Musi.trino;
const PURPLE = "#7048E8";
const standalone = s => s.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');

fs.writeFileSync(path.join(ROOT, "assets/img/trino.svg"), standalone(T("happy", "", { note: PURPLE, still: true })) + "\n");

const browsers = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium",
];
const bin = browsers.find(b => fs.existsSync(b));
if (!bin) { console.error("No encontré Edge ni Chrome para sacar los PNG."); process.exit(1); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "trino-"));
const bird = T("happy", "", { note: "#FFFFFF", still: true });
// pad: margen alrededor del dibujo (más grande en la maskable, que el sistema recorta en círculo)
for (const [name, size, pad] of [["icon-192.png", 192, .1], ["icon-512.png", 512, .1], ["icon-180.png", 180, .1], ["icon-maskable-512.png", 512, .2]]) {
  const html = path.join(tmp, "i.html");
  fs.writeFileSync(html, `<!doctype html><html><body style="margin:0;background:${PURPLE};width:${size}px;height:${size}px;overflow:hidden;color:#000">
    <div style="padding:${size * pad}px;width:${size}px;height:${size}px;box-sizing:border-box">${bird.replace("<svg ", '<svg width="100%" height="100%" ')}</div></body></html>`);
  const out = path.join(ROOT, "assets/icons", name);
  execFileSync(bin, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--window-size=${size},${size}`, `--screenshot=${out}`, "file:///" + html.replace(/\\/g, "/")], { stdio: "ignore" });
  console.log("listo:", name);
}
fs.rmSync(tmp, { recursive: true, force: true });
