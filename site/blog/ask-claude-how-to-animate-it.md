---
title: Ask your AI how to animate it
description: A free skill for Claude, Cursor, Codex and other agents: animation advice with or without a library, and mugitu code. Designers get a page that runs, developers get code for their project.
date: 2026-12-09
---

Most animation questions are not about an API. They are "should this move?", "why does it feel slow?", "how do I make the cards come in when I scroll?". The answer depends on taste as much as on code, and that taste is hard to look up.

So we wrote it down, as a skill: a folder of instructions that AI assistants load when the question matches. It works in Claude, Claude Code, Cursor, Codex and [many other agents](https://skills.sh). [Get it](/skill) and ask the way you would ask a colleague.

Most of it is not about mugitu at all. It is about when motion helps and how it should feel, and that applies to a CSS transition as much as to a library.

## What it does

The skill makes the decisions in the order that decides whether motion feels right:

1. **Should it move at all?** Something seen many times an hour, or started from the keyboard, does not animate. Instant is the feature. A modal, a toast or a section entering on scroll gets a normal animation. A first visit or a success moment is where personality goes.
2. **What is it for?** Feedback, showing where something came from, showing what changed, or avoiding a sudden jump. If there is no reason, there is no animation.
3. **The cheapest tool.** A hover or a press is a CSS transition, and the skill says so. mugitu is for timing between elements, [scroll](/docs/scroll), [split text](/docs/split), [layout changes](/docs/alter), [drag](/docs/drag) and [physics](/docs/physics). This is the same case we made in [You might not need an animation library](/blog/you-might-not-need-an-animation-library).
4. **Curve and duration.** Entrances use an `out` curve, never an `in` one, which starts slow exactly when someone is looking. Interface motion stays under 0.3 s; modals and drawers get a little more. The names are mugitu's own: `out3`, `inOut3`, `spring()`. You can feel each one in the [easing editor](/tools/easing).
5. **Reduced motion and cleanup** come with the code, not after it. Reduced motion means [a calmer version, not none](/blog/reduced-motion-without-turning-motion-off), and components clean up with [scope](/docs/getting-started#clean-up-with-scope) or [useMugitu](/docs/frameworks).

Ask it to look at existing motion and it works the other way round: a table of what to change, where and why, then one verdict: ship it or fix first.

## Designers and developers

The skill reads who is asking from how they ask.

If you describe an effect in words, paste a screenshot or a mock, you get **one HTML file**. Save it, open it in a browser, and the effect runs. A few sentences under it say which numbers change the feel. It works as a spec, too: hand the file to whoever builds the real thing.

If you paste a component or name your framework, you get the code for your stack: the imports, the snippet inside your component, and cleanup on unmount.

## It knows the library

Every page of the [docs](/docs/) and every [example](/examples/) is copied into the skill each time the site is built, so the skill and the docs never disagree. The skill reads the page for the module it uses before it writes code, so it does not invent options.

## Get it

- **Claude app:** [download the .zip](/mugitu-skill.zip), then upload it under Settings, in the Skills section.
- **Claude Code, Cursor, Codex and other agents:** `npx skills add andresclua/mugitu`. Claude Code can also install it as a plugin. All the ways are on the [skill page](/skill).

If it gives you a wrong answer, tell us on [Discord](https://discord.gg/Zjr6KRKGGF). Every wrong answer is a line missing from the skill.
