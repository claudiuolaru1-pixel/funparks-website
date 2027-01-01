// patch_site_counts.js - run from the funparks-website folder.
//
//   node patch_site_counts.js          -> preview only, nothing is changed
//   node patch_site_counts.js --apply  -> make the changes
//
// Updates the old park counts shown on the live pages:
//   "64 parks" / "64+ Parks Worldwide" / {v:"64+",l:"Theme Parks"}  ->  82
//   "60+ parks" / "60+ theme parks" / "60+" "Parks Worldwide"       ->  80+

const fs = require("fs");
const path = require("path");

const apply = process.argv.includes("--apply");
const COUNT = "82";
const PLUS_COUNT = "80";

const files = [
  ["app", "about", "page.js"],
  ["app", "layout.js"],
  ["app", "promo", "page.js"],
  ["app", "parks", "page.js"],
  ["app", "blog", "[slug]", "page.js"],
  ["components", "DownloadSection.js"],
  ["components", "Features.js"],
  ["components", "Footer.js"],
  ["components", "Hero.js"],
  ["components", "ImageCard.js"],
  ["components", "ParksShowcase.js"],
  ["components", "Stats.js"],
].map((parts) => path.join(...parts));

// Each rule returns the new text for one matched piece.
const rules = [
  // "64 parks", "64+ Parks Worldwide", "64 theme parks", "64 PARKS"
  [/\b64(\+?)( theme)? (parks)\b/gi, (m, plus, theme, word) => COUNT + plus + (theme || "") + " " + word],
  // stat tiles: {v:'64',l:'Parks'}   {v:"64+",l:"Theme Parks"}
  [/(\{v:\s*)(['"])64(\+?)\2(,\s*l:\s*['"](?:Theme )?Parks['"])/g, (m, a, q, plus, tail) => a + q + COUNT + plus + q + tail],
  // "60+ parks", "60+ theme parks"
  [/\b60\+(?= (?:theme )?parks)/gi, () => PLUS_COUNT + "+"],
  // { v: "60+", l: "Parks Worldwide" }
  [/(v:\s*")60\+(",\s*l:\s*"Parks Worldwide")/g, (m, a, tail) => a + PLUS_COUNT + "+" + tail],
];

function fixLine(line) {
  let out = line;
  for (const [re, fn] of rules) out = out.replace(re, fn);
  return out;
}

let total = 0;
let skipped = 0;
const pending = [];

for (const file of files) {
  if (!fs.existsSync(file)) {
    console.log("(missing, skipped) " + file);
    skipped++;
    continue;
  }
  const text = fs.readFileSync(file, "utf8");
  if (text.includes("\uFFFD")) {
    console.log("(file is not clean UTF-8, skipped to be safe) " + file);
    skipped++;
    continue;
  }
  const lines = text.split("\n");
  let changed = 0;
  const newLines = lines.map((line, i) => {
    const after = fixLine(line);
    if (after !== line) {
      changed++;
      const show = (s) => {
        const t = s.trim();
        return t.length > 110 ? t.slice(0, 110) + "..." : t;
      };
      console.log(file + ":" + (i + 1));
      console.log("   was: " + show(line));
      console.log("   now: " + show(after));
    }
    return after;
  });
  if (changed > 0) {
    total += changed;
    pending.push([file, newLines.join("\n")]);
  }
}

console.log("");
console.log("Lines to change: " + total + " in " + pending.length + " files" + (skipped ? " (" + skipped + " skipped)" : ""));

if (!apply) {
  console.log("Preview only - nothing was changed. Run again with --apply to save.");
  process.exit(0);
}

for (const [file, content] of pending) fs.writeFileSync(file, content, "utf8");
console.log("Saved " + pending.length + " files.");
