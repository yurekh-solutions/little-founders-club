// Copies the built, self-contained static site into dist/ for hostings
// like Vercel. server.js only exists for local preview and must not be
// deployed: serverless platforms cannot run a long-lived http listener.
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const dist = path.join(root, "dist");

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);

for (const file of fs.readdirSync(root)) {
  if (
    /\.(?:html|css)$/.test(file) ||
    file === "app.js" ||
    file === "favicon.svg" ||
    file === "robots.txt" ||
    file === "sitemap.xml"
  )
    fs.copyFileSync(path.join(root, file), path.join(dist, file));
}
fs.cpSync(path.join(root, "assets"), path.join(dist, "assets"), {
  recursive: true,
});

const count = fs.readdirSync(dist).length;
console.log(`Packed ${count} entries into dist/ for static deployment.`);
