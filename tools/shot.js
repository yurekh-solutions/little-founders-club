"use strict";
// Temporary full-page capture helper for visual review.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "verification");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function main() {
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--remote-debugging-port=0",
      `--user-data-dir=${path.join(os.tmpdir(), "lfc-shot-chrome")}`,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  let socket;
  try {
    const endpoint = await new Promise((resolve, reject) => {
      let out = "";
      const timer = setTimeout(() => reject(new Error("no endpoint")), 20000);
      chrome.stderr.on("data", (d) => {
        out += d;
        const m = out.match(/DevTools listening on (ws:\/\/\S+)/);
        if (m) {
          clearTimeout(timer);
          resolve(m[1]);
        }
      });
      chrome.once("error", reject);
    });
    socket = new WebSocket(endpoint);
    await new Promise((r) =>
      socket.addEventListener("open", r, { once: true }),
    );
    let id = 0;
    const pending = new Map();
    socket.addEventListener("message", (e) => {
      const m = JSON.parse(e.data);
      if (m.id && pending.has(m.id)) {
        const t = pending.get(m.id);
        pending.delete(m.id);
        m.error
          ? t.reject(new Error(JSON.stringify(m.error)))
          : t.resolve(m.result);
      }
    });
    const send = (method, params = {}, sessionId) =>
      new Promise((resolve, reject) => {
        const rid = ++id;
        pending.set(rid, { resolve, reject });
        socket.send(
          JSON.stringify({
            id: rid,
            method,
            params,
            ...(sessionId ? { sessionId } : {}),
          }),
        );
      });
    const { targetId } = await send("Target.createTarget", {
      url: "about:blank",
    });
    const { sessionId } = await send("Target.attachToTarget", {
      targetId,
      flatten: true,
    });
    const cmd = (m, p) => send(m, p, sessionId);
    await cmd("Page.enable");
    await cmd("Runtime.enable");
    const evalJs = async (expression) => {
      const r = await cmd("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (r.exceptionDetails)
        throw new Error(JSON.stringify(r.exceptionDetails));
      return r.result.value;
    };
    for (const [name, width, height] of [
      ["full-desktop", 1440, 900],
      ["full-tablet", 768, 1024],
      ["full-phone", 375, 812],
      ["full-320", 320, 640],
    ]) {
      await cmd("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: width < 600,
      });
      await cmd("Page.navigate", { url: "http://localhost:3000/index.html" });
      await delay(2200);
      const { data } = await cmd("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      fs.writeFileSync(
        path.join(OUT, `${name}.png`),
        Buffer.from(data, "base64"),
      );
      await evalJs(
        "document.documentElement.style.scrollBehavior='auto'; const t=document.querySelector('#questions'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY - 110)",
      );
      await delay(1200);
      const faq = await cmd("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: false,
      });
      fs.writeFileSync(
        path.join(OUT, `faq-${name}.png`),
        Buffer.from(faq.data, "base64"),
      );
      console.log("captured", name);
    }
    await cmd("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cmd("Page.navigate", { url: "http://localhost:3000/index.html" });
    await delay(2200);
    await evalJs("document.documentElement.style.scrollBehavior='auto'");
    const selectors = [
      "hero",
      ".discovery-home",
      "#finder",
      "#academy-home",
      "#how-it-works",
      "#kits",
      "#our-story",
      ".inside-section",
      ".parents-section",
      "#parent-guide",
      "#blogs",
      "#testimonials",
      "#join",
    ];
    for (const [i, sel] of selectors.entries()) {
      await evalJs(
        `window.scrollTo(0, (${JSON.stringify(sel)} === 'hero' ? 0 : document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect().top + scrollY - 95)); true`,
      );
      await delay(900);
      const shot = await cmd("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: false,
      });
      fs.writeFileSync(
        path.join(
          OUT,
          `sec-${String(i).padStart(2, "0")}-${sel.replace(/[^a-z-]/gi, "")}.png`,
        ),
        Buffer.from(shot.data, "base64"),
      );
    }
    console.log("captured sections");
    await cmd("Page.navigate", {
      url: "http://localhost:3000/how-it-works.html",
    });
    await delay(1800);
    const hw = await cmd("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: true,
    });
    fs.writeFileSync(
      path.join(OUT, "full-how-it-works.png"),
      Buffer.from(hw.data, "base64"),
    );
    console.log("captured how-it-works");
    await send("Browser.close");
  } finally {
    socket?.close();
    if (chrome.exitCode === null) chrome.kill();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
