The mugitu skill teaches your AI assistant two things: how good motion is made, and the whole mugitu API. It works in Claude, Claude Code, Cursor, Codex and [other coding agents](https://skills.sh). Ask it the way you would ask a colleague:

- "The pricing cards should come in one after another when I scroll to them."
- "Make this menu open from the button, not from the middle."
- "Here is my React hero. Why does it feel slow?"

## Animation advice, with or without mugitu

Most of what makes motion feel right has nothing to do with a library, and the skill answers those questions too:

- **Should it move at all?** Something you use many times an hour, or open from the keyboard, should not animate. Instant is the feature.
- **What is it for?** Feedback, showing where something came from, showing what changed. No reason, no animation.
- **Which curve and how long.** Things entering start fast and land softly (an `out` curve), never slow at the start. Interface motion stays under 0.3 s; modals and drawers get a little more.
- **Where it grows from.** A menu grows from its button, never from nothing (`scale: 0`).
- **Reduced motion** as a calmer version, not none.

When plain CSS is enough, it says so and writes the CSS. See [You might not need an animation library](/blog/you-might-not-need-an-animation-library). Paste existing motion code, with mugitu, CSS or anything else, and it reviews it: a table of what to change, where and why.

## For designers

You don't need a terminal or a project. Describe the effect in words, paste a screenshot, or link a video. You get **one HTML file**: save it, open it in your browser, and the effect runs. Under the file, a few plain sentences tell you which numbers change the feel. Hand that file to your developer as the spec.

1. [Download the .zip](/mugitu-skill.zip).
2. In the Claude app, open **Settings**, find **Skills** (under Capabilities), and upload the file.
3. Start a chat and ask: "Using mugitu, make…"

## For developers

The skill gives you code for your stack: the imports, the snippet inside your component, cleanup on unmount, reduced motion.

With the [skills CLI](https://skills.sh), for Claude Code, Cursor, Codex, OpenCode and many more agents:

```sh
npx skills add andresclua/mugitu
```

Or as a Claude Code plugin:

```sh
/plugin marketplace add andresclua/mugitu
/plugin install mugitu@mugitu
```

Or by hand: unzip the download into your agent's skills folder, for example `~/.claude/skills/` for Claude Code.

## What it knows

- Every page of the [docs](/docs/) and every [example](/examples/), copied into the skill each time the site is built, so it matches the version on npm.
- Curves and durations for each kind of element, in mugitu's names (`out3`, `inOut3`, `spring()`) and in CSS.
- [Reduced motion](/docs/accessibility) and cleanup with [scope](/docs/getting-started#clean-up-with-scope) or [useMugitu](/docs/frameworks).

The skill lives in the repo at [skills/mugitu](https://github.com/andresclua/mugitu/tree/main/skills/mugitu). Found an answer that was wrong? [Tell us on Discord](https://discord.gg/Zjr6KRKGGF) or [open an issue](https://github.com/andresclua/mugitu/issues).
