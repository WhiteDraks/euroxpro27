(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  // Links shared before the split into pages: /#paketler -> /sponsorluk#paketler
  if (location.pathname === "/" || location.pathname === "/index.html") {
    var h = location.hash.slice(1);
    var pd = ["sponsorluk", "paketler", "program", "kazanim", "secenekler", "yetenek", "hedef", "pd-ekip"];
    var pr = ["medya", "medya-firsat", "medya-neden", "bicimler", "pr-ekip"];
    if (pd.indexOf(h) > -1) location.replace("/sponsorluk" + (h === "sponsorluk" ? "" : "#" + h));
    else if (pr.indexOf(h) > -1) location.replace("/medya" + (h === "medya" ? "" : "#" + h));
  }

  // YouTube: load the player only on click
  $$("a.vid").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      var f = document.createElement("iframe");
      f.src = "https://www.youtube-nocookie.com/embed/" + a.getAttribute("data-id") + "?autoplay=1&rel=0&playsinline=1";
      f.title = a.getAttribute("data-title");
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      f.referrerPolicy = "strict-origin-when-cross-origin";
      a.innerHTML = ""; a.appendChild(f); a.classList.add("on");
    });
  });

  // Section nav: highlight the section in view
  var links = $$(".sn-in a[href^='#']");
  var secs = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  function pageTop(el) { var y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; }
  function spy() {
    var y = window.scrollY + 140, cur = -1;
    secs.forEach(function (s, i) { if (s && pageTop(s) <= y) cur = i; });
    links.forEach(function (a, i) {
      var on = i === cur;
      if (a.classList.contains("on") !== on) {
        a.classList.toggle("on", on);
        if (on) { var p = a.parentNode; p.scrollTo({ left: a.offsetLeft - 24, behavior: "smooth" }); }
      }
    });
  }
  if (links.length) {
    var t = 0;
    addEventListener("scroll", function () { if (!t) t = requestAnimationFrame(function () { t = 0; spy(); }); }, { passive: true });
    addEventListener("resize", spy); spy();
  }

  // Package compare + pick
  var mx = $("#mx");
  var PK = {
    1: { n: "Strategic Partners", p: "150.000–200.000 TL", c: 16 },
    2: { n: "Growth Partners", p: "100.000–150.000 TL", c: 11 },
    3: { n: "Supporting Partners", p: "50.000–100.000 TL", c: 6 }
  };
  function picked() { return $$("#mx tbody input[type=checkbox]:checked"); }
  function recommend() {
    var sel = picked(), rec = 0;
    $$("#mx tbody tr").forEach(function (tr) { var c = $("input", tr); if (c) tr.classList.toggle("sel", c.checked); });
    if (sel.length) {
      rec = 3;
      sel.forEach(function (c) {
        var inn = c.closest("tr").getAttribute("data-in");
        while (rec > 1 && inn.indexOf(String(rec)) < 0) rec--;
      });
    }
    var box = $("#res");
    if (!rec) {
      mx.removeAttribute("data-rec");
      box.classList.add("empty");
      $(".rn", box).textContent = "İhtiyacınız olanları işaretleyin";
      $(".rp", box).textContent = "";
      $(".rd", box).textContent = "Tablodan ya da yukarıdaki hedeflerden seçin; size uyan en uygun paket burada görünür.";
      $(".b", box).setAttribute("aria-disabled", "true");
    } else {
      mx.setAttribute("data-rec", rec);
      box.classList.remove("empty");
      $(".rn", box).textContent = PK[rec].n;
      $(".rp", box).textContent = PK[rec].p;
      $(".rd", box).textContent = sel.length + " seçiminizin tamamı bu pakette var. Paket " + PK[rec].c + " / 16 değer teklifi içerir.";
      $(".b", box).removeAttribute("aria-disabled");
    }
    $$(".pk > li").forEach(function (li) { li.classList.toggle("top-pick", String(rec) === li.getAttribute("data-c")); });
    return rec;
  }
  if (mx) {
    $$("#mx tbody input[type=checkbox]").forEach(function (c) { c.addEventListener("change", function () { $$(".chip[data-goal]").forEach(function (b) { b.setAttribute("aria-pressed", "false"); }); recommend(); }); });
    $$(".chip[data-goal]").forEach(function (b) {
      b.addEventListener("click", function () {
        var on = b.getAttribute("aria-pressed") !== "true";
        $$(".chip[data-goal]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        $$("#mx tbody input[type=checkbox]").forEach(function (c) { c.checked = false; });
        if (on) {
          b.setAttribute("aria-pressed", "true");
          b.getAttribute("data-goal").split(" ").forEach(function (id) { var c = document.getElementById(id); if (c) c.checked = true; });
        }
        recommend();
      });
    });
    var clr = $(".chip.clr");
    if (clr) clr.addEventListener("click", function () {
      $$("#mx tbody input[type=checkbox]").forEach(function (c) { c.checked = false; });
      $$(".chip[data-goal]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
      recommend();
    });
    $("#res .b").addEventListener("click", function (e) {
      e.preventDefault();
      var rec = recommend(); if (!rec) return;
      var items = picked().map(function (c) { return c.value; });
      toForm(rec, items);
    });
    recommend();
  }
  // "Bu paketle teklif iste" buttons on package columns
  $$("[data-pick]").forEach(function (b) {
    b.addEventListener("click", function (e) { e.preventDefault(); toForm(Number(b.getAttribute("data-pick")), []); });
  });
  function toForm(rec, items) {
    var f = $("#teklif-form"); if (!f) return;
    var sel = f.elements["paket"]; if (sel) sel.value = PK[rec].n + " (" + PK[rec].p + ")";
    if (items.length) {
      var m = f.elements["mesaj"];
      var line = "İlgilendiğimiz değer teklifleri: " + items.join(", ") + ".";
      if (m && m.value.indexOf("İlgilendiğimiz değer teklifleri") < 0) m.value = (m.value ? m.value + "\n\n" : "") + line;
    }
    var target = document.getElementById("teklif-iste");
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(function () { var first = f.elements["firma"]; if (first) first.focus({ preventScroll: true }); }, 600);
  }

  // Request forms: build an e-mail in the visitor's mail app (nothing is stored on this site)
  $$("form[data-to]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = true;
      $$("[required]", f).forEach(function (el) {
        var bad = !el.value.trim() || (el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()));
        el.closest(".f").classList.toggle("bad", bad);
        if (bad && ok) { el.focus(); ok = false; }
      });
      if (!ok) return;
      var lines = [];
      $$(".f", f).forEach(function (box) {
        var lab = $("label, legend", box); if (!lab) return;
        var name = lab.childNodes[0].textContent.trim();
        var val;
        var checks = $$("input[type=checkbox]:checked", box);
        if ($$("input[type=checkbox]", box).length) val = checks.map(function (c) { return c.value; }).join(", ");
        else { var el = $("input, select, textarea", box); val = el ? el.value.trim() : ""; }
        if (val) lines.push(name + ": " + val);
      });
      var subj = f.getAttribute("data-subject") + " · " + (f.elements["firma"] ? f.elements["firma"].value.trim() : "");
      var href = "mailto:" + f.getAttribute("data-to") +
        "?cc=" + encodeURIComponent(f.getAttribute("data-cc") || "") +
        "&subject=" + encodeURIComponent(subj) +
        "&body=" + encodeURIComponent(lines.join("\n") + "\n");
      f.dispatchEvent(new CustomEvent("mailto", { detail: href }));
      window.location.href = href;
      var s = $(".sent", f); if (s) s.classList.add("on");
    });
    $$("[required]", f).forEach(function (el) { el.addEventListener("input", function () { el.closest(".f").classList.remove("bad"); }); });
  });

  // Copy buttons
  $$("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      var src = document.getElementById(b.getAttribute("data-copy"));
      var text = src.innerText.trim();
      var done = function () { var o = b.textContent; b.textContent = "Kopyalandı"; setTimeout(function () { b.textContent = o; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallback(text); done(); });
      else { fallback(text); done(); }
    });
  });
  function fallback(text) {
    var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", "");
    ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }
  // Reveal content below the fold as it scrolls into view (off with reduced motion)
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!still && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    var vh = window.innerHeight;
    $$(".sh, .g3>li, .fmt>li, .steps>li, .pk>li, .ppl>li, .band li, .path2, .rows>li, .about>div, .vids, .contact2>div, .hello, .team-photo, .pano-f").forEach(function (el) {
      if (el.getBoundingClientRect().top < vh) return;
      var i = [].indexOf.call(el.parentNode.children, el);
      if (el.tagName === "LI" || el.classList.contains("path2") || el.parentNode.classList.contains("about") || el.parentNode.classList.contains("contact2")) el.style.transitionDelay = (i % 4) * 70 + "ms";
      el.classList.add("rv");
      io.observe(el);
    });
  }
})();
