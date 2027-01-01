// Regroups the blog agent from 7 days into 3 publishing days (Monday, Wednesday, Friday).
// Safe: it checks everything first and only writes files if every check passes.
const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();
const PAGE = path.join(ROOT, "app", "agent", "page.js");
const NEWTOPIC = path.join(ROOT, "app", "api", "newtopic", "route.js");
const TOPICS = path.join(ROOT, "public", "topics.json");
const NEWTOPIC_SRC = path.join(__dirname, "newtopic_route.new.js");
const BACKUP = path.join(ROOT, "topics_backup_7days.json");

function fail(msg) { console.error("\nSTOPPED - nothing was changed.\n" + msg + "\n"); process.exit(1); }

function readText(file) {
  const buf = fs.readFileSync(file);
  let bom = false, s = buf.toString("utf8");
  if (s.charCodeAt(0) === 0xfeff) { bom = true; s = s.slice(1); }
  const crlf = s.includes("\r\n");
  return { text: s.replace(/\r\n/g, "\n"), bom, crlf };
}
function writeText(file, text, meta) {
  let out = meta.crlf ? text.replace(/\n/g, "\r\n") : text;
  if (meta.bom) out = "\ufeff" + out;
  fs.writeFileSync(file, out, "utf8");
}
function replaceOnce(text, oldStr, newStr, label) {
  const first = text.indexOf(oldStr);
  if (first === -1) fail("Could not find this part of agent/page.js: " + label);
  if (text.indexOf(oldStr, first + 1) !== -1) fail("This part appears more than once in agent/page.js: " + label);
  return text.slice(0, first) + newStr + text.slice(first + oldStr.length);
}
function replaceBetween(text, startMarker, endMarker, newStr, label) {
  const a = text.indexOf(startMarker);
  if (a === -1) fail("Could not find the start of: " + label);
  const b = text.indexOf(endMarker, a);
  if (b === -1) fail("Could not find the end of: " + label);
  return text.slice(0, a) + newStr + text.slice(b);
}

for (const f of [PAGE, NEWTOPIC, TOPICS, NEWTOPIC_SRC]) {
  if (!fs.existsSync(f)) fail("File not found: " + f + "\nRun this from the funparks-website folder, with newtopic_route.new.js next to this script.");
}

// ---------- 1. topics.json: 7 days -> 3 days ----------
const topicsMeta = readText(TOPICS);
let topics;
try { topics = JSON.parse(topicsMeta.text); } catch (e) { fail("public/topics.json is not valid JSON: " + e.message); }
const DAYS7 = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
for (const d of DAYS7) {
  if (!topics[d] || !Array.isArray(topics[d].topics)) {
    fail("public/topics.json does not have the expected 7-day layout (missing or empty: " + d + ").\nIf you already ran this script, it has been done.");
  }
}
const tag = (day, focus) => topics[day].topics.map((t) => ({ ...t, focus }));
const newTopics = {
  Monday: { ...topics.Monday, continent: "Europe", topics: tag("Monday", "Europe") },
  Wednesday: {
    ...topics.Wednesday,
    day: "Wednesday",
    continent: "Worldwide: USA, Asia, Americas, Middle East, Africa & Oceania",
    emoji: "\u{1F30D}",
    topics: [
      ...tag("Wednesday", "USA"),
      ...tag("Tuesday", "Asia"),
      ...tag("Saturday", "Americas, Middle East & Africa"),
      ...tag("Sunday", "Oceania & Global News"),
    ],
  },
  Friday: {
    ...topics.Friday,
    day: "Friday",
    continent: "Tips, Guides & Weekend Inspiration",
    topics: [...tag("Thursday", "Tips & Guides"), ...tag("Friday", "Weekend Inspiration")],
  },
};
const before = DAYS7.reduce((n, d) => n + topics[d].topics.length, 0);
const after = newTopics.Monday.topics.length + newTopics.Wednesday.topics.length + newTopics.Friday.topics.length;
if (before !== after) fail("Topic count changed (" + before + " -> " + after + "). Something is wrong.");

// ---------- 2. agent/page.js ----------
const pageMeta = readText(PAGE);
let p = pageMeta.text;

p = replaceBetween(
  p,
  "const WEEKLY_SCHEDULE = [",
  "const AFFILIATE = {",
  "const DAYS = ['Monday','Wednesday','Friday'];\n" +
    "// Labels only. The topics themselves come from public/topics.json.\n" +
    "const WEEKLY_SCHEDULE = [\n" +
    "  {day:'Monday', continent:'Europe', color:'#06b6d4', emoji:'\\u{1F1EA}\\u{1F1FA}'},\n" +
    "  {day:'Wednesday', continent:'Worldwide: USA, Asia, Americas, Middle East, Africa & Oceania', color:'#FF6B2B', emoji:'\\u{1F30D}'},\n" +
    "  {day:'Friday', continent:'Tips, Guides & Weekend Inspiration', color:'#f43f5e', emoji:'\\u2708\\uFE0F'},\n" +
    "];\n\n",
  "weekly schedule list"
);

p = replaceOnce(
  p,
  "const dayIndex = TODAY_DAY === 0 ? 6 : TODAY_DAY - 1; // Map to our 0=Mon schedule",
  "// Publishing days: Monday (0), Wednesday (1), Friday (2). Other days point to the next publishing day.\n" +
    "const dayIndex = {0:0,1:0,2:1,3:1,4:2,5:2,6:0}[TODAY_DAY];\n" +
    "const isPublishDay = [1,3,5].includes(TODAY_DAY);",
  "dayIndex"
);

