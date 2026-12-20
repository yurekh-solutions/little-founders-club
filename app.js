"use strict";

const KIT_CATALOG = Object.freeze({
  bookmark: {
    name: "Bookmark & Sticker Co.",
    category: "FOR LITTLE MAKERS",
    image: "assets/bookmark-kit.webp",
    detail: "assets/bookmark-detail.webp",
    description:
      "Decorate your own bookmarks and stickers, dream up your shop name, then learn how to price and sell your creations.",
    contents: [
      "Bookmarks to decorate",
      "Color markers",
      "Decorative tapes",
      "Sticker sheets and sticker cards",
      "A shop sign for their display",
    ],
  },
  bracelet: {
    name: "Bracelet & Charm Studio",
    category: "FOR LITTLE DESIGNERS",
    image: "assets/bracelet-kit.webp",
    detail: "assets/bracelet-detail.webp",
    description:
      "String colorful beads and charms into creations you love. Add a name, set your prices, and open your very first little shop.",
    contents: [
      "Colorful beads",
      "Charms for their creations",
      "Bracelets and a display stand",
      "A craft case",
      "A shop sign for their display",
    ],
  },
});
const DISCOVERY_CATALOG = Object.freeze([
  {
    id: "bookmark",
    name: KIT_CATALOG.bookmark.name,
    format: "kit",
    interests: ["making", "reading"],
    ages: ["6-8", "9-11"],
    status: "Quotation available",
    image: KIT_CATALOG.bookmark.image,
    description: KIT_CATALOG.bookmark.description,
  },
  {
    id: "bracelet",
    name: KIT_CATALOG.bracelet.name,
    format: "kit",
    interests: ["making", "communication"],
    ages: ["6-8", "9-11"],
    status: "Quotation available",
    image: KIT_CATALOG.bracelet.image,
    description: KIT_CATALOG.bracelet.description,
  },
  {
    id: "mini-market-planner",
    name: "Mini Market Planner",
    format: "kit",
    interests: ["money", "making"],
    ages: ["6-8", "9-11"],
    status: "Planned concept",
    image: "assets/mini-market-planner.webp",
    description:
      "A proposed hands-on way to imagine a market stall, organize a display, and explore pretend price tags.",
    scope: [
      "Sketch a stall and choose one creation",
      "Make clear signs and practice price tags",
      "Try a pretend market with a familiar adult",
    ],
    resource: "cost-price-profit.html",
  },
  {
    id: "idea-to-shop-toolkit",
    name: "Idea-to-Shop Toolkit",
    format: "kit",
    interests: ["making", "communication"],
    ages: ["9-11"],
    status: "Planned concept",
    image: "assets/idea-to-shop-toolkit.webp",
    description:
      "A proposed collection of prompts for shaping an idea, giving a shop its identity, and practicing a friendly introduction.",
    scope: [
      "Compare two ideas and choose a small first step",
      "Sketch a shop identity and a simple display",
      "Explain a creation and listen to a question",
    ],
    resource: "first-sales-pitch.html",
  },
  {
    id: "my-first-little-business",
    name: "My First Little Business",
    format: "book",
    interests: ["reading", "communication"],
    ages: ["6-8", "9-11"],
    status: "Planned concept",
    image: "assets/my-first-little-business.webp",
    description:
      "A proposed read-together book connecting a little story with creative choices and a first pretend shop.",
    scope: [
      "Explore an idea through a read-together story",
      "Pause for drawing and conversation prompts",
      "Plan a gentle pretend-shop activity",
    ],
    resource: "first-business.html",
  },
  {
    id: "money-made-simple",
    name: "Money Made Simple",
    format: "book",
    interests: ["money", "reading"],
    ages: ["6-8", "9-11"],
    status: "Planned concept",
    image: "assets/money-made-simple.webp",
    description:
      "A proposed illustrated introduction to needs, wants, costs, and prices using small, adult-supported examples.",
    scope: [
      "Talk about needs and wants without judgment",
      "Count pretend money and compare choices",
      "Explore costs and prices with an adult",
    ],
    resource: "cost-price-profit.html",
  },
]);
const PROGRAM_CATALOG = Object.freeze([
  {
    id: "little-makers-lab",
    name: "Little Makers Lab",
    format: "program",
    interests: ["making", "reading"],
    ages: ["6-8", "9-11"],
    status: "Planned concept",
    image: "assets/academy-concept.webp",
    description:
      "A proposed creative pathway from noticing an idea to making a small prototype and reflecting on it.",
    scope: [
      "Notice: collect colors, shapes, and everyday ideas",
      "Make: sketch and try one small prototype",
      "Reflect: describe a choice and what to try next",
    ],
    resource: "first-business.html",
  },
  {
    id: "money-and-mini-markets",
    name: "Money & Mini Markets",
    format: "program",
    interests: ["money", "communication"],
    ages: ["6-8", "9-11"],
    status: "Planned concept",
    image: "assets/academy-concept.webp",
    description:
      "A proposed pathway for pretend-money conversations, thoughtful choices, and a small practice market.",
    scope: [
      "Notice: list materials and talk about choices",
      "Practice: compare a cost and a pretend price",
      "Reflect: arrange a market and explain the numbers",
    ],
    resource: "cost-price-profit.html",
  },
  {
    id: "ideas-to-shop-studio",
    name: "Ideas-to-Shop Studio",
    format: "program",
    interests: ["communication", "making"],
    ages: ["9-11"],
    status: "Planned concept",
    image: "assets/academy-concept.webp",
    description:
      "A proposed pathway for shaping a shop idea, building its identity, and practicing clear communication.",
    scope: [
      "Notice: choose who a creation might be for",
      "Practice: sketch a shop identity and display",
      "Reflect: explain, listen, and revise one detail",
    ],
    resource: "first-sales-pitch.html",
  },
]);
const INTEREST_LABELS = Object.freeze({
  making: "making and design",
  reading: "reading and storytelling",
  money: "money and shop ideas",
  communication: "communication",
});
function findDiscoveries(answers = {}) {
  const valid =
    Object.hasOwn(INTEREST_LABELS, answers.interest) &&
    ["6-8", "9-11"].includes(answers.age) &&
    ["kit", "book", "program"].includes(answers.format);
  const ranked = [...DISCOVERY_CATALOG, ...PROGRAM_CATALOG]
    .map((item, order) => {
      const interest = valid && item.interests.includes(answers.interest);
      const age = valid && item.ages.includes(answers.age);
      const format = valid && item.format === answers.format;
      const reasons = [
        interest && `Connects with ${INTEREST_LABELS[answers.interest]}`,
        age && `suggested for ages ${answers.age.replace("-", "–")}`,
        format && `your preferred ${answers.format} format`,
      ].filter(Boolean);
      return {
        ...item,
        score: (interest ? 5 : 0) + (age ? 2 : 0) + (format ? 3 : 0),
        order,
        exact: !!(interest && age && format),
        explanation: reasons.length
          ? reasons.join("; ") + "."
          : "A starting point to explore with a grown-up. Ask us for help choosing.",
      };
    })
    .sort((a, b) => b.score - a.score || a.order - b.order);
  const exact = ranked.filter((item) => item.exact);
  return {
    fallback: !exact.length,
    matches: (exact.length ? exact : ranked).slice(0, 3),
  };
}
function buildInquiryMessage(intent, selection, details = {}, cart = []) {
  if (intent === "request") {
    const ids = selection === "both" ? Object.keys(KIT_CATALOG) : [selection];
    const quantity = Number(details.quantity);
    if (
      !ids.every((id) => Object.hasOwn(KIT_CATALOG, id)) ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_QUANTITY
    )
      return null;
    return [
      "Hello Little Founders Club! I’d like to request a Founders Kit.",
      "",
      ...ids.map((id) => `${KIT_CATALOG[id].name} × ${quantity}`),
      "",
      "Could you share the price, availability, and delivery details?",
    ].join("\n");
  }
  if (intent === "kit") {
    if (selection !== "cart" && !Object.hasOwn(KIT_CATALOG, selection))
      return null;
    return buildQuoteMessage(
      selection === "cart" ? cart : [{ id: selection, quantity: 1 }],
      details,
    );
  }
  let lines;
  if (intent === "concept" || intent === "academy") {
    const item = (
      intent === "academy"
        ? PROGRAM_CATALOG
        : DISCOVERY_CATALOG.filter(
            (offer) => offer.status === "Planned concept",
          )
    ).find((offer) => offer.id === selection);
    if (!item) return null;
    lines = [
      `Hello Little Founders Club! I’d like to ${intent === "academy" ? "ask about an academy pathway" : "express interest in a planned offer"}.`,
      "",
      item.name + " — Planned concept",
      "Please explain the proposed scope and what remains to be confirmed.",
      "This is an inquiry, not an order, preorder, or enrollment.",
    ];
  } else if (intent === "affiliate") {
    if (
      !["", "social", "website", "community", "education"].includes(
        details.channel || "",
      )
    )
      return null;
    lines = [
      "Hello Little Founders Club! I’d like to apply for a potential affiliate partnership.",
      "",
      "Please review my application. I understand there is no automatic acceptance, agreed commission, or earnings promise.",
      "Any commercial terms need a separate approved agreement.",
    ];
  } else return null;
  for (const [key, label, limit] of [
    ["name", "Adult name", 80],
    ["city", "City", 80],
    ["business", "Business / organization", 120],
    ["website", "Public channel / website", 160],
    ["channel", "Promotional channel", 30],
    ["note", "Notes", 300],
  ]) {
    if (
      intent !== "affiliate" &&
      ["business", "website", "channel"].includes(key)
    )
      continue;
    const text = cleanDetail(details[key], limit);
    if (text) lines.push(`${label}: ${text}`);
  }
  return lines.join("\n");
}
function buildInquiryUrl(intent, selection, details, cart) {
  const message = buildInquiryMessage(intent, selection, details, cart);
  return message === null
    ? null
    : `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
const STORAGE_KEY = "little-founders-cart-v2";
const LEGACY_KEY = "little-founders-kit-list-v1";
const WHATSAPP_NUMBER = "918425047309";
const MAX_QUANTITY = 99;

function sanitizeCart(value) {
  if (!Array.isArray(value)) return [];
  const items = new Map();
  for (const entry of value) {
    const id = typeof entry === "string" ? entry : entry?.id;
    const quantity = typeof entry === "string" ? 1 : entry?.quantity;
    if (
      typeof id !== "string" ||
      !Object.hasOwn(KIT_CATALOG, id) ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1
    )
      continue;
    items.set(id, Math.min(MAX_QUANTITY, (items.get(id) || 0) + quantity));
  }
  return [...items].map(([id, quantity]) => ({ id, quantity }));
}
function loadCart(storage) {
  try {
    const value = storage.getItem(STORAGE_KEY);
    return sanitizeCart(
      JSON.parse(value === null ? storage.getItem(LEGACY_KEY) || "[]" : value),
    );
  } catch {
    return [];
  }
}
function saveCart(storage, cart) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitizeCart(cart)));
    return true;
  } catch {
    return false;
  }
}
function cartQuantity(cart) {
  return sanitizeCart(cart).reduce((sum, item) => sum + item.quantity, 0);
}
function cleanDetail(value, limit) {
  return typeof value === "string"
    ? value
        .replace(/[\u0000-\u001f\u007f]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, limit)
    : "";
}
function buildQuoteMessage(cart, details = {}) {
  const items = sanitizeCart(cart);
  const lines = ["Hello Little Founders Club! I’d like a quotation.", ""];
  if (items.length) {
    items.forEach((item, index) =>
      lines.push(
        `${index + 1}. ${KIT_CATALOG[item.id].name} — Quantity: ${item.quantity}`,
      ),
    );
    lines.push(`Total kits: ${cartQuantity(items)}`, "");
  } else lines.push("I’d like help choosing a first business kit.", "");
  for (const [key, label, limit] of [
    ["name", "Parent / guardian", 80],
    ["city", "Delivery city", 80],
    ["note", "Notes", 300],
  ]) {
    const text = cleanDetail(details[key], limit);
    if (text) lines.push(`${label}: ${text}`);
  }
  lines.push(
    "",
    "Please share prices, availability, shipping charges, and delivery timelines.",
    "This is a quotation request, not a confirmed order.",
  );
  return lines.join("\n");
}
function buildWhatsAppUrl(cart, details) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildQuoteMessage(cart, details))}`;
}

