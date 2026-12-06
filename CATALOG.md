# Visual Alignment Catalog

Each entry: the symptom (what the measurement shows), the cause, and the fix. Entries are grouped by layer, in the order the layers are fixed. The CJK characters quoted below are the glyphs that were measured, not text to translate.

## Box layer

### Leading elements of different widths break the text column
- **Symptom**: in a sidebar, rows with an icon start their text at 51px; the recent-task rows start at 38px, 13px early.
- **Cause**: the rows above have an 18px icon + 11px gap; the recent-task rows have a 7px dot + 9px gap.
- **Fix**: put the dot in a cell as wide as the icons: `width:7px; margin:0 5.5px`, and use the same 11px gap. The dot's centre then also sits on the icons' centre line.

### A text button's label is off the text column above it
- **Symptom**: in a card, the name and description start at 14px; the button label ("选用", "Use") starts at 29px.
- **Cause**: the button's border is at 14px, and the label sits behind a 1px border + 14px padding.
- **Fix**: make it a borderless text button, `padding:0 8px; margin-left:-9px` (cancel both the 8px padding and the 1px transparent border). Cancelling only 8px measured the label at 15px.

### One row with a border is 1px off
- **Symptom**: the icon and label of the "new task" row start 1px later than every other row.
- **Cause**: it is the only row with a 1px border.
- **Fix**: reduce its padding by 1px (10 → 9).

### A full-width top bar or footer does not sit on the page's content edges
- **Symptom**: on a wide screen, the logo is 130px outside the body text's left edge and the button 130px outside the right edge.
- **Cause**: the top bar has fixed padding while the content area is centred with `max-width`.
- **Fix**: `padding-inline: max(var(--gut), calc((100% - var(--max)) / 2 + var(--gut)))`, with the same maximum width and gutter as the content area.

### Card padding is inconsistent
- **Symptom**: cards on one page use five paddings (14, 16, 18, 20, 22px), so text sits at a different distance from each card's edge.
- **Fix**: one `--pad` and one `--gap`, shared by every card.

### The logo text is not on the navigation's text line
- **Symptom**: the logo mark's centre is off the icon line, or the logo text starts a few px late.
- **Fix**: derive the logo's internal gap from "mark centre = icon centre" and "text start = text line" (here 10px → 7px).

## Margin compensation

### A centred line looks pushed left (full-width punctuation)
- **Symptom**: "直接拿到结果。" centred; its ink centre is about 0.25em left of centre.
- **Cause**: a full-width 。 or ， takes a full character width but its ink is only in the bottom-left corner; the right half is empty.
- **Fix**: wrap the segment in `display:inline-block; white-space:nowrap` and put `margin-right:-.5em` **on the segment**. When centred, the whole segment moves right by 0.25em.
- **Trap**: do not put the negative margin on the punctuation inside the segment. Inside an inline-block it makes the segment measure narrower than its text, so it breaks inside itself (observed: the second half of a heading split into two lines on a wide screen).
- **When wrapping**: if a line must break into two, split it at punctuation into segments that do not wrap internally; on narrow screens make each segment `display:block`, and give the segments that end in punctuation the same compensation.

### The last characters of a subtitle are left alone on a second line
- **Symptom**: "……直接交给你。" wraps and only "你。" goes to the second line.
- **Cause**: the compensation above makes the full stop give back half a character, so the line measured 8px short; or the width is simply just too small.
- **Fix**: split at "，" into segments that do not wrap. It is one line when it fits; otherwise it breaks after "，" and each line is centred.

### A background block pushes neighbouring glyphs away
- **Symptom**: the padding that lets a highlighter mark extend past "结果" also widens the space between it and the glyphs around it.
- **Fix**: `padding:0 .06em; margin:0 -.06em`. The mark still extends, the spacing is unchanged. `box-decoration-break:clone` gives both halves full edges when it wraps.

### An icon makes a button's sides look uneven
- **Symptom**: "Run ↵" with 16px padding on both sides looks emptier on the right.
- **Cause**: an icon's bounding box has whitespace around it, so its ink sits further in than a glyph's.
- **Fix**: less padding on the icon's side (16/13); with a paperclip on the left, 1px less on the left (8/7). Measure the SVG path's actual bounds and subtract its whitespace in the viewBox.

