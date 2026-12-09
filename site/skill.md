The mugitu skill teaches Claude two things: the whole mugitu API, and when motion helps or gets in the way. Ask it the way you would ask a colleague:

- "The pricing cards should come in one after another when I scroll to them."
- "Make this menu open from the button, not from the middle."
- "Here is my React hero. Why does it feel slow?"

It decides whether the thing should move at all, picks the module, the curve and the duration, and writes the code with reduced motion and cleanup included.

## For designers

You don't need a terminal or a project. Describe the effect in words, paste a screenshot, or link a video. You get **one HTML file**: save it, open it in your browser, and the effect runs. Under the file, a few plain sentences tell you which numbers change the feel. Hand that file to your developer as the spec.

1. [Download the .zip](/mugitu-skill.zip).
2. In the Claude app, open **Settings**, find **Skills** (under Capabilities), and upload the file.
3. Start a chat and ask: "Using mugitu, make…"

## For developers

The skill gives you code for your stack: the imports, the snippet inside your component, cleanup on unmount, reduced motion. Ask it to review motion code too: it answers with a table of what to change and why.

With the [skills CLI](https://skills.sh):

```sh
npx skills add andresclua/mugitu
```

Or as a Claude Code plugin:

```sh
/plugin marketplace add andresclua/mugitu
/plugin install mugitu@mugitu
```

Or by hand: unzip the download into `~/.claude/skills/` (every project) or `.claude/skills/` (one project).

## What it knows

- Every page of the [docs](/docs/) and every [example](/examples/), copied into the skill each time the site is built, so it matches the version on npm.
- How often a thing is seen decides whether it moves: nothing that happens many times an hour, or from the keyboard, animates.
- Curves and durations for each kind of element, in mugitu's names (`out3`, `inOut3`, `spring()`), and why an `in` curve never goes on an interface.
- When plain CSS is enough. It will say so rather than add a library. See [You might not need an animation library](/blog/you-might-not-need-an-animation-library).
- [Reduced motion](/docs/accessibility) as a calmer version, not none, and cleanup with [scope](/docs/getting-started#clean-up-with-scope) or [useMugitu](/docs/frameworks).

The skill lives in the repo at [skills/mugitu](https://github.com/andresclua/mugitu/tree/main/skills/mugitu). Found an answer that was wrong? [Tell us on Discord](https://discord.gg/Zjr6KRKGGF) or [open an issue](https://github.com/andresclua/mugitu/issues).