p = replaceOnce(
  p,
  "        const days = [\"Monday\",\"Tuesday\",\"Wednesday\",\"Thursday\",\"Friday\",\"Saturday\",\"Sunday\"];\n        setSchedule(days.map(d => data.topics[d]));",
  "        setSchedule(DAYS.map(d => data.topics[d]));",
  "loadTopics"
);

p = replaceBetween(
  p,
  "  const replaceUsedTopic = async",
  "  const slugify = t =>",
  "  const replaceUsedTopic = async (dayName, topicIndex, usedCategory, usedTone, usedFocus) => {\n" +
    "    try {\n" +
    "      const dayData = schedule ? schedule[DAYS.indexOf(dayName)] : null;\n" +
    "      const continent = dayData ? dayData.continent : \"\";\n" +
    "      // Avoid repeating any title that is already used or waiting on any day\n" +
    "      const existingTitles = schedule ? schedule.filter(Boolean).flatMap(d => d.topics.map(t => t.title)) : [];\n\n" +
    "      const genRes = await fetch(\"/api/newtopic\", {\n" +
    "        method: \"POST\",\n" +
    "        headers: {\"Content-Type\":\"application/json\"},\n" +
    "        body: JSON.stringify({ category: usedCategory, tone: usedTone, day: dayName, continent, focus: usedFocus || continent, existingTitles })\n" +
    "      });\n" +
    "      const genData = await genRes.json();\n" +
    "      if (!genData.topic) return;\n\n" +
    "      const updateRes = await fetch(\"/api/topics\", {\n" +
    "        method: \"POST\",\n" +
    "        headers: {\"Content-Type\":\"application/json\"},\n" +
    "        body: JSON.stringify({ day: dayName, topicIndex, newTopic: genData.topic })\n" +
    "      });\n" +
    "      const updateData = await updateRes.json();\n" +
    "      if (updateData.topics) {\n" +
    "        setSchedule(DAYS.map(d => updateData.topics[d]));\n" +
    "      }\n" +
    "    } catch(e) { console.error(\"Failed to replace topic:\", e); }\n" +
    "  };\n\n",
  "replaceUsedTopic"
);

p = replaceOnce(
  p,
  "        const days=[\"Monday\",\"Tuesday\",\"Wednesday\",\"Thursday\",\"Friday\",\"Saturday\",\"Sunday\"];\n        const dayName=days[selectedDay];\n        const dayTopics=schedule?schedule[selectedDay]:null;\n        if(dayTopics){\n          const topicIdx=dayTopics.topics.findIndex(t=>t.title===topic);\n          if(topicIdx>=0) replaceUsedTopic(dayName, topicIdx, category, tone);\n        }",
  "        const dayName=DAYS[selectedDay];\n        const dayTopics=schedule?schedule[selectedDay]:null;\n        if(dayTopics){\n          const topicIdx=dayTopics.topics.findIndex(t=>t.title===topic);\n          if(topicIdx>=0){\n            const used=dayTopics.topics[topicIdx];\n            replaceUsedTopic(dayName, topicIdx, used.category, used.tone, used.focus);\n          }\n        }",
  "publishToSite topic replacement"
);

p = replaceOnce(p, "Each day targets a different continent. Click any topic to pre-fill and generate.", "Three publishing days a week, each with its own theme. Click any topic to pre-fill and generate.", "schedule subtitle");
p = replaceOnce(p, ">TODAY</span>}", ">{isPublishDay ? 'TODAY' : 'NEXT'}</span>}", "TODAY badge");
p = replaceOnce(p, ">6 ready-to-use topic ideas</p>", ">{currentSchedule.topics.length} ready-to-use topic ideas</p>", "topic count label");
p = replaceOnce(
  p,
  "color:currentSchedule.color}}>{t.category}</span>",
  "color:currentSchedule.color}}>{t.category}</span>\n                        {t.focus && <span style={{fontSize:'11px',fontWeight:'600',color:'#6b7280',padding:'2px 8px',borderRadius:'999px',background:'#f3f4f6'}}>{t.focus}</span>}",
  "category badge"
);
// Wording-only changes: done wherever they are found. If one is not found, it is skipped with a note.
const skipped = [];
function softReplace(re, newStr, label) {
  if (re.test(p)) { p = p.replace(re, newStr); } else { skipped.push(label); }
}
softReplace(/\b64 parks\b/g, "66 parks", "\"64 parks\" wording");
softReplace(/\b64 PARKS\b/g, "66 PARKS", "\"64 PARKS\" header badge");
softReplace(/free on Android(?! and iOS)/gi, "free on iOS and Android", "\"free on Android\" wording");

// ---------- all checks passed: write ----------
fs.copyFileSync(TOPICS, BACKUP);
fs.writeFileSync(TOPICS, JSON.stringify(newTopics, null, 2), "utf8");
writeText(PAGE, p, pageMeta);
const nt = readText(NEWTOPIC_SRC);
fs.writeFileSync(NEWTOPIC, nt.text, "utf8");

console.log("\nDone.");
console.log(" - public/topics.json regrouped: Monday " + newTopics.Monday.topics.length + ", Wednesday " + newTopics.Wednesday.topics.length + ", Friday " + newTopics.Friday.topics.length + " topics (" + after + " in total, none lost).");
console.log(" - app/agent/page.js updated (3 days, theme tags, 66 parks, iOS and Android).");
console.log(" - app/api/newtopic/route.js updated (replacement stays in the topic's own theme).");
console.log(" - Backup of the old topics: topics_backup_7days.json");
if (skipped.length) {
  console.log("\nNote: these small wording changes were not found in your page, so they were skipped:");
  skipped.forEach((x) => console.log("   * " + x));
  console.log("   (Nothing is broken. Tell Claude if you want them fixed by hand.)");
}
