---
title: How we measure library size
description: The method behind every kB on this site, and why one number per library is the wrong question.
date: 2026-09-24
---

"How big is it?" is the first question anyone asks about a JavaScript library, and the usual answer, one number for the whole package, does not tell you much. What matters is what *your page* downloads for *the job it does*.

So every size on this site, in the [docs](/docs/) and on the [landing page](/), is measured per job.

## The method

1. **One job, one file.** For each job ("one tween", "a tween scrubbed by scroll", "drag with inertia") we write the smallest real code that does it, once per library, using that library's own documented imports.
2. **Bundle it like a real app.** esbuild, ESM, tree-shaking on, `--minify`. Whatever the library lets a bundler drop, gets dropped.
3. **Compress it like a real server.** gzip at level 9. We report kB as 1000 bytes.
4. **Measure on every build.** The numbers are not typed by hand. They come from the build, so they cannot drift from the code.

The current numbers, with the exact imports for each library, are on [/compare](/compare).

## What this does not measure

Size is one axis. It is not speed, it is not features, and it is not how pleasant an API is to use. A library that is twice the size can still be the right choice when it does something you need and the smaller one does not. We will try to say so when it is true.

A few limits of the method itself:

- **Gzip, not Brotli.** Brotli makes everything smaller, by roughly the same ratio. Gzip is the common baseline.
- **Your bundle shares code.** If two jobs need the same core, you pay for that core once. Per-job numbers include it every time, so they are not additive.
- **CDN scripts do not tree-shake.** If you load a library from a `<script>` tag, you get its full build, not these numbers.

## Why bother

Because the numbers keep us honest. Every module in mugitu has a budget (the reason is in [Why build a smaller animation library](/blog/why-a-smaller-animation-library)), and the build fails when a change goes over it. When we add a feature, we have to pay for it somewhere, and the budget makes that a decision, not an accident.