function initializeWebsite() {
  document.documentElement.classList.add("js-ready");
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const icon = (name) =>
    `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  let storage;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  let cart = loadCart(storage);
  if (cart.length) saveCart(storage, cart);
  let toastTimer;
  const kitDialog = $("#kit-dialog");
  const bagDialog = $("#bag-dialog");
  const menuToggle = $(".menu-toggle");
  const nav = $("#main-nav");
  const contactForm = $("#contact-form");

  function notify(message) {
    clearTimeout(toastTimer);
    $("#toast").textContent = message;
    $("#toast").hidden = false;
    toastTimer = setTimeout(() => {
      $("#toast").hidden = true;
    }, 4000);
  }
  function invalidatePreview(form) {
    if (!form) return;
    form.querySelector("[data-preview-panel]").hidden = true;
    const link = form.querySelector("[data-message-link]");
    link.hidden = true;
    link.removeAttribute("href");
    form.querySelector("[data-message-preview]").textContent = "";
    form.querySelector("[data-form-status]").textContent = "";
    form.querySelector("[data-form-status]").hidden = true;
  }
  function refreshCart() {
    const count = cartQuantity(cart);
    $("#bag-count").textContent = count;
    $("#bag-count").hidden = count === 0;
    $("#open-bag").setAttribute("aria-label", `Open cart, ${count} kits`);
    const markup = cart.length
      ? cart
          .map(({ id, quantity }) => {
            const kit = KIT_CATALOG[id];
            return `<article class="bag-item"><a href="${id}.html"><img src="${kit.image}" alt="${kit.name} box"></a><div class="cart-item-copy"><h3><a href="${id}.html">${kit.name}</a></h3><p>Ages 6–11 · Price on quotation</p><div class="cart-item-actions"><div class="quantity-control" role="group" aria-label="Quantity for ${kit.name}"><button data-quantity="${id}" data-change="-1" aria-label="Decrease ${kit.name} quantity" ${quantity === 1 ? "disabled" : ""}>−</button><span aria-label="Quantity ${quantity}">${quantity}</span><button data-quantity="${id}" data-change="1" aria-label="Increase ${kit.name} quantity" ${quantity === MAX_QUANTITY ? "disabled" : ""}>+</button></div><button data-remove="${id}" aria-label="Remove ${kit.name} from cart">Remove</button></div></div></article>`;
          })
          .join("")
      : `<div class="bag-empty">${icon("bag")}Your next big adventure is waiting.<br><a class="text-link" href="kits.html">Explore the kits ${icon("arrow")}</a></div>`;
    $$("[data-cart-items]").forEach((container) => {
      container.innerHTML = markup;
    });
    $$("[data-cart-count]").forEach((element) => {
      element.textContent = `${count} ${count === 1 ? "kit" : "kits"}`;
    });
    $$(".cart-quote").forEach((link) => {
      link.hidden = count === 0;
      if (count) link.href = buildWhatsAppUrl(cart);
      else link.removeAttribute("href");
    });
    invalidatePreview(contactForm);
  }
  function persistCart() {
    const saved = saveCart(storage, cart);
    refreshCart();
    if (!saved)
      notify("Cart updated for this visit. Device storage is unavailable.");
    return saved;
  }
  function addToCart(id) {
    if (!Object.hasOwn(KIT_CATALOG, id)) return;
    const item = cart.find((entry) => entry.id === id);
    if (item?.quantity === MAX_QUANTITY) {
      notify("Maximum quantity is 99 per kit. Contact us for larger requests.");
      return;
    }
    if (item) item.quantity += 1;
    else cart.push({ id, quantity: 1 });
    if (persistCart()) notify(`${KIT_CATALOG[id].name} added to cart.`);
  }
  function closeMenu() {
    nav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open menu");
  }
  function openModal(dialog) {
    closeMenu();
    $$("dialog[open]").forEach((other) => other.close());
    document.body.classList.add("modal-open");
    dialog.showModal();
  }
  function renderKit(id) {
    if (!Object.hasOwn(KIT_CATALOG, id)) return;
    const kit = KIT_CATALOG[id];
    $("#kit-dialog-content").innerHTML =
      `<div class="dialog-kit-grid"><div class="dialog-kit-visual"><img id="dialog-kit-image" src="${kit.image}" alt="${kit.name} kit box"><button class="gallery-thumb" aria-label="View ${kit.name} artwork" aria-pressed="false"><img src="${kit.detail}" alt="Kit artwork thumbnail"></button></div><div class="dialog-kit-copy"><p class="eyebrow">${kit.category} · AGES 6–11</p><h2 id="kit-modal-title">${kit.name}</h2><p>${kit.description}</p><h3>What’s inside</h3><ul>${kit.contents.map((item) => `<li>${item}</li>`).join("")}</ul><button class="button" data-add="${id}">Add to cart ${icon("bag")}</button><a class="text-link" href="${id}.html">View full kit details ${icon("arrow")}</a><p class="dialog-note">Price on quotation. Add your kits, then request a quote on WhatsApp.</p><p class="dialog-note">Adult supervision recommended. Contains small parts; not suitable for children under 3.</p></div></div>`;
    kitDialog.setAttribute("aria-labelledby", "kit-modal-title");
    openModal(kitDialog);
    $(".gallery-thumb").addEventListener("click", (event) => {
      const button = event.currentTarget;
      const detail = button.getAttribute("aria-pressed") !== "true";
      $("#dialog-kit-image").src = detail ? kit.detail : kit.image;
      $("#dialog-kit-image").alt =
        `${kit.name} ${detail ? "illustrated artwork" : "kit box"}`;
      button.setAttribute("aria-pressed", String(detail));
      button.setAttribute(
        "aria-label",
        `View ${kit.name} ${detail ? "box" : "artwork"}`,
      );
      button.querySelector("img").src = detail ? kit.image : kit.detail;
    });
  }
  document.addEventListener("click", (event) => {
    const target = event.target.closest("button");
    if (target?.dataset.add) addToCart(target.dataset.add);
    if (target?.dataset.quantity) {
      const item = cart.find((entry) => entry.id === target.dataset.quantity);
      if (!item) return;
      const container = target.closest("[data-cart-items]");
      item.quantity = Math.max(
        1,
        Math.min(MAX_QUANTITY, item.quantity + Number(target.dataset.change)),
      );
      persistCart();
      const replacement = container.querySelector(
        `[data-quantity="${item.id}"][data-change="${target.dataset.change}"]`,
      );
      (replacement.disabled
        ? container.querySelector(`[data-quantity="${item.id}"]:not(:disabled)`)
        : replacement
      )?.focus();
    }
    if (target?.dataset.remove) {
      const container = target.closest("[data-cart-items]");
      cart = cart.filter((item) => item.id !== target.dataset.remove);
      if (persistCart()) notify("Kit removed from cart.");
      (
        container.querySelector("[data-remove]") ||
        container.querySelector("a") ||
        $("#open-bag")
      ).focus();
    }
    if (!event.target.closest(".site-header")) closeMenu();
  });
  $$(".filter").forEach((button) =>
    button.addEventListener("click", () => {
      $$(".filter").forEach((tab) => {
        tab.classList.toggle("active", tab === button);
        tab.setAttribute("aria-pressed", String(tab === button));
      });
      $$(".kit-card").forEach((card) => {
        card.hidden =
          button.dataset.filter !== "all" &&
          card.dataset.category !== button.dataset.filter;
      });
      $("#filter-status").textContent =
        `${$$(".kit-card").filter((card) => !card.hidden).length} kits shown`;
    }),
  );
  $$("[data-blog-filter]").forEach((button) =>
    button.addEventListener("click", () => {
      $$("[data-blog-filter]").forEach((tab) => {
        tab.classList.toggle("active", tab === button);
        tab.setAttribute("aria-pressed", String(tab === button));
      });
      $$("[data-blog-category]").forEach((card) => {
        card.hidden =
          button.dataset.blogFilter !== "all" &&
          card.dataset.blogCategory !== button.dataset.blogFilter;
      });
      const count = $$("[data-blog-category]").filter(
        (card) => !card.hidden,
      ).length;
      $("#blog-status").textContent =
        `${count} ${count === 1 ? "article" : "articles"} shown`;
    }),
  );
  $$("[data-kit]").forEach((button) =>
    button.addEventListener("click", () => renderKit(button.dataset.kit)),
  );
  $("#open-bag").addEventListener("click", () => {
    refreshCart();
    openModal(bagDialog);
  });
  $$(".dialog-close").forEach((button) =>
    button.addEventListener("click", () => button.closest("dialog").close()),
  );
  $$("dialog").forEach((dialog) =>
    dialog.addEventListener("close", () => {
      if (!document.querySelector("dialog[open]"))
        document.body.classList.remove("modal-open");
    }),
  );
  menuToggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  $$("#main-nav a").forEach((link) =>
    link.addEventListener("click", closeMenu),
  );
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("open")) {
      closeMenu();
      menuToggle.focus();
    }
  });
  window.matchMedia("(min-width: 951px)").addEventListener("change", closeMenu);
  window.addEventListener("storage", (event) => {
    if ([STORAGE_KEY, LEGACY_KEY, null].includes(event.key)) {
      cart = loadCart(storage);
      refreshCart();
    }
  });
  if (contactForm) {
    const intent = $("#contact-intent");
    const selection = $("#contact-kit");
    function syncSelection() {
      [...selection.options].forEach((option) => {
        option.hidden = option.dataset.intent !== intent.value;
        option.disabled = option.hidden;
      });
      if (selection.selectedOptions[0]?.disabled)
        selection.value = [...selection.options].find(
          (option) => !option.disabled,
        ).value;
      invalidatePreview(contactForm);
    }
    const params = new URLSearchParams(window.location.search);
    if (["kit", "concept", "academy"].includes(params.get("intent")))
      intent.value = params.get("intent");
    syncSelection();
    if (
      [...selection.options].some(
        (option) => !option.disabled && option.value === params.get("offer"),
      )
    )
      selection.value = params.get("offer");
    intent.addEventListener("change", syncSelection);
  }
  const requestForm = $("#request-form");
  if (requestForm) {
    const { kit, quantity, adult } = requestForm.elements;
    const selectedKit = new URLSearchParams(window.location.search).get("kit");
    if ([...kit.options].some((option) => option.value === selectedKit))
      kit.value = selectedKit;
    requestForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!requestForm.reportValidity() || !adult.checked) return;
      const url = buildInquiryUrl("request", kit.value, {
        quantity: quantity.value,
      });
      if (url) window.open(url, "_blank", "noopener,noreferrer");
    });
    requestForm.querySelector('[type="submit"]').disabled = false;
    requestForm.hidden = false;
  }
  $$("[data-inquiry-form]").forEach((form) => {
    form.querySelector('[type="submit"]').disabled = false;
    ["input", "change", "reset"].forEach((event) =>
      form.addEventListener(event, () => invalidatePreview(form)),
    );
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      invalidatePreview(form);
      if (!form.reportValidity() || !form.elements.adult.checked) return;
      const values = Object.fromEntries(new FormData(form));
      const intent =
        form.dataset.inquiryForm === "affiliate" ? "affiliate" : values.intent;
      const message = buildInquiryMessage(intent, values.kit, values, cart);
      const status = form.querySelector("[data-form-status]");
      if (message === null) {
        status.textContent = "Please choose a valid inquiry and offer.";
        status.hidden = false;
        return;
      }
      form.querySelector("[data-message-preview]").textContent = message;
      form.querySelector("[data-preview-panel]").hidden = false;
      const link = form.querySelector("[data-message-link]");
      link.href = buildInquiryUrl(intent, values.kit, values, cart);
      link.hidden = false;
      status.textContent =
        "Your message is ready. Review it below, choose Open WhatsApp, then press Send there. Nothing has been submitted or ordered.";
      status.hidden = false;
    });
  });
  $$("[data-collection-filter]").forEach((button) =>
    button.addEventListener("click", () => {
      const collection = button.closest("[data-collection]");
      collection.querySelectorAll("[data-collection-filter]").forEach((tab) => {
        tab.classList.toggle("active", tab === button);
        tab.setAttribute("aria-pressed", String(tab === button));
      });
      const cards = [...collection.querySelectorAll("[data-offer-format]")];
      cards.forEach((card) => {
        card.hidden =
          button.dataset.collectionFilter !== "all" &&
          !card.dataset.offerTags
            .split(" ")
            .includes(button.dataset.collectionFilter);
      });
      collection.querySelector("[data-collection-status]").textContent =
        `${cards.filter((card) => !card.hidden).length} offers shown`;
    }),
  );
  const finder = $("#finder-form");
  if (finder) {
    let step = 0;
    const steps = [...finder.querySelectorAll("fieldset")];
    const next = finder.querySelector("[data-finder-next]");
    const back = finder.querySelector("[data-finder-back]");
    const submit = finder.querySelector('[type="submit"]');
    const results = $("#finder-results");
    function updateStep(focus = false) {
      steps.forEach((field, index) => {
        field.hidden = index !== step;
        field.disabled = index !== step;
      });
      back.hidden = step === 0;
      next.hidden = step === 2;
      submit.hidden = step !== 2;
      $("#finder-progress").textContent = `Step ${step + 1} of 3`;
      if (focus) steps[step].querySelector("input").focus();
    }
    next.disabled = false;
    submit.disabled = false;
    next.addEventListener("click", () => {
      if (steps[step].querySelector("input").reportValidity()) {
        step++;
        updateStep(true);
      }
    });
    back.addEventListener("click", () => {
      step--;
      updateStep(true);
    });
    finder.addEventListener("input", () => {
      results.hidden = true;
      results.replaceChildren();
    });
    finder.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!steps[step].querySelector("input").reportValidity()) return;
      if (step < 2) {
        step++;
        updateStep(true);
        return;
      }
      const answers = Object.fromEntries(
        steps.map((field) => {
          const input = field.querySelector("input:checked");
          return [input?.name, input?.value];
        }),
      );
      const result = findDiscoveries(answers);
      results.innerHTML = `<h3 tabindex="-1">${result.fallback ? "A few nearby starting points" : "Your little starting points"}</h3><p>${result.fallback ? "No exact match yet. These alternatives are suggestions; an adult can ask us for help choosing." : "Based on your choices, not a developmental assessment. Explore the details with a grown-up."}</p>`;
      result.matches.forEach((item) => {
        const card = document.createElement("article");
        card.className = "finder-result glass-panel";
        const heading = document.createElement("h4");
        const link = document.createElement("a");
        link.href = `${item.id}.html`;
        link.textContent = item.name;
        heading.append(link);
        const reason = document.createElement("p");
        reason.textContent = item.explanation;
        const status = document.createElement("span");
        status.className = "offer-status";
        status.textContent = item.status;
        card.append(status, heading, reason);
        results.append(card);
      });
      results.hidden = false;
      results.querySelector("h3").focus();
    });
    updateStep();
  }
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let observer;
  if (!motion.matches && "IntersectionObserver" in window) {
    observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("reveal-arrived");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.08 },
    );
    $$("main > .section, .offer-card, .pathway-card").forEach((element) =>
      observer.observe(element),
    );
  }
  motion.addEventListener("change", () => {
    if (motion.matches) {
      observer?.disconnect();
      $$(".reveal-arrived").forEach((element) =>
        element.classList.remove("reveal-arrived"),
      );
    }
  });
  $$(".product-quote").forEach((link) => {
    link.href = buildWhatsAppUrl([{ id: link.dataset.product, quantity: 1 }]);
  });
  const pageFile = (pathname) => {
    const slug = pathname.replace(/\/$/, "").split("/").pop() || "index";
    return `${slug.replace(/\.html$/, "")}.html`;
  };
  const current = pageFile(window.location.pathname);
  const sectionPage = [
    "first-business.html",
    "cost-price-profit.html",
    "first-sales-pitch.html",
  ].includes(current)
    ? "blogs.html"
    : [
          ...PROGRAM_CATALOG.map((item) => `${item.id}.html`),
          "academy.html",
        ].includes(current)
      ? "academy.html"
      : [
            ...DISCOVERY_CATALOG.map((item) => `${item.id}.html`),
            "kits.html",
            "books.html",
            "products.html",
            "request-kit.html",
          ].includes(current)
        ? "products.html"
        : [
              "testimonials.html",
              "parent-guide.html",
              "how-it-works.html",
            ].includes(current)
          ? "about.html"
          : current;
  $$("#main-nav a").forEach((link) => {
    if (pageFile(new URL(link.href).pathname) === sectionPage)
      link.setAttribute(
        "aria-current",
        current === sectionPage ? "page" : "location",
      );
  });
  $("#copyright-year").textContent = new Date().getFullYear();
  refreshCart();
}

if (typeof document !== "undefined") initializeWebsite();
if (typeof module !== "undefined" && module.exports)
  module.exports = {
    KIT_CATALOG,
    DISCOVERY_CATALOG,
    PROGRAM_CATALOG,
    INTEREST_LABELS,
    findDiscoveries,
    buildInquiryMessage,
    buildInquiryUrl,
    STORAGE_KEY,
    LEGACY_KEY,
    WHATSAPP_NUMBER,
    MAX_QUANTITY,
    sanitizeCart,
    loadCart,
    saveCart,
    cartQuantity,
    buildQuoteMessage,
    buildWhatsAppUrl,
  };
