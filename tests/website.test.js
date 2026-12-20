"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM, VirtualConsole } = require("jsdom");
const {
  KIT_CATALOG,
  DISCOVERY_CATALOG,
  PROGRAM_CATALOG,
  INTEREST_LABELS,
  findDiscoveries,
  buildInquiryMessage,
  buildInquiryUrl,
  STORAGE_KEY,
  sanitizeCart,
  loadCart,
  saveCart,
  LEGACY_KEY,
  buildQuoteMessage,
  buildWhatsAppUrl,
} = require("../app");
const { createAppServer } = require("../server");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const script = fs.readFileSync(path.join(root, "app.js"), "utf8");
const pages = [
  "index.html",
  "kits.html",
  "about.html",
  "how-it-works.html",
  "contact.html",
  "cart.html",
  "request-kit.html",
  "bookmark.html",
  "bracelet.html",
  "blogs.html",
  "parent-guide.html",
  "testimonials.html",
  "first-business.html",
  "cost-price-profit.html",
  "first-sales-pitch.html",
  "products.html",
  "books.html",
  "academy.html",
  "affiliates.html",
  ...DISCOVERY_CATALOG.filter((item) => item.status === "Planned concept").map(
    (item) => `${item.id}.html`,
  ),
  ...PROGRAM_CATALOG.map((item) => `${item.id}.html`),
  "terms.html",
  "privacy.html",
  "shipping-returns.html",
  "affiliate-disclosure.html",
  "accessibility.html",
];

function fixture(
  t,
  initial = null,
  disableStorage = false,
  page = "index.html",
  query = "",
) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => errors.push(error));
  const source = fs.readFileSync(path.join(root, page), "utf8");
  const opened = [];
  const dom = new JSDOM(source, {
    url: `http://localhost:3000/${page}${query}`,
    runScripts: "outside-only",
    virtualConsole,
  });
  const window = dom.window;
  window.matchMedia = () => ({ matches: false, addEventListener() {} });
  window.HTMLElement.prototype.scrollIntoView = function () {};
  window.open = (...args) => {
    opened.push(args);
    return null;
  };
  // DOM tests use dialog shims; browser-native focus trapping is a separate visual check.
  window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new window.Event("close"));
  };
  if (initial !== null) window.localStorage.setItem(STORAGE_KEY, initial);
  if (disableStorage)
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Storage unavailable");
      },
    });
  window.eval(script);
  const $ = (selector) => window.document.querySelector(selector);
  t.after(() => {
    window.close();
    assert.deepEqual(errors, [], "No runtime DOM errors");
  });
  return { window, document: window.document, $, opened };
}

