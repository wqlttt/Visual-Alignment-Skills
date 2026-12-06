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
| `scripts/example.config.json` | Example config for the demo page |
| `examples/demo.html` | A small page with deliberate faults, each marked `FAULT` |
| `guides.css` | Dashed reference lines shown with `?guides`, for checking by eye |

## Install

Copy or symlink the folder into your Claude Code skills directory:

```sh
git clone https://github.com/wqlttt/Visual-Alignment-Skills.git
ln -s "$PWD/Visual-Alignment-Skills" ~/.claude/skills/visual-alignment
```

Claude then uses it when you ask it to align a UI, or you can call it with `/visual-alignment`.

## Run the measurements yourself

```sh
pip install playwright
playwright install chromium
python scripts/run.py scripts/example.config.json         # checks outside tolerance only
python scripts/run.py scripts/example.config.json --all   # every check
python scripts/run.py scripts/example.config.json --json  # raw results
```

The exit code is 1 when any check fails, so the runner can be used in CI. Without Playwright, paste `scripts/measure.js` into the browser console and call `VA.column(...)`, `VA.row(...)`, `VA.insets(...)` and the other functions directly.

## Notes

- Glyph measurements depend on the font that is actually rendered. A compensation measured with PingFang SC on macOS may differ on Windows (Microsoft YaHei); the skill asks for each font-dependent value to be noted and re-measured.
- Pseudo-elements (`::before`, `::after`) cannot be measured from script.

## License

[MIT](LICENSE)
