/* Builds the single file GitHub Pages serves.
 *
 * src/index.html is a real page: it links styles.css and main.ts, so it can be
 * read on its own. The build swaps those two tags for the bundled CSS and the
 * bundled script, and writes the result to index.html at the root. Nothing else
 * about the page changes, and nothing is generated that is not in src/. */
import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const src = (...p) => path.join(root, "src", ...p);

const STYLE_TAG = '<link rel="stylesheet" href="styles.css">';
const SCRIPT_TAG = '<script type="module" src="main.ts"></script>';

/** Bundles every module reachable from main.ts into one classic script. */
async function bundleScript() {
  const out = await esbuild.build({
    entryPoints: [src("main.ts")],
    bundle: true,
    format: "iife",
    target: "es2019",
    charset: "utf8",
    legalComments: "none",
    loader: {".html": "text", ".svg": "text"},
    write: false,
  });
  return out.outputFiles[0].text;
}

/** Bundles styles.css and everything it imports. */
async function bundleStyles() {
  const out = await esbuild.build({
    entryPoints: [src("styles.css")],
    bundle: true,
    charset: "utf8",
    legalComments: "none",
    write: false,
  });
  return out.outputFiles[0].text;
}

/** Replaces a tag in the shell, and fails loudly if the shell no longer has it. */
function swap(html, tag, replacement) {
  if (!html.includes(tag)) throw new Error(`src/index.html no longer contains ${tag}`);
  return html.replace(tag, replacement);
}

const [script, css] = await Promise.all([bundleScript(), bundleStyles()]);
let html = fs.readFileSync(src("index.html"), "utf8");
html = swap(html, STYLE_TAG, `<style>\n${css.trim()}\n</style>`);
html = swap(html, SCRIPT_TAG, `<script>\n${script.trim()}\n</script>`);

const target = path.join(root, "index.html");
fs.writeFileSync(target, html);
console.log(`built index.html  ${(fs.statSync(target).size / 1024).toFixed(0)} KB`);
