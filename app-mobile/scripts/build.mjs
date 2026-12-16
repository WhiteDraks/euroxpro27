// Release build for Vercel: copies public/ to dist/ and minifies the app's
// own JS and CSS with esbuild (one file at a time, no bundling, so file names,
// imports and the service worker's file list stay the same).
// Local work needs none of this: `node dev-server.js` serves public/ as is.
// Check a build locally with:  node scripts/build.mjs && PUBLIC_DIR=dist node dev-server.js
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { transform } from "esbuild";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "public");
const OUT = path.join(ROOT, "dist");

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true });

let before = 0, after = 0;
async function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) {
      await walk(f);
      continue;
    }
    const ext = path.extname(e.name);
    if (ext !== ".js" && ext !== ".css") continue;
    if (e.name.endsWith(".min.js") || path.relative(OUT, f) === path.join("vendor", "leaflet", "leaflet.js")) continue; // already minified
    const code = fs.readFileSync(f, "utf8");
    // ES modules get their names shortened; classic scripts (theme-init.js,
    // vendor files) keep their top-level names because other files use them.
    const module = /^\s*(import|export)\s/m.test(code);
    const r = await transform(code, {
      loader: ext.slice(1),
      minify: true,
      format: module ? "esm" : undefined,
      legalComments: "inline",
      charset: "utf8",
      sourcefile: path.relative(OUT, f),
    });
    fs.writeFileSync(f, r.code);
    before += code.length;
    after += r.code.length;
  }
}
await walk(OUT);
console.log(`minified JS/CSS: ${(before / 1024).toFixed(0)} KB -> ${(after / 1024).toFixed(0)} KB`);