### Line-height makes one side of a card look emptier
- **Symptom**: a card with 20px padding has its ink 21.7px from the top, 20.5px from the left and 26.4px from the bottom (measured on a privacy card).
- **Cause**: the first line is a heading with `line-height:1.22`, so there is little extra space above it; the last line is body text with `line-height:1.7`, which adds about 0.35 of a character height below it. Which side has the extra space depends on that line's line-height, so measure it.
- **Fix**: `text-box: trim-both cap alphabetic` (Chrome 133+, Safari 18.2+; other browsers stay as they are). The fallback is `margin-top: calc((1cap - 1lh) / 2)` on the first line and the same `margin-bottom` on the last. Confirm with `insets()` that top, left and bottom are within 2px of each other.

## Ink layer

### Some characters have a wider left side bearing
- **Symptom**: in one column, the ink of "四步拿到结果" and "常见问题" starts 1.3 to 1.8px later than other headings (PingFang SC, 26px).
- **Cause**: the glyphs 四 and 常 have more empty space on their left.
- **Fix**: `margin-left:-.05em` on those two headings only, with the font in a comment. Do not apply it to every heading.

### A compensation added on instinct crosses the line
- **Symptom**: after `-.04em` on the price "¥10", its ink is 1.1px left of the line.
- **Cause**: the compensation was a guess. Measured again with the page's own fonts loaded, the "¥" needs none.
- **Fix**: remove the compensation. Lesson: compensate only what is measured outside tolerance, with the real font (see "The page's fonts did not load" below).

### A large heading looks indented
- **Symptom**: a 57px heading on the same line as 16px body text looks indented.
- **Cause**: side bearings scale with font size; at large sizes they add about 2px.
- **Fix**: measure the ink and compensate only beyond tolerance, in em.

### Symbol characters are not vertically centred
- **Symptom**: `×`, `+` and `↵` sit high or low in a round or square button, and change between systems.
- **Cause**: these characters sit on the font's math axis, not the centre of the em box; `↵` is often missing from the web font's subset and comes from a system fallback font.
- **Fix**: draw them as SVG (`viewBox="0 0 10 10"`, `stroke-linecap:round`), or draw a cross with two `linear-gradient`s. Centre with flex or grid.

### A number and the heading below it start at different points
- **Symptom**: a small monospace `01` and a display-font heading both have their boxes at 18px, but their ink differs by 1px.
- **Cause**: 0 is round, and monospace fonts have wider side bearings.
- **Fix**: measure the ink and offset by the difference.

### A list bullet is not on the first line's midline
- **Symptom**: a bullet with `margin-top:10px` is 0.8px below the first line's midline.
- **Fix**: `margin-top: calc((1lh - 6px) / 2)`, or `calc((1.7em - 6px) / 2)` when line-height is 1.7.

## Vertical

### Cards in a row have different heights
- **Symptom**: three pricing cards at 276 / 309 / 368px.
- **Cause**: the grid has `align-items:start`.
- **Fix**: `align-items:stretch`; inside each card `display:flex; flex-direction:column`, `flex:1` on the list and the button last, so both buttons' bottoms are on one line.

### Wrapped rows of cards have different heights
- **Symptom**: four cards wrap into two rows at 1000px, 171px and 168px high.
- **Cause**: each row takes the height of its own tallest card.
- **Fix**: `grid-auto-rows:1fr`, so every row has the same height.

### A card's title moves with the length of its description
- **Symptom**: cards with two- and three-line descriptions have titles one line apart.
- **Cause**: `align-content:end` lays content out from the bottom.
- **Fix**: `align-content:start`, with the number in normal flow at the top.

### The first lines of a row are not on one line
- **Symptom**: a plan card's first line (with a 24px-high badge) and the estimator card's heading are 3px apart.
- **Fix**: give every card's first row the same `min-height` and `align-items:center`.

### Two columns end at different heights
- **Symptom**: four cards on the left are 365px tall; the calculator on the right is 548px.
- **Fix**: `align-items:stretch` on the outer grid, `grid-template-rows:repeat(4,1fr)` on the left column, `align-content:start` inside. Remove `grid-template-rows` when the layout becomes a single column.

### sticky on the taller column
- **Symptom**: the calculator has `position:sticky` but never sticks, and the two columns do not end on one line.
- **Cause**: a sticky element needs to be shorter than its container to have room to stick.
- **Fix**: remove it, or use it only on the shorter column.

