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
  const source = path.join(root, file);
  const output = path.join(dist, file);
  if (file.endsWith(".html")) {
    // Match Vercel cleanUrls without changing the local preview links.
    const html = fs
      .readFileSync(source, "utf8")
      .replace(
        /\bhref="([a-z0-9-]+)\.html(?=["?#])/g,
        (_, slug) => `href="/${slug === "index" ? "" : slug}`,
      );
    fs.writeFileSync(output, html);
  } else if (
    file.endsWith(".css") ||
    file === "app.js" ||
    file === "favicon.svg" ||
    file === "robots.txt" ||
    file === "sitemap.xml"
  ) {
    fs.copyFileSync(source, output);
  }
}
fs.cpSync(path.join(root, "assets"), path.join(dist, "assets"), {
  recursive: true,
});

const count = fs.readdirSync(dist).length;
console.log(`Packed ${count} entries into dist/ for static deployment.`);
