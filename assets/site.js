/* Smoky Mountain CPAs - site.js (v5)
   Vanilla JS, no framework, no build step, one file. Four small jobs:
     1. Mobile nav toggle (moved here from the old per-page inline script).
     2. Header scroll behavior - adds a shrink+shadow class past a small
        scroll threshold. Pure class toggling; all the actual look lives
        in CSS.
     3. Scroll-reveal - fade+rise content once, staggered within each
        group, via IntersectionObserver. Entirely skipped when the visitor
        has prefers-reduced-motion set, or when IntersectionObserver isn't
        available - content simply renders in its final state, no motion,
        no penalty.
     4. First-touch UTM and gclid capture, then stamp those values onto
        instant-quote Typeform links as hidden-field hash params, and onto
        any Typeform embed. Href only; the generate_lead click listener
        stays on the same anchors.
*/
(function () {
  "use strict";

  function initNavToggle() {
    var toggle = document.querySelector(".nav-toggle");
    var nav = document.querySelector(".site-nav");
    if (!toggle || !nav) return;
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  function initHeaderScroll() {
    var header = document.querySelector(".site-header");
    if (!header) return;
    var threshold = 12;
    function update() {
      header.classList.toggle("is-scrolled", window.scrollY > threshold);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  function initReveal() {
    var prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return; // content stays visible, no motion, per spec
    if (!("IntersectionObserver" in window)) return;

    var items = [];

    // Grouped content - stagger within the group (60ms per item).
    var groups = document.querySelectorAll(".grid, .step-list, .hero-trustline, .journey, .process-faq");
    groups.forEach(function (group) {
      var children = group.querySelectorAll(":scope > *");
      children.forEach(function (el, i) {
        el.classList.add("reveal");
        el.style.transitionDelay = Math.min(i * 60, 360) + "ms";
        items.push(el);
      });
    });

    // Standalone editorial moments - no stagger needed, single item.
    document.querySelectorAll(".pull-quote blockquote, .compare-table").forEach(function (el) {
      if (el.classList.contains("reveal")) return;
      el.classList.add("reveal");
      items.push(el);
    });

    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );

    items.forEach(function (el) {
      io.observe(el);
    });
  }

  // First non-empty value in the session wins. A later hit, including an
  // empty one, does not replace it. landing_page is the first path only.
  var UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  var ATTRIBUTION_KEYS = UTM_KEYS.concat(["gclid"]);
  var HIDDEN_FIELDS = ATTRIBUTION_KEYS.concat(["landing_page"]);
  var QUOTE_HOST = "form.typeform.com";
  var QUOTE_PATH = "/to/F0QnXGSn";
  var COOKIE_PREFIX = "smc_";
  var memoryStore = {};

  function cookieGet(key) {
    try {
      var parts = String(document.cookie || "").split(";");
      var needle = COOKIE_PREFIX + key + "=";
      for (var i = 0; i < parts.length; i++) {
        var part = parts[i].replace(/^\s+/, "");
        if (part.indexOf(needle) === 0) {
          return safeDecode(part.slice(needle.length));
        }
      }
    } catch (err) {}
    return null;
  }

  function cookieSet(key, value) {
    try {
      document.cookie = COOKIE_PREFIX + key + "=" + encodeURIComponent(value) + "; path=/; SameSite=Lax";
    } catch (err) {}
  }

  function storageGet(key) {
    if (memoryStore[key]) return memoryStore[key];
    try {
      var stored = sessionStorage.getItem(key);
      if (stored) return stored;
    } catch (err) {}
    return cookieGet(key);
  }

  function storageSet(key, value) {
    memoryStore[key] = value;
    try {
      sessionStorage.setItem(key, value);
    } catch (err) {}
    cookieSet(key, value);
  }

  function safeDecode(value) {
    try {
      return decodeURIComponent(String(value).replace(/\+/g, " "));
    } catch (err) {
      return String(value);
    }
  }

  function currentPath() {
    return window.location.pathname || "/";
  }

  function captureFirstTouch() {
    var params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch (err) {
      params = null;
    }
    if (params) {
      ATTRIBUTION_KEYS.forEach(function (key) {
        var incoming = params.get(key);
        if (incoming == null) return;
        incoming = String(incoming).trim();
        if (!incoming) return;
        if (storageGet(key)) return;
        storageSet(key, incoming);
      });
    }
    if (!storageGet("landing_page")) {
      storageSet("landing_page", currentPath());
    }
  }

  function hiddenValues() {
    var stored = {};
    HIDDEN_FIELDS.forEach(function (key) {
      var value = storageGet(key);
      if (value) stored[key] = value;
    });
    if (!stored.landing_page) stored.landing_page = currentPath();
    return stored;
  }

  function isQuoteUrl(href) {
    try {
      var url = new URL(href, window.location.href);
      var path = url.pathname.replace(/\/+$/, "");
      return url.hostname.toLowerCase() === QUOTE_HOST && path === QUOTE_PATH;
    } catch (err) {
      return false;
    }
  }

  function parseHash(hash) {
    var raw = hash.charAt(0) === "#" ? hash.slice(1) : hash;
    var pairs = [];
    if (!raw) return pairs;
    raw.split("&").forEach(function (part) {
      if (!part) return;
      var eq = part.indexOf("=");
      if (eq === -1) {
        pairs.push({ key: safeDecode(part), value: "", bare: true });
        return;
      }
      pairs.push({
        key: safeDecode(part.slice(0, eq)),
        value: safeDecode(part.slice(eq + 1)),
        bare: false
      });
    });
    return pairs;
  }

  function stampQuoteHref(href) {
    var hashIndex = href.indexOf("#");
    var before = hashIndex === -1 ? href : href.slice(0, hashIndex);
    var pairs = parseHash(hashIndex === -1 ? "" : href.slice(hashIndex));
    var stored = hiddenValues();

    HIDDEN_FIELDS.forEach(function (key) {
      if (!stored[key]) return;
      var slot = -1;
      for (var i = 0; i < pairs.length; i++) {
        if (pairs[i].key !== key) continue;
        if (pairs[i].value) {
          slot = -2;
          break;
        }
        if (slot === -1) slot = i;
      }
      if (slot === -2) return;
      if (slot === -1) {
        pairs.push({ key: key, value: stored[key], bare: false });
      } else {
        pairs[slot].value = stored[key];
        pairs[slot].bare = false;
      }
    });

    var parts = [];
    pairs.forEach(function (pair) {
      if (pair.bare && !pair.value) {
        parts.push(encodeURIComponent(pair.key));
        return;
      }
      if (!pair.value) return;
      parts.push(encodeURIComponent(pair.key) + "=" + encodeURIComponent(pair.value));
    });
    return parts.length ? before + "#" + parts.join("&") : before;
  }

  function stampLink(link) {
    if (!link) return;
    var href = link.getAttribute("href");
    if (!href || !isQuoteUrl(href)) return;
    var next = stampQuoteHref(href);
    if (next !== href) link.setAttribute("href", next);
  }

  function stampAllQuoteLinks() {
    var links = document.querySelectorAll('a[href*="form.typeform.com/to/F0QnXGSn"]');
    links.forEach(stampLink);
  }

  function hiddenQuery(stored) {
    var parts = [];
    HIDDEN_FIELDS.forEach(function (key) {
      if (!stored[key]) return;
      parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(stored[key]));
    });
    return parts.join("&");
  }

  function stampEmbeds() {
    var stored = hiddenValues();
    var hiddenAttr = [];
    HIDDEN_FIELDS.forEach(function (key) {
      if (!stored[key]) return;
      hiddenAttr.push(key + "=" + stored[key]);
    });
    document.querySelectorAll("[data-tf-widget]").forEach(function (widget) {
      if (hiddenAttr.length) widget.setAttribute("data-tf-hidden", hiddenAttr.join(","));
    });
    document.querySelectorAll('iframe[src*="form.typeform.com/to/F0QnXGSn"]').forEach(function (frame) {
      try {
        var url = new URL(frame.getAttribute("src"), window.location.href);
        HIDDEN_FIELDS.forEach(function (key) {
          if (!stored[key]) return;
          if (!url.searchParams.get(key)) url.searchParams.set(key, stored[key]);
        });
        var next = url.toString();
        if (next !== frame.src) frame.setAttribute("src", next);
      } catch (err) {}
    });
  }

  function onQuoteActivate(event) {
    var link = event.target && event.target.closest ? event.target.closest("a") : null;
    if (!link) return;
    stampLink(link);
  }

  function initQuoteAttribution() {
    captureFirstTouch();
    stampAllQuoteLinks();
    stampEmbeds();
    document.addEventListener("click", onQuoteActivate, true);
    document.addEventListener("auxclick", onQuoteActivate, true);
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () {
        stampAllQuoteLinks();
        stampEmbeds();
      });
    }
    window.addEventListener("load", function () {
      stampAllQuoteLinks();
      stampEmbeds();
    });
  }

  // Capture as soon as this file runs so a Typeform embed that boots on
  // DOMContentLoaded can read data-tf-hidden, even if other UI work waits.
  try {
    captureFirstTouch();
    stampEmbeds();
  } catch (err) {}

  function initStickyQuoteBar() {
    var bar = document.querySelector(".contact-bar");
    if (!bar) return;
    var mq = window.matchMedia("(max-width:720px)");
    function update() {
      if (!mq.matches) {
        bar.classList.add("is-visible");
        return;
      }
      var heroBtn = document.querySelector(".hero a[href*='form.typeform.com/to/F0QnXGSn'], main a.btn[href*='form.typeform.com/to/F0QnXGSn']");
      var pastHero = window.scrollY > 220;
      if (heroBtn) {
        var rect = heroBtn.getBoundingClientRect();
        pastHero = rect.bottom < 0 || window.scrollY > 220;
      }
      bar.classList.toggle("is-visible", pastHero);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
  }

  function init() {
    try {
      initQuoteAttribution();
    } catch (err) {}
    try {
      initNavToggle();
    } catch (err) {}
    try {
      initHeaderScroll();
    } catch (err) {}
    try {
      initReveal();
    } catch (err) {}
    try {
      initStickyQuoteBar();
    } catch (err) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
