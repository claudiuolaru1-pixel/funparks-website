// blog_update.js - run from the funparks-website folder.
//
//   node blog_update.js            -> report only, nothing is changed
//   node blog_update.js --fix      -> update old park counts (66 parks -> 82 parks, etc.)
//   node blog_update.js --post     -> add the Funparks 2.1 announcement post at the top
//   node blog_update.js --fix --post  -> both
//
// Edits the file as plain text, so every other character stays exactly as it is.

const fs = require("fs");
const path = require("path");

const file = path.join("public", "blog-posts.json");
if (!fs.existsSync(file)) {
  console.log("Cannot find " + file + " - run this from the funparks-website folder.");
  process.exit(1);
}

const args = process.argv.slice(2);
const doFix = args.includes("--fix");
const doPost = args.includes("--post");

let text = fs.readFileSync(file, "utf8");
const nl = text.includes("\r\n") ? "\r\n" : "\n";

function parse(t) {
  return JSON.parse(t.replace(/^﻿/, ""));
}

let data;
try {
  data = parse(text);
} catch (e) {
  console.log("The blog file is not valid JSON, so nothing was changed: " + e.message);
  process.exit(1);
}

// 1. Are there garbled characters stored in the file itself?
const garbled = (text.match(/â€|Ã[ -¿]|ðŸ|�/g) || []).length;
console.log("Posts in file: " + data.length);
console.log("Garbled characters stored in the file: " + garbled +
  (garbled === 0 ? " (good - any odd symbols you saw were only the PowerShell display)" : " (the file itself has damaged text - tell Claude)"));

// 2. Old park counts such as "66 parks", "65+ other parks", "63 other amazing parks"
const re = /\b(\d{2,3})(\+?)((?:\s+(?:other|amazing|different|theme))*)\s+(parks)\b/gi;
function fixOne(m, num, plus, mid, word) {
  const n = parseInt(num, 10);
  if (n < 60 || n > 81) return m; // only touch old app counts (63-66), not phrases like "50+ parks"
  const other = /other/i.test(mid);
  const target = plus ? "80" : String(other ? 81 : 82);
  return target + plus + mid + " " + word;
}

console.log("");
console.log("Old park counts found:");
let found = 0;
for (const p of data) {
  for (const field of ["title", "excerpt", "content"]) {
    const s = p[field] || "";
    s.replace(re, (m, num, plus, mid, word, offset) => {
      const after = fixOne(m, num, plus, mid, word);
      if (after !== m) {
        found++;
        console.log("  " + p.slug + " [" + field + "]:  \"" + m + "\"  ->  \"" + after + "\"");
      }
      return m;
    });
  }
}
if (found === 0) console.log("  none");

if (!doFix && !doPost) {
  console.log("");
  console.log("Nothing was changed. Add --fix and/or --post to apply.");
  process.exit(0);
}

if (doFix) {
  let n = 0;
  text = text.replace(re, (m, num, plus, mid, word) => {
    const after = fixOne(m, num, plus, mid, word);
    if (after !== m) n++;
    return after;
  });
  console.log("");
  console.log("Park counts updated: " + n);
}

if (doPost) {
  const post = {
    slug: "funparks-2-1-now-82-parks-worldwide",
    title: "Funparks 2.1 Is Here: 82 Parks Worldwide",
    excerpt:
      "Funparks 2.1 brings the guide to 82 theme parks around the world, with new parks like Kings Island and SeaWorld Orlando, plus clear markings for closed rides and parks.",
    category: "Park Guide",
    emoji: "🎢",
    date: "2026-11-25",
    readTime: "2 min",
    content: [
      "Funparks 2.1 is rolling out now, and the guide covers **82 theme parks and water parks** around the world. Here is what is new in this update.",
      "## New parks",
      "We have added a big batch of parks across Europe, North America and Asia, including **Kings Island**, **SeaWorld Orlando**, **Knott's Berry Farm**, **Hersheypark**, **Dollywood**, **Chessington World of Adventures**, **Futuroscope**, **Parque de Atracciones de Madrid**, **Paultons Park**, **Hansa-Park**, **Chimelong Paradise** and **Genting SkyWorlds**. Every park comes with its full ride lineup, restaurants and hotels, and live wait times where the park shares them. Everything is available in all ten languages of the app.",
      "## Closed rides are clearly marked",
      "Rides and parks that are closed, whether for maintenance, for the season or while they wait for a reopening date, are flagged right in the app. You know before you queue, or before you plan a trip around them. We keep following the parks' announcements and update the markings as rides reopen, but it is always worth checking the park's official ride status on the day of your visit.",
      "## Fresh details",
      "Park information, hotels, restaurants and photos have been refreshed too, so you are planning with up-to-date details.",
      "## More parks are coming",
      "We keep adding new parks to the guide, so keep an eye on the app for the next ones.",
      "## Get the update",
      "Funparks 2.1 is available on Google Play and the App Store. If you already have the app, update it from your store. If you are new, download it free at **funparks.app**.",
    ].join("\n\n"),
  };

  if (data.some((p) => p.slug === post.slug)) {
    console.log("");
    console.log("The announcement post is already in the file - skipped.");
  } else {
    const block = JSON.stringify(post, null, 2)
      .split("\n")
      .map((l) => "  " + l)
      .join(nl);
    const open = text.indexOf("[");
    const after = text.indexOf(nl, open) + nl.length;
    text = text.slice(0, after) + block + "," + nl + text.slice(after);
    console.log("");
    console.log("Announcement post added at the top: " + post.slug);
  }
}

// Check the result is still valid before saving anything
let check;
try {
  check = parse(text);
} catch (e) {
  console.log("Something went wrong, the result was not valid JSON. Nothing was saved: " + e.message);
  process.exit(1);
}

fs.writeFileSync(file, text, "utf8");
console.log("");
console.log("Saved " + file + " (" + check.length + " posts).");