test("cart accepts known IDs, merges duplicates, and bounds valid quantities", () => {
  assert.deepEqual(
    sanitizeCart([
      { id: "bookmark", quantity: 2 },
      { id: "bookmark", quantity: 3 },
      { id: "bracelet", quantity: 500 },
      { id: "__proto__", quantity: 1 },
      { id: "constructor", quantity: 1 },
      null,
      {},
      { id: "bookmark", quantity: 0 },
      { id: "bracelet", quantity: 1.5 },
    ]),
    [
      { id: "bookmark", quantity: 5 },
      { id: "bracelet", quantity: 99 },
    ],
  );
  for (const invalid of [null, {}, "bookmark", 20])
    assert.deepEqual(sanitizeCart(invalid), []);
});
test("cart tolerates malformed storage and migrates the legacy kit list", () => {
  assert.deepEqual(loadCart({ getItem: () => "{invalid" }), []);
  assert.deepEqual(loadCart(null), []);
  assert.deepEqual(
    loadCart({
      getItem: (key) => (key === LEGACY_KEY ? '["bookmark","bracelet"]' : null),
    }),
    [
      { id: "bookmark", quantity: 1 },
      { id: "bracelet", quantity: 1 },
    ],
  );
  assert.equal(saveCart(null, [{ id: "bookmark", quantity: 1 }]), false);
  const storage = new Map();
  assert.equal(
    saveCart({ setItem: (key, value) => storage.set(key, value) }, [
      { id: "bracelet", quantity: 2 },
    ]),
    true,
  );
  assert.equal(storage.get(STORAGE_KEY), '[{"id":"bracelet","quantity":2}]');
  assert.deepEqual(
    loadCart({
      getItem: (key) => (key === STORAGE_KEY ? "[]" : '["bookmark"]'),
    }),
    [],
  );
});
test("page has one H1, unique IDs, valid internal links, and local images", (t) => {
  const { document } = fixture(t);
  assert.equal(document.querySelectorAll("h1").length, 1);
  const ids = [...document.querySelectorAll("[id]")].map(
    (element) => element.id,
  );
  assert.equal(new Set(ids).size, ids.length);
  for (const link of document.querySelectorAll(
    'a[href^="#"], use[href^="#"]',
  )) {
    const id = link.getAttribute("href").slice(1);
    if (id) assert.ok(document.getElementById(id), `Missing anchor: ${id}`);
  }
  for (const image of document.querySelectorAll("img")) {
    assert.ok(image.alt);
    assert.ok(fs.existsSync(path.join(root, image.getAttribute("src"))));
  }
  assert.ok(!/\bfree\b/i.test(document.body.textContent));
  assert.ok(!html.includes("0a9cb32e"));
  assert.equal(document.querySelectorAll("dialog[open]").length, 0);
});
test("all thirty-one pages have working links, shared navigation, and accessible structure", (t) => {
  assert.equal(pages.length, 31);
  for (const page of pages) {
    const { document } = fixture(t, null, false, page);
    assert.equal(document.querySelectorAll("h1").length, 1, page);
    const ids = [...document.querySelectorAll("[id]")].map(
      (element) => element.id,
    );
    assert.equal(new Set(ids).size, ids.length, page);
    assert.ok(
      document
        .querySelector('meta[name="viewport"]')
        .content.includes("width=device-width"),
      page,
    );
    assert.ok(document.querySelector('link[href="glass.css"]'), page);
    for (const element of document.querySelectorAll(
      "[aria-labelledby], [aria-controls], label[for]",
    )) {
      const references =
        element.getAttribute("aria-labelledby") ||
        element.getAttribute("aria-controls") ||
        element.htmlFor;
      for (const id of references.split(/\s+/))
        assert.ok(
          document.getElementById(id),
          `${page}: missing accessible target ${id}`,
        );
    }
    for (const element of document.querySelectorAll(
      "a[href], use[href], img[src], script[src], link[href]",
    )) {
      const href = element.getAttribute("href") || element.getAttribute("src");
      const target = new URL(href, `http://localhost:3000/${page}`);
      if (target.hostname !== "localhost") {
        if (target.hostname === "wa.me") {
          assert.equal(target.pathname, "/918425047309", page);
          assert.ok(element.rel.includes("noopener"), page);
        }
        continue;
      }
      const filename = target.pathname.slice(1);
      assert.ok(
        fs.existsSync(path.join(root, filename)),
        `${page}: missing ${filename}`,
      );
      if (target.hash) {
        const linkedDocument =
          filename === page
            ? document
            : new JSDOM(fs.readFileSync(path.join(root, filename), "utf8"))
                .window.document;
        assert.ok(
          linkedDocument.getElementById(target.hash.slice(1)),
          `${page}: missing anchor ${href}`,
        );
      }
      if (element.tagName === "IMG") assert.ok(element.alt, page);
    }
    const navigation = [...document.querySelectorAll("#main-nav a")].map(
      (link) => link.getAttribute("href"),
    );
    assert.deepEqual(
      navigation,
      [
        "products.html",
        "academy.html",
        "blogs.html",
        "about.html",
        "contact.html",
      ],
      page,
    );
    const active = document.querySelector('#main-nav a[aria-current="page"]');
    if (navigation.includes(page))
      assert.equal(active.getAttribute("href"), page);
    assert.ok(!/\bfree\b/i.test(document.body.textContent), page);
    assert.ok(
      !/\bfree\b/i.test(
        document.title +
          document.querySelector('meta[name="description"]').content,
      ),
      page,
    );
  }
});
test("blog filters work independently of the kit collection on home and journal pages", (t) => {
  for (const page of ["index.html", "blogs.html"]) {
    const { $, document } = fixture(t, null, false, page);
    for (const category of ["getting-started", "money", "confidence"]) {
      $(`[data-blog-filter="${category}"]`).click();
      const visible = [
        ...document.querySelectorAll("[data-blog-category]"),
      ].filter((card) => !card.hidden);
      assert.equal(visible.length, 1);
      assert.equal(visible[0].dataset.blogCategory, category);
      assert.equal($("#blog-status").textContent, "1 article shown");
      assert.equal(
        document.querySelectorAll('[data-blog-filter][aria-pressed="true"]')
          .length,
        1,
      );
      if (page === "index.html")
        assert.equal(document.querySelectorAll(".kit-card[hidden]").length, 0);
    }
    $('[data-blog-filter="all"]').click();
    assert.equal($("#blog-status").textContent, "3 articles shown");
    assert.equal(
      document.querySelectorAll("[data-blog-category][hidden]").length,
      0,
    );
  }
});
test("original articles have full content, contents links, related reads, and shared cart", (t) => {
  for (const page of [
    "first-business.html",
    "cost-price-profit.html",
    "first-sales-pitch.html",
  ]) {
    const { $, document } = fixture(
      t,
      '[{"id":"bracelet","quantity":2}]',
      false,
      page,
    );
    assert.ok(
      $(".article-body").textContent.trim().split(/\s+/).length > 350,
      page,
    );
    assert.equal(
      document.querySelectorAll(".article-body > section").length,
      5,
      page,
    );
    assert.equal(
      document.querySelectorAll(".article-toc ol a").length,
      5,
      page,
    );
    assert.equal(
      document.querySelectorAll(".related-articles .blog-card").length,
      2,
      page,
    );
    assert.equal(
      $('#main-nav a[href="blogs.html"]').getAttribute("aria-current"),
      "location",
    );
    assert.equal($("#bag-count").textContent, "2", page);
    const url = new URL($(".cart-quote").href);
    assert.equal(url.pathname, "/918425047309");
    assert.ok(
      url.searchParams
        .get("text")
        .includes("Bracelet & Charm Studio — Quantity: 2"),
    );
  }
  const { $ } = fixture(t, null, false, "cost-price-profit.html");
  assert.ok($(".article-callout").textContent.includes("not kit pricing"));
  assert.ok($(".article-body").textContent.includes("₹15 − ₹10 = ₹5"));
});
test("testimonials honestly request feedback with publication consent and no fabricated reviews", (t) => {
  for (const page of [
    "index.html",
    "about.html",
    "parent-guide.html",
    "testimonials.html",
  ]) {
    const { $, document } = fixture(t, null, false, page);
    assert.ok(
      $("#testimonials").textContent.includes(
        "No customer testimonials are published yet",
      ),
      page,
    );
    assert.ok(
      $("#testimonials").textContent.includes(
        "conversation prompts, not customer reviews",
      ),
      page,
    );
    assert.equal(
      $("#testimonials").querySelectorAll("blockquote").length,
      0,
      page,
    );
    assert.equal(
      document.querySelectorAll(
        '[itemtype*="Review"], [itemtype*="AggregateRating"]',
      ).length,
      0,
    );
    const link = $(".feedback-link");
    const url = new URL(link.href);
    assert.equal(url.origin, "https://wa.me");
    assert.equal(url.pathname, "/918425047309");
    assert.ok(
      url.searchParams.get("text").includes("permission before publishing"),
    );
    assert.equal(link.target, "_blank");
    assert.ok(link.rel.includes("noopener"));
  }
});
test("parent guidance and FAQs include practical session, safety, and group information", (t) => {
  const { $, document } = fixture(t, null, false, "parent-guide.html");
  assert.equal(document.querySelectorAll(".guidance-card").length, 3);
  assert.equal(document.querySelectorAll(".session-grid article").length, 3);
  assert.equal(document.querySelectorAll(".safety-checklist li").length, 5);
  assert.ok($(".safety-checklist").textContent.includes("children under 3"));
  const home = fixture(t);
  assert.equal(home.document.querySelectorAll("#questions details").length, 9);
  assert.ok(home.$("#questions").textContent.includes("schools or groups"));
});
test("quotation URLs safely encode both kit quantities and bounded parent details", () => {
  const cart = [
    { id: "bookmark", quantity: 2 },
    { id: "bracelet", quantity: 3 },
  ];
  const message = buildQuoteMessage(cart, {
    name: "Zoë & Mom\n",
    city: "Pune #1",
    note: "x".repeat(400),
  });
  assert.ok(message.includes("1. Bookmark & Sticker Co. — Quantity: 2"));
  assert.ok(message.includes("2. Bracelet & Charm Studio — Quantity: 3"));
  assert.ok(message.includes("Total kits: 5"));
  assert.ok(message.includes("Parent / guardian: Zoë & Mom\n"));
  assert.equal(
    message.split("\n").find((line) => line.startsWith("Notes: ")).length,
    307,
  );
  assert.ok(message.includes("not a confirmed order"));
  const url = new URL(
    buildWhatsAppUrl(cart, { name: "Zoë & Mom", city: "Pune #1" }),
  );
  assert.equal(url.origin, "https://wa.me");
  assert.equal(url.pathname, "/918425047309");
  assert.equal(url.searchParams.size, 1);
  assert.equal(url.hash, "");
  assert.ok(url.searchParams.get("text").includes("Pune #1"));
  assert.ok(buildQuoteMessage([]).includes("help choosing"));
});
test("full cart quantity controls synchronize every summary and disable empty quotations", (t) => {
  const { $, document, window } = fixture(
    t,
    '[{"id":"bookmark","quantity":1},{"id":"bracelet","quantity":2}]',
    false,
    "cart.html",
  );
  assert.equal($(".cart-products > h2").textContent, "Selected kits");
  assert.equal(document.querySelectorAll("#cart-page-items h3").length, 2);
  const control = (change) =>
    $(`#cart-page-items [data-quantity="bookmark"][data-change="${change}"]`);
  assert.equal(control(-1).disabled, true);
  control(1).click();
  assert.equal(document.activeElement, control(1));
  assert.equal($("#bag-count").textContent, "4");
  for (const count of document.querySelectorAll("[data-cart-count]"))
    assert.equal(count.textContent, "4 kits");
  for (const link of document.querySelectorAll(".cart-quote")) {
    assert.equal(link.hidden, false);
    assert.ok(
      new URL(link.href).searchParams
        .get("text")
        .includes("Bookmark & Sticker Co. — Quantity: 2"),
    );
  }
  control(-1).click();
  assert.equal(control(-1).disabled, true);
  assert.equal(document.activeElement, control(1));
  $("#cart-page-items [data-remove='bookmark']").click();
  assert.equal(
    document.querySelectorAll("[data-cart-items] .bag-item").length,
    2,
  );
  $("#cart-page-items [data-remove='bracelet']").click();
  assert.equal(window.localStorage.getItem(STORAGE_KEY), "[]");
  for (const link of document.querySelectorAll(".cart-quote")) {
    assert.equal(link.hidden, true);
    assert.equal(link.hasAttribute("href"), false);
  }
});
test("maximum quantity cannot be exceeded and can be decreased", (t) => {
  const { $, window } = fixture(
    t,
    '[{"id":"bookmark","quantity":99}]',
    false,
    "bookmark.html",
  );
  $('[data-add="bookmark"]').click();
  assert.equal($("#bag-count").textContent, "99");
  assert.ok($("#toast").textContent.includes("Maximum quantity"));
  $('[data-quantity="bookmark"][data-change="1"]').click();
  assert.equal($("#bag-count").textContent, "99");
  $('[data-quantity="bookmark"][data-change="-1"]').click();
  assert.equal($("#bag-count").textContent, "98");
  assert.equal(
    $('[data-quantity="bookmark"][data-change="1"]').disabled,
    false,
  );
  assert.equal(
    window.localStorage.getItem(STORAGE_KEY),
    '[{"id":"bookmark","quantity":98}]',
  );
});
test("cart restores across linked pages and product quotations select the correct kit", (t) => {
  const first = fixture(t, null, false, "kits.html");
  first.$('[data-add="bracelet"]').click();
  first.$('[data-add="bracelet"]').click();
  const saved = first.window.localStorage.getItem(STORAGE_KEY);
  for (const page of [
    "cart.html",
    "contact.html",
    "about.html",
    "bookmark.html",
    "bracelet.html",
  ]) {
    const { $, window } = fixture(t, saved, false, page);
    assert.equal($("#bag-count").textContent, "2", page);
    assert.equal(window.localStorage.getItem(STORAGE_KEY), saved, page);
    if ($(".product-quote")) {
      const message = new URL($(".product-quote").href).searchParams.get(
        "text",
      );
      assert.ok(
        message.includes(
          `${KIT_CATALOG[page.replace(".html", "")].name} — Quantity: 1`,
        ),
        page,
      );
    }
  }
});
test("responsive styles stack page layouts and preserve glass and accessibility fallbacks", () => {
  const base = fs.readFileSync(path.join(root, "styles.css"), "utf8");
  const glass = fs.readFileSync(path.join(root, "glass.css"), "utf8");
  const dom = new JSDOM("<!doctype html><style></style>");
  const style = dom.window.document.querySelector("style");
  style.textContent = glass;
  const rules = [...style.sheet.cssRules];
  const mobile = rules.find(
    (rule) => rule.conditionText === "(max-width: 760px)",
  );
  const tablet = rules.find(
    (rule) => rule.conditionText === "(max-width: 950px)",
  );
  const find = (media, selector) =>
    [...media.cssRules].find((rule) => rule.selectorText?.includes(selector))
      .style;
  assert.equal(
    find(mobile, ".contact-grid").getPropertyValue("grid-template-columns"),
    "minmax(0, 1fr)",
  );
  assert.equal(
    find(mobile, ".product-detail-grid").getPropertyValue(
      "grid-template-columns",
    ),
    "minmax(0, 1fr)",
  );
  assert.equal(
    find(tablet, ".cart-page-layout").getPropertyValue("grid-template-columns"),
    "1fr",
  );
  assert.equal(
    find(mobile, ".contact-form > input").getPropertyValue("font-size"),
    "16px",
  );
  for (const selector of [
    ".blog-grid",
    ".guidance-grid",
    ".session-grid",
    ".stories-layout",
    ".safety-grid",
    ".article-layout",
  ]) {
    assert.equal(
      find(mobile, selector).getPropertyValue("grid-template-columns"),
      "minmax(0, 1fr)",
    );
  }
  assert.equal(
    find(tablet, ".main-nav").getPropertyValue("overflow-y"),
    "auto",
  );
  assert.ok(script.includes("(min-width: 951px)"));
  for (const breakpoint of [380, 760, 950, 1150])
    assert.ok(glass.includes(`max-width: ${breakpoint}px`));
  assert.ok(glass.includes("min-width: 1600px"));
  assert.ok(glass.includes("@supports not (backdrop-filter"));
  assert.ok(glass.includes("prefers-reduced-transparency"));
  assert.ok(base.includes("prefers-reduced-motion"));
  assert.ok(base.includes("max-width: calc(100vw - 32px)"));
  assert.ok(base.includes("max-height: calc(100dvh - 48px)"));
  dom.window.close();
});
test("each kit image and detail image exists", () => {
  for (const kit of Object.values(KIT_CATALOG)) {
    for (const file of [kit.image, kit.detail])
      assert.ok(fs.statSync(path.join(root, file)).size > 0);
  }
});
test("kit filters show only the selected category and announce counts", (t) => {
  const { $, document } = fixture(t);
  $('[data-filter="maker"]').click();
  assert.equal($('[data-category="maker"]').hidden, false);
  assert.equal($('[data-category="designer"]').hidden, true);
  assert.equal($("#filter-status").textContent, "1 kits shown");
  $('[data-filter="designer"]').click();
  assert.equal($('[data-category="maker"]').hidden, true);
  assert.equal($('[data-category="designer"]').hidden, false);
  $('[data-filter="all"]').click();
  assert.equal(
    document.querySelectorAll('.filter[aria-pressed="true"]').length,
    1,
  );
  assert.equal($("#filter-status").textContent, "2 kits shown");
});
test("kit details toggle artwork and add repeat quantities to cart", (t) => {
  const { $, window } = fixture(t);
  $('[data-kit="bookmark"]').click();
  assert.equal($("#kit-dialog").open, true);
  assert.equal(
    $("#kit-dialog").getAttribute("aria-labelledby"),
    "kit-modal-title",
  );
  assert.equal($("#kit-modal-title").textContent, KIT_CATALOG.bookmark.name);
  $(".gallery-thumb").click();
  assert.ok($("#dialog-kit-image").src.endsWith("bookmark-detail.webp"));
  $(".gallery-thumb").click();
  assert.ok($("#dialog-kit-image").src.endsWith("bookmark-kit.webp"));
  $('#kit-dialog [data-add="bookmark"]').click();
  assert.equal($("#bag-count").textContent, "1");
  assert.equal(
    window.localStorage.getItem(STORAGE_KEY),
    '[{"id":"bookmark","quantity":1}]',
  );
  assert.ok($("#toast").textContent.includes("added"));
  $('#kit-dialog [data-add="bookmark"]').click();
  assert.equal($("#bag-count").textContent, "2");
  $("#open-bag").click();
  assert.equal($("#kit-dialog").open, false);
  assert.equal($("#bag-dialog").open, true);
  assert.equal(window.document.querySelectorAll("dialog[open]").length, 1);
  $('[data-remove="bookmark"]').click();
  assert.equal($("#bag-count").hidden, true);
  assert.ok($(".bag-empty"));
  $("#bag-dialog .dialog-close").click();
  assert.equal(window.document.body.classList.contains("modal-open"), false);
});
test("both kits can be restored and removed independently", (t) => {
  const { $, window } = fixture(
    t,
    '[{"id":"bookmark","quantity":1},{"id":"bracelet","quantity":2}]',
  );
  assert.equal($("#bag-count").textContent, "3");
  $("#open-bag").click();
  assert.equal(window.document.querySelectorAll(".bag-item").length, 2);
  $('[data-remove="bookmark"]').click();
  assert.equal(
    window.localStorage.getItem(STORAGE_KEY),
    '[{"id":"bracelet","quantity":2}]',
  );
  assert.equal(window.document.querySelectorAll(".bag-item").length, 1);
  assert.equal($("#bag-continue").getAttribute("href"), "kits.html");
  $("#bag-dialog .dialog-close").click();
  assert.equal($("#bag-dialog").open, false);
});
test("disabled device storage still allows a temporary cart and quotation", (t) => {
  const { $ } = fixture(t, null, true);
  $('[data-add="bracelet"]').click();
  assert.equal($("#bag-count").textContent, "1");
  assert.ok($("#toast").textContent.includes("unavailable"));
  assert.ok($(".cart-quote").href.includes("wa.me/918425047309"));
});
test("mobile navigation closes on link activation and Escape", (t) => {
  const { $, window } = fixture(t);
  $(".menu-toggle").click();
  assert.equal($(".menu-toggle").getAttribute("aria-expanded"), "true");
  $("#main-nav a").click();
  assert.equal($(".menu-toggle").getAttribute("aria-expanded"), "false");
  $(".menu-toggle").click();
  window.document.dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
  assert.equal($("#main-nav").classList.contains("open"), false);
});
test("contact form requires adult consent and prepares a reviewed WhatsApp quotation without opening it", (t) => {
  const { $, window, opened } = fixture(t, null, false, "contact.html");
  const form = $("#contact-form");
  const submit = () =>
    form.dispatchEvent(
      new window.Event("submit", { bubbles: true, cancelable: true }),
    );
  $("#contact-name").value = "Parent & Guardian";
  $("#contact-city").value = "Mumbai";
  $("#contact-kit").value = "bracelet";
  submit();
  assert.equal(opened.length, 0);
  $('input[name="adult"]').checked = true;
  submit();
  assert.equal(opened.length, 0);
  const url = new URL($("#contact-whatsapp").href);
  assert.equal(
    $("[data-message-preview]").textContent,
    url.searchParams.get("text"),
  );
  assert.equal($("[data-preview-panel]").hidden, false);
  assert.equal(url.pathname, "/918425047309");
  assert.ok(
    url.searchParams
      .get("text")
      .includes("Bracelet & Charm Studio — Quantity: 1"),
  );
  assert.ok(url.searchParams.get("text").includes("Parent & Guardian"));
  assert.ok(url.searchParams.get("text").includes("Mumbai"));
  assert.ok($("#contact-whatsapp").rel.includes("noopener"));
  assert.equal($("#contact-whatsapp").hidden, false);
  assert.ok($("#contact-status").textContent.includes("press Send"));
  assert.equal(window.localStorage.length, 0);
});
test("contact quotations use the cart, preserve privacy, and reset after edits", (t) => {
  const saved =
    '[{"id":"bookmark","quantity":2},{"id":"bracelet","quantity":4}]';
  const { $, window, opened } = fixture(t, saved, false, "contact.html");
  $('input[name="adult"]').checked = true;
  $("#contact-note").value = "School enquiry";
  $("#contact-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true }),
  );
  assert.equal(opened.length, 0);
  const message = new URL($("#contact-whatsapp").href).searchParams.get("text");
  assert.ok(message.includes("Total kits: 6"));
  assert.ok(message.includes("Notes: School enquiry"));
  assert.equal(window.localStorage.getItem(STORAGE_KEY), saved);
  assert.equal(window.localStorage.length, 1);
  $("#contact-note").dispatchEvent(
    new window.Event("input", { bubbles: true }),
  );
  assert.equal($("#contact-whatsapp").hidden, true);
  assert.equal($("#contact-status").hidden, true);
});
test("storage clear events disable obsolete quotation links", (t) => {
  const { $, window } = fixture(t, '[{"id":"bookmark","quantity":2}]');
  window.localStorage.clear();
  window.dispatchEvent(new window.StorageEvent("storage", { key: null }));
  assert.equal($("#bag-count").hidden, true);
  assert.equal($(".cart-quote").hidden, true);
  assert.equal($(".cart-quote").hasAttribute("href"), false);
});
test("storage updates synchronize the cart across tabs", (t) => {
  const { $, window } = fixture(t);
  window.localStorage.setItem(STORAGE_KEY, '[{"id":"bracelet","quantity":1}]');
  window.dispatchEvent(
    new window.StorageEvent("storage", { key: STORAGE_KEY }),
  );
  assert.equal($("#bag-count").textContent, "1");
  $("#open-bag").click();
  assert.ok($(".bag-item").textContent.includes("Bracelet"));
});
test("finder ranks every valid combination deterministically and explains fallback suggestions", () => {
  for (const interest of Object.keys(INTEREST_LABELS))
    for (const age of ["6-8", "9-11"])
      for (const format of ["kit", "book", "program"]) {
        const answers = { interest, age, format };
        const result = findDiscoveries(answers);
        assert.deepEqual(result, findDiscoveries(answers));
        assert.ok(result.matches.length >= 1 && result.matches.length <= 3);
        result.matches.forEach((item) => {
          assert.ok(item.explanation);
          if (!result.fallback) {
            assert.equal(item.score, 10);
            assert.ok(item.exact);
          }
        });
        assert.deepEqual(
          result.matches.map((item) => item.score),
          result.matches.map((item) => item.score).sort((a, b) => b - a),
        );
      }
  const tied = findDiscoveries({
    interest: "reading",
    age: "6-8",
    format: "book",
  });
  assert.deepEqual(
    tied.matches.map((item) => item.id),
    ["my-first-little-business", "money-made-simple"],
  );
  const fallback = findDiscoveries({
    interest: "money",
    age: "9-11",
    format: "kit",
  });
  assert.equal(fallback.matches[0].id, "mini-market-planner");
  for (const invalid of [
    {},
    { interest: "__proto__", age: "6-8", format: "kit" },
    { interest: "making", age: "2", format: "kit" },
  ]) {
    assert.equal(findDiscoveries(invalid).fallback, true);
    assert.ok(
      findDiscoveries(invalid).matches[0].explanation.includes("grown-up"),
    );
  }
});
test("three-step finder validates, goes back, supports Enter, focuses results, and stores no answers", (t) => {
  for (const page of ["index.html", "products.html"]) {
    const { $, window, document } = fixture(t, null, false, page);
    const form = $("#finder-form");
    const submit = () =>
      form.dispatchEvent(
        new window.Event("submit", { bubbles: true, cancelable: true }),
      );
    $("[data-finder-next]").click();
    assert.equal($("#finder-progress").textContent, "Step 1 of 3");
    $('input[name="interest"][value="reading"]').click();
    submit();
    assert.equal($("#finder-progress").textContent, "Step 2 of 3");
    $("[data-finder-back]").click();
    assert.equal($('input[value="reading"]').checked, true);
    $("[data-finder-next]").click();
    $('input[name="age"][value="6-8"]').click();
    $("[data-finder-next]").click();
    $('input[name="format"][value="book"]').click();
    submit();
    assert.equal($("#finder-results").hidden, false);
    assert.equal(document.activeElement, $("#finder-results h3"));
    assert.equal(document.querySelectorAll(".finder-result").length, 2);
    assert.ok($(".finder-result").textContent.includes("Planned concept"));
    assert.equal(window.localStorage.length, 0);
    $('input[name="format"][value="kit"]').click();
    assert.equal($("#finder-results").hidden, true);
  }
});
test("collection and book filters announce scoped results and leave concepts outside the cart", (t) => {
  for (const [page, filter, expected] of [
    ["products.html", "book", 2],
    ["products.html", "kit", 4],
    ["products.html", "money", 2],
    ["books.html", "money", 1],
  ]) {
    const { $, document } = fixture(t, null, false, page);
    $(`[data-collection-filter="${filter}"]`).click();
    const visible = [
      ...document.querySelectorAll("[data-offer-format]"),
    ].filter((item) => !item.hidden);
    assert.equal(visible.length, expected);
    assert.equal(
      $("[data-collection-status]").textContent,
      `${expected} offers shown`,
    );
    assert.equal(
      document.querySelectorAll('[data-collection-filter][aria-pressed="true"]')
        .length,
      1,
    );
    $('[data-collection-filter="all"]').click();
    assert.equal(
      document.querySelectorAll("[data-offer-format][hidden]").length,
      0,
    );
  }
});
test("planned concepts cannot enter cart from storage or manipulated markup", (t) => {
  assert.deepEqual(Object.keys(KIT_CATALOG), ["bookmark", "bracelet"]);
  for (const item of [
    ...DISCOVERY_CATALOG.filter((item) => item.status === "Planned concept"),
    ...PROGRAM_CATALOG,
  ]) {
    const { $, window, document } = fixture(
      t,
      JSON.stringify([{ id: item.id, quantity: 5 }]),
      false,
      `${item.id}.html`,
    );
    assert.equal($("#bag-count").textContent, "0");
    assert.ok(
      document
        .querySelector(".concept-copy .offer-status")
        .textContent.includes("Planned concept"),
    );
    assert.equal(document.querySelectorAll("main [data-add]").length, 0);
    const button = document.createElement("button");
    button.dataset.add = item.id;
    document.body.append(button);
    button.click();
    assert.equal($("#bag-count").textContent, "0");
    assert.deepEqual(
      sanitizeCart(JSON.parse(window.localStorage.getItem(STORAGE_KEY))),
      [],
    );
    assert.ok(
      document
        .querySelector(".concept-art figcaption")
        .textContent.includes("Conceptual"),
    );
    assert.equal(document.querySelectorAll("main li").length, 3);
  }
});
test("whitelisted inquiry builders separate four intents and safely encode bounded details", () => {
  const details = {
    name: "Zoë & <Mom>",
    city: "Pune #1",
    note: "x".repeat(500),
    business: "Adult Club",
    website: "https://channel.org/?a=1&b=2",
    channel: "education",
  };
  for (const [intent, selection, phrase] of [
    ["kit", "bracelet", "quotation"],
    ["concept", "money-made-simple", "planned offer"],
    ["academy", "little-makers-lab", "academy pathway"],
    ["affiliate", "", "apply for a potential affiliate"],
  ]) {
    const url = new URL(buildInquiryUrl(intent, selection, details));
    assert.equal(url.origin, "https://wa.me");
    assert.equal(url.pathname, "/918425047309");
    assert.equal(url.searchParams.size, 1);
    assert.equal(url.hash, "");
    const message = url.searchParams.get("text");
    assert.ok(message.includes(phrase));
    assert.ok(message.includes("Zoë & <Mom>"));
    assert.equal(
      message.split("\n").find((line) => line.startsWith("Notes: ")).length,
      307,
    );
    if (intent !== "kit") assert.ok(!message.includes("Quantity:"));
    if (intent !== "affiliate") assert.ok(!message.includes("Adult Club"));
  }
  for (const [intent, id] of [
    ["bad", "bookmark"],
    ["kit", "mini-market-planner"],
    ["kit", "constructor"],
    ["concept", "bookmark"],
    ["academy", "money-made-simple"],
  ]) {
    assert.equal(buildInquiryMessage(intent, id), null);
    assert.equal(buildInquiryUrl(intent, id), null);
  }
  assert.equal(
    buildInquiryMessage("affiliate", "", { channel: "javascript:" }),
    null,
  );
});
test("contact query selects only valid concepts and programs, with safe previews invalidated by edits or cart changes", (t) => {
  for (const [intent, offer] of [
    ["concept", "mini-market-planner"],
    ["academy", "little-makers-lab"],
  ]) {
    const { $, window, opened } = fixture(
      t,
      null,
      false,
      "contact.html",
      `?intent=${intent}&offer=${offer}`,
    );
    assert.equal($("#contact-intent").value, intent);
    assert.equal($("#contact-kit").value, offer);
    $('input[name="adult"]').checked = true;
    $("#contact-note").value = "<img src=x onerror=alert(1)>";
    const submit = () =>
      $("#contact-form").dispatchEvent(
        new window.Event("submit", { bubbles: true, cancelable: true }),
      );
    submit();
    assert.equal(opened.length, 0);
    assert.equal($("[data-message-preview] img"), null);
    assert.ok($("[data-message-preview]").textContent.includes("<img"));
    assert.equal(window.localStorage.length, 0);
    $("#contact-note").dispatchEvent(
      new window.Event("input", { bubbles: true }),
    );
    assert.equal($("#contact-whatsapp").hasAttribute("href"), false);
    assert.equal($("[data-preview-panel]").hidden, true);
    submit();
    window.dispatchEvent(new window.StorageEvent("storage", { key: null }));
    assert.equal($("[data-preview-panel]").hidden, true);
  }
  const { $ } = fixture(
    t,
    null,
    false,
    "contact.html",
    "?intent=bad&offer=constructor",
  );
  assert.equal($("#contact-intent").value, "kit");
  assert.equal($("#contact-kit").value, "cart");
});
test("affiliate application requires adult acknowledgment, previews safely, and persists no fields", (t) => {
  const { $, window, opened } = fixture(t, null, false, "affiliates.html");
  const submit = () =>
    $("#affiliate-form").dispatchEvent(
      new window.Event("submit", { bubbles: true, cancelable: true }),
    );
  $("#affiliate-business").value = "A Parent Club";
  $("#affiliate-channel").value = "education";
  submit();
  assert.equal($("[data-preview-panel]").hidden, true);
  $('input[name="adult"]').checked = true;
  submit();
  assert.equal($("[data-preview-panel]").hidden, false);
  const message = new URL($("#affiliate-whatsapp").href).searchParams.get(
    "text",
  );
  assert.ok(message.includes("A Parent Club"));
  assert.ok(message.includes("separate approved agreement"));
  assert.ok(message.includes("no automatic acceptance"));
  assert.equal(opened.length, 0);
  assert.equal(window.localStorage.length, 0);
  $('input[name="adult"]').checked = false;
  $('input[name="adult"]').dispatchEvent(
    new window.Event("change", { bubbles: true }),
  );
  assert.equal($("#affiliate-whatsapp").hasAttribute("href"), false);
});
test("Founders Kit page opens a prefilled WhatsApp request after one valid action", (t) => {
  const { $, window, opened, document } = fixture(
    t,
    null,
    false,
    "request-kit.html",
    "?kit=bracelet",
  );
  const form = $("#request-form");
  const submit = () =>
    form.dispatchEvent(
      new window.Event("submit", { bubbles: true, cancelable: true }),
    );
  assert.equal($("#request-kit").value, "bracelet");
  assert.equal(
    $('#main-nav a[href="products.html"]').getAttribute("aria-current"),
    "location",
  );
  assert.equal(document.querySelectorAll(".request-kit").length, 2);
  assert.equal(form.hidden, false);
  assert.equal($("#request-submit").disabled, false);
  assert.deepEqual(
    [...form.elements].map((field) => field.name).filter(Boolean),
    ["kit", "quantity", "adult"],
  );
  assert.equal($("[data-preview-panel]"), null);
  submit();
  assert.equal(opened.length, 0);
  $('input[name="adult"]').checked = true;
  for (const invalid of ["", "0", "100", "1.5"]) {
    $("#request-quantity").value = invalid;
    submit();
  }
  assert.equal(opened.length, 0);
  $("#request-kit").value = "both";
  $("#request-quantity").value = "3";
  submit();
  assert.equal(opened.length, 1);
  const [href, target, features] = opened[0];
  const url = new URL(href);
  const message = url.searchParams.get("text");
  assert.equal(url.origin, "https://wa.me");
  assert.equal(url.pathname, "/918425047309");
  assert.equal(target, "_blank");
  assert.equal(features, "noopener,noreferrer");
  assert.ok(message.includes("request a Founders Kit"));
  assert.ok(message.includes("Bookmark & Sticker Co. × 3"));
  assert.ok(message.includes("Bracelet & Charm Studio × 3"));
  assert.ok(message.includes("price, availability, and delivery"));
  assert.equal(window.localStorage.length, 0);
  for (const [selection, quantity] of [
    ["bookmark", "0"],
    ["bookmark", "100"],
    ["bookmark", "1.5"],
    ["constructor", "1"],
    ["mini-market-planner", "1"],
  ])
    assert.equal(buildInquiryMessage("request", selection, { quantity }), null);
  for (const [page, selector] of [
    ["index.html", '.hero-buttons a[href="request-kit.html"]'],
    ["kits.html", '#kits a[href="request-kit.html"]'],
    [
      "bookmark.html",
      '.product-actions a[href="request-kit.html?kit=bookmark"]',
    ],
    [
      "bracelet.html",
      '.product-actions a[href="request-kit.html?kit=bracelet"]',
    ],
    ["first-business.html", '.article-body a[href="request-kit.html"]'],
  ]) {
    const dom = new JSDOM(fs.readFileSync(path.join(root, page), "utf8"));
    assert.ok(dom.window.document.querySelector(selector), page);
    dom.window.close();
  }
  const fallback = new JSDOM(
    fs.readFileSync(path.join(root, "request-kit.html"), "utf8"),
  );
  assert.ok(fallback.window.document.querySelector("#request-form").hidden);
  assert.equal(
    new URL(fallback.window.document.querySelector("noscript a").href).origin,
    "https://wa.me",
  );
  fallback.window.close();
});
test("legal drafts clearly identify unresolved details and are linked from every footer", (t) => {
  const drafts = [
    "terms",
    "privacy",
    "shipping-returns",
    "affiliate-disclosure",
    "accessibility",
  ];
  for (const slug of drafts) {
    const { $, document } = fixture(t, null, false, `${slug}.html`);
    assert.ok(
      $(".legal-notice")
        .textContent.replace(/\s+/g, " ")
        .includes(
          "Legal draft — pending business details and professional review.",
        ),
    );
    for (const phrase of [
      "business entity",
      "address",
      "support email",
      "governing jurisdiction",
      "shipping/refund policies",
      "retention responsibilities",
    ])
      assert.ok(
        $(".legal-notice").textContent.replace(/\s+/g, " ").includes(phrase),
      );
    assert.equal(document.querySelectorAll(".legal-body section").length, 5);
    assert.ok(
      document.querySelector('meta[name="robots"]').content.includes("noindex"),
    );
    assert.equal(document.querySelectorAll('input[name="terms"]').length, 0);
  }
  for (const page of pages) {
    const dom = new JSDOM(fs.readFileSync(path.join(root, page), "utf8"));
    for (const slug of drafts)
      assert.ok(
        dom.window.document.querySelector(`footer a[href="${slug}.html"]`),
      );
    dom.window.close();
  }
});
test("SEO metadata is unique, honest, and stays noindex without a configured domain", () => {
  const titles = new Set(),
    descriptions = new Set();
  for (const page of pages) {
    const dom = new JSDOM(fs.readFileSync(path.join(root, page), "utf8"));
    const doc = dom.window.document;
    titles.add(doc.title);
    descriptions.add(doc.querySelector('meta[name="description"]').content);
    assert.equal(doc.querySelectorAll('meta[name="robots"]').length, 1);
    assert.ok(
      doc.querySelector('meta[name="robots"]').content.includes("noindex"),
    );
    assert.equal(doc.querySelector('link[rel="canonical"]'), null);
    assert.ok(doc.querySelector('meta[property="og:image:alt"]').content);
    assert.ok(doc.querySelector('meta[name="twitter:image:alt"]').content);
    const graph = JSON.parse(
      doc.querySelector('script[type="application/ld+json"]').textContent,
    )["@graph"];
    assert.equal(
      graph.some((item) => item["@type"] === "Product"),
      ["bookmark.html", "bracelet.html"].includes(page),
    );
    assert.ok(
      !/"(?:Offer|AggregateRating|Review|Course|Event)"/.test(
        JSON.stringify(graph),
      ),
    );
    assert.equal(
      doc.querySelectorAll('link[rel="preload"]').length,
      page === "index.html" ? 1 : 0,
    );
    if (page === "index.html") {
      const preload = doc.querySelector('link[rel="preload"]');
      assert.equal(preload.getAttribute("as"), "image");
      assert.equal(preload.getAttribute("href"), "assets/founders-front.webp");
    }
    for (const element of doc.querySelectorAll("img")) {
      assert.ok(+element.width > 0);
      assert.ok(+element.height > 0);
    }
    for (const element of doc.querySelectorAll("[aria-label], meta, title"))
      assert.ok(
        !/\bfree\b/i.test(
          element.getAttribute("aria-label") ||
            element.getAttribute("content") ||
            element.textContent,
        ),
      );
    dom.window.close();
  }
  assert.equal(titles.size, 31);
  assert.equal(descriptions.size, 31);
  assert.ok(
    fs
      .readFileSync(path.join(root, "robots.txt"), "utf8")
      .includes("Disallow: /\n"),
  );
  assert.ok(
    !fs.readFileSync(path.join(root, "sitemap.xml"), "utf8").includes("<loc>"),
  );
});
test("configured-domain build and deploy package use clean SEO URLs and reject invalid origins", () => {
  const { execFileSync, spawnSync } = require("node:child_process");
  const build = (value) =>
    execFileSync(process.execPath, [path.join(root, "tools/build-pages.js")], {
      cwd: root,
      env: { ...process.env, SITE_URL: value },
      stdio: "pipe",
    });
  const {
    build: {
      env: { SITE_URL: productionOrigin },
    },
  } = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
  try {
    build(productionOrigin);
    const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
    assert.equal((sitemap.match(/<loc>/g) || []).length, 25);
    assert.ok(!sitemap.includes(".html"));
    assert.ok(
      fs
        .readFileSync(path.join(root, "robots.txt"), "utf8")
        .includes(`Sitemap: ${productionOrigin}/sitemap.xml`),
    );
    for (const page of pages) {
      const dom = new JSDOM(fs.readFileSync(path.join(root, page), "utf8"));
      const doc = dom.window.document;
      const excluded = [
        "cart.html",
        "terms.html",
        "privacy.html",
        "shipping-returns.html",
        "affiliate-disclosure.html",
        "accessibility.html",
      ].includes(page);
      const canonical = `${productionOrigin}/${page === "index.html" ? "" : page.replace(/\.html$/, "")}`;
      assert.equal(doc.querySelector('link[rel="canonical"]').href, canonical);
      assert.equal(
        doc.querySelector('meta[property="og:url"]').content,
        canonical,
      );
      assert.equal(
        doc.querySelector('meta[name="robots"]').content.startsWith("noindex"),
        excluded,
      );
      assert.equal(sitemap.includes(`<loc>${canonical}</loc>`), !excluded);
      dom.window.close();
    }
    execFileSync(process.execPath, [path.join(root, "tools/pack-vercel.js")], {
      cwd: root,
      stdio: "pipe",
    });
    for (const [page, selector] of [
      ["index.html", '.hero-buttons a[href="/request-kit"]'],
      ["bookmark.html", '.product-actions a[href="/request-kit?kit=bookmark"]'],
      ["request-kit.html", '.request-kit a[href="/bracelet"]'],
    ]) {
      const deployed = new JSDOM(
        fs.readFileSync(path.join(root, "dist", page), "utf8"),
      );
      assert.ok(deployed.window.document.querySelector(selector), page);
      deployed.window.close();
    }
    for (const value of [
      "http://littlefoundersclub.com",
      "https://localhost",
      "https://127.0.0.1",
      "https://host.local",
      "https://host.test",
      "https://user:pass@club.com",
      "https://club.com/path",
      "https://club.com?x=1",
      "https://club.com:3000",
    ]) {
      const run = spawnSync(
        process.execPath,
        [path.join(root, "tools/build-pages.js")],
        {
          cwd: root,
          env: { ...process.env, SITE_URL: value },
          encoding: "utf8",
        },
      );
      assert.notEqual(run.status, 0, value);
      assert.ok(run.stderr.includes("SITE_URL"));
    }
  } finally {
    build("");
  }
});
test("preview server serves public assets and rejects non-public paths and writes", async (t) => {
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.ok((await page.text()).includes("Little Founders Club"));
  for (const route of [
    "/styles.css",
    "/glass.css",
    ...pages.map((page) => `/${page}`),
    "/app.js",
    "/favicon.svg",
    "/robots.txt",
    "/sitemap.xml",
    ...fs
      .readdirSync(path.join(root, "assets"))
      .map((name) => `/assets/${name}`),
  ]) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200, route);
    assert.ok(response.headers.get("content-type"));
    await response.arrayBuffer();
  }
  const head = await fetch(base, { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal((await head.text()).length, 0);
  for (const route of [
    "/package.json",
    "/server.js",
    "/tools/inspect_images.py",
    "/assets/missing.webp",
    "/%2e%2e%5cpackage.json",
    "/assets/%2e%2e%5cserver.js",
  ]) {
    assert.equal((await fetch(base + route)).status, 404, route);
  }
  for (const route of pages.map((page) => page.replace(".html", ""))) {
    const response = await fetch(`${base}/${route}/`, { redirect: "manual" });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("location"), `/${route}.html`);
  }
  assert.equal((await fetch(base + "/%ZZ")).status, 400);
  assert.equal((await fetch(base, { method: "POST" })).status, 405);
});
