# Showcase

Sites in production that animate with mugitu, shown at [mugitu.js.org/showcase](https://mugitu.js.org/showcase).

## Add your site

Open a pull request that adds these files to this folder:

1. `your-site.md` (lowercase letters, numbers and dashes) with these five lines and nothing else:

```md
---
title: Your site
url: https://your-site.com
author: Your name or studio
description: One sentence on what the site is and what mugitu moves in it.
date: 2026-12-30
---
```

2. `your-site.png` (or `.jpg`, `.webp`): a screenshot with the same name, 1600 × 1000 px, up to 400 kB.

3. Optional, and it makes the card move: `your-site.mp4` with the same name, 800 × 500 px, about 10 seconds, no sound, up to 1.5 MB. It plays in the card over the screenshot.

If you have Chrome and ffmpeg, this writes the screenshot and the video for you:

```sh
npm ci
node scripts/showcase-shot.mjs your-site https://your-site.com                    # the page scrolling
node scripts/showcase-shot.mjs your-site https://your-site.com 'hover:nav a'      # the pointer over each match instead
```

The title is up to 60 characters and the description up to 160. The date is the day you send it.

## Rules

- The site is public and uses mugitu in production.
- It is yours, or you have the owner's permission to show it.
- One site per pull request.

Once the pull request is merged the site is on the page, and it is announced on [Discord](https://discord.gg/Zjr6KRKGGF).
