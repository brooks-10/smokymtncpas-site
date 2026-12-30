/* Smoky Mountain CPAs - site.js (v4)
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
        instant-quote Typeform links as hidden-field hash params. Href only;
        the generate_lead click listener stays on the same anchors.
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

  function storageGet(key) {
    try {
      return sessionStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      sessionStorage.setItem(key, value);
    } catch (err) {}
  }

  function safeDecode(value) {
    try {
      return decodeURIComponent(String(value).replace(/\+/g, " "));
    } catch (err) {
      return String(value);
    }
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
      storageSet("landing_page", window.location.pathname || "/");
    }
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
    var stored = {};
    HIDDEN_FIELDS.forEach(function (key) {
      var value = storageGet(key);
      if (value) stored[key] = value;
    });

    HIDDEN_FIELDS.forEach(function (key) {
      if (!stored[key]) return;
      var slot = -1;
      for (var i = 0; i < pairs.length; i++) {
        if (pairs[i].key !== key) continue;
        if (pairs[i].value) return;
        if (slot === -1) slot = i;
      }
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

  function initQuoteAttribution() {
    captureFirstTouch();
    var links = document.querySelectorAll('a[href*="form.typeform.com/to/F0QnXGSn"]');
    links.forEach(function (link) {
      var href = link.getAttribute("href");
      if (!href || !isQuoteUrl(href)) return;
      var next = stampQuoteHref(href);
      if (next !== href) link.setAttribute("href", next);
    });
  }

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
    initNavToggle();
    initHeaderScroll();
    initReveal();
    initQuoteAttribution();
    initStickyQuoteBar();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
