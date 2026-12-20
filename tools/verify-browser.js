"use strict";
// Dependency-independent browser checks for the local preview, using installed Chrome.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");
const { DISCOVERY_CATALOG, PROGRAM_CATALOG } = require("../app");
const ROOT = path.join(__dirname, "..");
const ORIGIN = "http://localhost:3000";
const CHROME =
  process.env.CHROME_PATH ||
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const OUTPUT = path.join(ROOT, "verification");
const PAGES = [
  "index",
  "kits",
  "about",
  "how-it-works",
  "contact",
  "cart",
  "request-kit",
  "bookmark",
  "bracelet",
  "blogs",
  "parent-guide",
  "testimonials",
  "first-business",
  "cost-price-profit",
  "first-sales-pitch",
  "products",
  "books",
  "academy",
  "affiliates",
  ...DISCOVERY_CATALOG.filter((i) => i.status === "Planned concept").map(
    (i) => i.id,
  ),
  ...PROGRAM_CATALOG.map((i) => i.id),
  "terms",
  "privacy",
  "shipping-returns",
  "affiliate-disclosure",
  "accessibility",
];
const VIEWS = [
  [1440, 900],
  [2560, 1080],
  [768, 1024],
  [320, 640],
  [375, 812],
  [844, 390],
];
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function main() {
  fs.mkdirSync(OUTPUT, { recursive: true });
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=0",
      `--user-data-dir=${path.join(os.tmpdir(), "lfc-verify-chrome")}`,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  let socket;
  try {
    const endpoint = await new Promise((resolve, reject) => {
      let output = "";
      const timer = setTimeout(
        () => reject(new Error("Chrome debugging endpoint unavailable")),
        20000,
      );
      chrome.once("error", reject);
      chrome.stderr.on("data", (data) => {
        output += data.toString();
        const match = output.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      });
    });
    socket = new WebSocket(endpoint);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", reject, { once: true });
    });
    let nextId = 0;
    const pending = new Map();
    const errors = [],
      failures = [],
      warnings = [];
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const task = pending.get(message.id);
        if (task) {
          pending.delete(message.id);
          clearTimeout(task.timer);
          message.error
            ? task.reject(new Error(JSON.stringify(message.error)))
            : task.resolve(message.result);
        }
      }
      if (message.method === "Runtime.exceptionThrown")
        errors.push(message.params.exceptionDetails);
      if (
        message.method === "Log.entryAdded" &&
        ["error", "warning"].includes(message.params.entry.level)
      )
        warnings.push(message.params.entry);
      if (
        message.method === "Network.loadingFailed" &&
        !message.params.canceled
      )
        failures.push(message.params);
    });
    const send = (method, params = {}, sessionId) =>
      new Promise((resolve, reject) => {
        const id = ++nextId;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`Timed out: ${method}`));
        }, 20000);
        pending.set(id, { resolve, reject, timer });
        socket.send(
          JSON.stringify({
            id,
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
    const command = (method, params) => send(method, params, sessionId);
    for (const domain of ["Page", "Runtime", "Network", "Log"])
      await command(`${domain}.enable`);
    const evaluate = async (expression) => {
      const result = await command("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (result.exceptionDetails)
        throw new Error(JSON.stringify(result.exceptionDetails));
      return result.result.value;
    };
    const navigate = async (page) => {
      await command("Page.navigate", { url: `${ORIGIN}/${page}` });
      let ready = false;
      for (let i = 0; i < 100; i++) {
        ready = await evaluate(
          `location.href === ${JSON.stringify(`${ORIGIN}/${page}`)} && document.readyState !== 'loading' && !!document.querySelector('main')`,
        );
        if (ready) break;
        await delay(50);
      }
      assert.ok(ready, `Page ready: ${page}`);
      await evaluate(
        "Promise.race([document.fonts.ready, new Promise(r=>setTimeout(r,1500))]).then(()=>true)",
      );
      await delay(100);
    };
    const viewport = async (width, height) => {
      await command("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: width < 600,
      });
    };
    const screenshot = async (name) => {
      const image = await command("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: false,
      });
      fs.writeFileSync(
        path.join(OUTPUT, `${name}.png`),
        Buffer.from(image.data, "base64"),
      );
    };
    await viewport(1440, 900);
    await navigate("index.html");
    const routes = await evaluate(
      `Promise.all(${JSON.stringify(PAGES)}.map(async p=>{const r=await fetch('${ORIGIN}/'+p+'.html');return {page:p,status:r.status}}))`,
    );
    assert.equal(routes.length, 31);
    routes.forEach((r) => assert.equal(r.status, 200, r.page));
    const matrix = [];
    for (const [width, height] of VIEWS) {
      await viewport(width, height);
      for (const slug of PAGES) {
        await navigate(`${slug}.html`);
        const layout = await evaluate(
          `(() => { const w=innerWidth; return {width:w,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth-w,h1:document.querySelectorAll('h1').length,menuDisplay:getComputedStyle(document.querySelector('#main-nav')).display}; })()`,
        );
        matrix.push({ page: slug, width, height, ...layout });
        assert.equal(layout.h1, 1, slug);
        assert.ok(
          layout.overflow <= 1,
          `${slug} overflows ${layout.overflow}px at ${width}x${height}`,
        );
      }
      console.log(`Verified 31 pages at ${width}x${height}`);
    }
    await viewport(1440, 900);
    await navigate("index.html");
    assert.equal(
      await evaluate(
        "document.querySelector('link[rel=preload]').getAttribute('as')",
      ),
      "image",
    );
    await screenshot("desktop-home");
    await navigate("products.html");
    await screenshot("desktop-collections");
    await navigate("request-kit.html");
    await screenshot("request-desktop");
    const interactions = [];
    for (const [width, height] of [
      [320, 640],
      [844, 390],
    ]) {
      await viewport(width, height);
      await navigate("products.html");
      await evaluate("document.querySelector('.menu-toggle').click()");
      const menu = await evaluate(
        "(() => {const n=document.querySelector('#main-nav'),r=n.getBoundingClientRect();return {expanded:document.querySelector('.menu-toggle').getAttribute('aria-expanded'),top:r.top,bottom:r.bottom,height:r.height,scroll:n.scrollHeight,overflow:getComputedStyle(n).overflowY}})()",
      );
      assert.equal(menu.expanded, "true");
      assert.ok(menu.bottom <= height + 1, `Menu outside ${height}px screen`);
      await command("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Escape",
        code: "Escape",
        windowsVirtualKeyCode: 27,
      });
      await command("Input.dispatchKeyEvent", {
        type: "keyUp",
        key: "Escape",
        code: "Escape",
        windowsVirtualKeyCode: 27,
      });
      assert.equal(
        await evaluate(
          "document.querySelector('.menu-toggle').getAttribute('aria-expanded')",
        ),
        "false",
      );
      await evaluate(
        "document.querySelector('[data-add=bookmark]').click();document.querySelector('#open-bag').click()",
      );
      const dialog = await evaluate(
        "(() => {const d=document.querySelector('#bag-dialog'),b=d.querySelector('.dialog-close').getBoundingClientRect();return {open:d.open,closeTop:b.top,closeBottom:b.bottom,focusInside:d.contains(document.activeElement)}})()",
      );
      assert.ok(dialog.open && dialog.focusInside);
      assert.ok(
        dialog.closeTop >= 0 && dialog.closeBottom <= height,
        "Dialog close visible",
      );
      for (let i = 0; i < 15; i++)
        await command("Input.dispatchKeyEvent", {
          type: "keyDown",
          key: "Tab",
          code: "Tab",
          windowsVirtualKeyCode: 9,
        });
      assert.ok(
        await evaluate(
          "document.querySelector('#bag-dialog').contains(document.activeElement)",
        ),
        "Dialog traps keyboard focus",
      );
      await command("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Escape",
        code: "Escape",
        windowsVirtualKeyCode: 27,
      });
      await command("Input.dispatchKeyEvent", {
        type: "keyUp",
        key: "Escape",
        code: "Escape",
        windowsVirtualKeyCode: 27,
      });
      assert.equal(
        await evaluate("document.querySelector('#bag-dialog').open"),
        false,
      );
      interactions.push({ width, height, menu, dialog });
    }
    await viewport(375, 812);
    await navigate("index.html");
    await screenshot("mobile-home");
    await navigate("products.html");
    await screenshot("mobile-collections");
    await navigate("request-kit.html?kit=bracelet");
    await screenshot("request-phone");
    const kitHandoff = await evaluate(`(() => {
      const calls = [];
      const originalOpen = window.open;
      window.open = (url) => calls.push(url);
      try {
        const form = document.querySelector('#request-form');
        const { kit, quantity, adult } = form.elements;
        const submit = document.querySelector('#request-submit');
        submit.click();
        const beforeConsent = calls.length;
        adult.checked = true;
        quantity.value = '2';
        submit.click();
        return { visible: form.getClientRects().length > 0, beforeConsent, calls };
      } finally {
        window.open = originalOpen;
      }
    })()`);
    assert.ok(kitHandoff.visible, "Kit request must be visible");
    assert.equal(kitHandoff.beforeConsent, 0);
    assert.equal(kitHandoff.calls.length, 1);
    const requestUrl = new URL(kitHandoff.calls[0]);
    assert.equal(requestUrl.origin, "https://wa.me");
    assert.match(
      requestUrl.searchParams.get("text"),
      /Bracelet & Charm Studio × 2/,
    );
    await command("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    await navigate("academy.html");
    assert.ok(
      await evaluate("matchMedia('(prefers-reduced-motion:reduce)').matches"),
    );
    assert.equal(
      await evaluate(
        "[...document.querySelectorAll('.reveal-arrived')].filter(e=>getComputedStyle(e).animationName!=='none').length",
      ),
      0,
    );
    await command("Emulation.setScriptExecutionDisabled", { value: true });
    await command("Page.navigate", { url: `${ORIGIN}/products.html` });
    await delay(1000);
    await command("Emulation.setScriptExecutionDisabled", { value: false });
    assert.ok(
      await evaluate(
        "document.querySelector('main').textContent.includes('Mini Market Planner') && getComputedStyle(document.querySelector('#main-nav')).display !== 'none'",
      ),
      "Useful no-JavaScript content and navigation",
    );
    const report = {
      routes,
      matrix,
      interactions,
      reducedMotion: true,
      noJavaScript: true,
      errors,
      failures,
      warnings,
      screenshots: [
        "desktop-home",
        "desktop-collections",
        "mobile-home",
        "mobile-collections",
      ],
    };
    fs.writeFileSync(
      path.join(OUTPUT, "browser-results.json"),
      JSON.stringify(report, null, 2),
    );
    assert.deepEqual(errors, [], "No browser runtime exceptions");
    console.log(
      `Browser verification complete: ${matrix.length} layouts; ${warnings.length} warnings; ${failures.length} failed requests.`,
    );
    await send("Browser.close");
  } finally {
    socket?.close();
    if (chrome.exitCode === null) chrome.kill();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
