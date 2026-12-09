/* Westplains Agro — site interactions
   Vanilla JavaScript, no dependencies. */

(function () {
  "use strict";

  var doc = document;
  var body = doc.body;

  /* ---------------------------------------------------------------------
     Header state
     --------------------------------------------------------------------- */

  var header = doc.getElementById("siteHeader");

  function updateHeader() {
    if (!header) return;
    if (window.scrollY > 12) {
      header.classList.add("is-scrolled");
    } else {
      header.classList.remove("is-scrolled");
    }
  }

  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });

  /* ---------------------------------------------------------------------
     Mobile navigation
     --------------------------------------------------------------------- */

  var toggle = doc.querySelector(".nav-toggle");
  var nav = doc.getElementById("primaryNav");

  function closeNav() {
    if (!nav || !toggle) return;
    nav.classList.remove("nav-open");
    body.classList.remove("nav-locked");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
    doc.querySelectorAll(".nav-item.is-open").forEach(function (item) {
      item.classList.remove("is-open");
    });
  }

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("nav-open");
      body.classList.toggle("nav-locked", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      if (!open) {
        doc.querySelectorAll(".nav-item.is-open").forEach(function (item) {
          item.classList.remove("is-open");
        });
      }
    });

    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        if (window.matchMedia("(max-width: 1024px)").matches) closeNav();
      });
    });

    doc.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeNav();
    });
  }

  /* Mobile dropdown toggles: first tap opens the submenu. */
  doc.querySelectorAll(".nav-item").forEach(function (item) {
    var link = item.querySelector(".nav-link");
    var dropdown = item.querySelector(".dropdown");
    if (!link || !dropdown) return;

    link.addEventListener("click", function (event) {
      if (!window.matchMedia("(max-width: 1024px)").matches) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      var isOpen = item.classList.contains("is-open");
      if (!isOpen) {
        event.preventDefault();
        doc.querySelectorAll(".nav-item.is-open").forEach(function (other) {
          if (other !== item) other.classList.remove("is-open");
        });
        item.classList.add("is-open");
      }
    });
  });

  /* ---------------------------------------------------------------------
     Scroll reveal
     --------------------------------------------------------------------- */

  var revealItems = doc.querySelectorAll(".reveal");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach(function (item) {
      item.classList.add("is-visible");
    });
  } else {
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealItems.forEach(function (item) {
      revealObserver.observe(item);
    });
  }

  /* ---------------------------------------------------------------------
     Animated statistics
     --------------------------------------------------------------------- */

  function animateCounter(el) {
    var target = parseFloat(el.getAttribute("data-count"));
    if (isNaN(target)) return;
    var prefix = el.getAttribute("data-prefix") || "";
    var suffix = el.getAttribute("data-suffix") || "";
    var decimals = parseInt(el.getAttribute("data-decimals") || "0", 10);
    var duration = 1400;
    var start = null;

    function frame(timestamp) {
      if (!start) start = timestamp;
      var progress = Math.min((timestamp - start) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      var value = target * eased;
      el.textContent = prefix + value.toFixed(decimals) + suffix;
      if (progress < 1) {
        window.requestAnimationFrame(frame);
      } else {
        el.textContent = prefix + target.toFixed(decimals) + suffix;
      }
    }

    window.requestAnimationFrame(frame);
  }

  var counters = doc.querySelectorAll("[data-count]");
  if (counters.length && !reduceMotion && "IntersectionObserver" in window) {
    var counterObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            counterObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.4 }
    );
    counters.forEach(function (counter) {
      counterObserver.observe(counter);
    });
  }

  /* ---------------------------------------------------------------------
     FAQ accordion
     --------------------------------------------------------------------- */

  var faqItems = doc.querySelectorAll(".faq-item");

  function setFaqOpen(item, open) {
    var button = item.querySelector(".faq-question");
    var answer = item.querySelector(".faq-answer");
    if (!button || !answer) return;
    item.classList.toggle("is-open", open);
    button.setAttribute("aria-expanded", String(open));
    answer.style.maxHeight = open ? answer.scrollHeight + "px" : "0px";
  }

  faqItems.forEach(function (item) {
    var button = item.querySelector(".faq-question");
    if (!button) return;
    button.addEventListener("click", function () {
      var willOpen = !item.classList.contains("is-open");
      faqItems.forEach(function (other) {
        if (other !== item) setFaqOpen(other, false);
      });
      setFaqOpen(item, willOpen);
    });
  });

  window.addEventListener("resize", function () {
    faqItems.forEach(function (item) {
      if (!item.classList.contains("is-open")) return;
      var answer = item.querySelector(".faq-answer");
      if (answer) answer.style.maxHeight = answer.scrollHeight + "px";
    });
  });

  /* ---------------------------------------------------------------------
     Contact form
     --------------------------------------------------------------------- */

  var form = doc.querySelector("[data-contact-form]");
  if (!form) return;

  var status = form.querySelector(".form-status");
  var submit = form.querySelector('button[type="submit"]');

  /* Pre-select the enquiry type from query parameters used by campaign links. */
  var params = new URLSearchParams(window.location.search);
  var interest = params.get("interest");
  var service = params.get("service");
  var product = params.get("product");
  var interestField = form.querySelector("#interest");
  var productField = form.querySelector("#product");

  if (interestField && interest) {
    var map = {
      digital: "digital",
      agri: "agri-buy",
      buy: "agri-buy",
      sell: "agri-sell",
      export: "export",
    };
    var value = map[interest] || interest;
    Array.prototype.forEach.call(interestField.options, function (option) {
      if (option.value === value) interestField.value = value;
    });
  }

  if (productField && product) {
    productField.value = product.replace(/-/g, " ");
  } else if (productField && service === "youtube") {
    productField.value = "YouTube channel review";
  }

  function showStatus(message, type) {
    if (!status) return;
    status.textContent = message;
    status.className = "form-status" + (type ? " is-" + type : "");
  }

  function validate() {
    var required = form.querySelectorAll("[required]");
    var firstInvalid = null;
    required.forEach(function (field) {
      var valid = field.type === "checkbox" ? field.checked : field.value.trim() !== "";
      if (field.type === "email" && valid) {
        valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim());
      }
      field.classList.toggle("is-error", !valid);
      if (!valid && !firstInvalid) firstInvalid = field;
    });
    if (firstInvalid) {
      firstInvalid.focus();
      showStatus("Please complete the required fields and check the email address.", "error");
      return false;
    }
    return true;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    showStatus("", "");
    if (!validate()) return;

    var data = new FormData(form);
    if (submit) {
      submit.disabled = true;
      submit.textContent = "Sending…";
    }
    showStatus("Sending your enquiry…", "");

    fetch(form.action, {
      method: "POST",
      body: new URLSearchParams(data),
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
      credentials: "same-origin",
    })
      .then(function (response) {
        return response.json().catch(function () {
          throw new Error("Unexpected response from the server.");
        });
      })
      .then(function (result) {
        if (result && result.ok) {
          showStatus(result.message || "Thank you. Your enquiry has been received.", "success");
          form.reset();
          if (result.redirect) {
            window.setTimeout(function () {
              window.location.href = result.redirect;
            }, 700);
          }
        } else {
          showStatus((result && result.message) || "We could not send the enquiry. Please try again or email us directly.", "error");
          if (result && result.fallbackEmail && status) {
            var fallback = doc.createElement("a");
            fallback.href = "mailto:" + result.fallbackEmail;
            fallback.className = "text-link";
            fallback.textContent = "Send this enquiry by email instead";
            status.appendChild(doc.createElement("br"));
            status.appendChild(fallback);
          }
        }
      })
      .catch(function () {
        showStatus("We could not send the enquiry. Please try again or email us directly at biourja.ops@biourja.com.", "error");
      })
      .finally(function () {
        if (submit) {
          submit.disabled = false;
          submit.innerHTML = 'Send enquiry <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
        }
      });
  });
})();
