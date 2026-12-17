/* Cabin tools. Rates and dates are the ones cited on the pages.
   Lodging rates:
   - Gatlinburg city hotel/motel tax 3% of net proceeds. City of Gatlinburg
     hotel/motel tax return: https://cms9files1.revize.com/gatlinburg/Finance/Hotel-MotelTaxForm1.pdf
     Due: postmarked on or before the 20th; delinquent the 21st.
   - Pigeon Forge lodging tax 2.50% of total gross hotel sales.
     https://www.cityofpigeonforgetn.gov/169/Forms-License-Permits-Etc
     The city says this add-on makes the guest total on lodging 12.25%,
     which is 9.75% sales tax plus 2.50% lodging. Due the 20th
     (May is due June 20).
   - Sevierville lodging tax 3% of monthly net taxable proceeds, stays under
     30 days, inside city limits.
     https://www.seviervilletn.org/189/Hospitality-Tax
     City code requires remittance to the City Recorder by the 20th.
     https://www.seviervilletn.org/DocumentCenter/View/141/Lodging-Tax-PDF
   - Sevier County lodging tax 3% on overnight rentals outside the city limits
     of Sevierville, Pigeon Forge, Pittman Center, and Gatlinburg. Due the 20th
     (April is due May 20). The trustee also states sales tax registration at 9.75%.
     https://www.seviercountytn.gov/government/county_officials/county_trustee/lodging_tax.php
   Sales tax:
   - Tennessee general state rate 7%.
     https://www.tn.gov/revenue/taxes/sales-and-use-tax.html
   - Local option may not exceed 2.75%.
     https://www.tn.gov/revenue/taxes/sales-and-use-tax/local-sales-tax.html
   - Combined 9.75% is what Sevierville states, what Pigeon Forge's 12.25%
     guest total implies, what the Sevier County trustee states, and what the
     Department's June 2026 short-term rental manual uses on a Gatlinburg
     cabin example (7% + 2.75%).
     https://www.tn.gov/content/dam/tn/revenue/documents/tax_manuals/june-2026/short-term-rentals.pdf
   Sales-tax returns are due monthly by the 20th. If the 20th is a weekend or
   holiday, the Department moves it to the next business day. This script
   shifts Saturday and Sunday only.
*/
(function () {
  var STATE = 0.07;
  var LOCAL = 0.0275;
  var SALES = STATE + LOCAL;
  var CITY = { gatlinburg: 0.03, "pigeon-forge": 0.025, sevierville: 0.03 };
  var COUNTY = 0.03;
  var NAMES = { gatlinburg: "Gatlinburg", "pigeon-forge": "Pigeon Forge", sevierville: "Sevierville" };

  function money(n) {
    return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
  }

  function calc() {
    var root = document.getElementById("cabin-calculator");
    if (!root) return;
    var form = root.querySelector("form");
    var out = document.getElementById("calc-result");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var town = form.town.value;
      var where = form.where.value;
      var gross = Number(String(form.gross.value).replace(/[^0-9.]/g, ""));
      if (!town || !where || !isFinite(gross) || gross < 0) {
        out.innerHTML = "<p class='tool-warn'>Enter a town, whether the cabin is inside the city, and a gross booking amount of zero or more.</p>";
        return;
      }
      var inside = where === "inside";
      var lodgingRate = inside ? CITY[town] : COUNTY;
      var lodgingName = inside
        ? (town === "pigeon-forge" ? "Pigeon Forge lodging tax (2.5%)" : NAMES[town] + " lodging tax (3%)")
        : "Sevier County lodging tax (3%)";
      var lodging = gross * lodgingRate;
      var stateTax = gross * STATE;
      var localTax = gross * LOCAL;
      var sales = stateTax + localTax;
      var total = lodging + sales;
      var period = form.period.value === "night" ? "this gross booking" : "this month's gross bookings";
      out.innerHTML =
        "<p>Estimate on " + money(gross) + " of " + period + ", " +
        (inside ? "inside " + NAMES[town] + " city limits" : "outside " + NAMES[town] + " city limits, in Sevier County") + ".</p>" +
        "<dl class='tool-result'>" +
        row(lodgingName, lodging) +
        row("Tennessee sales tax, state 7%", stateTax) +
        row("Local sales tax, 2.75%", localTax) +
        row("Sales tax together, 9.75%", sales) +
        "<div class='tool-total'><dt>Estimated tax on this amount</dt><dd>" + money(total) + "</dd></div>" +
        "<div><dt>Guest total if these taxes are added to the bill</dt><dd>" + money(gross + total) + "</dd></div>" +
        "</dl>" +
        "<p class='tool-note'>Who sends each tax depends on how the guest booked. A marketplace stay and a direct booking are not filed the same way. This figure does not subtract a city's on-time vendor compensation, and it does not decide which office gets the return.</p>";
    });
  }

  function row(label, amount) {
    return "<div><dt>" + label + "</dt><dd>" + money(amount) + "</dd></div>";
  }

  function shiftWeekend(date) {
    var d = new Date(date.getTime());
    var day = d.getDay();
    if (day === 6) d.setDate(d.getDate() + 2);
    if (day === 0) d.setDate(d.getDate() + 1);
    return d;
  }

  function monthlyDueDates(count) {
    var now = new Date();
    var y = now.getFullYear();
    var m = now.getMonth();
    var dates = [];
    for (var i = 0; dates.length < count && i < 18; i++) {
      var due = shiftWeekend(new Date(y, m + i, 20, 12, 0, 0));
      if (due.getTime() >= now.setHours(0, 0, 0, 0)) dates.push(due);
      now = new Date();
    }
    return dates;
  }

  function fixedDates() {
    return [
      { when: "2027-01-15", title: "Final 2026 federal estimated tax", detail: "Fourth installment for 2026. You can skip it if you file the 2026 return and pay the tax due by February 1, 2027. IRS Publication 509 (2027)." },
      { when: "2027-02-01", title: "Give 2026 Forms 1099 to recipients, and file Form 1099-NEC", detail: "Publication 509 says businesses give annual information statements, including rent, by February 1. Form 1099-NEC is also filed by February 1. Most other 1099s filed on paper are due March 1, and electronic filing of those other forms is due March 31." },
      { when: "2027-03-01", title: "Paper Forms 1099 (except 1099-NEC) to the IRS", detail: "Publication 509 (2027). Electronic filing of Forms 1099 other than 1099-NEC is due March 31, 2027." },
      { when: "2027-03-15", title: "2026 partnership and S corporation returns", detail: "Form 1065 and Form 1120-S for a calendar year, and each Schedule K-1. IRS Publication 509 (2027)." },
      { when: "2027-03-31", title: "Electronic Forms 1099 (except 1099-NEC) to the IRS", detail: "Publication 509 extends the filing date to March 31 when those forms are filed electronically. The recipient copy is still generally due February 1." },
      { when: "2027-04-15", title: "2026 individual return, and first 2027 estimated tax", detail: "File Form 1040 or 1040-SR and pay tax due. Also the first 2027 estimated payment if withholding will not cover it. IRS Publication 509 (2027)." },
      { when: "2027-06-15", title: "Second 2027 federal estimated tax", detail: "IRS Publication 509 (2027) and the IRS estimated-tax FAQ: April 1 through May 31 is due June 15." },
      { when: "2027-09-15", title: "Third 2027 federal estimated tax", detail: "IRS Publication 509 (2027). June 1 through August 31 is due September 15." },
      { when: "2028-01-18", title: "Fourth 2027 federal estimated tax", detail: "The statutory date is January 15. In 2028 that day is a Saturday, and the IRS estimated-tax FAQ says a Saturday, Sunday, or legal holiday moves the payment to the next business day. The draft 2027 Form 1040-ES voucher prints January 18, 2028." }
    ];
  }

  function formatDay(d) {
    return d.toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric" });
  }

  function countdown(target) {
    var ms = target.getTime() - Date.now();
    if (ms <= 0) return "Due today";
    var days = Math.floor(ms / 86400000);
    var hours = Math.floor((ms % 86400000) / 3600000);
    if (days > 0) return days + " day" + (days === 1 ? "" : "s") + ", " + hours + " hr";
    var mins = Math.floor((ms % 3600000) / 60000);
    return hours + " hr, " + mins + " min";
  }

  function renderCalendar() {
    var root = document.getElementById("deadline-list");
    if (!root) return;
    var items = [];
    monthlyDueDates(4).forEach(function (d) {
      items.push({
        date: d,
        title: "Tennessee sales tax, and local lodging tax",
        detail: "Sales tax is due to the Department of Revenue by the 20th for the prior month. Gatlinburg, Pigeon Forge, Sevierville, and the Sevier County trustee also use the 20th for lodging tax. A Saturday or Sunday 20th is shown on the next business day. A holiday on the 20th can move the sales-tax date again; confirm that month with the Department."
      });
    });
    fixedDates().forEach(function (item) {
      var parts = item.when.split("-");
      items.push({ date: new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 23, 59, 0), title: item.title, detail: item.detail });
    });
    items = items.filter(function (item) { return item.date.getTime() > Date.now() - 86400000; });
    items.sort(function (a, b) { return a.date - b.date; });
    items = items.slice(0, 8);
    root.innerHTML = items.map(function (item, i) {
      return "<article class='deadline'><div class='countdown' data-due='" + item.date.toISOString() + "'><small>Time left</small><span></span></div><div><h3>" + item.title + "</h3><p class='tool-note'>" + formatDay(item.date) + ". " + item.detail + "</p></div></article>";
    }).join("");
    function tick() {
      root.querySelectorAll(".countdown").forEach(function (el) {
        el.querySelector("span").textContent = countdown(new Date(el.getAttribute("data-due")));
      });
    }
    tick();
    setInterval(tick, 1000);
  }

  var QUESTIONS = [
    {
      q: "What do you want help with first?",
      options: [
        ["books", "Monthly books that stay current"],
        ["filing", "Lodging tax and sales tax filing"],
        ["payroll", "Payroll"],
        ["cleanup", "Books that are behind"],
        ["tax", "A tax return"]
      ]
    },
    {
      q: "How far behind are the books?",
      options: [
        ["current", "Current, or less than a month behind"],
        ["months", "A few months behind"],
        ["year", "About a year or more"]
      ]
    },
    {
      q: "How do most guests book?",
      options: [
        ["platform", "Mostly Airbnb or Vrbo"],
        ["manager", "A property manager"],
        ["direct", "Mostly direct, or my own site"],
        ["mix", "A mix of those"]
      ]
    },
    {
      q: "How many cabins are in the books?",
      options: [
        ["one", "One"],
        ["few", "Two or three"],
        ["many", "Four or more"]
      ]
    },
    {
      q: "Do you pay people to work in the business?",
      options: [
        ["no", "No"],
        ["yes", "Yes. Employees, or contractors I need to pay"]
      ]
    }
  ];

  var COPY = {
    cleanup: {
      title: "Start with a cleanup.",
      body: "The books need to be rebuilt before a monthly close or a return will mean much. Catch-up cleanup for books that are behind starts at $250 a month. Your instant quote sets the exact price.",
      href: "/quickbooks-cleanup/",
      link: "How a QuickBooks cleanup works"
    },
    books: {
      title: "Monthly bookkeeping fits.",
      body: "Monthly bookkeeping starts at $350 a month and covers up to 3 accounts (bank, credit card and loan). Each cabin can be tracked on its own. Your instant quote sets the exact price.",
      href: "/bookkeeping/",
      link: "Monthly bookkeeping"
    },
    filing: {
      title: "Lodging and sales tax filing fits.",
      body: "A marketplace stay and a direct booking are not filed the same way. Sales tax filing starts at $150 a month. The lodging return still depends on the town and the channel.",
      href: "/cabin-lodging-tax-filing/",
      link: "Cabin lodging and sales tax filing"
    },
    payroll: {
      title: "Payroll, on top of the books.",
      body: "Payroll runs $150 to $200 a month. It is an add-on, quoted with the books. Your instant quote sets the exact price.",
      href: "/pricing/",
      link: "How pricing works"
    },
    tax: {
      title: "A tax return, from the books.",
      body: "We prepare and file business and personal returns. If the books are behind, the return waits on a cleanup. If you only need this year's return, that is a fit too.",
      href: "/tax/",
      link: "Tax preparation"
    }
  };

  function recommend(a) {
    var primary = a[0];
    if (a[1] === "year" || (a[1] === "months" && primary === "books")) primary = "cleanup";
    if (primary === "books" && (a[2] === "direct" || a[2] === "mix")) {
      return { primary: "books", also: "filing" };
    }
    if (primary !== "payroll" && a[4] === "yes") {
      return { primary: primary, also: "payroll" };
    }
    return { primary: primary, also: null };
  }

  function quiz() {
    var root = document.getElementById("service-quiz");
    if (!root) return;
    var step = 0;
    var answers = [];
    var box = root.querySelector(".quiz-body");
    function paint() {
      if (step >= QUESTIONS.length) {
        var rec = recommend(answers);
        var main = COPY[rec.primary];
        var extra = rec.also ? "<p>Also look at <a href='" + COPY[rec.also].href + "'>" + COPY[rec.also].link + "</a>.</p>" : "";
        box.innerHTML =
          "<p class='quiz-progress'>A fit, from your answers</p><h3>" + main.title + "</h3><p>" + main.body + "</p>" + extra +
          "<p><a href='" + main.href + "'>" + main.link + " &rarr;</a></p>" +
          "<p><a class='btn' href='https://form.typeform.com/to/F0QnXGSn' target='_blank' rel='noopener'>Get an Instant Quote</a></p>" +
          "<p><button type='button' id='quiz-again'>Start over</button></p>";
        document.getElementById("quiz-again").addEventListener("click", function () {
          step = 0; answers = []; paint();
        });
        return;
      }
      var item = QUESTIONS[step];
      box.innerHTML = "<p class='quiz-progress'>Question " + (step + 1) + " of " + QUESTIONS.length + "</p><h3>" + item.q + "</h3><div class='quiz-options'>" +
        item.options.map(function (opt) {
          return "<button type='button' data-value='" + opt[0] + "'>" + opt[1] + "</button>";
        }).join("") + "</div>";
      box.querySelectorAll("button").forEach(function (btn) {
        btn.addEventListener("click", function () {
          answers[step] = btn.getAttribute("data-value");
          step += 1;
          paint();
        });
      });
    }
    paint();
  }

  document.addEventListener("DOMContentLoaded", function () {
    calc();
    renderCalendar();
    quiz();
  });
})();
