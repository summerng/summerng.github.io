// Unlocks a password-protected page. The page body and its private images are
// stored encrypted (AES-GCM, key from the password via PBKDF2-SHA256), so
// nothing readable is published. Made with tools/encrypt-page.mjs.
(function () {
  "use strict";
  var payloadEl = document.getElementById("locked-page");
  if (!payloadEl) return;
  var payload = JSON.parse(payloadEl.textContent);
  var storeKey = "gate:" + location.pathname.replace(/\/+$/, "");
  var enc = new TextEncoder(), dec = new TextDecoder();

  function b64(s) {
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function toB64(buf) {
    var s = "", a = new Uint8Array(buf);
    for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return btoa(s);
  }

  function deriveKey(password) {
    return crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"])
      .then(function (base) {
        return crypto.subtle.deriveKey(
          { name: "PBKDF2", salt: b64(payload.salt), iterations: payload.iter, hash: "SHA-256" },
          base, { name: "AES-GCM", length: 256 }, true, ["decrypt"]);
      });
  }

  function decrypt(key, iv, data) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, key, data);
  }

  function unlockImages(key) {
    var imgs = document.querySelectorAll("img[data-locked-src]");
    return Promise.all([].map.call(imgs, function (img) {
      var url = img.getAttribute("data-locked-src");
      var mime = img.getAttribute("data-locked-type") || "image/webp";
      return fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
        var bytes = new Uint8Array(buf);
        return decrypt(key, bytes.slice(0, 12), bytes.slice(12));
      }).then(function (plain) {
        img.src = URL.createObjectURL(new Blob([plain], { type: mime }));
      }).catch(function () { /* leave the image empty */ });
    }));
  }

  function whenSiteReady(fn) {
    if (window.SummerSite) return fn();
    document.addEventListener("DOMContentLoaded", function () { fn(); });
  }

  function open(key) {
    return decrypt(key, b64(payload.iv), b64(payload.data)).then(function (plain) {
      document.body.innerHTML = dec.decode(plain);
      document.documentElement.classList.remove("gate-locked");
      unlockImages(key);
      whenSiteReady(function () { window.SummerSite && window.SummerSite.init(); });
      return crypto.subtle.exportKey("raw", key);
    }).then(function (raw) {
      try { sessionStorage.setItem(storeKey, toB64(raw)); } catch (e) { /* private mode */ }
    });
  }

  // Already unlocked in this tab: skip the form.
  var saved = null;
  try { saved = sessionStorage.getItem(storeKey); } catch (e) { /* ignore */ }
  if (saved) {
    crypto.subtle.importKey("raw", b64(saved), "AES-GCM", true, ["decrypt"])
      .then(open)
      .catch(function () { sessionStorage.removeItem(storeKey); showForm(); });
  } else {
    showForm();
  }

  function showForm() {
    var form = document.querySelector(".gate form");
    if (!form) return;
    form.parentElement.hidden = false;
    var input = form.querySelector("input");
    var err = form.querySelector(".gate-error");
    var btn = form.querySelector("button");
    input.focus();
    input.addEventListener("input", function () { err.textContent = ""; });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!input.value) { err.textContent = "Enter the password."; return; }
      btn.disabled = true;
      btn.textContent = "Unlocking…";
      deriveKey(input.value).then(open).catch(function () {
        err.textContent = "That password isn't right. Try again.";
        btn.disabled = false;
        btn.textContent = "Enter";
        input.select();
      });
    });
  }
})();