### Two fonts on one line
- **Symptom**: a label and the monospace number "2,000" to its right are 2px apart.
- **Cause**: flex aligns them by the top (`stretch`), and the two fonts have different space above their glyphs.
- **Fix**: `align-items:baseline`.

### Footer column headings are not level
- **Symptom**: the column headings are 3 to 4px off from the logo text on the left.
- **Cause**: the logo is larger, so its line box is taller.
- **Fix**: give the column headings the logo's line height, or align everything by baseline.

## Measurement traps

### A wrong baseline reports first lines 4.7px apart
- **Symptom**: the first-line midlines of three pricing cards measured 1515.9 / 1515.9 / 1511.2 when they were in fact aligned.
- **Cause**: in a flex container, a marker inserted next to the text becomes its own flex item and is centred vertically instead of sitting on the baseline. Deriving the baseline from a Range's `top + fontBoundingBoxAscent` is also off by a few px, because CJK text is drawn with a fallback font.
- **Fix**: `measure.js` wraps the text node in an inline span for a moment, puts the marker inside the span, and restores everything after measuring.

### The page's fonts did not load
- **Symptom**: every Latin measurement on a page was a little off, and a compensation that looked right was wrong.
- **Cause**: the page was opened from `file://`, and its `@font-face` URLs were absolute (`/static/fonts/...`), so the web fonts never loaded and the browser measured a fallback font.
- **Fix**: serve the page over HTTP (a local server, or Playwright `route` with the files and a mocked API), and wait for `document.fonts.ready`. Check `document.fonts` for `status === 'loaded'` before trusting ink values.

### Insets measured from the wrong glyph
- **Symptom**: a CTA's bottom inset reported 52.7px against 41px on the left; the real gap was 45.6px.
- **Cause**: the bottom was taken from the last glyph in document order, which was the label of a button vertically centred beside the text, not the lowest ink. A trailing 。 has the same effect, since it draws nothing below the baseline.
- **Fix**: `insets()` takes the vertical ink of every glyph and uses the lowest and highest.

### Transparent borders counted as painted
- **Symptom**: a card's left inset reported 5px while its text started at 14.5px.
- **Cause**: a text button keeps a 1px transparent border for layout, and its box (pulled 9px left by a negative margin) was counted as something drawn.
- **Fix**: `insets()` counts a border or background only when its colour is visible.

### min-height hides line-height compensation
- **Symptom**: after compensating line-height on the last line, the bottom inset grew (26.4px → 28.2px) instead of shrinking.
- **Cause**: the cards had `min-height`; the compensated content was now shorter than it, and the leftover went to the bottom.
- **Fix**: let content set the height (drop `min-height`), or compensate against the min-height.

### A selector picks up elements that are not in the column
- **Symptom**: a segment of a segmented control was counted as a line on the card's content edge and reported 331px off.
- **Fix**: write `items` in the config down to the specific element (`.field > label`), not broad selectors such as `label` or `span`. Centred content such as segmented controls and button groups is not part of a left-aligned column.

## Nested corners and concentric circles

### Uneven gap at nested corners
- **Symptom**: an outer frame with a 14px radius, and an element 4px inside it with the same 14px radius; the gap is narrower at the corner than along the sides.
- **Cause**: concentric corners need `r = R − d`.
- **Fix**: `border-radius: max(0px, calc(var(--r-outer) - var(--inset)))`. When d ≥ R the inner radius is free.

### A button or thumb inside a pill is not concentric
- **Symptom**: a round close button inside a pill tag (`999px`) has 3px above and 4px below, so it looks off-centre.
- **Fix**: make the inner element a circle as well, centred with grid `place-items:center` or an equal `inset`; outer height = inner diameter + 2 × gap.

### Checks and dots inside circles positioned by hand
- **Symptom**: values such as `left:3.5px; top:1px` go crooked when the size changes.
- **Fix**: draw the check as SVG (path centred in the viewBox), or centre with grid; measure the centre offset.

### A switch thumb is not concentric with its track
- **Symptom**: an 18px track with a 12px thumb at `top:3px`; after `translateX` in the checked state, the right gap is wider than the left.
- **Fix**: make the side gaps equal to the top and bottom gaps: thumb travel = track width − thumb diameter − 2 × gap.
