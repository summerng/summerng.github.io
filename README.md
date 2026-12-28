# summernguyen.work

Summer Nguyen's portfolio, a static site hosted on GitHub Pages. It was moved off Squarespace with the same pages, layout, colors, images and animations.

## Pages

| Path | Page |
| --- | --- |
| `/` | Home and work list |
| `/about/` | About me |
| `/yahoo/` | Yahoo Mail overview |
| `/catchup/` | Catch Up case study |
| `/ymplus/` | Yahoo Mail Plus case study |
| `/lendingtree/` | LendingTree case study |
| `/stressbusters/` | Stressbusters case study |

Each page is a single `index.html` in its folder, so `/about` and `/about/` both work.

## Files

- `assets/site.js` replaces Squarespace's scripts: the cursor-following gradient on the homepage, fade-in on scroll, the mobile menu, the header that hides on scroll down and comes back on scroll up, heading sizing, text highlight drawing and the About page marquee.
- `assets/site.css` holds the self-hosted fonts and site-wide overrides. Headings use **Instrument Serif** in place of Orpheus Pro, which is an Adobe Fonts typeface. Body text stays Helvetica Neue.
- `assets/css/` has Squarespace's theme styles, kept as they were so the layout matches.
- `assets/img/` has every image, converted to WebP (GIFs are unchanged).
- `assets/fonts/` has Instrument Serif and Spectral.

## Password-protected pages

`/yca/` is encrypted, so the public repo never contains its text or its own images. The page and those images are encrypted with AES-256-GCM, using a key derived from the password. `assets/gate.js` decrypts them in the visitor's browser once they enter the password, and the page stays unlocked for the rest of that browser session.

To change the password or update the page, re-run the tool on the unencrypted copy, which lives outside this repo:

```bash
node tools/encrypt-page.mjs <plain-page.html> <plain-images-folder> yca/index.html
```

It asks for the password twice and doesn't show it as you type. Commit `yca/index.html` and `assets/locked/`. Never commit the unencrypted copy.

## Editing

- **Text:** open the page's `index.html`, search for the words, and change them.
- **Image:** add the new file to `assets/img/` and update its `src` in the page.
- **Resume link:** search for `drive.google.com` and replace the URL in every page.

To preview locally, run this from the repo folder and open http://localhost:4173:

```bash
python3 -m http.server 4173
```

## Custom domain

GitHub Pages serves this repo at https://summerng.github.io. To move summernguyen.work here:

1. In the repo's **Settings → Pages**, set the custom domain to `www.summernguyen.work`. This adds a `CNAME` file.
2. At your domain's DNS provider, set these records:
   - `www` → CNAME → `summerng.github.io`
   - `@` → A → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
3. Once the certificate is issued, turn on **Enforce HTTPS**.
