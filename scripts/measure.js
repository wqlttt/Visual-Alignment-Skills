/* Visual alignment: measure where text and shapes are actually drawn, without screenshots.
 *
 * Load it into a page (Playwright add_script_tag, or paste into the DevTools console), wait for
 * document.fonts.ready, then call the functions on window.VA. All values are CSS px, rounded to 0.1.
 *
 * How the ink is found: a Range around one character gives its layout box (the glyph's advance and the
 * font's content area). canvas measureText on the same character, in the same computed font, gives how far
 * the drawn glyph extends from its origin (actualBoundingBoxLeft/Right/Ascent/Descent). Origin + extents =
 * the ink. For vertical extents the baseline is read from a zero-size inline-block inserted next to the text
 * for a moment and removed again.
 *
 * Limits: pseudo-elements (::before, ::after) have no box a script can read; give them a real element or
 * compute their position from the CSS. Canvas ignores letter-spacing, which only adds space after a glyph,
 * so ink-left values are unaffected.
 */
(function (g) {
  'use strict';
  var cv = document.createElement('canvas').getContext('2d');
  var r1 = function (x) { return Math.round(x * 10) / 10; };
  var seg = (window.Intl && Intl.Segmenter) ? new Intl.Segmenter(undefined, {granularity: 'grapheme'}) : null;

  function q(x, root) { return typeof x === 'string' ? (root || document).querySelector(x) : x; }
  function qa(x, root) { return typeof x === 'string' ? Array.prototype.slice.call((root || document).querySelectorAll(x)) : (Array.isArray(x) ? x : [x]); }
  function font(el) { var s = getComputedStyle(el); return s.fontStyle + ' ' + s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily; }
  function visible(el) {
    if (!el || !el.getClientRects().length) return false;
    var s = getComputedStyle(el);
    return s.visibility !== 'hidden' && parseFloat(s.opacity) !== 0;
  }

  /* the content box (inside border and padding) in viewport coordinates */
  function contentBox(el) {
    el = q(el); var r = el.getBoundingClientRect(), s = getComputedStyle(el);
    var bl = parseFloat(s.borderLeftWidth), br = parseFloat(s.borderRightWidth), bt = parseFloat(s.borderTopWidth), bb = parseFloat(s.borderBottomWidth);
    return {
      left: r.left + bl + parseFloat(s.paddingLeft), right: r.right - br - parseFloat(s.paddingRight),
      top: r.top + bt + parseFloat(s.paddingTop), bottom: r.bottom - bb - parseFloat(s.paddingBottom),
      innerLeft: r.left + bl, innerRight: r.right - br, innerTop: r.top + bt, innerBottom: r.bottom - bb
    };
  }

  function textNodes(el) {
    var out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { return n.data.trim() && visible(n.parentElement) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; }
    }), n;
    while ((n = w.nextNode())) out.push(n);
    return out;
  }
  function graphemes(s) {
    if (seg) { var out = []; for (var it of seg.segment(s)) out.push({ch: it.segment, i: it.index}); return out; }
    var o = [], i = 0; Array.from(s).forEach(function (c) { o.push({ch: c, i: i}); i += c.length; }); return o;
  }

  /* every visible character in el, in order, with its layout box and horizontal ink */
  function glyphs(el) {
    el = q(el); var out = [];
    textNodes(el).forEach(function (n) {
      cv.font = font(n.parentElement);
      graphemes(n.data).forEach(function (gr) {
        if (!gr.ch.trim()) return;
        var r = document.createRange(); r.setStart(n, gr.i); r.setEnd(n, gr.i + gr.ch.length);
        var b = r.getBoundingClientRect(); if (!b.width && !b.height) return;
        var m = cv.measureText(gr.ch);
        out.push({ch: gr.ch, node: n, box: b, inkL: b.left - m.actualBoundingBoxLeft, inkR: b.left + m.actualBoundingBoxRight, m: m});
      });
    });
    return out;
  }

  /* Baseline y of the line where a text node starts (atEnd false) or ends (atEnd true). The text node is
     wrapped in an inline span for a moment with a zero-size marker inside it. Wrapping matters in a flex or
     grid parent: a marker placed next to the text there would become its own item and be centred, not sit
     on the baseline. In normal flow the wrapper changes nothing. Everything is put back afterwards. */
  function baseline(node, atEnd) {
    var parent = node.parentNode, next = node.nextSibling;
    var wrap = document.createElement('span'), mark = document.createElement('span');
    wrap.style.cssText = 'all:unset;display:inline';
    mark.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;padding:0;margin:0;border:0';
    parent.insertBefore(wrap, node); wrap.appendChild(node);
    if (atEnd) wrap.appendChild(mark); else wrap.insertBefore(mark, node);
    var y = mark.getBoundingClientRect().top;
    parent.insertBefore(node, next); wrap.remove();
    return y;
  }
  function withVertical(gl, atEnd) {
    var y = baseline(gl.node, atEnd);
    gl.inkT = y - gl.m.actualBoundingBoxAscent; gl.inkB = y + gl.m.actualBoundingBoxDescent; gl.baseline = y;
    return gl;
  }
  /* the first and last character of el, with ink on all four sides */
  function firstInk(el) { var a = glyphs(el); return a.length ? withVertical(a[0], false) : null; }
  function lastInk(el) { var a = glyphs(el); return a.length ? withVertical(a[a.length - 1], true) : null; }

  /* Left-aligned column: how far each item's first ink is right of x (negative = past the line). */
  function column(x, items, mode) {
    mode = mode || 'ink-left';
    return qa(items).filter(visible).map(function (el) {
      var v;
      if (mode === 'ink-left') { var f = glyphs(el)[0]; v = f ? f.inkL : null; }
      else { var b = el.getBoundingClientRect(); v = mode === 'box-left' ? b.left : b.left + b.width / 2; }
      return {el: el, label: label(el), offset: v == null ? null : r1(v - x)};
    });
  }

  /* Centred text: for every visual line in el, ink centre minus the centre of ref's content box. */
  function lineCenter(el, ref) {
    el = q(el); var cb = contentBox(ref || el), cx = (cb.left + cb.right) / 2, lines = {};
    glyphs(el).forEach(function (gl) { var k = Math.round(gl.box.top); (lines[k] = lines[k] || []).push(gl); });
    return Object.keys(lines).sort(function (a, b) { return a - b; }).map(function (k) {
      var L = lines[k], left = Math.min.apply(null, L.map(function (x) { return x.inkL; })), right = Math.max.apply(null, L.map(function (x) { return x.inkR; }));
      // glyphs() skips whitespace; put a space back wherever there is a visible gap between two glyphs
      var text = L.map(function (x, i) {
        var gap = i ? x.box.left - L[i - 1].box.right : 0;
        return (gap > x.box.height * 0.15 ? ' ' : '') + x.ch;
      }).join('');
      return {text: text, offset: r1((left + right) / 2 - cx)};
    });
  }

  /* A row of cards: heights, tops, the middle of each card's first line of ink, and the bottom of an element
     that should sit on a shared line (a button). first: selector or list of selectors tried in order. */
  function row(cards, first, bottom) {
    var firsts = first ? [].concat(first) : null;
    return qa(cards).filter(visible).map(function (c) {
      var b = c.getBoundingClientRect(), out = {el: c, label: label(c), top: r1(b.top), height: r1(b.height)};
      var fe = c;
      if (firsts) for (var i = 0; i < firsts.length; i++) { var m = c.querySelector(firsts[i]); if (m && visible(m)) { fe = m; break; } }
      var f = firstInk(fe); if (f) out.firstMid = r1((f.inkT + f.inkB) / 2);
      if (bottom) { var be = c.querySelector(bottom); if (be && visible(be)) out.bottom = r1(be.getBoundingClientRect().bottom); }
      return out;
    });
  }

  /* Space between a card's inner border edge and what is drawn inside it: text ink, plus the boxes of
     elements that paint something (a background, a border, an image, an svg, a form control). */
  function insets(card) {
    card = q(card); var cb = contentBox(card), box = {l: Infinity, r: -Infinity, t: Infinity, b: -Infinity};
    // Vertical ink of every glyph, not just the first and last in document order: the last glyph may be a
    // button label centred beside the text, or a 。 that draws nothing below the baseline. The distance from a
    // glyph's layout box to its baseline is the same for every glyph of one text node, so it is measured once
    // per node.
    var a = glyphs(card), off = new Map();
    a.forEach(function (x) {
      box.l = Math.min(box.l, x.inkL); box.r = Math.max(box.r, x.inkR);
      if (!off.has(x.node)) off.set(x.node, baseline(x.node, false) - x.box.top);
      var y = x.box.top + off.get(x.node);
      box.t = Math.min(box.t, y - x.m.actualBoundingBoxAscent); box.b = Math.max(box.b, y + x.m.actualBoundingBoxDescent);
    });
    qa('*', card).forEach(function (el) {
      if (!visible(el)) return;
      // a border or background counts only when it can be seen: a transparent border (a text button that keeps
      // its border width for layout) paints nothing, and counting it reported a 5px inset where the text was at 14px
      var s = getComputedStyle(el), seen = function (c) { return c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c); };
      var paints = /^(SVG|IMG|VIDEO|CANVAS|INPUT|SELECT|TEXTAREA|PICTURE)$/i.test(el.tagName) ||
        seen(s.backgroundColor) || s.backgroundImage !== 'none' ||
        ['Top', 'Right', 'Bottom', 'Left'].some(function (k) { return parseFloat(s['border' + k + 'Width']) > 0 && s['border' + k + 'Style'] !== 'none' && seen(s['border' + k + 'Color']); });
      if (!paints) return;
      var r = el.getBoundingClientRect();
      box.l = Math.min(box.l, r.left); box.r = Math.max(box.r, r.right); box.t = Math.min(box.t, r.top); box.b = Math.max(box.b, r.bottom);
    });
    return {label: label(card), top: r1(box.t - cb.innerTop), left: r1(box.l - cb.innerLeft), bottom: r1(cb.innerBottom - box.b), right: r1(cb.innerRight - box.r)};
  }

  /* effective radius of one corner, clamped the way the browser draws it */
  function radius(el, corner) {
    var s = getComputedStyle(el), r = el.getBoundingClientRect();
    var v = s['border' + corner + 'Radius'].split(' ')[0], px = /%$/.test(v) ? parseFloat(v) / 100 * Math.min(r.width, r.height) : parseFloat(v);
    return Math.min(px || 0, r.width / 2, r.height / 2);
  }
  /* Nested corners: for every corner where the inner element is closer to the outer edge than the outer
     radius, the inner radius should be outer radius minus that distance. */
  function radii(outer, inner) {
    outer = q(outer);
    var os = getComputedStyle(outer), clips = os.overflow !== 'visible' || os.overflowX !== 'visible';
    return qa(inner, outer).filter(visible).map(function (el) {
      var o = outer.getBoundingClientRect(), i = el.getBoundingClientRect(), res = {label: label(el), corners: []};
      [['TopLeft', i.left - o.left, i.top - o.top], ['TopRight', o.right - i.right, i.top - o.top],
       ['BottomRight', o.right - i.right, o.bottom - i.bottom], ['BottomLeft', i.left - o.left, o.bottom - i.bottom]].forEach(function (c) {
        var R = radius(outer, c[0]), d = Math.min(c[1], c[2]);
        if (Math.max(c[1], c[2]) >= R) return;   // the inner corner is outside the outer curve: its radius is free
        var want = Math.max(0, R - d), own = radius(el, c[0]);
        // an outer element with overflow:hidden clips its children to its inner curve (R − border), which is
        // the concentric radius already, so a square child still draws a correct corner
        var got = clips ? Math.max(own, want) : own;
        res.corners.push({corner: c[0], outer: r1(R), distance: r1(d), want: r1(want), got: r1(got), own: r1(own), clipped: clips, diff: r1(got - want)});
      });
      return res;
    });
  }

  /* Circle (or pill) inside a circle: centre offset and the gap on each side, which should all be equal. */
  function concentric(outer, inner) {
    outer = q(outer);
    return qa(inner, outer).filter(visible).map(function (el) {
      var o = outer.getBoundingClientRect(), i = el.getBoundingClientRect();
      return {label: label(el), dx: r1((i.left + i.right - o.left - o.right) / 2), dy: r1((i.top + i.bottom - o.top - o.bottom) / 2),
              gaps: [r1(i.top - o.top), r1(o.right - i.right), r1(o.bottom - i.bottom), r1(i.left - o.left)]};
    });
  }

  function label(el) {
    var t = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 14);
    var c = el.classList && el.classList[0] ? '.' + el.classList[0] : '';
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : c) + (t ? ' "' + t + '"' : '');
  }

  g.VA = {contentBox: contentBox, glyphs: glyphs, firstInk: firstInk, lastInk: lastInk, column: column, lineCenter: lineCenter,
          row: row, insets: insets, radii: radii, concentric: concentric, label: label};
})(window);
