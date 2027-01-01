// Usage (from the website folder):  node patch_park_count.js 82
// Changes "66 parks" / "66 PARKS" in app/agent/page.js to the new count.
const fs = require("fs");
const path = require("path");

const newCount = process.argv[2];
if (!/^\d+$/.test(newCount || "")) {
  console.log("Please give the new park count, e.g.:  node patch_park_count.js 82");
  process.exit(1);
}

const file = path.join("app", "agent", "page.js");
if (!fs.existsSync(file)) {
  console.log("Cannot find " + file + " - run this from the funparks-website folder.");
  process.exit(1);
}

const text = fs.readFileSync(file, "utf8");
const re = /\b66 (parks|PARKS)\b/g;
const found = text.match(re) || [];
if (found.length !== 2) {
  console.log("Expected exactly 2 matches but found " + found.length + ". Nothing was changed.");
  process.exit(1);
}

fs.writeFileSync(file, text.replace(re, (m, w) => newCount + " " + w), "utf8");
console.log("Done: 2 places in " + file + " now say " + newCount + " parks.");
