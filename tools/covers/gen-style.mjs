// ทดลองปกบทความสไตล์ใหม่ (ไม่มีพรีเซนเตอร์) ด้วย Codex CLI
//   node tools/covers/gen-style.mjs <slug> <product> "<บรรทัด1>" "<บรรทัด2>" [style...]
//   style: flatlay | magazine | lifestyle   (ไม่ระบุ = ทำทั้ง 3)
// ผลลัพธ์ .covers-work/style/<slug>__<style>.png
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")).replace(/%20/g, " "), "../..");
const OUT = path.join(ROOT, ".covers-work/style");
fs.mkdirSync(OUT, { recursive: true });
const CODEX_EXE = process.env.CODEX_EXE || path.join(process.env.APPDATA || "", "npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe");
const [slug, product, l1, l2, ...styles] = process.argv.slice(2);

const STYLE = {
  flatlay: "STYLE: top-down flat-lay product photography on a soft single-colour paper background that matches the product's brand colour. The real product box sits in the centre-right, surrounded by its real natural ingredients arranged neatly in a pleasing composition (fresh, raw, photographed from directly above). Plenty of clean negative space on the left for the headline. No people. Minimal, premium, editorial — like a high-end food/beauty magazine still life.",
  magazine: "STYLE: bold magazine-cover typography design. A rich deep-coloured background (based on the product's brand colour) with soft studio light. One oversized macro photo of the key natural ingredient fills the right half, with the real product box standing in front of it at a slight angle. The headline is huge, tightly set, high-contrast (white and a bright accent colour), with a thin rule line and small 'HOPEFUL | RELIFE' label at the top-left like a magazine masthead. No people.",
  lifestyle: "STYLE: warm candid lifestyle photograph, shot like a real photo (not illustration): a Thai home kitchen or living-room table in morning light, with the real product box placed naturally beside everyday items (a cup of tea, reading glasses, a notebook). Shallow depth of field, cosy and believable. The headline sits in a clean semi-transparent white panel on the left third. No people's faces (hands at most).",
};
const todo = (styles.length ? styles : Object.keys(STYLE)).filter((s) => STYLE[s]);

const prompt = (s) => `Use your built-in image generation tool to create ONE finished blog cover image, landscape 16:9 (1664x936). ${STYLE[s]} The attached image is the REAL product packaging: include this exact product (same artwork, colours, logo and text — do not redesign or rename it) with its real proportions and a realistic shadow. Thai text to render exactly, spelled precisely, in a bold, wide, highly legible Thai typeface (never condensed or squeezed), large enough to read on a phone thumbnail, and NOTHING else written except what is printed on the real packaging (and the small masthead label if the style asks for it): headline line 1: '${l1}' ; headline line 2: '${l2}'. NO blister packs, NO loose capsules. Save the final image into the current working directory as ${slug}__${s}.png and print its path.`;

function run(s) {
  return new Promise((resolve) => {
    const img = path.join(OUT, `_${slug}-${product}.png`);
    fs.copyFileSync(path.join(ROOT, `.covers-work/box/${product}.png`), img);
    const log = fs.openSync(path.join(OUT, `_${slug}__${s}.log`), "w");
    const ch = spawn(CODEX_EXE, ["exec", "--skip-git-repo-check", "--sandbox", "workspace-write", prompt(s), "-i", img], { cwd: OUT, stdio: ["ignore", log, log] });
    const t = setTimeout(() => ch.kill(), 9 * 60 * 1000);
    ch.on("exit", () => { clearTimeout(t); const ok = fs.existsSync(path.join(OUT, `${slug}__${s}.png`)); console.log((ok ? "ok   " : "FAIL ") + s); resolve(ok); });
  });
}
await Promise.all(todo.map(run));
