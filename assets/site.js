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
    // Close only once the burger is really gone (desktop layout). Phones and
    // tablets fire resize when the address bar slides away while scrolling.
    function burgerShown() {
      for (var i = 0; i < btns.length; i++) if (btns[i].offsetParent !== null) return true;
      return false;
    }
    window.addEventListener("resize", function () {
      if (!burgerShown()) setOpen(false);
    });
    // Coming back with the Back button restores the page as it was left.
    window.addEventListener("pageshow", function () { setOpen(false); });
  }

  // ---- Image viewer ---------------------------------------------------------
  // Squarespace opened case-study images full screen when clicked. Its script
  // is gone, so this brings that back: click or tap an image to see it large,
  // pinch or scroll to look closer, and close with the X, Escape or a tap.
  function initLightbox() {
    var triggers = document.querySelectorAll(".js-lightbox-trigger");
    if (!triggers.length) return;
    var box = document.createElement("div");
    box.className = "site-lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Image viewer");
    box.hidden = true;
    box.innerHTML = '<button type="button" class="site-lightbox-close" aria-label="Close image">' +
      '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="1.6" fill="none"/></svg></button>' +
      '<div class="site-lightbox-stage"><img alt=""></div>';
    document.body.appendChild(box);
    var img = box.querySelector("img"), closeBtn = box.querySelector(".site-lightbox-close");
    var lastFocus = null;
    function open(src, alt, from) {
      lastFocus = from;
      img.src = src; img.alt = alt || "";
      box.hidden = false;
      document.documentElement.classList.add("site-lightbox-open");
      requestAnimationFrame(function () { box.classList.add("is-open"); });
      closeBtn.focus({ preventScroll: true });
    }
    function close() {
      if (box.hidden) return;
      box.classList.remove("is-open");
      document.documentElement.classList.remove("site-lightbox-open");
      setTimeout(function () { box.hidden = true; img.removeAttribute("src"); }, 200);
      if (lastFocus) lastFocus.focus({ preventScroll: true });
    }
    triggers.forEach(function (t) {
      var i = t.querySelector("img");
      if (!i) return;
      t.addEventListener("click", function (e) {
        e.preventDefault();
        open(i.getAttribute("data-image") || i.currentSrc || i.src, i.alt, t);
      });
    });
    closeBtn.addEventListener("click", close);
    box.addEventListener("click", function (e) { if (e.target !== img) close(); });
    document.addEventListener("keydown", function (e) {
      if (box.hidden) return;
      if (e.key === "Escape") close();
      if (e.key === "Tab") { e.preventDefault(); closeBtn.focus(); }
    });
    window.addEventListener("pageshow", close);
  }

  // ---- Generative gradient -----------------------------------------------
  // Squarespace settings: radial gradient, start rgb(180,168,214), end = site
  // "black" (dark olive), radius 50%, follows the cursor (speed 90), with a
  // flowing distortion (intensity 60, complexity 12, direction 269deg).
  var VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  // Liquid glow: a soft blob under the cursor plus a few blobs that fall down
  // the screen and curve around it. All are summed as soft fields (metaballs),
  // so blobs merge and stretch like liquid when they meet. A gentle downward
  // wobble keeps the edges organic. Units: the section's shorter side.
  var NBLOBS = 5;
  var FRAG = [
    "precision highp float;",
    "uniform vec2 res;uniform vec2 m;uniform float t;uniform vec3 c0;uniform vec3 c1;",
    "uniform vec4 b[" + NBLOBS + "];",
    "vec2 h(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return -1.+2.*fract(sin(p)*43758.5453);}",
    "float n(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);",
    " return mix(mix(dot(h(i),f),dot(h(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(h(i+vec2(0,1)),f-vec2(0,1)),dot(h(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);}",
    "void main(){",
    " float u=min(res.x,res.y);",
    " vec2 q=gl_FragCoord.xy/u;",
    " vec2 fl=vec2(0.,t*.12);",
    " q+=.13*vec2(n(q*1.3+fl),n(q*1.3+vec2(5.2,1.3)+fl));",
    " vec2 c=m*res/u;",
    " vec2 d=q-c;",
    " float F=exp(-dot(d,d)/(2.*.2*.2));",
    " for(int i=0;i<" + NBLOBS + ";i++){vec2 e=q-b[i].xy;e.y/=1.7;F+=b[i].w*exp(-dot(e,e)/(2.*b[i].z*b[i].z));}",
    " float g=1.-exp(-1.9*F);g=smoothstep(.03,.88,g);",
    " vec3 col=mix(c1,c0,g);",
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
    ["res", "m", "t", "c0", "c1", "b"].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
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
    // Falling blobs, in units of the section's shorter side (y up).
    var blobs = [], blobData = new Float32Array(NBLOBS * 4);
    function dims() {
      var u = Math.min(canvas.width, canvas.height) || 1;
      return { w: canvas.width / u, h: canvas.height / u };
    }
    function spawn(bl, first) {
      var D = dims();
      bl.x = Math.random() * D.w;
      bl.y = first ? Math.random() * (D.h + 0.8) : D.h + 0.35 + Math.random() * 0.5;
      bl.r = 0.12 + Math.random() * 0.08;          // blob size
      bl.s = 0.16 + Math.random() * 0.18;          // strength (softer than the main blob)
      bl.v = 0.21 + Math.random() * 0.12;          // fall speed: brisk, about 1.6x the first pass
      bl.ph = Math.random() * 6.283;
      bl.vx = 0;
    }
    for (var i = 0; i < NBLOBS; i++) { blobs.push({}); spawn(blobs[i], true); }
    function stepBlobs(dt) {
      var D = dims(), cx = cur.x * D.w, cy = cur.y * D.h;
      blobs.forEach(function (bl, i) {
        bl.ph += dt * 0.7;
        bl.y -= bl.v * dt;
        // Flow around the cursor blob like water around a stone: push out
        // and swirl sideways when close, then relax back to falling.
        var dx = bl.x - cx, dy = bl.y - cy, dist = Math.sqrt(dx * dx + dy * dy) || 1e-3;
        var R = 0.42;
        if (dist < R) {
          var f = (R - dist) / R;
          var side = dx >= 0 ? 1 : -1;
          bl.vx += (dx / dist * 0.9 + side * 0.6 * Math.max(0, dy / dist + 0.3)) * f * f * dt * 4.5;
        }
        bl.vx += Math.sin(bl.ph) * 0.02 * dt;      // gentle sway
        bl.vx *= Math.exp(-dt * 1.6);
        bl.x += bl.vx * dt;
        if (bl.y < -0.45 || bl.x < -0.6 || bl.x > D.w + 0.6) spawn(bl, false);
        blobData[i * 4] = bl.x; blobData[i * 4 + 1] = bl.y;
        blobData[i * 4 + 2] = bl.r; blobData[i * 4 + 3] = bl.s;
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
        var k = 1 - Math.exp(-dt * 4.5); // follow speed: close behind the cursor
        cur.x += (target.x - cur.x) * k;
        cur.y += (target.y - cur.y) * k;
        gl.uniform2f(U.m, cur.x, cur.y);
        if (!paused) stepBlobs(dt);
        gl.uniform4fv(U.b, blobData);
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
      var pxPerSec = 120 * speed; // matches the live banner: ~120 screen px/s at every width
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

  // Squarespace's layout grid lets some text blocks share rows on purpose. At
  // in-between widths (tablets, small laptops) a narrower column makes the text
  // taller and it runs into the block below. When that happens, nudge the lower
  // block down just enough; the grid rows grow and the rest of the page follows.
  function initNoOverlap() {
    var grids = document.querySelectorAll(".fluid-engine");
    if (!grids.length) return;
    var GAP = 18;
    function isText(b) { return !b.querySelector("img") && b.textContent.trim().length > 0; }
    // In narrow columns (tablet widths) a long word like "Collaborators" can't
    // fit and gets split mid-word. Shrink that text just enough to fit whole
    // words, never below 78% of its designed size.
    var ctx = document.createElement("canvas").getContext("2d");
    var textSel = ".sqs-html-content p, .sqs-html-content h1, .sqs-html-content h2, .sqs-html-content h3, .sqs-html-content h4, .sqs-html-content li";
    function fitWords(g) {
      g.querySelectorAll(textSel).forEach(function (el) {
        if (el.dataset.fitWords) { el.style.fontSize = ""; delete el.dataset.fitWords; }
      });
      if (window.innerWidth < 768) return; // phones use the one-column layout
      g.querySelectorAll(textSel).forEach(function (el) {
        var w = el.clientWidth;
        if (!w || el.closest(".sqsrte-scaled-text-container")) return;
        var cs = getComputedStyle(el);
        ctx.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
        var longest = 0;
        el.textContent.split(/[\s\u00a0]+/).forEach(function (word) {
          if (word.length > 3) longest = Math.max(longest, ctx.measureText(word).width);
        });
        if (longest <= w) return;
        var fs = parseFloat(cs.fontSize);
        var next = Math.max(fs * 0.78, fs * (w / longest) * 0.97);
        el.style.fontSize = next.toFixed(2) + "px";
        el.dataset.fitWords = "1";
      });
    }
    function fix() {
      grids.forEach(fitWords);
      grids.forEach(function (g) {
        var blocks = Array.prototype.filter.call(g.children, function (b) {
          return b.classList.contains("fe-block") && isText(b);
        });
        blocks.forEach(function (b) { b.style.marginTop = ""; });
        for (var pass = 0; pass < 4; pass++) {
          var moved = false;
          var rects = blocks.map(function (b) {
              // The block itself stretches to fill its grid rows; measure the text inside it.
              var r = b.getBoundingClientRect();
              var c = b.querySelector(".sqs-block-content") || b;
              var bottom = r.top;
              Array.prototype.forEach.call(c.children, function (k) { bottom = Math.max(bottom, k.getBoundingClientRect().bottom); });
              return { b: b, r: { top: r.top, left: r.left, right: r.right, bottom: bottom, height: r.height } };
            })
            .filter(function (x) { return x.r.height > 0; })
            .sort(function (x, y) { return x.r.top - y.r.top; });
          for (var i = 0; i < rects.length && !moved; i++) {
            for (var j = i + 1; j < rects.length; j++) {
              var A = rects[i].r, B = rects[j].r;
              var ox = Math.min(A.right, B.right) - Math.max(A.left, B.left);
              if (ox < 4 || B.top <= A.top + 1 || B.top >= A.bottom - 2) continue;
              var cur = parseFloat(rects[j].b.style.marginTop) || 0;
              rects[j].b.style.marginTop = (cur + A.bottom - B.top + GAP) + "px";
              moved = true; break;
            }
          }
          if (!moved) break;
        }
      });
    }
    var pending = 0;
    function schedule() { cancelAnimationFrame(pending); pending = requestAnimationFrame(fix); }
    schedule();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("load", schedule);
  }

  function init() {
    initMarquees();
    initHeader();
    initScaledText();
    initTextShapes();
    initFades();
    initMenu();
    initNoOverlap();
    initLightbox();
    document.querySelectorAll('[data-controller="BackgroundGradient"] .section-background-canvas')
      .forEach(initGradient);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
