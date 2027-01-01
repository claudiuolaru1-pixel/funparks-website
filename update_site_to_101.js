// Funparks website: bring every park count to 101, sync park data from the app, update blog posts.
// Run from the website folder:  node update_site_to_101.js  [path-to-app-folder]
const fs = require("fs");
const path = require("path");

const NEW = "101";
const APP = process.argv[2] || "C:\\Dev\\funparks_ids_set_to_com_funparks_app";
const SITE = process.cwd();

function readText(p) { let t = fs.readFileSync(p, "utf8"); if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1); return t; }
function writeText(p, t) { fs.writeFileSync(p, t, "utf8"); }

if (!fs.existsSync(path.join(SITE, "package.json")) || !fs.existsSync(path.join(SITE, "public", "blog-posts.json"))) {
  console.error("Run this from the funparks-website folder (package.json and public\\blog-posts.json not found here)."); process.exit(1);
}

// 1) Park data from the app -> website (park pages are built from these two places)
const idxSrc = path.join(APP, "assets", "data", "parks", "parks_index.json");
const i18nSrc = path.join(APP, "assets", "i18n");
if (!fs.existsSync(idxSrc) || !fs.existsSync(i18nSrc)) { console.error("App folder not found or incomplete: " + APP); process.exit(1); }
const parks = JSON.parse(readText(idxSrc));
console.log("App parks_index.json has", parks.length, "parks");
if (parks.length !== 101) { console.error("Expected 101 parks in the app data, found " + parks.length + ". Stopping so nothing is half-updated."); process.exit(1); }
fs.mkdirSync(path.join(SITE, "public", "data", "i18n"), { recursive: true });
writeText(path.join(SITE, "public", "data", "parks_index.json"), JSON.stringify(parks, null, 2));
let copied = 0, missing = [];
for (const p of parks) {
  const f = p.id + ".json";
  const src = path.join(i18nSrc, f);
  if (!fs.existsSync(src)) { missing.push(p.id); continue; }
  writeText(path.join(SITE, "public", "data", "i18n", f), readText(src));
  copied++;
}
console.log("Park data synced. Translation files copied:", copied, missing.length ? "| no translation file for: " + missing.join(", ") : "");

// 2) Page and component text: 82 -> 101
const files = ["components/Hero.js", "components/Stats.js", "components/ParksShowcase.js", "components/Footer.js",
  "components/ImageCard.js", "app/about/page.js", "app/parks/page.js", "app/agent/page.js"];
let total = 0;
for (const f of files) {
  const p = path.join(SITE, f);
  if (!fs.existsSync(p)) { console.log("skipped (not found):", f); continue; }
  const c = readText(p);
  let n = 0;
  const u = c.replace(/\b82\b/g, () => { n++; return NEW; });
  if (n) { writeText(p, u); console.log("updated:", f, "(" + n + ")"); total += n; }
}
console.log("Page text replacements:", total);

// 3) Blog posts: "82 parks" -> "101 parks" everywhere except the Funparks 2.1 announcement (it stays as history)
const bp = path.join(SITE, "public", "blog-posts.json");
const posts = JSON.parse(readText(bp));
const KEEP = "funparks-2-1-now-82-parks-worldwide";
let bn = 0, touched = 0;
for (const post of posts) {
  if (post.slug === KEEP) continue;
  let changed = false;
  for (const k of ["title", "excerpt", "content"]) {
    if (typeof post[k] !== "string") continue;
    const u = post[k].replace(/\b82(\s+(?:theme\s+|water\s+)?parks?)\b/gi, (m, rest) => { bn++; changed = true; return NEW + rest; });
    post[k] = u;
  }
  if (changed) touched++;
}
writeText(bp, JSON.stringify(posts, null, 2));
console.log("Blog: replaced", bn, "mentions in", touched, "posts (2.1 announcement left as it was)");
console.log("\nDone. Next: git diff --stat, then git add . / git commit / git push.");
