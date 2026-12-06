# Visual Alignment Skill

A [Claude Code](https://docs.claude.com/en/docs/claude-code) skill for **visual (optical) alignment** of web UIs: making text, icons and cards line up the way the eye sees them, not just the way their boxes line up.

The skill works in layers and checks every result by measurement instead of screenshots:

1. **Box layer**: content areas sit on shared reference lines (page edges, card content edges, a sidebar's icon line and text line).
2. **Margin compensation**: cancel space the eye does not count, such as transparent borders, text-button padding, icon whitespace, line-height, and the empty half of full-width CJK punctuation (。，).
3. **Ink layer**: glyph side bearings, overshoot of round shapes, and symbol characters (× + ↵ ✓) that sit off-centre depending on the font.
4. **Vertical**: equal card heights, first lines and bottom buttons on one line, and baselines across fonts.
5. **Nested corners and concentric circles**: inner radius = outer radius − inset, and centred dots, checks and switch thumbs.

## Contents

| File | What it is |
|---|---|
| `SKILL.md` | The skill: rules, tolerances, the eight-step workflow and the report format |
| `CATALOG.md` | Every problem seen so far, with symptom, cause and fix |
| `scripts/measure.js` | In-page measurement (`window.VA`): ink edges, centred lines, card rows, insets, nested radii, concentric circles |
| `scripts/run.py` | Runs a config at several widths with Playwright and lists every check outside tolerance |
| `scripts/example.config.json` | The config that checks the demo page; copy it as a starting point for your own |
| `examples/demo.html` | A practice page with five deliberate faults; `?fixed` turns the corrections on (see below) |
| `guides.css` | Dashed reference lines shown with `?guides`, for checking by eye |

## Install

Copy or symlink the folder into your Claude Code skills directory:

```sh
git clone https://github.com/wqlttt/Visual-Alignment-Skills.git
ln -s "$PWD/Visual-Alignment-Skills" ~/.claude/skills/visual-alignment
```

Claude then uses it when you ask it to align a UI, or you can call it with `/visual-alignment`.

## Try it on the demo page

`examples/demo.html` is a practice page: a few cards, a segmented control and a ring with a dot, built with **five alignment faults on purpose**. It exists so you can see what the skill measures before you point it at your own UI. The same page with `?fixed` in the URL turns the corrections on.

```sh
pip install playwright
playwright install chromium

# 1. The page as built: 8 checks fail at 1440px
python scripts/run.py scripts/example.config.json

# 2. The same page with the corrections: every check passes at every width
python scripts/run.py scripts/example.config.json --url "examples/demo.html?fixed"
```

To compare by eye, open `examples/demo.html` and `examples/demo.html?fixed` in a browser; add `?guides` (or `&guides`) to draw the cards' content line. A panel at the bottom of the page lists the faults too.

| # | Fault built into the page | What the script reports (1440px) | The fix (`?fixed`) |
|---|---|---|---|
| 1 | The card grid uses `align-items:start` | `row plan cards`: heights 142.8 / 192.9 / 159.9, button bottoms 50px apart | `stretch` + `grid-auto-rows:1fr`, `margin-top:auto` on the button |
| 2 | One card has 16px padding, the others 20px | `insets`: left 16 vs 20; `first-line midline` 4px apart | One `--pad` for every card |
| 3 | The dot in the ring is placed with `left:13px` | `concentric ring and dot`: centre offset (1, 0), gaps 14 / 13 / 14 / 15 | `inset:0; margin:auto` |
| 4 | No line-height compensation on the card titles | `insets`: top ≈ 24 while left and bottom are 20 | `text-box: trim-start cap alphabetic` |
| 5 | No side-bearing compensation on the "Plans" heading | `column page left edge`: ink +1.6px from the edge | `margin-left:-.07em` |

Some parts of the page are already right and show up as passing checks: the centred heading and subtitle, the corners of the segmented control (its `overflow:hidden` clips the selected segment to 9px = 10px radius − 1px border), and the left edges of each card's title, text and button.

Fault 5's value was measured with the macOS system font. With a different system font the number will differ, which is the point of rule 2 in `SKILL.md`: measure before you compensate.

## Use it on your own page

Copy `scripts/example.config.json`, set `url` to your page (a file path relative to the config, or an `http://` URL of a running site), and list your reference lines:

| Key | What it checks |
|---|---|
| `columns` | Elements whose first glyph should start on one vertical line (`line`: a container's content edge; `each`: one line per matching card) |
| `centered` | Lines of text whose ink should be centred in a container |
| `rows` | Cards that should share heights, first-line midlines and bottom-element edges |
| `insets` | Cards whose ink should sit equally far from the top, left and bottom edges |
| `radii` | Nested corners: inner radius = outer radius − inset |
| `concentric` | A circle inside a circle: same centre, equal gaps |

```sh
python scripts/run.py my.config.json          # checks outside tolerance only
python scripts/run.py my.config.json --all    # every check
python scripts/run.py my.config.json --json   # raw results
```

The exit code is 1 when any check fails, so the runner can be used in CI. No screenshots are taken. Without Playwright, paste `scripts/measure.js` into the browser console and call `VA.column(...)`, `VA.row(...)`, `VA.insets(...)` and the other functions directly.

## Notes

- Glyph measurements depend on the font that is actually rendered. A compensation measured with PingFang SC on macOS may differ on Windows (Microsoft YaHei); the skill asks for each font-dependent value to be noted and re-measured.
- Pseudo-elements (`::before`, `::after`) cannot be measured from script.

## License

[MIT](LICENSE)
