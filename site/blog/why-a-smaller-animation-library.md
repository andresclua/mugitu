---
title: Why build a smaller animation library
description: Notes from the start of mugitu, on what a page pays for its motion and why most of it goes unused.
date: 2026-09-08
---

We started mugitu with a simple measurement. Take a page with a few typical animations: a hero that fades up, a row of cards that reveal on scroll, one pinned section. Then count what the visitor downloads to make that happen.

On most of the sites we looked at, the animation code was bigger than the animations needed. Not because anyone did something wrong. A full-featured library is built to handle every case, and a page that only needs three of them still pays for all of them.

## Pay for what you import

So the rule we set for ourselves is short: **a page should only download the features it uses.**

That shapes everything else:

- The core does tweens and sequences, and nothing else. Colors, CSS, SVG attributes and plain objects, yes. Scroll, text splitting, drag and physics, no.
- Each feature is its own import. `import 'mugitu/scroll'` adds scroll and only scroll.
- Every module has a size budget, and the build fails when a change goes over it. A budget you do not check is a wish. How we measure is in [How we measure library size](/blog/how-we-measure-size).

## What we will not do

A smaller library has to say no to things. We would rather say it clearly than pretend.

Some features are rare enough that they belong in your code, not in everyone's download. Some exist to patch browsers nobody supports any more. When we leave something out, the docs will say so, with the reason and what to use instead. Each module has a "Not supported" table for that, like the one at the end of [the scroll docs](/docs/scroll).

## What it should feel like

Small is not the goal on its own. The motion still has to feel right: easing curves that land the way designers expect (there is an [easing editor](/tools/easing) for that), sequences that line up, scroll that does not stutter. A library that is tiny and feels cheap is not a win.

That is the work for the next months. We will write here as it moves. And sometimes the right amount of library is none: [You might not need an animation library](/blog/you-might-not-need-an-animation-library).
