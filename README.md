<div align="center">

# visiontheweb

**A cut‑and‑paste collage workshop for your 2027 vision board, built for the browser.**

Pick a layout, drop in your own photos, cut them into shapes and decorate them with paper‑craft extras.
Then take the board home as a phone wallpaper, a desktop background, a social post or an A4 print.
No account is needed: as a guest, everything stays in your browser. Sign in with Google if you want your drafts saved privately to the cloud.

[**Open the live site →**](https://visiontheweb.vercel.app) · [Türkçe](https://visiontheweb.vercel.app/tr/) · [English](https://visiontheweb.vercel.app/en/)

![Next.js 15](https://img.shields.io/badge/Next.js-15-000?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![Konva 9](https://img.shields.io/badge/Konva-9-0D83CD)
![Static export](https://img.shields.io/badge/output-static%20export-6E56CF)
![Deployed on Vercel](https://img.shields.io/badge/deployed%20on-Vercel-000?logo=vercel)
[![License: MIT](https://img.shields.io/badge/license-MIT-FFD166)](LICENSE)

<img src="docs/screenshots/hero.webp" alt="visiontheweb landing page: “Design your 2027 vision board with your own photos.”" width="100%">

</div>

---

## Contents

- [Highlights](#highlights)
- [Made with visiontheweb](#made-with-visiontheweb)
- [Features](#features)
  - [Templates](#templates)
  - [Photos, frames and cropping](#photos-frames-and-cropping)
  - [Text, stickers and paper notes](#text-stickers-and-paper-notes)
  - [Board sizes and phone models](#board-sizes-and-phone-models)
  - [Download](#download)
  - [Accounts and cloud drafts](#accounts-and-cloud-drafts)
  - [Edit together](#edit-together)
  - [Sticker maker with on‑device AI](#sticker-maker-with-on-device-ai)
  - [Glitter and highlighter](#glitter-and-highlighter)
  - [Works on phones](#works-on-phones)
  - [Keyboard shortcuts](#keyboard-shortcuts)
- [Privacy by design](#privacy-by-design)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Deployment and security headers](#deployment-and-security-headers)
- [Credits](#credits)
- [License](#license)

---

## Highlights

| | |
|---|---|
| **29 templates + blank paper** | Each one has a hand‑built layout for landscape, plus phone‑specific layouts where a straight rotation wouldn't hold up. |
| **15 crop shapes, 7 frames, 6 filters** | Cut photos into an arch, a stamp, a ticket, torn paper, a heart and more. Add polaroid captions, tape and pins. |
| **Exact phone wallpaper sizes** | 18 model presets: iPhone 11 to 17, SE, Galaxy, Huawei and Android. On a phone, the matching model is picked automatically. |
| **PNG · JPG · WEBP · PDF** | Export at 1× or 2×, optionally hiding empty frames. A4 boards come out as a print‑ready PDF. |
| **Real‑time co‑editing** | Share an invite link and edit the same board with a friend. The connection is peer‑to‑peer, so photos never touch a server. |
| **On‑device background removal** | Turn any photo into a sticker. U²‑Netp runs in WebAssembly on your own CPU. |
| **Bilingual** | A fully localised Turkish and English interface. Switching languages keeps your board. |
| **Optional cloud drafts** | Sign in with Google and every board autosaves as a private draft, photos included. Without an account, nothing leaves the browser. |

---

## Made with visiontheweb

A real board by the author, made with the **Main character** template on the phone size and downloaded as a wallpaper.

<p align="center"><img src="docs/screenshots/made-with-main-character.webp" alt="A finished phone wallpaper made with the Main character template: “Main character, Season 2027 · Episode 1”, five photos in rectangle and arch frames, and the line “I am the main character of my life.”" width="360"></p>

---

## Features

### Templates

Every template is a small layout function that places photo frames, text, stickers and notes relative to the board size. Choosing a template moves your existing photos into the new frames, and the switch can be undone. The template copy is written as first‑person, present‑tense manifestation lines, in both languages.

<img src="docs/screenshots/templates.webp" alt="A grid of 16 vision board templates filled with sample images: stamps, magazine, corkboard, kraft collage, night, postcard, passport, zine, galaxy, dream diary, Y2K, cherry picnic, film, photo booth, mixtape and newspaper" width="100%">

Templates include Stamps, Magazine, Corkboard, Kraft collage, Arches, Night, Nine squares, Postcard, Passport, Notebook, Zine, 12 months, Galaxy, Dream diary, Fairy dust, Main character, Delulu, Dark library, Soft life, That girl, Old money, Cherry picnic, Film strip, Photo booth, Palette, Travel, Mixtape, Fate and The 2027 Times.

### Photos, frames and cropping

Add photos with the file picker, by dragging them in, or by pasting them with <kbd>Ctrl</kbd>+<kbd>V</kbd>. A dropped photo goes straight into the frame under the cursor. Otherwise it fills the selected frame, or the first empty one.

Selecting a photo opens its inspector:

- **Shape:** plain, rounded, circle, arch, torn, stamp, ticket, heart, star, flower, scalloped, cloud, blob, hexagon, speech bubble
- **Frame:** none, white edge, double line, gold, polaroid (with an editable caption), slide mount, film
- **Extras:** tape, corner tape or a push pin, each with its own colour
- **Filter:** natural, black & white, warm, faded, cool, vivid
- Shadow, angle, opacity, lock, layer order, duplicate and delete

<img src="docs/screenshots/inspector.webp" alt="The editor with a photo selected: transform handles on the board and the photo inspector listing shapes, frames and extras" width="100%">

The crop dialog keeps the frame's shape visible while you choose a region. It offers free, fit‑to‑frame and fixed ratios (1:1, 4:5, 3:4, 3:2, 16:9, 9:16).

<img src="docs/screenshots/crop.webp" alt="Crop dialog showing an arch‑shaped crop over a photo, with ratio and shape options" width="100%">

### Text, stickers and paper notes

- **Text:** 22 typefaces, from grotesk, poster and serif to typewriter, calligraphy and brush lettering. There are 4 styles: plain, label‑maker, highlighter and ransom‑note cut‑out letters, whose cut‑out shapes can be reshuffled. Text also has colour, alignment and case controls.
- **Angel numbers:** 20 one‑tap numbers such as 111, 222, 1111, 11:11 and 1212, each with a short meaning.
- **Stickers:** about 95 vector stickers drawn for the project (kitties, planner café, scrapbook bits, Y2K, retro, travel and more), plus 124 Microsoft Fluent 3D emoji.
- **Paper notes:** sticky notes, index cards, tickets, receipts and newspaper clippings, all with editable text.
- **52 paper backgrounds:** solid tones, kraft, cork, gingham, grid paper, newsprint, linen and more, plus a custom colour picker.

### Board sizes and phone models

| Size | Ratio | Pixels |
|---|---|---|
| Desktop | 16:9 | 1920 × 1080 |
| Phone | 9:19.5 (per model) | see below |
| Post | 4:5 | 1080 × 1350 |
| Square | 1:1 | 1080 × 1080 |
| A4 landscape | 297 × 210 mm | 1754 × 1240 |

Choosing **Phone** opens a model picker, so the exported wallpaper matches the screen pixel for pixel:

| Model | Pixels |
|---|---|
| iPhone 11 · XR | 828 × 1792 |
| iPhone X · XS · 11 Pro | 1125 × 2436 |
| iPhone 12 mini · 13 mini | 1080 × 2340 |
| iPhone 12 · 13 · 14 | 1170 × 2532 |
| iPhone 12 Pro Max · 13 Pro Max · 14 Plus | 1284 × 2778 |
| iPhone 14 Pro · 15 · 15 Pro · 16 | 1179 × 2556 |
| iPhone 14 Pro Max · 15 Plus · 15 Pro Max · 16 Plus | 1290 × 2796 |
| iPhone 16 Pro · 17 · 17 Pro | 1206 × 2622 |
| iPhone 16 Pro Max · 17 Pro Max | 1320 × 2868 |
| iPhone SE · 8 | 750 × 1334 |
| Samsung Galaxy S23 · S24 · S25 | 1080 × 2340 |
| Pixel · Xiaomi · Redmi · Galaxy A | 1080 × 2400 |
| Huawei Pura 70 | 1256 × 2760 |
| Huawei Pura 70 Pro · Pura 70 Ultra | 1260 × 2844 |
| Huawei Mate 60 Pro | 1260 × 2720 |
| Huawei P60 Pro | 1220 × 2700 |
| Huawei nova 11 · nova 12 | 1084 × 2412 |
| Huawei nova 12 Pro | 1224 × 2776 |

When you change sizes, every item is rescaled and repositioned, so a board carries over between formats.

<img src="docs/screenshots/phone.webp" alt="Phone board for iPhone 15 using the dream diary template, with the phone model picker open in the toolbar" width="100%">

### Download

The export dialog shows a live preview and offers PNG (lossless), JPG and WEBP (small files for sharing) or PDF. You can render at 1× or 2×, hide frames that are still empty, and name the file. A4 boards produce a true A4 landscape PDF.

<img src="docs/screenshots/export.webp" alt="Download dialog with a preview of the board and options for file type, resolution, hiding empty frames and file name" width="100%">

### Accounts and cloud drafts

Signing in is optional and uses Google only, through [Supabase Auth](https://supabase.com/docs/guides/auth) with the PKCE flow.

- **Autosave:** shortly after every change, the board is saved to the user's draft, including the photos and stickers it uses and a small preview.
- **My drafts:** a list of up to 50 boards that can be opened, renamed and deleted. Opening the site again continues the last draft, on any device.
- **Work before sign‑in is kept:** a board made as a guest is carried through the Google redirect and becomes the first draft.
- **Delete everything:** one button deletes the account, every draft and every photo.

Security is enforced by the database, not by the page:

- **Row Level Security** on the drafts table: a user can only read and change their own rows. The owner, timestamps and a 50‑draft limit are set by a trigger, whatever the client sends.
- **Private photo storage:** one folder per user, no public URLs, file type and size limits, and a per‑user file cap. Downloads need the owner's session.
- **Validated on load:** drafts go through the same sanitiser as messages from a co‑editing peer.
- **Minimal data:** only the name, email and account ID are stored. The Google profile picture is not loaded.

The full schema and its policies are in [`supabase/schema.sql`](supabase/schema.sql). Setup steps are in [`docs/accounts-setup.md`](docs/accounts-setup.md).

### Edit together

**Together** creates an unguessable invite link. When a friend opens it, both browsers connect over WebRTC and edit the same board. You see each other's moves as they happen, and photos travel directly between the two peers.

- Room IDs are 20 characters from `crypto.getRandomValues`.
- Every incoming message is validated and sanitised: IDs, colours, names, item shape and size limits.
- The PeerJS client is loaded from a pinned version with Subresource Integrity.

<img src="docs/screenshots/together.webp" alt="The Edit together popover explaining invite links, with a name field and a Create invite link button" width="100%">

### Sticker maker with on‑device AI

Upload any image under **My stickers** and clean it up before it becomes a sticker:

- **Magic wand** with adjustable tolerance, **eraser** and **restore** brushes, and undo.
- **Remove with AI:** a 4.6 MB [U²‑Netp](https://github.com/xuebinqin/U-2-Net) model runs through [ONNX Runtime Web](https://onnxruntime.ai/) in WebAssembly. It is only downloaded the first time you use it, and the image never leaves the device.
- You can add a white sticker edge in any colour, at any thickness.

### Glitter and highlighter

- **Glitter:** grab the jar and shake it over the paper. You can choose the colour and grain size. Poured glitter is part of the paper: it can't be selected or dragged, and only Undo removes it.
- **Highlighter:** freehand marker strokes in 7 neon colours and 3 thicknesses. Hold <kbd>Shift</kbd> for a straight line.

### Works on phones

The workshop has a dedicated small‑screen layout:

- 44 px touch targets and safe‑area padding for notched screens.
- The phone's back button closes open dialogs instead of leaving the page.
- Undo toasts appear after deletions, and supported devices give light haptic feedback.
- Inputs scroll into view above the on‑screen keyboard.

<p align="center"><img src="docs/screenshots/mobile.webp" alt="The workshop on a 390 px wide phone screen with the That girl template" width="320"></p>

### Keyboard shortcuts

| Action | Shortcut |
|---|---|
| Undo / redo | <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> or <kbd>Ctrl</kbd>+<kbd>Y</kbd> |
| Delete selected | <kbd>Delete</kbd> / <kbd>Backspace</kbd> |
| Duplicate | <kbd>Ctrl</kbd>+<kbd>D</kbd> |
| Nudge | Arrow keys |
| Bring forward / send back | <kbd>Ctrl</kbd>+<kbd>↑</kbd> / <kbd>Ctrl</kbd>+<kbd>↓</kbd> (also <kbd>]</kbd> / <kbd>[</kbd>) |
| Paste a photo | <kbd>Ctrl</kbd>+<kbd>V</kbd> |
| Close dialog / deselect | <kbd>Esc</kbd> |

On macOS, use <kbd>⌘</kbd> instead of <kbd>Ctrl</kbd>. Rotation snaps to 0°, 90°, 180° and 270°, and items snap to the board's centre lines, with guides, while you drag.

---

## Privacy by design

- **No cookies, analytics or ads.** Accounts are optional.
- **Guests upload nothing.** Their photos stay in the browser's IndexedDB.
- **Signed‑in users' drafts are private.** They are stored on Supabase in the EU, readable only by their owner, and can be deleted at any time.
- **Background removal runs locally** in WebAssembly.
- **Co‑editing is peer‑to‑peer.** The public PeerJS broker only introduces the two browsers to each other.
- A **“Delete my data in this browser”** button on the privacy page wipes everything in one click.
- The privacy page ([TR](https://visiontheweb.vercel.app/tr/gizlilik/) · [EN](https://visiontheweb.vercel.app/en/privacy/)) describes exactly what the site does, in plain language.

---

## How it works

```
Next.js (static export)
 ├─ Landing page (React)                  ← GSAP intro, illustrated stamps, i18n copy
 └─ Workshop: mountEditor(root, lang)     ← lib/engine.js, framework-free
      ├─ Konva stage
      │    ├─ background layer           drawBg(): paper textures and patterns
      │    ├─ item layer                 photos · text · stickers · notes · glitter · ink
      │    └─ UI layer                   transformer, centre guides
      ├─ state { format, bg, template, items, library, stickers }
      │    ├─ history                    snapshot / restore → undo · redo
      │    ├─ persistence                IndexedDB (state + image blobs), debounced
      │    └─ cloud drafts               lib/cloud.js → Supabase (auth, Postgres, storage)
      ├─ renderDoc()                     the same drawing code renders previews,
      │                                  template thumbnails and full-size exports
      ├─ collaboration                   PeerJS data channel, validated messages
      └─ sticker AI                      onnxruntime-web (wasm) + U²-Netp, lazy-loaded
```

- **One renderer, many outputs.** On‑screen items, template thumbnails, the export preview and the final file all go through the same canvas drawing functions, so the download matches the editor exactly.
- **Resolution‑independent layouts.** Templates are written in fractions of the board, and text sizes scale with the board's short edge. That is why a template can fill any board size.
- **Imperative core, declarative shell.** React renders the landing page and the routes. The workshop is a self‑contained engine mounted into a React component, which keeps the canvas fast and avoids re‑rendering on every drag.

---

## Tech stack

| Area | Choice |
|---|---|
| Framework | [Next.js 15](https://nextjs.org/) (App Router, `output: 'export'`) and React 19 |
| Canvas | [Konva 9](https://konvajs.org/) |
| Motion | [GSAP 3](https://gsap.com/) on the landing page, with `prefers-reduced-motion` respected |
| PDF | [jsPDF 4](https://github.com/parallax/jsPDF) |
| Co‑editing | [PeerJS 1.5](https://peerjs.com/) (WebRTC data channels) |
| On‑device AI | [ONNX Runtime Web](https://onnxruntime.ai/) and U²‑Netp |
| Storage | IndexedDB in the browser; Supabase Postgres and Storage for signed‑in drafts |
| Auth | Supabase Auth with Google (PKCE) |
| Fonts | 22 self‑hosted open‑licence typefaces (`.woff2`, Latin and Latin Extended subsets) |
| Hosting | [Vercel](https://vercel.com/) |

---

## Project structure

```
app/
  layout.jsx            root layout, metadata, viewport
  page.jsx              redirects to the visitor's language
  [lang]/page.jsx       landing page and workshop (tr / en)
  [lang]/[doc]/page.jsx privacy page
  error.jsx, not-found.jsx
  globals.css, fonts.css
components/
  Landing.jsx           hero, steps, workshop mount, footer
  Engravings.jsx        hand-drawn line illustrations (SVG)
  Doodles.jsx           decorative doodles
  ClearData.jsx         “delete my data in this browser”
lib/
  engine.js             the workshop: canvas, templates, tools, export, co-editing, AI
  strings.js            workshop UI copy (tr / en)
  cloud.js              sign-in, drafts and private photo storage (Supabase)
  cloud-config.js       public Supabase URL and publishable key
  i18n.js               landing page copy (tr / en)
  legal.js              privacy page copy (tr / en)
  icons.js              inline icon set
public/
  fonts/                self-hosted fonts
  stickers/fluent/      Fluent Emoji 3D (MIT) and licence
  models/u2netp.onnx    background removal model (Apache 2.0)
docs/screenshots/       images used in this README
supabase/schema.sql     tables, Row Level Security, storage bucket and policies
vercel.json             security headers
```

---

## Getting started

**Requirements:** Node.js 20 or newer, and npm.

```bash
git clone https://github.com/gizemyalcinn/visiontheweb.git
cd visiontheweb
npm install
npm run dev        # http://localhost:5528
```

| Script | What it does |
|---|---|
| `npm run dev` | Development server on port 5528 |
| `npm run build` | Static export into `out/` |
| `npm run serve` | Serves `out/` on port 5529 to check the production build |

The build is fully static: `out/` can be hosted on any static file host. Co‑editing uses the public PeerJS broker, and the AI model is served from `public/models`.

Accounts are off until a Supabase project is configured. To turn them on, follow [`docs/accounts-setup.md`](docs/accounts-setup.md). For local testing you can set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.

---

## Deployment and security headers

Every push to `main` deploys to Vercel. [`vercel.json`](vercel.json) adds these response headers:

- A strict **Content‑Security‑Policy**. Scripts are limited to the site itself and to pinned versions of PeerJS and ONNX Runtime on jsDelivr. WebAssembly is allowed only for the AI model. Network access is limited to the PeerJS broker and the site's own Supabase project.
- **HSTS**, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, a restrictive `Permissions-Policy`, and `Cross-Origin-Opener-Policy`.
- An `Access-Control-Allow-Origin` header restricted to the site's own origin.

Dependabot keeps npm dependencies and GitHub Actions up to date.

---

## Credits

- 3D emoji: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji), MIT
- Background removal model: [U²‑Net / U²‑Netp](https://github.com/xuebinqin/U-2-Net) by Xuebin Qin et al., Apache 2.0
- Typefaces: open‑licence fonts from [Google Fonts](https://fonts.google.com/), self‑hosted
- Libraries: Next.js, React, Konva, GSAP, jsPDF, PeerJS and ONNX Runtime Web
- The landing page illustrations and the drawn sticker set were made for this project.

---

## License

The code is released under the [MIT License](LICENSE).
Third‑party assets in `public/` keep their own licences: Fluent Emoji (MIT), U²‑Netp (Apache 2.0) and the typefaces (SIL Open Font License). See the credits above.

<div align="center">
<br>
Made with glue sticks and canvas by <a href="https://github.com/gizemyalcinn">Gizmo</a>.
</div>
