#!/usr/bin/env node
// Encrypt a page so it can be published in a public repo.
//
//   node tools/encrypt-page.mjs <plain-page.html> <plain-images-dir> <out-page.html>
//
// Asks for the password (twice, hidden). The page body and every image that
// isn't already public in assets/img/ are encrypted with AES-256-GCM, using a
// key derived from the password with PBKDF2-SHA256. assets/gate.js decrypts in
// the browser. Keep the plain files out of this repo.
import { webcrypto as crypto } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const [plainPage, plainImgDir, outPage] = process.argv.slice(2);
if (!plainPage || !plainImgDir || !outPage) {
  console.error("Usage: node tools/encrypt-page.mjs <plain-page.html> <plain-images-dir> <out-page.html>");
  process.exit(1);
}
const SITE = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PUBLIC_IMG = path.join(SITE, "assets/img");
const LOCKED_DIR = path.join(SITE, "assets/locked");
const ITER = 600000;
const b64 = (buf) => Buffer.from(buf).toString("base64");

function askHidden(prompt) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(prompt);
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (ch) => {
      if (ch === "\r" || ch === "\n" || ch === "\u0004") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener("data", onData);
        process.stdout.write("\n");
        resolve(value);
      } else if (ch === "\u0003") {
        process.stdout.write("\n");
        process.exit(1);
      } else if (ch === "\u007f" || ch === "\b") {
        value = value.slice(0, -1);
      } else {
        value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

const MIME = { ".webp": "image/webp", ".gif": "image/gif", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml" };

async function main() {
  const html = fs.readFileSync(plainPage, "utf8");
  const head = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i)[1]
    // Nothing that describes the page's content in the public head.
    .replace(/<meta\b[^>]*(?:name="description"|property="og:|name="twitter:|itemprop=)[^>]*>\s*/gi, "")
    .replace(/<script\b[\s\S]*?<\/script>\s*/gi, "");
  const bodyOpen = html.match(/<body([^>]*)>/i)[1];
  let body = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)[1]
    .replace(/<script\b[^>]*src="\/assets\/(?:gate|site)\.js"[^>]*><\/script>\s*/gi, "");

  // PAGE_PASSWORD is for automated tests only; normally you're asked for it.
  const pw = process.env.PAGE_PASSWORD || await askHidden("Password for this page: ");
  if (pw.length < 6) { console.error("Use at least 6 characters."); process.exit(1); }
  if (!process.env.PAGE_PASSWORD && (await askHidden("Type it again: ")) !== pw) {
    console.error("The passwords don't match."); process.exit(1);
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: ITER, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);

  // Images: public ones stay as they are; private ones are encrypted.
  fs.rmSync(LOCKED_DIR, { recursive: true, force: true });
  fs.mkdirSync(LOCKED_DIR, { recursive: true });
  let locked = 0, shared = 0;
  const srcs = [...new Set([...body.matchAll(/<img\b[^>]*\ssrc="(\/assets\/img\/[^"]+)"/gi)].map((m) => m[1]))];
  for (const src of srcs) {
    const name = decodeURIComponent(src.replace("/assets/img/", ""));
    if (fs.existsSync(path.join(PUBLIC_IMG, name))) { shared++; continue; }
    const file = path.join(plainImgDir, name);
    if (!fs.existsSync(file)) { console.warn("  missing image, left out:", name); continue; }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, fs.readFileSync(file));
    const id = b64(crypto.getRandomValues(new Uint8Array(9))).replace(/[+/=]/g, "x");
    fs.writeFileSync(path.join(LOCKED_DIR, id + ".bin"), Buffer.concat([Buffer.from(iv), Buffer.from(ct)]));
    const type = MIME[path.extname(name).toLowerCase()] || "application/octet-stream";
    body = body.split(`src="${src}"`).join(`data-locked-src="/assets/locked/${id}.bin" data-locked-type="${type}"`);
    locked++;
  }

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(body));
  const payload = JSON.stringify({ v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(data) });

  const out = `<!DOCTYPE html>
<html lang="en-US" class="gate-locked">
<head>${head}
<meta name="robots" content="noindex">
</head>
<body${bodyOpen}>
<div class="gate" hidden>
  <form autocomplete="off">
    <h1>This case study is password protected</h1>
    <p>Enter the password to view it, or <a href="mailto:nguyen.summer18@gmail.com?subject=Password%20for%20your%20portfolio">email me</a> to ask for access.</p>
    <label class="visually-hidden" for="gate-password">Password</label>
    <input id="gate-password" type="password" placeholder="Password" autocomplete="current-password">
    <div class="gate-error" role="alert"></div>
    <button type="submit">Enter</button>
    <p><a href="/">← Back to home</a></p>
  </form>
</div>
<script type="application/json" id="locked-page">${payload}</script>
<script src="/assets/gate.js"></script>
<script src="/assets/site.js" defer></script>
</body>
</html>
`;
  fs.mkdirSync(path.dirname(outPage), { recursive: true });
  fs.writeFileSync(outPage, out);
  console.log(`Encrypted ${path.relative(SITE, outPage)}: page body plus ${locked} private images (${shared} already public).`);
}

main().catch((e) => { console.error(e); process.exit(1); });
