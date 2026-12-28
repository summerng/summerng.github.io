// Replaces the Squarespace runtime: fade-in on scroll, mobile menu, and the
// cursor-following gradient behind the homepage hero.
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- Fade-in on scroll -------------------------------------------------
  function initFades() {
    // Header items fade in on load (both the desktop and mobile copies).
    document.querySelectorAll("header .preFade, .header-menu .preFade").forEach(function (el) {
      requestAnimationFrame(function () { el.classList.add("fadeIn"); });
    });
    var els = document.querySelectorAll(".preFade:not(header .preFade):not(.header-menu .preFade)");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("fadeIn"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("fadeIn");
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: "0px 0px -5% 0px" });
    els.forEach(function (el) { io.observe(el); });
  }

  // ---- Mobile menu -------------------------------------------------------
  function initMenu() {
    var body = document.body;
    var btns = document.querySelectorAll(".header-burger-btn");
    function setOpen(open) {
      body.classList.toggle("header--menu-open", open);
      btns.forEach(function (b) {
        b.classList.toggle("burger--active", open);
        b.setAttribute("aria-expanded", open ? "true" : "false");
        var o = b.querySelector(".js-header-burger-open-title");
        var c = b.querySelector(".js-header-burger-close-title");
        if (o) o.hidden = open;
        if (c) c.hidden = !open;
      });
    }
    btns.forEach(function (b) {
      b.setAttribute("aria-expanded", "false");
      b.addEventListener("click", function () {
        setOpen(!body.classList.contains("header--menu-open"));
      });
    });
    document.querySelectorAll(".header-menu a").forEach(function (a) {
      a.addEventListener("click", function () { setOpen(false); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setOpen(false);
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 768) setOpen(false);
    });
  }

  // ---- Generative gradient -----------------------------------------------
  // Squarespace settings: radial gradient, start rgb(180,168,214), end = site
  // "black" (dark olive), radius 50%, follows the cursor (speed 90), with a
  // flowing distortion (intensity 60, complexity 12, direction 269deg).
  var VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var FRAG = [
    "precision highp float;",
    "uniform vec2 res;uniform vec2 m;uniform float t;uniform vec3 c0;uniform vec3 c1;",
    "vec2 h(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return -1.+2.*fract(sin(p)*43758.5453);}",
    "float n(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);",
    " return mix(mix(dot(h(i),f),dot(h(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(h(i+vec2(0,1)),f-vec2(0,1)),dot(h(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);}",
    "void main(){",
    // Units of the section's shorter side, so the blob keeps its size on
    // tall phone screens as well as wide desktops.
    " float u=min(res.x,res.y);",
    " vec2 q=gl_FragCoord.xy/u;",
    // Smooth distortion that flows downward (Squarespace: direction 269deg),
    // so soft lobes of the glow stretch off and drift down like falling blobs.
    // Low frequency, two gentle layers: smooth, never spotty.
    " vec2 fl=vec2(0.,t*.16);",
    " vec2 w=vec2(n(q*1.05+fl),n(q*1.05+vec2(5.2,1.3)+fl*1.15));",
    " vec2 w2=vec2(n(q*2.1+fl*1.7+vec2(2.7,.4)),n(q*2.1+vec2(8.1,3.3)+fl*1.9));",
    " q+=w*.95+w2*.2;",
    " vec2 c=m*res/u;",
    " float d=length(q-c)/.78;",
    " float g=smoothstep(.06,1.,clamp(d,0.,1.));",
    " vec3 col=mix(c0,c1,g);",
    " float gr=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);",
    " gl_FragColor=vec4(col+(gr-.5)/255.,1.);",
    "}"
  ].join("\n");

  function cssColor(el, v, fallback) {
    var s = getComputedStyle(el).getPropertyValue(v).trim();
    if (!s) return fallback;
    var probe = document.createElement("span");
    probe.style.color = "hsl(" + s + ")";
    document.body.appendChild(probe);
    var rgb = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g).map(Number);
    probe.remove();
    return [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255];
  }

  function initGradient(host) {
    host.innerHTML = "";
    var canvas = document.createElement("canvas");
    host.appendChild(canvas);
    var gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    var end = cssColor(document.body, "--black-hsl", [0.208, 0.243, 0.129]);
    var start = [180 / 255, 168 / 255, 214 / 255];
    if (!gl) {
      host.style.background = "radial-gradient(circle at 50% 50%, rgb(180,168,214), hsl(var(--black-hsl)) 50%)";
      return;
    }
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s;
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {};
    ["res", "m", "t", "c0", "c1"].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    gl.uniform3fv(U.c0, start);
    gl.uniform3fv(U.c1, end);

    var section = host.closest("section") || host;
    var target = { x: 0.5, y: 0.5 }, cur = { x: 0.5, y: 0.5 };
    var hasPointer = false;
    function onMove(x, y) {
      var r = section.getBoundingClientRect();
      target.x = (x - r.left) / r.width;
      target.y = 1 - (y - r.top) / r.height;
      hasPointer = true;
    }
    window.addEventListener("pointermove", function (e) { onMove(e.clientX, e.clientY); }, { passive: true });
    window.addEventListener("touchmove", function (e) {
      if (e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var w = Math.max(1, Math.round(host.clientWidth * dpr));
      var h = Math.max(1, Math.round(host.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w; canvas.height = h;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(U.res, w, h);
      }
    }
    var visible = true;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(host);
    }
    var paused = reduceMotion, pauseT = 0;
    var pauseBtn = section.querySelector(".background-pause-button");
    if (pauseBtn) {
      pauseBtn.classList.add("visible");
      pauseBtn.classList.toggle("paused", paused);
      pauseBtn.addEventListener("click", function () {
        paused = !paused;
        pauseBtn.classList.toggle("paused", paused);
        pauseBtn.setAttribute("aria-label", paused ? "Play Background" : "Pause Background");
      });
    }
    var t0 = performance.now(), last = t0, clock = 0;
    function frame(now) {
      var dt = Math.min((now - last) / 1000, 0.1); last = now;
      if (visible) {
        resize();
        if (!paused) clock += dt;
        var t = clock;
        if (!hasPointer && !paused) {
          // Gentle drift on touch devices until the visitor touches the page.
          target.x = 0.5 + 0.12 * Math.sin(t * 0.21);
          target.y = 0.62 + 0.1 * Math.cos(t * 0.17);
        }
        var k = 1 - Math.exp(-dt * 2.2); // follow speed
        cur.x += (target.x - cur.x) * k;
        cur.y += (target.y - cur.y) * k;
        gl.uniform2f(U.m, cur.x, cur.y);
        gl.uniform1f(U.t, t);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // ---- Scale-to-fit headings ---------------------------------------------
  // Squarespace sized these with JS; keep each one's original size relative
  // to its box, and never let it overflow the box.
  function initScaledText() {
    var boxes = [].slice.call(document.querySelectorAll(".sqsrte-scaled-text-container[data-fit-ratio]"));
    if (!boxes.length) return;
    function fit() {
      boxes.forEach(function (box) {
        var span = box.querySelector(".sqsrte-scaled-text");
        if (!span || !box.clientWidth) return;
        var size = parseFloat(box.getAttribute("data-fit-ratio")) * box.clientWidth;
        span.style.fontSize = size + "px";
        var r = document.createRange();
        r.selectNodeContents(span);
        var w = r.getBoundingClientRect().width;
        if (w > box.clientWidth) span.style.fontSize = size * box.clientWidth / w + "px";
      });
    }
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    if ("ResizeObserver" in window) {
      var ro = new ResizeObserver(fit);
      boxes.forEach(function (b) { ro.observe(b); });
    } else {
      window.addEventListener("resize", fit);
    }
  }

  // ---- Text highlights (scribble / curved underline) -----------------------
  // Squarespace drew these shapes behind highlighted words and positioned them
  // for its font. Re-fit each one to its words and replay the 0.5s draw-in.
  function initTextShapes() {
    var nodes = [].slice.call(document.querySelectorAll(".TextShape-node[data-text-attribute-id]"));
    if (!nodes.length) return;
    var items = nodes.map(function (node) {
      var span = document.querySelector('.sqsrte-text-highlight[data-text-attribute-id="' +
        node.getAttribute("data-text-attribute-id") + '"]');
      var svg = node.querySelector("svg");
      var path = node.querySelector("path");
      var w0 = parseFloat(node.style.width), h0 = parseFloat(node.style.height);
      var f0 = parseFloat(node.getAttribute("data-font-size")) || parseFloat(node.style.fontSize);
      if (!span || !svg || !path || !w0 || !h0) return null;
      span.style.whiteSpace = "nowrap";
      svg.setAttribute("viewBox", "0 0 " + w0 + " " + h0);
      svg.setAttribute("preserveAspectRatio", "none");
      svg.style.width = "100%";
      svg.style.height = "100%";
      svg.style.overflow = "visible";
      var len = parseFloat(path.getAttribute("stroke-dasharray")) || path.getTotalLength();
      path.setAttribute("stroke-dasharray", len);
      if (!reduceMotion) {
        path.style.strokeDashoffset = len; // hidden until in view
        path.style.transition = "stroke-dashoffset 0.5s ease";
      } else {
        path.style.strokeDashoffset = 0;
      }
      return { node: node, span: span, path: path, w0: w0, h0: h0, f0: f0 };
    }).filter(Boolean);

    function place() {
      items.forEach(function (it) {
        var parent = it.node.offsetParent;
        if (!parent) return;
        var r = it.span.getClientRects()[0] || it.span.getBoundingClientRect();
        var pr = parent.getBoundingClientRect();
        var k = parseFloat(getComputedStyle(it.span).fontSize) / it.f0;
        var w = r.width + 8 * k;          // 4px of overhang each side, as before
        var s = w / it.w0;                // uniform scale keeps the stroke weight in proportion
        var h = it.h0 * s;
        it.node.style.fontSize = it.f0 + "px";
        it.node.style.width = it.w0 + "px";
        it.node.style.height = it.h0 + "px";
        it.node.style.transformOrigin = "0 0";
        it.node.style.transform = "scale(" + s + ")";
        it.node.style.left = (r.left - pr.left - 4 * k) + "px";
        it.node.style.top = (r.top - pr.top + r.height / 2 - h / 2) + "px";
      });
    }
    place();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    window.addEventListener("resize", place);

    if (reduceMotion || !("IntersectionObserver" in window)) {
      items.forEach(function (it) { it.path.style.strokeDashoffset = 0; });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        items.forEach(function (it) {
          if (it.span === e.target) {
            setTimeout(function () { it.path.style.strokeDashoffset = 0; }, 400);
          }
        });
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -15% 0px" });
    items.forEach(function (it) { io.observe(it.span); });
  }

  // ---- Fixed header, "scroll back" style ------------------------------------
  // Transparent at the top; solid ("shrink") once scrolled; hides while
  // scrolling down and returns when scrolling up.
  function initHeader() {
    var header = document.querySelector("header.header, #header");
    if (!header || !document.body.classList.contains("tweak-fixed-header")) return;
    var scrollBack = document.body.classList.contains("tweak-fixed-header-style-scroll-back");
    var lastY = window.scrollY, ticking = false;
    function update() {
      ticking = false;
      var y = Math.max(0, window.scrollY);
      header.classList.toggle("shrink", y > 5);
      if (scrollBack && !document.body.classList.contains("header--menu-open")) {
        var hide = y > header.offsetHeight && y > lastY;
        // Move with `top`, not `transform`: a transform would trap the
        // full-screen mobile menu (which lives inside the header) in the
        // header's own box.
        header.style.top = hide ? -header.offsetHeight + "px" : "0px";
      }
      lastY = y;
    }
    header.style.transition = "background 300ms ease-in-out, top 300ms ease-in-out";
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  // ---- Wavy text marquee (About page) ---------------------------------------
  function initMarquees() {
    document.querySelectorAll(".Marquee").forEach(function (m) {
      var tp = m.querySelector("textPath.Marquee-svg-text");
      if (!tp) return;
      var spans = [].slice.call(tp.querySelectorAll("tspan"));
      spans.forEach(function (t) { t.style.display = ""; });
      var xs = spans.map(function (t) { return parseFloat(t.getAttribute("x")) || 0; });
      var itemsPerLoop = Math.max(1, (m.querySelector(".Marquee-measure") || m).querySelectorAll(".Marquee-item").length);
      var period = xs[itemsPerLoop] || 0;
      if (!period) return;
      var dir = m.getAttribute("data-animation-direction") === "left" ? -1 : 1;
      var speed = parseFloat(m.getAttribute("data-animation-speed")) || 1;
      var pxPerSec = 60 * speed;
      var offset = parseFloat(tp.getAttribute("startOffset")) || 0;
      var visible = true, hover = false;
      if (m.getAttribute("data-paused-on-hover") === "true") {
        m.addEventListener("mouseenter", function () { hover = true; });
        m.addEventListener("mouseleave", function () { hover = false; });
      }
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(m);
      }
      if (reduceMotion) return;
      var last = performance.now();
      function frame(now) {
        var dt = Math.min((now - last) / 1000, 0.1); last = now;
        if (visible && !hover) {
          offset += dir * pxPerSec * dt;
          // Keep the offset within one loop, starting a loop before the path.
          offset = ((offset + period) % period + period) % period - period;
          tp.setAttribute("startOffset", offset.toFixed(2));
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }

  function init() {
    initMarquees();
    initHeader();
    initScaledText();
    initTextShapes();
    initFades();
    initMenu();
    document.querySelectorAll('[data-controller="BackgroundGradient"] .section-background-canvas')
      .forEach(initGradient);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
