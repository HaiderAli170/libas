/*!
 * LIBAAS Try-On widget: adds AI virtual try-on to any store.
 *
 *   <script src="https://YOUR-LIBAAS-DOMAIN/widget.js" data-key="YOUR_KEY" async></script>
 *
 * Options (data- attributes on the script tag):
 *   data-key      your brand key (required)
 *   data-label    button text (default "Try it on")
 *   data-accent   brand colour, e.g. #0f766e (default #111111)
 *   data-lang     "ar" for Arabic
 *   data-auto     "false" to disable the automatic floating button on product pages
 *
 * Custom buttons: <button data-libaas-tryon data-image="https://…/product.jpg" data-name="Black Abaya" data-kind="abaya">Try it on</button>
 * JavaScript: window.LibaasTryOn.open({ image, name, kind })
 */
(function () {
  var script = document.currentScript;
  if (!script || window.LibaasTryOn) return;
  var base = new URL(script.src).origin;
  var cfg = script.dataset;
  var key = cfg.key || "";
  var label = cfg.label || (cfg.lang === "ar" ? "جرّبها عليك" : "Try it on");
  var accent = /^#[0-9a-f]{3,8}$/i.test(cfg.accent || "") ? cfg.accent : "#111111";
  var KINDS = ["abaya", "thobe", "kaftan", "jalabiya", "bisht", "dress", "kurta", "kameez", "saree", "lehenga", "shirt", "t-shirt", "hoodie", "jacket", "blazer", "coat", "suit", "jeans", "trousers", "skirt"];

  function meta(p) {
    var m = document.querySelector('meta[property="' + p + '"]') || document.querySelector('meta[name="' + p + '"]');
    return m ? m.getAttribute("content") : "";
  }
  function https(u) {
    if (!u) return "";
    if (u.indexOf("//") === 0) return "https:" + u;
    return u.replace(/^http:\/\//, "https://");
  }
  function kindOf(name) {
    var n = (name || "").toLowerCase();
    for (var i = 0; i < KINDS.length; i++) if (n.indexOf(KINDS[i]) >= 0) return KINDS[i];
    return "outfit";
  }

  var overlay = null;
  function close() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    document.documentElement.style.overflow = "";
  }
  function open(o) {
    o = o || {};
    var image = https(o.image || meta("og:image"));
    var name = o.name || meta("og:title") || document.title;
    if (!image) return console.warn("[LIBAAS Try-On] No product image found. Add data-image to the button.");
    close();
    var q = new URLSearchParams({ key: key, image: image, name: name, kind: o.kind || kindOf(name), accent: accent });
    if (cfg.lang === "ar") { q.set("market", "sa"); q.set("lang", "ar"); }
    overlay = document.createElement("div");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", "Virtual try-on");
    overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:12px;backdrop-filter:blur(3px);opacity:0;transition:opacity .25s";
    var frame = document.createElement("iframe");
    frame.src = base + "/embed/try-on?" + q.toString();
    frame.allow = "camera";
    frame.title = "Virtual try-on";
    frame.style.cssText = "width:min(440px,100%);height:min(780px,100%);border:0;border-radius:18px;background:#fff;box-shadow:0 30px 80px rgba(0,0,0,.35);transform:translateY(16px);transition:transform .35s cubic-bezier(.2,.9,.25,1)";
    overlay.appendChild(frame);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });
    document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden";
    requestAnimationFrame(function () { overlay.style.opacity = "1"; frame.style.transform = "none"; });
  }
  window.addEventListener("message", function (e) {
    if (e.origin === base && e.data && e.data.type === "libaas:close") close();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

  function bind(el) {
    if (el.__libaas) return;
    el.__libaas = true;
    if (!el.textContent.trim()) el.textContent = label;
    el.addEventListener("click", function (e) {
      e.preventDefault();
      open({ image: el.getAttribute("data-image"), name: el.getAttribute("data-name"), kind: el.getAttribute("data-kind") });
    });
  }
  function floating() {
    var b = document.createElement("button");
    b.type = "button";
    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-3px;margin-inline-end:8px"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="10" r="3"/><path d="M7 18a5 5 0 0 1 10 0"/></svg>' + label;
    b.style.cssText = "position:fixed;bottom:20px;" + (document.dir === "rtl" ? "left" : "right") + ":20px;z-index:2147483646;background:" + accent + ";color:#fff;border:0;border-radius:999px;padding:14px 22px;font:600 14px/1 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25);cursor:pointer";
    b.addEventListener("click", function () { open(); });
    document.body.appendChild(b);
  }
  function init() {
    var els = document.querySelectorAll("[data-libaas-tryon]");
    for (var i = 0; i < els.length; i++) bind(els[i]);
    var isProduct = meta("og:type") === "product" || /\/products\//.test(location.pathname);
    if (!els.length && cfg.auto !== "false" && isProduct && meta("og:image")) floating();
  }
  window.LibaasTryOn = { open: open, close: close, scan: init };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
