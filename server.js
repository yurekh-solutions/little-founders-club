"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const ROOT = __dirname;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};
const PUBLIC_FILES = new Set([
  "/index.html",
  "/kits.html",
  "/about.html",
  "/how-it-works.html",
  "/contact.html",
  "/cart.html",
  "/request-kit.html",
  "/bookmark.html",
  "/bracelet.html",
  "/blogs.html",
  "/parent-guide.html",
  "/testimonials.html",
  "/first-business.html",
  "/cost-price-profit.html",
  "/first-sales-pitch.html",
  "/products.html",
  "/books.html",
  "/mini-market-planner.html",
  "/idea-to-shop-toolkit.html",
  "/my-first-little-business.html",
  "/money-made-simple.html",
  "/academy.html",
  "/little-makers-lab.html",
  "/money-and-mini-markets.html",
  "/ideas-to-shop-studio.html",
  "/affiliates.html",
  "/terms.html",
  "/privacy.html",
  "/shipping-returns.html",
  "/affiliate-disclosure.html",
  "/accessibility.html",
  "/robots.txt",
  "/sitemap.xml",
  "/glass.css",
  "/styles.css",
  "/app.js",
  "/favicon.svg",
]);
function createAppServer() {
  return http.createServer((request, response) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    if (!["GET", "HEAD"].includes(request.method)) {
      response.writeHead(405, { Allow: "GET, HEAD" });
      return response.end("Method not allowed");
    }
    let pathname;
    try {
      pathname = decodeURIComponent(
        new URL(request.url, "http://localhost").pathname,
      );
    } catch {
      response.writeHead(400);
      return response.end("Bad request");
    }
    if (pathname === "/") pathname = "/index.html";
    else if (PUBLIC_FILES.has(pathname.replace(/\/$/, "") + ".html")) {
      const page = pathname.replace(/\/$/, "") + ".html";
      response.writeHead(302, { Location: page });
      return response.end();
    }
    if (
      !PUBLIC_FILES.has(pathname) &&
      !/^\/assets\/[a-z0-9-]+\.webp$/.test(pathname)
    ) {
      response.writeHead(404);
      return response.end("Not found");
    }
    const filename = path.join(ROOT, pathname.slice(1));
    fs.readFile(filename, (error, data) => {
      if (error) {
        response.writeHead(404);
        return response.end("Not found");
      }
      response.writeHead(200, {
        "Content-Type": TYPES[path.extname(filename)],
        "Content-Length": data.length,
        "Cache-Control": "no-cache",
      });
      response.end(request.method === "HEAD" ? undefined : data);
    });
  });
}
if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const server = createAppServer();
  server.on("error", (error) => {
    console.error(`Unable to start preview: ${error.message}`);
    process.exitCode = 1;
  });
  server.listen(port, "127.0.0.1", () =>
    console.log(`Little Founders Club: http://localhost:${port}`),
  );
}
module.exports = { createAppServer };
