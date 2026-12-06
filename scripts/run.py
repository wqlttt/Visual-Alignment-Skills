"""Visual alignment runner: measure alignment on a page at several widths and list what is outside tolerance.

    python run.py config.json            # report, exit code 1 if anything fails
    python run.py config.json --json     # the raw measurements
    python run.py config.json --all      # every check, passing ones too
    python run.py config.json --url "examples/demo.html?fixed"   # same checks, another page

A url without "://" is a file path, relative to the config file (or, with --url, to the current
directory), and may end in a ?query.

Needs Playwright for Python (pip install playwright && playwright install chromium). If the browsers are
installed somewhere else, set PLAYWRIGHT_BROWSERS_PATH. No screenshots are taken.

Config (see example.config.json): url, widths, optional wait (ms), local_storage, tolerance, and any of
columns, centered, rows, insets, radii, concentric.
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
TOL = {"edge": 1.0, "center": 0.5, "row": 0.5, "height": 0.5, "inset": 2.0, "radius": 1.0, "concentric": 0.5}


def check(cfg, pg, tol):
    out = []  # (ok, check, text)

    for c in cfg.get("columns", []):
        mode = c.get("mode", "ink-left")
        if c.get("each"):
            sets = pg.evaluate(
                """([each, items, mode]) => [...document.querySelectorAll(each)].filter(e => e.getClientRects().length).map(e => {
                     const x = VA.contentBox(e).left;
                     return {card: VA.label(e), res: items.flatMap(s => VA.column(x, [...e.querySelectorAll(s)], mode))
                       .map(r => ({label: r.label, offset: r.offset}))} })""",
                [c["each"], c["items"], mode])
        else:
            sets = [pg.evaluate(
                """([line, items, mode]) => { const x = typeof line === 'number' ? line : VA.contentBox(line).left;
                     return {card: null, res: items.flatMap(s => VA.column(x, s, mode)).map(r => ({label: r.label, offset: r.offset}))} }""",
                [c.get("line", "body"), c["items"], mode])]
        lo, hi = (0, tol["edge"]) if mode == "ink-left" else (-tol["center"], tol["center"])
        for s in sets:
            for r in s["res"]:
                if r["offset"] is None:
                    continue
                ok = lo <= r["offset"] <= hi
                out.append((ok, f"column {c['name']}" + (f" / {s['card']}" if s["card"] else ""), f"{r['label']}: {r['offset']:+.1f}px"))

    for c in cfg.get("centered", []):
        res = pg.evaluate("([el, ref]) => [...document.querySelectorAll(el)].filter(e => e.getClientRects().length).flatMap(e => VA.lineCenter(e, ref ? document.querySelector(ref) : e))",
                          [c["el"], c.get("ref")])
        for r in res:
            out.append((abs(r["offset"]) <= tol["center"], f"centred {c['name']}", f"\"{r['text']}\": {r['offset']:+.1f}px"))

    for c in cfg.get("rows", []):
        res = pg.evaluate("([cards, first, bottom]) => VA.row(cards, first, bottom).map(({el, ...r}) => r)",
                          [c["cards"], c.get("first"), c.get("bottom")])
        if len(res) < 2:
            continue
        # cards that wrapped onto another row are compared with their own row
        for top in sorted({r["top"] for r in res}):
            grp = [r for r in res if r["top"] == top]
            if len(grp) < 2:
                continue
            for key, name, t in (("height", "height", tol["height"]), ("firstMid", "first-line midline", tol["row"]), ("bottom", "bottom element edge", tol["row"])):
                vals = [r.get(key) for r in grp if r.get(key) is not None]
                if len(vals) < 2:
                    continue
                spread = max(vals) - min(vals)
                out.append((spread <= t, f"row {c['name']} (top {top})", f"{name}: {' / '.join(f'{v:g}' for v in vals)}, spread {spread:.1f}px"))
        # different rows of the same grid should be the same height too
        hs = [r["height"] for r in res]
        if len({r["top"] for r in res}) > 1 and c.get("equal_rows", True):
            spread = max(hs) - min(hs)
            out.append((spread <= tol["height"], f"row {c['name']}", f"heights across rows: {' / '.join(f'{h:g}' for h in hs)}, spread {spread:.1f}px"))

    for c in cfg.get("insets", []):
        res = pg.evaluate("sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => VA.insets(e))", c["cards"])
        for r in res:
            sides = [r["top"], r["left"], r["bottom"]]
            spread = max(sides) - min(sides)
            out.append((spread <= tol["inset"], f"insets {c['name']}", f"{r['label']}: top {r['top']} left {r['left']} bottom {r['bottom']} (right {r['right']}, not counted), spread {spread:.1f}px"))

    for c in cfg.get("radii", []):
        res = pg.evaluate("([o, i]) => [...document.querySelectorAll(o)].flatMap(e => VA.radii(e, i))", [c["outer"], c["inner"]])
        for r in res:
            for k in r["corners"]:
                out.append((abs(k["diff"]) <= tol["radius"], f"nested corners {c['name']}",
                            f"{r['label']} {k['corner']}: outer {k['outer']} − inset {k['distance']} = {k['want']} expected, {k['got']} actual"))

    for c in cfg.get("concentric", []):
        res = pg.evaluate("([o, i]) => [...document.querySelectorAll(o)].flatMap(e => VA.concentric(e, i))", [c["outer"], c["inner"]])
        for r in res:
            ok = abs(r["dx"]) <= tol["concentric"] and abs(r["dy"]) <= tol["concentric"] and max(r["gaps"]) - min(r["gaps"]) <= tol["concentric"] * 2
            out.append((ok, f"concentric {c['name']}", f"{r['label']}: centre offset ({r['dx']}, {r['dy']}), gaps {r['gaps']}"))
    return out


def main():
    argv = sys.argv[1:]
    url_arg = None
    if "--url" in argv:
        i = argv.index("--url")
        if i + 1 >= len(argv):
            sys.exit("--url needs a value")
        url_arg = argv[i + 1]
        del argv[i:i + 2]
    args = [a for a in argv if not a.startswith("--")]
    if not args:
        print(__doc__)
        sys.exit(2)
    cfg_path = pathlib.Path(args[0]).resolve()
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    url, base = (url_arg, pathlib.Path.cwd()) if url_arg else (cfg["url"], cfg_path.parent)
    if "://" not in url:  # a file path, optionally with a ?query
        path, _, query = url.partition("?")
        url = (base / path).resolve().as_uri() + ("?" + query if query else "")
    tol = {**TOL, **cfg.get("tolerance", {})}
    measure = (HERE / "measure.js").read_text(encoding="utf-8")
    failed, raw = 0, {}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(color_scheme=cfg.get("color_scheme", "light"))
        if cfg.get("local_storage"):
            ctx.add_init_script("Object.entries(" + json.dumps(cfg["local_storage"]) +
                                ").forEach(([k, v]) => { try { localStorage.setItem(k, v) } catch (e) {} })")
        pg = ctx.new_page()
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto(url)
        pg.add_script_tag(content=measure)
        for w in cfg.get("widths", [1440, 1000, 390, 320]):
            pg.set_viewport_size({"width": w, "height": cfg.get("height", 900)})
            pg.evaluate("document.fonts.ready.then(() => 0)")
            pg.wait_for_timeout(cfg.get("wait", 150))
            res = check(cfg, pg, tol)
            raw[w] = [{"ok": ok, "check": c, "value": t} for ok, c, t in res]
            bad = [r for r in res if not r[0]]
            failed += len(bad)
            if "--json" not in sys.argv:
                print(f"\n===== {w}px: {len(res)} checks, {len(bad)} outside tolerance")
                for ok, c, t in (res if "--all" in sys.argv else bad):
                    print(f"  {'✓' if ok else '✗'} {c}  {t}")
        browser.close()
    if "--json" in sys.argv:
        print(json.dumps(raw, ensure_ascii=False, indent=1))
    if errors:
        print("\npage script errors:", *errors, sep="\n  ")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
