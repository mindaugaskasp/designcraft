#!/bin/sh
# Concatenates src/ into the single-file index.html that GitHub Pages serves.
# The order matters: head.html opens the document and defines the block types,
# the data files push onto CHALLENGES, and engine.js reads all of it on load.
set -e
cd "$(dirname "$0")"
cat src/head.html \
    src/data.js \
    src/stage3.js \
    src/scale.js \
    src/prep.js \
    src/picks.js \
    src/tracks-mid-senior.js \
    src/engine.js > index.html
node -e '
const fs=require("fs");
const h=fs.readFileSync("index.html","utf8");
const i=h.indexOf("var TYPES={"),j=h.lastIndexOf("})();");
if(i<0||j<0)throw new Error("markers not found");
new Function(h.slice(i,j));
console.log("syntax ok  "+(fs.statSync("index.html").size/1024).toFixed(0)+" KB");
'
