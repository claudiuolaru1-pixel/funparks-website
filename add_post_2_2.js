// Adds the "Funparks 2.2" announcement post at the top of public/blog-posts.json
// Run from the website folder:  node add_post_2_2.js
const fs = require("fs");
const path = require("path");
const file = path.join(process.cwd(), "public", "blog-posts.json");
if (!fs.existsSync(file)) { console.error("Run this from the funparks-website folder."); process.exit(1); }
let t = fs.readFileSync(file, "utf8"); if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1);
const posts = JSON.parse(t);
const slug = "funparks-2-2-now-101-parks-worldwide";
if (posts.some(p => p.slug === slug)) { console.log("Post already exists, nothing to do."); process.exit(0); }

const content = [
"Funparks 2.2 is rolling out now, and the guide has grown to **101 theme parks and water parks** around the world. Here is what is new in this update.",
"",
"## 19 new parks",
"",
"This update brings a big new batch across Europe, North America and, for the first time, Africa:",
"",
"- **USA:** Busch Gardens Tampa Bay, Busch Gardens Williamsburg, Carowinds, Silver Dollar City, Kings Dominion, Dorney Park, Worlds of Fun and Valleyfair",
"- **Europe:** Plopsaland, Bellewaerde, Bobbejaanland, Nigloland, Walibi Rhône-Alpes, Cinecittà World, Fårup Sommerland and Djurs Sommerland",
"- **Asia and the Americas:** Caribbean Bay and Six Flags México",
"- **Africa:** **uShaka Marine World** in Durban, South Africa, with its Wet 'n Wild water park, sea-animal shows and waterfront restaurants",
"",
"Every park comes with its full ride lineup, restaurants and hotels, and live wait times where the park shares them. Everything is available in all ten languages of the app.",
"",
"## Seasonal closures, clearly marked",
"",
"Many parks are closed for the winter, and some rides or whole areas are closed for maintenance or rebuilds. Those are flagged right in the app, and rides that open next season show their opening time, so you know what to expect before you plan a trip. Always check the park's official ride status on the day of your visit.",
"",
"## Smarter planning",
"",
"The AI park assistant now knows all 101 parks, so you can ask it about rides, height limits, food or the best order to see a park.",
"",
"## Get the update",
"",
"Funparks 2.2 is available on Google Play and the App Store. If you already have the app, update it from your store. If you are new, download it free at **funparks.app**."
].join("\n");

posts.unshift({
  slug,
  title: "Funparks 2.2 Is Here: 101 Parks Worldwide",
  excerpt: "Funparks 2.2 grows the guide to 101 theme parks around the world, with 19 new parks across Europe, the USA and our first park in Africa, uShaka Marine World in Durban.",
  category: "Park Guide",
  emoji: "🎢",
  date: "2027-01-01",
  readTime: "2 min",
  content
});
fs.writeFileSync(file, JSON.stringify(posts, null, 2), "utf8");
console.log("Added post:", slug, "| total posts now", posts.length);
