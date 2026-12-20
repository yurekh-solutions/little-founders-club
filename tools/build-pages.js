"use strict";
// Build the sibling pages from the shared homepage shell and verified kit catalog.
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const {
  KIT_CATALOG,
  DISCOVERY_CATALOG,
  PROGRAM_CATALOG,
  INTEREST_LABELS,
  buildWhatsAppUrl,
} = require("../app");
const root = path.join(__dirname, "..");
const document = new JSDOM(
  fs.readFileSync(path.join(root, "index.html"), "utf8"),
).window.document;
const $ = (selector) => document.querySelector(selector);
const icon = (name) =>
  `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const generatedPages = [];
function siteUrl(value) {
  if (!value) return "";
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("SITE_URL must be a public HTTPS origin.");
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(url.hostname) ||
    /(?:^|\.)(?:localhost|local|test|invalid|example)$|^example\.(?:com|org|net)$/i.test(
      url.hostname,
    )
  )
    throw new Error(
      "SITE_URL must be a public HTTPS domain without a path or credentials.",
    );
  return url.origin;
}
const SITE_URL = siteUrl(process.env.SITE_URL);
const legalSlugs = [
  "terms",
  "privacy",
  "shipping-returns",
  "affiliate-disclosure",
  "accessibility",
];
const absolute = (file) =>
  SITE_URL ? `${SITE_URL}/${file === "index.html" ? "" : file}` : "";
function seo(head, filename, title, description, body) {
  head
    .querySelectorAll(
      '[data-seo], link[rel="canonical"], link[rel="preload"], meta[name="robots"], meta[property^="og:"], meta[name^="twitter:"], script[type="application/ld+json"]',
    )
    .forEach((node) => node.remove());
  head.querySelector("title").textContent = title;
  head.querySelector('meta[name="description"]').content = description;
  const bodyDocument = new JSDOM(body).window.document;
  const image = bodyDocument.querySelector("main img, img");
  const imagePath = image?.getAttribute("src") || "assets/founders-front.webp";
  const imageAlt = image?.alt || "Little Founders Club illustrated kit artwork";
  const excluded =
    filename === "cart.html" ||
    legalSlugs.some((slug) => filename === `${slug}.html`);
  const meta = (name, content, property = false) => {
    const node = document.createElement("meta");
    node.setAttribute(property ? "property" : "name", name);
    node.content = content;
    node.dataset.seo = "true";
    head.append(node);
  };
  meta("robots", SITE_URL && !excluded ? "index, follow" : "noindex, follow");
  meta("og:site_name", "Little Founders Club", true);
  meta("og:title", title, true);
  meta("og:description", description, true);
  meta(
    "og:type",
    [
      "first-business.html",
      "cost-price-profit.html",
      "first-sales-pitch.html",
    ].includes(filename)
      ? "article"
      : "website",
    true,
  );
  meta("og:image", SITE_URL ? `${SITE_URL}/${imagePath}` : imagePath, true);
  meta("og:image:alt", imageAlt, true);
  meta("twitter:card", "summary_large_image");
  meta("twitter:title", title);
  meta("twitter:description", description);
  meta("twitter:image", SITE_URL ? `${SITE_URL}/${imagePath}` : imagePath);
  meta("twitter:image:alt", imageAlt);
  if (SITE_URL) {
    const canonical = document.createElement("link");
    canonical.rel = "canonical";
    canonical.href = absolute(filename);
    canonical.dataset.seo = "true";
    head.append(canonical);
    meta("og:url", absolute(filename), true);
  }
  if (filename === "index.html") {
    const preload = document.createElement("link");
    preload.rel = "preload";
    preload.setAttribute("as", "image");
    preload.href = "assets/founders-front.webp";
    preload.dataset.seo = "true";
    head.append(preload);
  }
  const organization = {
    "@type": "Organization",
    name: "Little Founders Club",
    ...(SITE_URL ? { url: SITE_URL } : {}),
  };
  const graph = [
    organization,
    {
      "@type": "WebSite",
      name: "Little Founders Club",
      ...(SITE_URL ? { url: SITE_URL } : {}),
    },
  ];
  if (filename !== "index.html")
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          ...(SITE_URL ? { item: SITE_URL + "/" } : {}),
        },
        {
          "@type": "ListItem",
          position: 2,
          name: title.replace(" — Little Founders Club", ""),
          ...(SITE_URL ? { item: absolute(filename) } : {}),
        },
      ],
    });
  if (
    [
      "first-business.html",
      "cost-price-profit.html",
      "first-sales-pitch.html",
    ].includes(filename)
  )
    graph.push({
      "@type": "Article",
      headline: bodyDocument.querySelector("h1")?.textContent,
      description,
      author: organization,
      publisher: organization,
      ...(SITE_URL
        ? {
            mainEntityOfPage: absolute(filename),
            image: `${SITE_URL}/${imagePath}`,
          }
        : {}),
    });
  const kit = KIT_CATALOG[filename.replace(".html", "")];
  if (kit)
    graph.push({
      "@type": "Product",
      name: kit.name,
      description: kit.description,
      brand: organization,
      ...(SITE_URL ? { image: `${SITE_URL}/${kit.image}` } : {}),
    });
  const schema = document.createElement("script");
  schema.type = "application/ld+json";
  schema.dataset.seo = "true";
  schema.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph,
  }).replace(/</g, "\\u003c");
  head.append(schema);
  bodyDocument.defaultView.close();
}
function offerCard(item) {
  const actual = Object.hasOwn(KIT_CATALOG, item.id);
  const width = actual ? (item.id === "bookmark" ? 775 : 825) : 900;
  return `<article class="glass-panel offer-card" data-offer-format="${item.format}" data-offer-tags="${item.format} ${item.interests.join(" ")}"><a class="offer-art" href="${item.id}.html"><img src="${item.image}" width="${width}" height="${actual ? 720 : 900}" loading="lazy" alt="${escape(item.name)} ${actual ? "physical kit box" : "conceptual artwork — not a manufactured product"}"></a><div class="offer-copy"><span class="offer-status ${actual ? "status-quote" : ""}">${item.status}</span><p class="blog-meta">${item.format.toUpperCase()} · ${item.ages.map((age) => age.replace("-", "–")).join(" / ")} YEARS</p><h3><a href="${item.id}.html">${escape(item.name)}</a></h3><p>${escape(item.description)}</p><div class="offer-actions"><a class="text-link" href="${item.id}.html">Explore ${item.format} ${icon("arrow")}</a>${actual ? `<button class="button button-small" data-add="${item.id}">Add to cart</button>` : ""}</div></div></article>`;
}
function collection(items, books = false) {
  const filters = books
    ? [
        ["all", "All books"],
        ["reading", "Story & imagination"],
        ["money", "Money conversations"],
      ]
    : [
        ["all", "All collections"],
        ["kit", "Kits"],
        ["book", "Books"],
        ["making", "Making & design"],
        ["money", "Money & shops"],
      ];
  return `<div data-collection><div class="filter-tabs" role="group" aria-label="Filter ${books ? "books" : "collections"}">${filters.map(([id, label], index) => `<button class="collection-filter ${index === 0 ? "active" : ""}" data-collection-filter="${id}" aria-pressed="${index === 0}">${label}</button>`).join("")}</div><p class="collection-status" data-collection-status role="status">${items.length} offers shown</p><div class="offer-grid">${items.map(offerCard).join("")}</div><noscript><p>All offers are shown. Follow an offer link to explore its details.</p></noscript></div>`;
}
function finderSection() {
  const choices = [
    [
      "interest",
      "What sparks their curiosity?",
      Object.entries(INTEREST_LABELS),
    ],
    [
      "age",
      "Choose an age band",
      [
        ["6-8", "Ages 6–8"],
        ["9-11", "Ages 9–11"],
      ],
    ],
    [
      "format",
      "How would you like to explore?",
      [
        ["kit", "A hands-on kit"],
        ["book", "A read-together book"],
        ["program", "A learning pathway"],
      ],
    ],
  ];
  return `<section class="section finder-section" id="finder"><div class="container finder-layout"><div><p class="eyebrow">A PATH AS INDIVIDUAL AS THEIR IDEA.</p><h2>Find a little<br><span class="pink-text">starting point.</span></h2><p class="page-intro">Three simple choices. Thoughtful suggestions. No accounts, saved answers, or child profiles.</p><p class="small-note">For a grown-up to explore. Suggested ages are not a developmental assessment; confirm suitability before deciding.</p><a class="text-link" href="products.html">Explore everything ${icon("arrow")}</a></div><div class="glass-panel finder-surface"><p id="finder-progress" role="status">Three choices to explore</p><form id="finder-form">${choices.map(([name, legend, options]) => `<fieldset><legend>${legend}</legend><div class="choice-grid">${options.map(([value, label]) => `<label class="finder-choice"><input type="radio" name="${name}" value="${value}" required><span>${label}</span></label>`).join("")}</div></fieldset>`).join("")}<div class="finder-actions"><button type="button" class="text-link" data-finder-back hidden>Back</button><button type="button" class="button" data-finder-next disabled>Next ${icon("arrow")}</button><button type="submit" class="button" disabled>Show my paths ${icon("arrow")}</button></div><noscript><p>The interactive finder needs JavaScript. Browse <a href="kits.html">kits</a>, <a href="books.html">book concepts</a>, or <a href="academy.html">academy pathways</a> instead.</p></noscript></form><div id="finder-results" class="finder-results" hidden></div></div></div></section>`;
}
function pathwayCards() {
  return `<div class="pathway-grid">${PROGRAM_CATALOG.map((item, index) => `<article class="glass-panel pathway-card"><span class="content-number">0${index + 1}</span><span class="offer-status">Planned concept</span><h3><a href="${item.id}.html">${escape(item.name)}</a></h3><p>${item.description}</p><p class="blog-meta">SUGGESTED AGES ${item.ages.map((age) => age.replace("-", "–")).join(" / ")}</p><a class="text-link" href="${item.id}.html">Explore pathway ${icon("arrow")}</a></article>`).join("")}</div>`;
}
function academyPreview() {
  return `<section class="section academy-preview" id="academy-home"><div class="container"><div class="academy-feature"><div><p class="eyebrow">LITTLE FOUNDERS ACADEMY · IN DEVELOPMENT</p><h2>Big thinking.<br><span class="pink-text">Little steps.</span></h2><p class="page-intro">Making, money, and telling your story. Explore three proposed pathways built around curiosity and adult-supported practice.</p><a class="text-link" href="academy.html">Meet the academy concepts ${icon("arrow")}</a></div><figure class="academy-art"><img src="assets/academy-concept.webp" width="1200" height="800" loading="lazy" alt="Illustrated academy concept with Ayaan, our young co-founder in a cartoon style, sharing ideas with two imaginary child makers at a pretend shop"><figcaption>Concept illustration — not a photograph of students or a scheduled class.</figcaption></figure></div>${pathwayCards()}</div></section>`;
}
$("#discovery-home").outerHTML =
  `<section class="section discovery-home" id="discovery-home"><div class="container"><div class="section-heading heading-row"><div><p class="eyebrow">MAKE IT. READ IT. IMAGINE IT.</p><h2>More ways to say<br><span class="pink-text">“what if?”</span></h2><p>Existing kits by quotation. New books and toolkits as planned concepts. Every starting point clearly labeled.</p></div><a class="text-link" href="products.html">Explore the collections ${icon("arrow")}</a></div><div class="offer-grid home-offers">${[DISCOVERY_CATALOG[0], DISCOVERY_CATALOG[2], DISCOVERY_CATALOG[4]].map(offerCard).join("")}</div></div></section>`;
$("#finder").outerHTML = finderSection();
$("#academy-home").outerHTML = academyPreview();
const sharedTop = [
  ".svg-library",
  ".skip-link",
  ".announcement",
  ".site-header",
]
  .map((selector) => $(selector).outerHTML)
  .join("\n");
const sharedBottom = [".site-footer", "#kit-dialog", "#bag-dialog", "#toast"]
  .map((selector) => $(selector).outerHTML)
  .join("\n");
const quoteCTA = $("#join").outerHTML;
function section(selector, primary = false) {
  const clone = $(selector).cloneNode(true);
  if (primary) {
    const heading = clone.querySelector("h2");
    const h1 = document.createElement("h1");
    h1.innerHTML = heading.innerHTML;
    heading.replaceWith(h1);
  }
  return clone.outerHTML;
}
function page(filename, title, description, body) {
  const head = document.head.cloneNode(true);
  seo(head, filename, `${title} — Little Founders Club`, description, body);
  generatedPages.push(filename);
  const breadcrumb = `<nav class="container breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">${escape(title)}</span></nav>`;
  fs.writeFileSync(
    path.join(root, filename),
    `<!doctype html>\n<html lang="en">${head.outerHTML}<body class="subpage">${sharedTop}<main id="main">${breadcrumb}${body}</main>${sharedBottom}</body></html>\n`,
  );
  console.log(`Built ${filename}`);
}
const sessionPlanner = `<section class="section session-section"><div class="container"><div class="section-heading"><p class="eyebrow">A FLEXIBLE FIRST AFTERNOON.</p><h2>Small steps. Room to pause.</h2><p>Try this suggested plan across one afternoon or several shorter sessions. Timing is a starting point, not a deadline.</p></div><div class="session-grid"><article class="glass-panel"><span class="blog-meta">ABOUT 10 MINUTES</span><h3>Choose & imagine</h3><p>Look at the supplies together. Pick one thing to make, talk about who might enjoy it, and sketch a shop name. Keep the first idea small enough to finish.</p></article><article class="glass-panel"><span class="blog-meta">ABOUT 20–30 MINUTES</span><h3>Make & notice</h3><p>Make a few examples, tidy as you go, and notice which materials you use. Let your child try a different color or design without turning the session into a competition.</p></article><article class="glass-panel"><span class="blog-meta">ABOUT 10–15 MINUTES</span><h3>Play shop & reflect</h3><p>Write a practice price tag, arrange a little display, and invite a familiar grown-up to ask a question. Finish by naming one thing to try next time.</p></article></div><p class="small-note session-note">Stay nearby, supervise tools and small parts, and stop when your child wants a break. Pretend selling is a complete activity in its own right.</p></div></section>`;
const safetyGuide = `<section class="section safety-section"><div class="container safety-grid"><div><p class="eyebrow">KID-LED. GROWN-UP SUPPORTED.</p><h2>A little shop.<br>A thoughtful safety plan.</h2><p class="page-intro">Your child can lead the creative choices while you handle the parts that need an adult.</p></div><div class="glass-panel safety-checklist"><h3>Before you begin</h3><ul><li>Read the kit details and check the supplies together. Keep small parts away from children under 3 and supervise the activity.</li><li>Use an uncluttered workspace. Help with tools and pack away beads, charms, and other small materials afterward.</li><li>Start with pretend money. A grown-up manages real payments, records, customer contact, and any local or event requirements.</li><li>Keep the activity among familiar people. Don’t publish a child’s contact details, school, address, or photographs as part of a shop.</li><li>Make room for opting out. A child can enjoy making without selling, pitching, or sharing their work publicly.</li></ul><a class="text-link" href="contact.html">Ask us a kit question ${icon("arrow")}</a></div></div></section>`;
page(
  "blogs.html",
  "The journal",
  "Read original Little Founders Club articles about starting a child's first business, understanding costs and prices, and practicing a sales pitch.",
  section("#blogs", true) + section("#parent-guide") + quoteCTA,
);
page(
  "parent-guide.html",
  "For parents",
  "A practical guide to supporting your child's first business: creative choices, gentle money conversations, session ideas, and adult supervision.",
  section("#parent-guide", true) +
    sessionPlanner +
    safetyGuide +
    section("#testimonials") +
    quoteCTA,
);
page(
  "testimonials.html",
  "Parent testimonials",
  "Share genuine Little Founders Club kit feedback. Parent testimonials are published only after feedback verification and permission.",
  section("#testimonials", true) + section("#parent-guide") + quoteCTA,
);

const articles = [
  {
    slug: "first-business",
    intro:
      "A child’s first business can start at the kitchen table, with one small idea and a grown-up who is willing to ask questions. Begin with curiosity, not a sales target.",
    takeaway:
      "Choose one creation, make a small batch, and try a pretend shop before planning any real selling.",
    sections: [
      [
        "Start with what they enjoy",
        `<p>Ask what your child likes making and who might enjoy it. A bookmark for a reader or a bracelet in a friend’s favorite colors is easier to picture than a big shop with lots of products. Give them a couple of manageable choices, then let the final idea be theirs.</p><p>You don’t need a finished business plan. One sentence is enough: we make colorful bookmarks for people who love stories. If your child changes their mind after trying a design, treat that as useful information rather than a mistake.</p>`,
      ],
      [
        "Make a small batch first",
        `<p>Try two or three creations before making more. Notice which supplies are used, which steps need an adult, and which design your child enjoys repeating. Keep the examples together so they can compare them and decide what feels ready to show.</p><p>Resist fixing every uneven line. Ask what they like about their work and what they would change. A first session is a chance to experiment with materials and decisions, not a promise of a perfect product.</p>`,
      ],
      [
        "Give the shop a little identity",
        `<p>Help your child choose a short shop name and a simple sign. Invite them to explain the colors or words they picked. A familiar name or a playful drawing can make the display feel personal without needing a logo, website, or social account.</p><p>Arrange a small table with the creations, a practice price tag, and space to talk. Avoid putting a child’s personal information on signs or online. Adults should manage any contact with customers.</p>`,
      ],
      [
        "Practice before selling",
        `<p>Invite a familiar grown-up to visit a pretend shop. Use play money and try a friendly introduction. The visitor can ask what the item is, how it was made, and what it costs. Keep the questions short and let your child answer in their own words.</p><p>If you later decide to sell, a parent should check the setting, handle payments, and confirm any event or local requirements. Sales are not guaranteed, and there is no requirement to move beyond a pretend shop.</p>`,
      ],
      [
        "Finish with a useful question",
        `<p>At the end, ask what felt fun, what felt hard, and what they would try next time. Write down one small next step, such as testing a different color or making the price sign easier to read. Stop while there is still room for curiosity.</p><p>Want a hands-on starting point? Explore <a href="bookmark.html">Bookmark & Sticker Co.</a> or <a href="bracelet.html">Bracelet & Charm Studio</a>, and choose based on your child’s interests. Kit pricing and availability are confirmed by quotation.</p>`,
      ],
    ],
  },
  {
    slug: "cost-price-profit",
    intro:
      "Money words become easier to discuss when they belong to something your child made. Use small numbers and pretend money to explore the difference between what an item costs and what someone pays for it.",
    takeaway:
      "Cost is what you spend, price is what a customer pays, and profit depends on all the costs you include.",
    sections: [
      [
        "Begin with a materials list",
        `<p>Put one finished creation beside its supplies. Ask what was used: a blank bookmark, a few stickers, a little tape, or some beads. Write each material on a short list and talk about which supplies can be used again and which are used up.</p><p>For an early exercise, use rounded practice amounts rather than searching for a perfectly precise calculation. Later, a grown-up can help divide the cost of a pack of supplies across the items it makes.</p>`,
      ],
      [
        "Three words, one practice example",
        `<p><strong>Cost</strong> is the money spent making an item. <strong>Price</strong> is the amount a customer is asked to pay. <strong>Profit</strong> is what remains after subtracting the relevant costs from the money received.</p><div class="article-callout"><h3>Illustrative learning example — not kit pricing</h3><p>Imagine materials for one bookmark cost ₹10 and a pretend customer pays ₹15. In this simplified example, ₹15 − ₹10 = ₹5 remains before any other costs.</p></div><p>These amounts are invented only for the activity. They are not Little Founders Club kit prices or a suggested selling price. Real costs might also include packaging, wasted materials, event fees, transport, or payment charges.</p>`,
      ],
      [
        "Count together, then explain",
        `<p>Use fifteen pretend coins or counters. Put ten aside for the practice materials cost and count the five that remain. Ask your child to explain where each group went. This makes subtraction visible without making the conversation a test.</p><p>Try changing one number. What happens if the materials cost more? What if the price is lower than the cost? You can explore a loss calmly as a learning example, without expecting your child to manage real financial risk.</p>`,
      ],
      [
        "A price is also a decision",
        `<p>Talk about what someone receives, how carefully the item is made, and whether the price is clear. A high number doesn’t automatically make a product better, and a low number doesn’t always cover its costs.</p><p>Choose a practice price together and write it clearly on a tag. If the family decides to sell, an adult should check the actual costs, supervise pricing, and manage money. Keep expectations realistic; there is no promised income or guaranteed sale.</p>`,
      ],
      [
        "Keep a simple record",
        `<p>Draw three columns on paper: materials, money received, and money spent. After a pretend shop session, review the entries together. Ask what was counted and what might have been missed rather than correcting every answer at once.</p><p>When you are ready to explore a kit, use the <a href="cart.html">cart</a> to choose quantities and ask for a quotation. We’ll confirm kit prices, availability, shipping charges, and delivery timelines on WhatsApp; the practice example above is separate from that quotation.</p>`,
      ],
    ],
  },
  {
    slug: "first-sales-pitch",
    intro:
      "A first sales pitch doesn’t need to sound like an advertisement. It can be a short conversation about something your child made, with room to listen and a grown-up nearby.",
    takeaway:
      "Practice what it is, how it was made, and who might enjoy it. Listening matters as much as speaking.",
    sections: [
      [
        "Start with a familiar listener",
        `<p>Choose a parent, guardian, or familiar adult for the first practice conversation. Ask the listener to be interested, patient, and ready to wait while your child finds the words. Keep the setting relaxed and the audience small.</p><p>If your child would rather draw a sign, point to their creation, or have you stand beside them, start there. Confidence grows at different speeds, and there is no need to turn a practice pitch into a performance.</p>`,
      ],
      [
        "Try a three-part introduction",
        `<p>Use three simple prompts: what is it, what did you do, and who might enjoy it? Let your child choose the words rather than memorizing a polished script. A sentence or two is plenty for a first try.</p><div class="article-callout"><h3>Practice wording — not a customer testimonial</h3><p>For example: I made this colorful bookmark. I chose the stickers and drew the pattern. It could be a gift for someone who likes reading.</p></div><p>The example is only a role-play starting point. Your child can replace it with an explanation that sounds like them. If the price is part of the practice, use a clearly marked pretend price.</p>`,
      ],
      [
        "Make space for questions",
        `<p>Try one question at a time: which colors can I choose, or how did you make the pattern? Encourage your child to listen to the whole question before answering. It is okay to say they don’t know and ask an adult for help.</p><p>Questions can lead to useful ideas, such as showing a second design or making the sign easier to read. Avoid promising custom orders, delivery, or features that the family hasn’t actually agreed to provide.</p>`,
      ],
      [
        "Practice a polite no",
        `<p>A visitor may enjoy looking without buying. Rehearse a simple thank-you and let the conversation end comfortably. Buying is a choice, not a reward that a child is owed for making something.</p><p>Do not ask a child to pressure friends or relatives. If a real shop session is planned, a grown-up should manage customer contact and payments, check the setting, and make sure everyone feels comfortable.</p>`,
      ],
      [
        "Notice the effort, not just the sale",
        `<p>Afterward, name something specific: a clear explanation, patient listening, or trying again after forgetting a word. Ask which question they enjoyed and which one they would like to practice next time.</p><p>Keep the next attempt small. Swap roles, try a different familiar listener, or change one sentence. The <a href="parent-guide.html">parent guide</a> has session ideas and safety reminders, and our <a href="blogs.html">journal</a> includes more ways to connect making with thoughtful business conversations.</p>`,
      ],
    ],
  },
];
for (const article of articles) {
  const card = document
    .querySelector(`.blog-card a[href="${article.slug}.html"]`)
    .closest(".blog-card");
  const title = card.querySelector("h3").textContent;
  const image = card.querySelector("img").cloneNode(true);
  image.removeAttribute("loading");
  const contents = article.sections
    .map(
      ([heading], index) =>
        `<li><a href="#article-part-${index + 1}">${heading}</a></li>`,
    )
    .join("");
  const body = article.sections
    .map(
      ([heading, text], index) =>
        `<section id="article-part-${index + 1}"><h2>${heading}</h2>${text}</section>`,
    )
    .join("");
  const related = [...document.querySelectorAll(".blog-card")]
    .filter((item) => item !== card)
    .map((item) => item.outerHTML)
    .join("");
  page(
    `${article.slug}.html`,
    title,
    article.intro,
    `<article class="section container journal-article"><header class="article-header"><a class="text-link" href="blogs.html">${icon("arrow")} Back to the journal</a><p class="eyebrow">${card.querySelector(".blog-meta").textContent}</p><h1>${title}</h1><p class="page-intro">${article.intro}</p><p class="article-byline">Little Founders Club journal · Practical ideas for grown-ups</p><div class="glass-panel article-cover">${image.outerHTML}</div></header><div class="article-layout"><aside class="glass-panel article-toc"><h2>In this article</h2><ol>${contents}</ol><a class="text-link" href="parent-guide.html">Parent guide ${icon("arrow")}</a></aside><div class="article-body">${body}<div class="glass-panel article-takeaway"><p class="eyebrow">TAKE ONE LITTLE STEP.</p><h2>Try this next</h2><p>${article.takeaway}</p><a class="text-link" href="kits.html">Explore the kits ${icon("arrow")}</a></div><p class="small-note">Educational activity ideas, not financial advice. Grown-ups should supervise tools, small parts, customer contact, and payments. There is no guaranteed sales outcome.</p></div></div></article><section class="section container related-articles"><div class="section-heading"><p class="eyebrow">KEEP THE IDEAS GOING.</p><h2>Another little read?</h2></div><div class="blog-grid">${related}</div></section>` +
      quoteCTA,
  );
}
page(
  "kits.html",
  "Our kits",
  "Explore hands-on first business kits for ages 6–11. Add kits to your cart and request pricing on WhatsApp.",
  section("#kits", true) + section(".inside-section") + quoteCTA,
);
page(
  "about.html",
  "Our story",
  "Meet Ayaan and Mom, the co-founders behind Little Founders Club. Big ideas. Real biz.",
  section("#our-story", true) +
    section(".parents-section") +
    section("#parent-guide") +
    section("#testimonials") +
    quoteCTA,
);
page(
  "how-it-works.html",
  "How it works",
  "Create, brand, price, and sell. Explore the four steps behind a child's first business and find answers for parents.",
  section("#how-it-works", true) +
    section(".inside-section") +
    sessionPlanner +
    section("#questions") +
    quoteCTA,
);
page(
  "cart.html",
  "Your cart",
  "Choose your Little Founders Club kits and quantities, then request a quotation on WhatsApp.",
  `<section class="section container cart-page"><p class="eyebrow">THEIR NEXT BIG ADVENTURE.</p><h1>Your cart. <span class="pink-text">Big possibilities.</span></h1><p class="page-intro">A first business, chosen by you. Fine-tune your quantities and let’s talk.</p><div class="cart-page-layout"><div class="glass-panel cart-products"><h2 class="visually-hidden">Selected kits</h2><div id="cart-page-items" data-cart-items><p class="bag-empty">Your cart is loading.</p></div><a class="text-link" href="kits.html">Keep exploring ${icon("arrow")}</a></div><aside class="glass-panel cart-summary" aria-label="Quotation summary"><p class="eyebrow">ONE MESSAGE. ALL YOUR KITS.</p><h2>Ready for a quotation?</h2><div class="cart-totals"><span>Total quantity</span><strong data-cart-count>0 kits</strong></div><p>Kit prices, availability, delivery timelines, and shipping charges are confirmed in your quotation.</p><a class="button whatsapp-button cart-quote" target="_blank" rel="noopener noreferrer" hidden>Request quotation on WhatsApp ${icon("chat")}</a><p class="small-note">Opens WhatsApp at +91 84250 47309 with your kits and quantities. Review the message, then press Send. No payment or order is made here.</p><a class="text-link" href="contact.html">Need a little help? ${icon("arrow")}</a></aside></div><noscript><p>JavaScript is needed for the cart. You can <a href="https://wa.me/918425047309" target="_blank" rel="noopener noreferrer">contact us on WhatsApp</a> instead.</p></noscript></section>`,
);
page(
  "contact.html",
  "Contact & quotations",
  "Ask about kits, pricing, shipping, or group enquiries. Request a quotation on WhatsApp at +91 84250 47309.",
  contactPage(),
);
page(
  "request-kit.html",
  "Request a Founders Kit",
  "Request a Little Founders Club Founders Kit for ages 6–11. Choose a kit and quantity, then confirm pricing and delivery on WhatsApp.",
  requestKitPage(),
);
function requestKitPage() {
  const kits = Object.entries(KIT_CATALOG)
    .map(
      ([id, kit]) =>
        `<article class="glass-panel request-kit"><img src="${kit.image}" width="${id === "bookmark" ? 775 : 825}" height="720" loading="lazy" alt="${escape(kit.name)} kit box"><p class="blog-meta">${kit.category}</p><h3>${escape(kit.name)}</h3><p>${escape(kit.description)}</p><a class="text-link" href="${id}.html">See what’s inside ${icon("arrow")}</a></article>`,
    )
    .join("");
  const steps = [
    "Choose a kit and how many you’d like.",
    "Review the message preview we prepare for you.",
    "Press Send in WhatsApp. We reply with pricing, availability, and delivery.",
  ];
  return `<section class="section container request-page"><div class="contact-grid"><div class="contact-copy"><p class="eyebrow">A WHOLE LITTLE BUSINESS. IN ONE HAPPY BOX.</p><h1>Request your<br><span class="pink-text">Founders Kit.</span></h1><p class="page-intro">Supplies to make it, a playbook to price it, and a shop sign to sell it. Tell us which kit and how many — we’ll confirm the details with you on WhatsApp.</p><figure class="glass-panel request-art"><img src="assets/founders-kit.webp" width="1400" height="980" fetchpriority="high" alt="Little Founders Club packaging with beads, bracelets, and markers"><figcaption>An idea today. A little shop tomorrow.</figcaption></figure></div><form id="request-form" class="glass-panel contact-form" data-inquiry-form="request" method="post"><p class="eyebrow">YOU REVIEW. YOU CHOOSE TO SEND.</p><h2>Your kit request</h2><p>Optional adult details, a visible preview, and a separate step to open WhatsApp. Do not include a child’s personal information.</p><label for="request-kit">Choose your Founders Kit</label><select id="request-kit" name="kit">${Object.entries(
    KIT_CATALOG,
  )
    .map(([id, kit]) => `<option value="${id}">${escape(kit.name)}</option>`)
    .join(
      "",
    )}<option value="both">Both kits</option></select><label for="request-quantity">How many of each kit?</label><input id="request-quantity" name="quantity" type="number" inputmode="numeric" min="1" max="99" step="1" value="1" required><label for="request-name">Parent / guardian name <span>(optional)</span></label><input id="request-name" name="name" maxlength="80" autocomplete="name"><label for="request-city">Delivery city <span>(optional)</span></label><input id="request-city" name="city" maxlength="80" autocomplete="address-level2"><label for="request-note">Anything else? <span>(optional)</span></label><textarea id="request-note" name="note" maxlength="300" rows="3" placeholder="Gift timing, a group size, or a question — without child details"></textarea><label class="adult-consent"><input type="checkbox" name="adult" required> I am age 18 or older and manage this kit request as an adult.</label><button id="request-submit" class="button" type="submit" disabled>Prepare my kit request ${icon("arrow")}</button><p class="small-note">Prices, availability, shipping charges, and delivery timelines are confirmed in your quotation. This website does not store these fields; opening WhatsApp shares the prepared text with that service.</p><p id="request-status" data-form-status class="form-status" role="status" hidden></p><section class="message-panel" data-preview-panel hidden><h3>Your message preview</h3><pre data-message-preview></pre><a id="request-whatsapp" data-message-link class="button whatsapp-button" target="_blank" rel="noopener noreferrer" hidden>Open WhatsApp ${icon("chat")}</a><p class="small-note">Review again and press Send in WhatsApp yourself. Preparing this preview does not place an order or take a payment.</p></section><noscript><p>The preview needs JavaScript. <a href="https://wa.me/918425047309" target="_blank" rel="noopener noreferrer">Request your kit on WhatsApp</a> instead.</p></noscript></form></div><div class="request-more"><h2 class="request-heading">Two kits. One big first step.</h2><div class="request-kits">${kits}<div class="glass-panel request-steps"><h3>How your request works</h3><ol>${steps.map((step) => `<li>${step}</li>`).join("")}</ol></div></div></div></section>`;
}
function inquiryForm(affiliate = false) {
  const prefix = affiliate ? "affiliate" : "contact";
  const input = (name, label, length, autocomplete = "off") =>
    `<label for="${prefix}-${name}">${label} <span>(optional)</span></label><input id="${prefix}-${name}" name="${name}" maxlength="${length}" autocomplete="${autocomplete}">`;
  const selections = [
    { id: "cart", name: "My cart / help choosing", intent: "kit" },
    ...DISCOVERY_CATALOG.map((item) => ({
      ...item,
      intent: Object.hasOwn(KIT_CATALOG, item.id) ? "kit" : "concept",
    })),
    ...PROGRAM_CATALOG.map((item) => ({ ...item, intent: "academy" })),
  ];
  return `<form id="${prefix}-form" class="glass-panel contact-form" data-inquiry-form="${affiliate ? "affiliate" : "contact"}" method="post"><p class="eyebrow">YOU REVIEW. YOU CHOOSE TO SEND.</p><h2>${affiliate ? "Introduce your partnership idea" : "Prepare your inquiry"}</h2><p>Optional adult details, a visible preview, and a separate step to open WhatsApp. Do not include a child’s personal information.</p>${input("name", "Adult name", 80, "name")}${input("city", "City", 80, "address-level2")}${affiliate ? `${input("business", "Business / organization", 120, "organization")}${input("website", "Public channel or website", 160)}<label for="affiliate-channel">Intended promotional channel <span>(optional)</span></label><select id="affiliate-channel" name="channel"><option value="">Not decided yet</option><option value="social">Social media</option><option value="website">Website / journal</option><option value="community">Adult community</option><option value="education">Education / school network</option></select>` : `<label for="contact-intent">Type of inquiry</label><select id="contact-intent" name="intent"><option value="kit">Existing kit quotation</option><option value="concept">Planned product / book interest</option><option value="academy">Academy pathway inquiry</option></select><label for="contact-kit">Choose an offer or pathway</label><select id="contact-kit" name="kit">${selections.map((item) => `<option value="${item.id}" data-intent="${item.intent}">${escape(item.name)}${item.intent !== "kit" ? " — Planned concept" : ""}</option>`).join("")}</select>`}<label for="${prefix}-note">Anything else? <span>(optional)</span></label><textarea id="${prefix}-note" name="note" maxlength="300" rows="3" placeholder="A question or idea, without child details"></textarea><label class="adult-consent"><input type="checkbox" name="adult" required> I am age 18 or older and manage this inquiry as an adult.${affiliate ? " I understand this is an application for review, not acceptance or an agreed commercial arrangement." : ""}</label><button id="${prefix}-submit" class="button" type="submit" disabled>Prepare message preview ${icon("arrow")}</button><p class="small-note">This website does not store inquiry or application fields. Only cart selections use local device storage. Opening WhatsApp shares the prepared text with that service; review its privacy practices before continuing.</p><p id="${prefix}-status" data-form-status class="form-status" role="status" hidden></p><section class="message-panel" data-preview-panel hidden><h3>Your message preview</h3><pre data-message-preview></pre><a id="${prefix}-whatsapp" data-message-link class="button whatsapp-button" target="_blank" rel="noopener noreferrer" hidden>Open WhatsApp ${icon("chat")}</a><p class="small-note">Review again and press Send in WhatsApp yourself. No order, enrollment, or application is submitted by preparing this preview.</p></section><noscript><p>The preview needs JavaScript. <a href="https://wa.me/918425047309" target="_blank" rel="noopener noreferrer">Contact us on WhatsApp</a> instead.</p></noscript></form>`;
}
function contactPage() {
  return `<section class="section container contact-section"><div class="contact-grid"><div class="contact-copy"><p class="eyebrow">BIG QUESTIONS. A LITTLE CONVERSATION.</p><h1>Let’s start<br>with <span class="pink-text">curiosity.</span></h1><p class="page-intro">Ask for an existing kit quotation, express interest in a planned book or toolkit, or explore an academy concept.</p><div class="glass-panel contact-card">${icon("chat")}<h2>Find us on WhatsApp</h2><a class="contact-number" href="https://wa.me/918425047309" target="_blank" rel="noopener noreferrer">+91 84250 47309</a><p>Pricing and availability are confirmed in conversation. Planned offers are not available for purchase or enrollment here.</p></div><p class="small-note">A grown-up manages all inquiries. For partnerships, use the <a href="affiliates.html">affiliate application</a>. <a href="privacy.html">Read the privacy draft</a>.</p></div>${inquiryForm()}</div></section>`;
}
page(
  "products.html",
  "Explore the collections",
  "Discover existing first business kits, planned toolkit and book concepts, and a three-step finder for ages 6–11.",
  `<section class="section container collection-page"><div class="section-heading"><p class="eyebrow">CURIOSITY HAS MORE THAN ONE SHAPE.</p><h1>Their idea.<br><span class="pink-text">Their little path.</span></h1><p>Explore two existing kits by quotation and four planned concepts. No checkout, preorder, or confirmed inventory is offered on this website.</p><div class="hub-links"><a class="text-link" href="kits.html">Existing kits ${icon("arrow")}</a><a class="text-link" href="books.html">Book concepts ${icon("arrow")}</a><a class="text-link" href="academy.html">Academy pathways ${icon("arrow")}</a><a class="text-link" href="#finder">Help me choose ${icon("arrow")}</a></div></div><figure class="brand-art"><img src="assets/founders-marquee.webp" width="1150" height="725" loading="lazy" alt="Little Founders Club marquee artwork with Ayaan — put an idea in, make it, price it and send a real business out"><figcaption>Ideas in. Business out — concept artwork for the collections.</figcaption></figure>${collection(DISCOVERY_CATALOG)}</section>` +
    finderSection() +
    quoteCTA,
);
page(
  "books.html",
  "Books for little big thinkers",
  "Explore two planned Little Founders Club book concepts for read-together stories and gentle money conversations. Express interest, not a preorder.",
  `<section class="section container collection-page"><div class="section-heading"><p class="eyebrow">A LITTLE READ. A BIG CONVERSATION.</p><h1>Stories to imagine.<br><span class="pink-text">Ideas to explore.</span></h1><p>Two proposed books, still in development. Covers are conceptual artwork; manuscripts, formats, publication dates, and prices are not confirmed.</p><a class="text-link" href="products.html#finder">Find a starting point ${icon("arrow")}</a></div>${collection(
    DISCOVERY_CATALOG.filter((item) => item.format === "book"),
    true,
  )}</section>` + quoteCTA,
);
page(
  "academy.html",
  "Little Founders Academy",
  "Explore three planned academy pathways in making, pretend markets, and communication. Proposed scope only; no enrollment or schedule is confirmed.",
  `<section class="section container academy-page"><div class="section-heading"><p class="eyebrow">PROPOSED PATHWAYS. ROOM TO GROW.</p><h1>A little lab for<br><span class="pink-text">big possibilities.</span></h1><p>Little Founders Academy is a planned concept, not an operating class schedule. Discover proposed learning scope and ask an adult-led question.</p></div><figure class="academy-art academy-wide"><img src="assets/academy-concept.webp" width="1200" height="800" fetchpriority="high" alt="Illustrated academy scene with our cartoon co-founder Ayaan and imaginary makers around a pretend market"><figcaption>Concept illustration — cartoon founder and imaginary characters, not real students or a delivered program.</figcaption></figure>${pathwayCards()}<div class="glass-panel concept-notice"><h2>Before you plan a session</h2><p>Delivery format, facilitators, materials, duration, age suitability, accessibility support, fees, and scheduling remain to be confirmed. No certification, promised result, or enrollment is offered here.</p><a class="text-link" href="parent-guide.html">Activities to try together now ${icon("arrow")}</a></div></section>` +
    quoteCTA,
);
for (const item of [
  ...DISCOVERY_CATALOG.filter((offer) => offer.status === "Planned concept"),
  ...PROGRAM_CATALOG,
]) {
  const program = item.format === "program";
  const intent = program ? "academy" : "concept";
  page(
    `${item.id}.html`,
    item.name,
    `${item.description} Planned concept only; express interest on WhatsApp without placing an order or enrolling.`,
    `<section class="section container concept-page"><div class="concept-detail"><figure class="concept-art glass-panel"><img src="${item.image}" width="${program ? 1200 : 900}" height="${program ? 800 : 900}" fetchpriority="high" alt="${escape(item.name)} conceptual ${program ? "academy illustration with our cartoon founder and imaginary characters" : "artwork — not a manufactured product"}"><figcaption>Conceptual artwork. ${program ? "Not a real class or student photograph." : "Packaging, contents, and publication format are illustrative, not confirmed."}</figcaption></figure><div class="concept-copy"><span class="offer-status">Planned concept</span><p class="eyebrow">${program ? "ACADEMY PATHWAY" : item.format.toUpperCase() + " CONCEPT"} · SUGGESTED AGES ${item.ages.map((age) => age.replace("-", "–")).join(" / ")}</p><h1>${escape(item.name)}</h1><p class="page-intro">${item.description}</p><a class="button" href="contact.html?intent=${intent}&amp;offer=${item.id}">${program ? "Prepare an academy inquiry" : "Express interest"} ${icon("arrow")}</a><p class="small-note">You review a message before choosing to open WhatsApp. This is not a purchase, preorder, reservation, or enrollment.</p><div class="glass-panel concept-notice"><h2>${program ? "Proposed learning pathway" : "Proposed learning scope"}</h2><ol>${item.scope.map((step) => `<li>${step}</li>`).join("")}</ol></div></div></div><div class="concept-support"><article class="glass-panel"><h2>Explore at your own pace</h2><p>${program ? "The proposed sequence is notice, practice, and reflect. Delivery format and timing are not decided; a parent or educator can ask how it might fit their setting." : item.format === "book" ? "The intended direction is read-together learning with pauses for discussion. Manuscript, page count, language editions, publication format, and dates are not approved." : "Illustrated materials show a direction, not a guaranteed contents list. Final materials, quantities, packaging, and activity instructions remain in development."}</p><p>These age bands are suggestions, not an assessment. An adult should consider reading level, tools, small parts, and the child’s comfort.</p></article><article class="glass-panel"><h2>What remains to be confirmed</h2><p>Availability, pricing, final scope, delivery arrangements, accessibility support, and any applicable terms need confirmation before a future commitment. No inventory, schedule, outcome, or certification is promised.</p><a class="text-link" href="${item.resource}">Try a related journal activity ${icon("arrow")}</a><a class="text-link" href="${program ? "academy.html" : item.format === "book" ? "books.html" : "products.html"}">Explore related ${program ? "pathways" : "collections"} ${icon("arrow")}</a></article></div><section class="related-resources"><h2>A useful place to start today</h2><p>Explore the <a href="parent-guide.html">parent guide</a>, <a href="blogs.html">journal</a>, or <a href="kits.html">existing kits by quotation</a>. Making and pretend selling are worthwhile without any sales target.</p></section></section>` +
      quoteCTA,
  );
}
page(
  "affiliates.html",
  "Thoughtful partnership applications",
  "Adults and organizations can prepare a WhatsApp application for a potential Little Founders Club partnership. No commission or automatic acceptance is promised.",
  `<section class="section container affiliate-page"><div class="contact-grid"><div><p class="eyebrow">SHARED CURIOSITY. THOUGHTFUL CONNECTIONS.</p><h1>Good ideas.<br><span class="pink-text">Grown-up partners.</span></h1><p class="page-intro">Have an adult audience that enjoys creative learning? Introduce your channel and your partnership idea for review.</p><div class="glass-panel concept-notice"><span class="offer-status">Applications only</span><h2>A conversation, not a contract</h2><p>Submitting an application does not mean acceptance. We have not published commission rates, eligibility criteria, payouts, referral tracking, or an active affiliate scheme.</p><p>Any commercial terms require a separate approved agreement. There are no earnings promises, automatic referrals, tracking cookies, or payments on this site.</p></div><h2 class="affiliate-subheading">A thoughtful introduction</h2><p>Describe your adult audience, intended public promotional channel, and why the club is relevant. Do not share child data, private audience lists, passwords, or account credentials.</p><p>Disclose any material relationship clearly if an agreement is approved, follow applicable advertising rules, and never present concept offers as available products.</p><a class="text-link" href="affiliate-disclosure.html">Read the affiliate disclosure draft ${icon("arrow")}</a></div>${inquiryForm(true)}</div></section>`,
);

const legalDrafts = [
  {
    id: "terms",
    title: "Terms & conditions",
    intro:
      "Draft description of this inquiry-only website. It is not a completed purchase agreement.",
    sections: [
      [
        "Website purpose and offer status",
        "Little Founders Club presents educational resources, existing kits by quotation, and explicitly planned concepts. The website does not process checkout, payments, confirmed orders, preorders, reservations, or academy enrollment. Cart selections and WhatsApp messages are inquiries only.",
      ],
      [
        "Adults, supervision, and safe use",
        "An adult age 18 or older should manage inquiries, tools, small parts, customer contact, and payments. Do not submit a child’s identifying details. Educational examples are not financial advice or promises of sales, earnings, or developmental outcomes.",
      ],
      [
        "Before any future order",
        "Confirm the business identity, final product contents, availability, total price, taxes where applicable, delivery costs and timing, and applicable cancellation and return terms directly before agreeing to an order. A quotation inquiry does not establish that agreement.",
      ],
      [
        "Content and third-party services",
        "Generated imagery is labeled conceptual; it does not prove inventory, publication, or delivered programs. Journal content is educational. WhatsApp and Google Fonts are third-party services with their own practices. Intellectual-property permissions and any licensing terms require business and professional review.",
      ],
      [
        "Rights and unresolved provisions",
        "Nothing in this draft is intended to exclude statutory consumer rights. Business entity, registered address, support email, governing jurisdiction, dispute process, applicable consumer requirements, and responsibility for future transactions are unresolved. No liability waiver or guessed legal deadline is imposed by this draft.",
      ],
    ],
  },
  {
    id: "privacy",
    title: "Privacy information",
    intro:
      "Draft explanation of actual website behavior and unresolved business data responsibilities.",
    sections: [
      [
        "Cart data on your device",
        "The cart stores only kit IDs and quantities in localStorage under little-founders-cart-v2. It can read an older little-founders-kit-list-v1 entry for migration. Storage persists until changed or cleared on the device; remove items or use browser site-data controls to clear it. Storage may be unavailable in some browsers, in which case the cart lasts for that visit.",
      ],
      [
        "Finder, inquiry, and application fields",
        "Finder choices are used in memory to generate suggestions and are not saved by this website. Optional adult inquiry and affiliate fields are used to create a visible message preview. They are not stored in website storage or submitted to this server. Avoid child information, sensitive records, and credentials.",
      ],
      [
        "WhatsApp processing",
        "Choosing Open WhatsApp includes the prepared text in a wa.me URL and passes it to WhatsApp. Preparing a preview does not send a message. You must press Send in WhatsApp. WhatsApp may process account, device, and message data under its own policies; URL text may also appear in browser history. Business handling and retention of received messages must be confirmed.",
      ],
      [
        "Fonts, requests, and hosting uncertainty",
        "This website requests DM Sans and Fredoka from Google Fonts, including fonts.googleapis.com and fonts.gstatic.com. Those requests disclose network and browser information to the provider. Website hosting or infrastructure may retain access logs; the future host, log contents, access controls, and retention period are not confirmed. No analytics, affiliate tracking, or website-set tracking cookies are implemented.",
      ],
      [
        "Contacts, rights, and retention to confirm",
        "The responsible business entity, address, support email, privacy contact, applicable jurisdiction, legal basis, request procedures, message retention, and hosting-log responsibilities remain unresolved. Ask through the contact page before sharing sensitive information. This draft does not replace an approved privacy notice or promise a legal response timeline.",
      ],
    ],
  },
  {
    id: "shipping-returns",
    title: "Shipping & returns information",
    intro:
      "Confirm applicable terms directly before ordering. This page is not an approved shipping or refund policy.",
    sections: [
      [
        "No order is placed here",
        "The quotation cart requests a conversation. No payment or confirmed order is taken on the website. Planned products, book concepts, and academy pathways cannot be ordered or reserved here.",
      ],
      [
        "Confirm before agreeing to an order",
        "Ask for delivery coverage, dispatch arrangements, estimated delivery timing, carrier details where relevant, shipping charges, taxes, packaging, and how delays or loss would be handled. No dispatch date, delivery guarantee, or shipping price is published in this draft.",
      ],
      [
        "Cancellation and returns remain unresolved",
        "Ask the business to confirm cancellation, return eligibility, any exclusions, the process and costs for returning goods, inspection arrangements, and refund method and timing before committing. No return window, refund amount, remedy, or fee is invented here. Statutory rights remain unaffected.",
      ],
      [
        "If something is wrong",
        "An adult can contact Little Founders Club on WhatsApp to describe an issue without sharing child details. Ask what order reference or evidence is needed and use private channels appropriately. Applicable remedies must be determined under approved terms and the relevant law.",
      ],
      [
        "Business details still needed",
        "Business entity, dispatch and return addresses, support email, governing jurisdiction, operational responsibilities, and approved shipping, cancellation, return, and refund policies require confirmation and professional review.",
      ],
    ],
  },
  {
    id: "affiliate-disclosure",
    title: "Affiliate disclosure",
    intro:
      "Draft disclosure for application-only partnership inquiries. No active commission arrangement is represented.",
    sections: [
      [
        "Current application-only status",
        "Adults can prepare a WhatsApp application for a potential partnership. There is no automatic acceptance, published commission, referral tracking, payout facility, or active affiliate contract on this website.",
      ],
      [
        "Separate agreement required",
        "Any eligibility, permitted channels, commercial terms, approvals, commission calculation, payment process, or termination provisions would need a separate approved agreement. An application, message preview, or initial conversation does not establish these terms.",
      ],
      [
        "Proposed disclosure expectations",
        "If a material relationship is approved, promotional content should disclose it clearly and prominently, close to the relevant content, in wording the audience can understand. Applicable advertising and platform rules must be checked. Do not hide a disclosure behind vague labels or present planned concepts as available products.",
      ],
      [
        "Honest, adult-directed communication",
        "No earnings or sales result is promised. Avoid fabricated reviews, unverified claims, and collection of child details. Applicants should describe a public adult-facing channel, not share audience lists or account access. No tracking cookies are implemented here.",
      ],
      [
        "Unresolved operating details",
        "Business entity, address, support email, governing jurisdiction, advertising compliance responsibilities, approval process, and any future commercial policy require business confirmation and professional review.",
      ],
    ],
  },
  {
    id: "accessibility",
    title: "Accessibility information",
    intro:
      "Draft description of implemented accessibility measures. No certification or universal-conformance claim is made.",
    sections: [
      [
        "Implemented measures",
        "Pages use semantic headings, a skip link, visible keyboard focus, labeled form controls, alternative text for meaningful images, and native dialogs with visible close buttons. Navigation and layouts adapt to narrow screens, with scrollable dialog content and menus.",
      ],
      [
        "Motion and progressive content",
        "The website honors reduced-motion preferences. IntersectionObserver reveals are decorative; content is visible without JavaScript. Articles, offer details, and direct contact links remain available. The cart, filters, finder, and message previews require JavaScript; alternatives are supplied in page content.",
      ],
      [
        "Ways to ask for help",
        "An adult can use the contact page or WhatsApp number +91 84250 47309 to describe a page or interaction that is difficult to use. Please include the route and device context if comfortable, without a child’s personal details. A support email and alternative contact process remain to be confirmed.",
      ],
      [
        "Limitations and third parties",
        "Browser, assistive-technology, and third-party WhatsApp experiences vary. Concept program delivery and accessibility support are not finalized. Implemented measures and testing do not establish certification or guarantee that every combination is covered.",
      ],
      [
        "Accountability still to confirm",
        "Business entity, address, support email, governing jurisdiction, accessibility responsibility, future review process, and applicable standards require confirmation and professional review. This draft does not promise a remediation deadline.",
      ],
    ],
  },
];
for (const draft of legalDrafts) {
  page(
    `${draft.id}.html`,
    `${draft.title} — draft`,
    `${draft.intro} Legal draft pending business details and professional review.`,
    `<article class="section container legal-page"><header><p class="eyebrow">LEGAL DRAFT · NOT LAUNCH-READY</p><h1>${draft.title}</h1><div class="legal-notice glass-panel"><strong>Legal draft — pending business details and professional review.</strong><p>${draft.intro}</p><p>Unresolved: business entity, address, support email, governing jurisdiction, shipping/refund policies, and retention responsibilities. These must be confirmed before production use.</p></div></header><nav class="legal-toc" aria-label="On this draft"><h2>On this page</h2><ol>${draft.sections.map(([title], index) => `<li><a href="#legal-part-${index + 1}">${title}</a></li>`).join("")}</ol></nav><div class="legal-body">${draft.sections.map(([title, text], index) => `<section id="legal-part-${index + 1}"><h2>${title}</h2><p>${text}</p></section>`).join("")}</div><div class="legal-next"><p>Do not treat this unfinished draft as acceptance of a purchase agreement.</p><a class="text-link" href="contact.html">Ask a grown-up business question ${icon("arrow")}</a><a class="text-link" href="terms.html">Terms draft ${icon("arrow")}</a><a class="text-link" href="privacy.html">Privacy draft ${icon("arrow")}</a></div></article>`,
  );
}
for (const [id, kit] of Object.entries(KIT_CATALOG)) {
  page(
    `${id}.html`,
    kit.name,
    `${kit.description} Request a quotation from Little Founders Club.`,
    `<section class="section container product-section"><div class="product-detail-grid"><div class="product-gallery"><div class="glass-panel product-main-image"><img src="${kit.image}" alt="${kit.name} kit box" width="${id === "bookmark" ? "775" : "825"}" height="720" fetchpriority="high"></div><div class="product-artwork glass-panel"><img src="${kit.detail}" alt="${kit.name} illustrated artwork" width="1200" height="731" loading="lazy"><p>Every big adventure starts with a little idea.</p></div></div><div class="product-copy"><p class="eyebrow">${kit.category} · AGES 6–11</p><h1>${kit.name}</h1><p class="page-intro">${kit.description}</p><span class="price-label">Price on quotation</span><div class="product-actions"><button class="button" data-add="${id}">Add to cart ${icon("bag")}</button><a class="text-link product-quote" data-product="${id}" href="${buildWhatsAppUrl([{ id, quantity: 1 }])}" target="_blank" rel="noopener noreferrer">Ask for a quotation ${icon("chat")}</a><a class="text-link" href="request-kit.html?kit=${id}">Request this kit ${icon("arrow")}</a></div><p class="small-note">Choose quantities in your cart. Pricing, availability, and shipping are confirmed on WhatsApp.</p><div class="glass-panel product-includes"><h2>What’s inside</h2><ul class="inside-list">${kit.contents.map((item) => `<li><span>${icon("check")}</span>${item}</li>`).join("")}</ul></div><div class="product-learning"><h2>Their first business journey</h2><p>Create something they love. Pick a shop name. Add up costs and set a price. Then practice their first little sales pitch.</p><a class="text-link" href="how-it-works.html">See how it works ${icon("arrow")}</a></div><p class="safety-note">Adult supervision recommended. Contains small parts; not suitable for children under 3. Parents should manage customer contact and payments.</p></div></div></section>` +
      quoteCTA,
  );
}
seo(
  document.head,
  "index.html",
  "Little Founders Club — Kits, books & little big ideas",
  "Explore hands-on first business kits for ages 6–11, planned book concepts, academy pathways, and thoughtful adult-guided discovery.",
  document.body.outerHTML,
);
fs.writeFileSync(
  path.join(root, "index.html"),
  `<!doctype html>\n${document.documentElement.outerHTML}\n`,
);
const eligible = ["index.html", ...generatedPages].filter(
  (filename) =>
    filename !== "cart.html" &&
    !legalSlugs.some((slug) => filename === `${slug}.html`),
);
fs.writeFileSync(
  path.join(root, "robots.txt"),
  SITE_URL
    ? `User-agent: *\nAllow: /\nDisallow: /cart.html\n${legalSlugs.map((slug) => `Disallow: /${slug}.html\n`).join("")}Sitemap: ${SITE_URL}/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n",
);
fs.writeFileSync(
  path.join(root, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${SITE_URL ? eligible.map((filename) => `<url><loc>${escape(absolute(filename))}</loc></url>`).join("") : ""}</urlset>\n`,
);
console.log(
  `Built ${generatedPages.length + 1} pages in ${SITE_URL ? "configured-domain" : "noindex preview"} mode.`,
);
document.defaultView.close();
