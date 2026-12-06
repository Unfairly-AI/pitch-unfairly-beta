/* Shorts sequencer (social@1.2; clip scenes and footage since 1.3). Runs in the page bin/social/page.mjs builds, after layout.js.
   The renderer (bin/social/shorts-render.mjs) plans the short in Node (timeline, captions, safe
   area: bin/social/shorts.mjs) and mounts it here with window.__mountShort(plan). Every scene kind
   is a layout drawn with the brand's tokens; moment scenes play the campaign's SOCIAL.moment files.
   Pure functions of time, like every composition: seek(t) draws frame t exactly.
     plan = { w, h, safe, band, brand, cta, url, hook: { device }, scenes: [{ i, kind, start, end,
              transition, head, ac, sub, note, moment, bg }], captions: [{ text, start, end, words }] }
   seek(t) returns a probe the checks read: { hook, brand, caption: { text, box } | null }. */
(function () {
  const SOCIAL = (window.SOCIAL = window.SOCIAL || {});
  const { k, E, clamp, lerp } = SOCIAL.anim;
  const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const PUSH_S = 0.3, WHIP_S = 0.22;

  // Backgrounds by kind: each cut changes the whole frame, so a cut reads as a cut.
  const BG = {
    hook: { bg: 'var(--night)', fg: 'var(--on-night)', ac: 'var(--accent-on-night)', dark: true },
    point: { bg: 'var(--paper)', fg: 'var(--ink)', ac: 'var(--accent)', dark: false },
    moment: { bg: 'var(--surface)', fg: 'var(--ink)', ac: 'var(--accent)', dark: false },
    proof: { bg: 'var(--night)', fg: 'var(--on-night)', ac: 'var(--accent-on-night)', dark: true },
    cta: { bg: 'var(--accent)', fg: 'var(--on-accent)', ac: 'var(--on-accent)', dark: true },
  };
  const NAMED = {
    paper: BG.point, surface: BG.moment, night: BG.hook, accent: BG.cta,
  };
  function look(sc) {
    // full-bleed footage: light type on the brand's night scrim (the CTA keeps its own colours)
    if (sc.footage && sc.footage.fit !== 'frame') return sc.kind === 'cta' ? BG.cta : BG.hook;
    if (sc.kind === 'clip') return BG.moment;
    if (!sc.bg) return BG[sc.kind];
    if (NAMED[sc.bg]) return NAMED[sc.bg];
    return { ...BG.point, bg: sc.bg, dark: !!sc.dark, ...(sc.dark ? { fg: 'var(--on-night)', ac: 'var(--accent-on-night)' } : {}) };
  }

  function fit(node, maxW, maxH, start, min) {
    let s = start; node.style.width = maxW + 'px'; node.style.fontSize = s + 'px';
    for (let i = 0; i < 90 && (node.offsetHeight > maxH + 0.5 || node.scrollWidth > maxW + 0.5) && s > min; i++) { s = Math.max(min, s * 0.965); node.style.fontSize = s + 'px'; }
    return s;
  }
  const place = (n, x, y, w) => { n.style.left = x + 'px'; n.style.top = y + 'px'; if (w != null) n.style.width = w + 'px'; };
  const wordSpans = (text) => String(text ?? '').trim().split(/\s+/).filter(Boolean).map((w) => `<span class="sh-w">${esc(w)}</span>`).join(' ');
  function logoHtml(brand, fg) {
    const initial = esc((brand.wordmark || brand.name || '?').trim()[0] || '?');
    const mark = brand.mark ? `<img class="mark" src="${esc(brand.mark)}" alt="">` : `<span class="tile"><b>${initial}</b></span>`;
    return `<span class="logo">${mark}<span class="wm" style="color:${fg}">${esc(brand.wordmark || brand.name || '')}</span></span>`;
  }

  /* One scene: build(layer) lays it out and returns { draw(lt), motion: [[a, b]] (scene-relative), settle }. */
  function buildScene(sc, plan, layer) {
    const W = plan.w, H = plan.h, u = W / 1080, S = plan.safe, B = plan.band;
    const L = look(sc);
    layer.className = 'sh-scene';
    layer.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;background:${L.bg};color:${L.fg};overflow:hidden`;
    const head = sc.head ?? '';
    const pad = Math.round(8 * u);
    // the content area: the safe area, under the brand chip, above the caption band
    const chipH = Math.round(54 * u);
    const top = S.y + chipH + Math.round(36 * u);
    const bottom = (plan.captions.length ? B.y : S.y + S.h) - Math.round(40 * u);
    const C = { x: S.x + pad, y: top, w: S.w - 2 * pad, h: bottom - top };
    const parts = [];
    if (sc.kind !== 'cta') parts.push(`<div class="sh-chip" data-k="chip" data-brand data-safe>${logoHtml(plan.brand, L.fg)}</div>`);
    const motion = [];
    let draw = () => {};

    if (sc.kind === 'hook') {
      const stat = sc.stat ? `<p class="sh-stat" data-k="stat" data-safe style="color:${L.ac}">${esc(sc.stat)}</p>` : '';
      parts.push(`${stat}<h1 class="hd sh-hd" data-k="hd" data-hook data-safe>${wordSpans(head)}${sc.ac ? ` <span class="sh-ac" style="color:${L.ac}">${wordSpans(sc.ac)}</span>` : ''}</h1>`);
      layer.innerHTML = parts.join('');
      const hd = layer.querySelector('[data-k="hd"]'), st = layer.querySelector('[data-k="stat"]');
      let y = C.y, room = C.h;
      if (st) { st.style.fontSize = 300 * u + 'px'; fit(st, C.w, C.h * 0.34, 300 * u, 90 * u); place(st, C.x, C.y); y += st.offsetHeight + 20 * u; room -= st.offsetHeight + 20 * u; }
      fit(hd, C.w, Math.min(room, C.h * 0.78), (plan.hook.device === 'plain' ? 118 : 138) * u, 56 * u);
      // the hook sits a little above centre of its room: the eye lands there first
      place(hd, C.x, y + Math.max(0, (room - hd.offsetHeight) * 0.42), C.w);
      if (st) st.style.top = parseFloat(hd.style.top) - st.offsetHeight - 20 * u + 'px';
      const ws = [...hd.querySelectorAll('.sh-w')];
      const slam = plan.hook.device !== 'plain';
      const step = Math.min(0.04, 0.2 / Math.max(1, ws.length));
      hd.style.transformOrigin = '0 50%';
      draw = (lt) => {
        // every word is on screen from frame 0: text-slam lands the block from a larger size and
        // kicks each word up into place, all inside the first third of a second
        const p = slam ? k(lt, 0, 0.24, E.out) : 1;
        hd.style.transform = `scale(${lerp(1.1, 1, p)}) translateY(${-lt * 6 * u}px)`;
        ws.forEach((w, i) => {
          const q = slam ? k(lt, i * step, 0.14, E.out) : 1;
          w.style.opacity = lerp(0.75, 1, q);
          w.style.transform = `translateY(${(1 - q) * 0.12}em)`;
        });
        if (st) st.style.transform = `scale(${lerp(1.15, 1, k(lt, 0, 0.25, E.out))})`;
      };
      motion.push([0, Math.max(0.24, ws.length * step + 0.14)]);
    } else if (sc.kind === 'point') {
      parts.push(`<h1 class="hd sh-hd" data-k="hd" data-safe>${wordSpans(head)}${sc.ac ? ` <span class="sh-ac" style="color:${L.ac}">${wordSpans(sc.ac)}</span>` : ''}</h1>`);
      if (sc.sub) parts.push(`<p class="sub sh-sub" data-k="sub" data-safe style="color:${L.dark ? L.fg : 'var(--ink-muted)'}">${esc(sc.sub)}</p>`);
      parts.push(`<i class="sh-bar" data-k="bar" style="background:${L.ac}"></i>`);
      layer.innerHTML = parts.join('');
      const hd = layer.querySelector('[data-k="hd"]'), sub = layer.querySelector('[data-k="sub"]'), bar = layer.querySelector('[data-k="bar"]');
      fit(hd, C.w, C.h * (sub ? 0.6 : 0.75), 124 * u, 52 * u);
      let subH = 0;
      if (sub) { sub.style.fontSize = Math.max(40 * u, parseFloat(hd.style.fontSize) * 0.36) + 'px'; sub.style.width = C.w * 0.94 + 'px'; subH = sub.offsetHeight + 34 * u; }
      const barH = 14 * u, gap = 40 * u;
      const total = barH + gap + hd.offsetHeight + subH;
      const y0 = C.y + Math.max(0, (C.h - total) * 0.45);
      place(bar, C.x, y0); Object.assign(bar.style, { position: 'absolute', height: barH + 'px', width: 120 * u + 'px', borderRadius: barH + 'px', transformOrigin: '0 50%' });
      place(hd, C.x, y0 + barH + gap, C.w);
      if (sub) place(sub, C.x, hd.offsetTop + hd.offsetHeight + 34 * u, C.w * 0.94);
      const ws = [...hd.querySelectorAll('.sh-w')];
      const step = Math.min(0.07, 0.6 / Math.max(1, ws.length));
      draw = (lt) => {
        ws.forEach((w, i) => { const p = k(lt, 0.02 + i * step, 0.3, E.out); w.style.opacity = p; w.style.transform = `translateY(${(1 - p) * 40 * u}px)`; });
        bar.style.transform = `scaleX(${k(lt, 0, 0.45, E.expo)})`;
        if (sub) { const p = k(lt, 0.25 + ws.length * step, 0.4, E.out); sub.style.opacity = p; sub.style.transform = `translateY(${(1 - p) * 24 * u}px)`; }
      };
      motion.push([0, 0.25 + ws.length * step + 0.4]);
    } else if (sc.kind === 'moment') {
      const X = SOCIAL.moments[sc.moment];
      if (head) parts.push(`<h2 class="hd sh-mhd" data-k="hd" data-safe>${esc(head)}</h2>`);
      parts.push(`<div class="sh-ex-area" data-k="area"><div class="ex" data-k="ex">${X ? X.html : ''}</div></div>`);
      if (sc.note) parts.push(`<span class="note sh-note" data-k="note" data-safe style="color:var(--ink-muted)">${esc(sc.note)}</span>`);
      layer.innerHTML = parts.join('');
      const hd = layer.querySelector('[data-k="hd"]'), area = layer.querySelector('[data-k="area"]'), ex = layer.querySelector('[data-k="ex"]'), note = layer.querySelector('[data-k="note"]');
      let y = C.y;
      if (hd) { fit(hd, C.w, C.h * 0.24, 92 * u, 44 * u); place(hd, C.x, y, C.w); y += hd.offsetHeight + 18 * u; }
      if (note) { note.style.fontSize = 24 * u + 'px'; place(note, C.x, y, C.w); note.style.whiteSpace = 'normal'; y += note.offsetHeight; }
      y += 44 * u;
      // the moment fills the frame's width (it's picture, not text: it may pass the safe sides),
      // between the headline and the captions
      const floor = (plan.captions.length ? B.y : S.y + S.h) - 30 * u;
      const s = X ? Math.min((W * 0.9) / X.w, (floor - y) / X.h) : 1;
      const mw = X ? X.w * s : 0, mh = X ? X.h * s : 0;
      const my = y + Math.max(0, (floor - y - mh) * 0.4);
      Object.assign(area.style, { position: 'absolute', left: (W - mw) / 2 + 'px', top: my + 'px', width: mw + 'px', height: mh + 'px' });
      const lead = 0.15;
      draw = (lt) => {
        if (!X) return;
        const p = k(lt, 0, 0.45, E.out);
        ex.style.transform = `translateY(${(1 - p) * 90 * u}px) scale(${s * lerp(0.94, 1, p) * (1 + lt * 0.008)})`;
        ex.style.opacity = Math.min(1, p * 1.4);
        X.update(Math.max(0, lt - lead), ex);
        if (hd) { const q = k(lt, 0, 0.3, E.out); hd.style.opacity = q; hd.style.transform = `translateY(${(1 - q) * 24 * u}px)`; }
      };
      motion.push([0, lead + (X ? X.end : 0)]);
    } else if (sc.kind === 'proof') {
      parts.push(`<p class="hd sh-big" data-k="hd" data-safe style="color:${L.ac}">${esc(head)}</p>`);
      if (sc.sub) parts.push(`<p class="hd sh-proof-sub" data-k="sub" data-safe>${esc(sc.sub)}</p>`);
      if (sc.note) parts.push(`<span class="note sh-note" data-k="note" data-safe style="color:${L.dark ? 'color-mix(in oklab, var(--on-night) 72%, var(--night))' : 'var(--ink-muted)'}">${esc(sc.note)}</span>`);
      layer.innerHTML = parts.join('');
      const hd = layer.querySelector('[data-k="hd"]'), sub = layer.querySelector('[data-k="sub"]'), note = layer.querySelector('[data-k="note"]');
      fit(hd, C.w, C.h * 0.42, 340 * u, 90 * u);
      hd.style.whiteSpace = 'nowrap';
      if (sub) fit(sub, C.w, C.h * 0.34, 76 * u, 40 * u);
      if (note) note.style.fontSize = 26 * u + 'px';
      const gap = 30 * u;
      const total = hd.offsetHeight + (sub ? sub.offsetHeight + gap : 0) + (note ? note.offsetHeight + gap * 1.4 : 0);
      let y = C.y + Math.max(0, (C.h - total) * 0.45);
      place(hd, C.x, y, C.w); y += hd.offsetHeight + gap;
      if (sub) { place(sub, C.x, y, C.w); y += sub.offsetHeight + gap * 1.4; }
      if (note) { place(note, C.x, y, C.w); note.style.whiteSpace = 'normal'; }
      // a number counts up to itself: "84%" → 0%…84%
      const m = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/.exec(head);
      const target = m ? Number(m[2].replace(/,/g, '')) : null;
      const decimals = m && m[2].includes('.') ? m[2].split('.')[1].length : 0;
      draw = (lt) => {
        if (target != null) {
          const v = target * k(lt, 0.05, 1.0, E.out);
          hd.textContent = `${m[1]}${v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${m[3]}`;
        }
        hd.style.transform = `scale(${lerp(0.9, 1, k(lt, 0, 0.35, E.back))})`;
        if (sub) { const p = k(lt, 0.45, 0.4, E.out); sub.style.opacity = p; sub.style.transform = `translateY(${(1 - p) * 30 * u}px)`; }
        if (note) note.style.opacity = k(lt, 0.8, 0.4);
      };
      hd.style.transformOrigin = '0 70%';
      motion.push([0, target != null ? 1.2 : 0.85]);
    } else if (sc.kind === 'clip') {
      // footage is the picture: the words sit high (cover) or above the card (frame), short and big
      const F = sc.footage || {};
      if (head) parts.push(`<h1 class="hd sh-hd" data-k="hd" data-safe>${wordSpans(head)}${sc.ac ? ` <span class="sh-ac" style="color:${L.ac}">${wordSpans(sc.ac)}</span>` : ''}</h1>`);
      if (sc.sub) parts.push(`<p class="sub sh-sub" data-k="sub" data-safe style="color:${L.dark ? L.fg : 'var(--ink-muted)'}">${esc(sc.sub)}</p>`);
      if (sc.note) parts.push(`<span class="note sh-note" data-k="note" data-safe style="color:${L.dark ? L.fg : 'var(--ink-muted)'}">${esc(sc.note)}</span>`);
      layer.innerHTML = parts.join('');
      const hd = layer.querySelector('[data-k="hd"]'), sub = layer.querySelector('[data-k="sub"]'), note = layer.querySelector('[data-k="note"]');
      const room = F.fit === 'frame' && F.box ? Math.max(120 * u, F.box.y - C.y - 36 * u) : C.h * 0.36;
      let y = C.y + (F.fit === 'frame' ? 0 : C.h * 0.03);
      if (hd) { fit(hd, C.w, room * (sub ? 0.7 : 1), 112 * u, 48 * u); place(hd, C.x, y, C.w); y += hd.offsetHeight + 24 * u; }
      if (sub) { sub.style.fontSize = 40 * u + 'px'; place(sub, C.x, y, C.w * 0.94); y += sub.offsetHeight + 16 * u; }
      if (note) { note.style.fontSize = 24 * u + 'px'; place(note, C.x, y, C.w); note.style.whiteSpace = 'normal'; }
      const ws = hd ? [...hd.querySelectorAll('.sh-w')] : [];
      const step = Math.min(0.06, 0.4 / Math.max(1, ws.length));
      draw = (lt) => {
        ws.forEach((w, i) => { const p = k(lt, i * step, 0.24, E.out); w.style.opacity = p; w.style.transform = `translateY(${(1 - p) * 30 * u}px)`; });
        if (sub) { const p = k(lt, 0.2 + ws.length * step, 0.3, E.out); sub.style.opacity = p; }
        if (note) note.style.opacity = k(lt, 0.4, 0.3);
      };
      motion.push([0, 0.2 + ws.length * step + 0.3]);
    } else if (sc.kind === 'cta') {
      parts.push(`<div class="sh-cta-logo" data-k="logo" data-brand data-safe>${logoHtml(plan.brand, L.fg)}</div>`);
      parts.push(`<h1 class="hd sh-hd" data-k="hd" data-safe>${esc(head)}</h1>`);
      parts.push(`<div class="sh-btn-row" data-k="btn" data-safe><span class="btn sh-btn">${esc(plan.cta)} ${arrow}</span></div>`);
      if (plan.url) parts.push(`<p class="sh-url" data-k="url" data-safe>${esc(plan.url)}</p>`);
      layer.innerHTML = parts.join('');
      const logo = layer.querySelector('[data-k="logo"]'), hd = layer.querySelector('[data-k="hd"]'), btn = layer.querySelector('[data-k="btn"]'), url = layer.querySelector('[data-k="url"]');
      logo.firstElementChild.style.fontSize = 96 * u + 'px';
      if (L.dark) logo.querySelector('.tile')?.style.setProperty('background', 'var(--on-accent)'), logo.querySelector('.tile b')?.style.setProperty('color', 'var(--accent)');
      fit(hd, C.w, C.h * 0.4, 120 * u, 56 * u);
      const b = btn.querySelector('.btn');
      Object.assign(b.style, { background: 'var(--on-accent)', color: 'var(--accent)', boxShadow: 'none', fontSize: 52 * u + 'px' });
      btn.style.width = C.w + 'px';
      if (url) { url.style.fontSize = 34 * u + 'px'; url.style.width = C.w + 'px'; }
      const gap = 56 * u;
      const total = logo.offsetHeight + gap + hd.offsetHeight + gap + btn.offsetHeight + (url ? url.offsetHeight + 28 * u : 0);
      let y = S.y + Math.max(0, ((bottom - S.y) - total) * 0.5);
      place(logo, C.x, y); logo.style.width = C.w + 'px'; y += logo.offsetHeight + gap;
      place(hd, C.x, y, C.w); y += hd.offsetHeight + gap;
      place(btn, C.x, y, C.w); y += btn.offsetHeight + 28 * u;
      if (url) place(url, C.x, y, C.w);
      draw = (lt) => {
        const a = k(lt, 0, 0.3, E.back), h = k(lt, 0.12, 0.35, E.out), c = k(lt, 0.3, 0.35, E.back);
        logo.style.transform = `scale(${lerp(0.7, 1, a)})`; logo.style.opacity = Math.min(1, a * 1.5);
        hd.style.opacity = h; hd.style.transform = `translateY(${(1 - h) * 36 * u}px)`;
        btn.style.opacity = Math.min(1, c * 1.5);
        // the button breathes once it's landed: a cue to tap, not a change of picture. It breathes
        // under full size, never over: the row is the safe area's full width, so any scale > 1 leaves it.
        btn.style.transform = `scale(${Math.min(1, lerp(0.8, 1, c)) * (1 - 0.0125 * (1 - Math.sin(Math.max(0, lt - 0.7) * 5)))})`;
        if (url) url.style.opacity = k(lt, 0.5, 0.35);
      };
      motion.push([0, 0.65]);
    }
    // The backdrop: one big brand shape per kind, full-bleed and slowly moving, so the frame reads
    // as video, not a slide. It lives mostly under the platform's UI and the captions; never text.
    const dur = sc.end - sc.start;
    const bg = document.createElement('div');
    bg.className = 'sh-bg'; bg.setAttribute('aria-hidden', 'true');
    Object.assign(bg.style, { position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' });
    layer.prepend(bg);
    let bgDraw = () => {};
    if (sc.footage && SOCIAL.footageLayer) { // real footage behind the type (bin/social/footage.js)
      const f = SOCIAL.footageLayer(sc, plan);
      if (sc.footage.fit === 'frame') { // the card stands on a slanted floor of the accent, like a moment
        bg.innerHTML = `<i style="position:absolute;left:-5%;right:-5%;height:${H * 0.5}px;background:var(--accent);clip-path:polygon(0 0,100% 12%,100% 100%,0 100%)"></i>`;
        const floor = bg.firstElementChild;
        bg.after(f.el);
        bgDraw = (lt) => { floor.style.top = H * 0.62 + (1 - k(lt, 0, 0.45, E.out)) * H * 0.2 - lt * 10 * u + 'px'; f.draw(lt); };
      } else { bg.replaceWith(f.el); bgDraw = f.draw; }
      motion.push(...(sc.footage.motion || []));
    } else if (sc.kind === 'hook') { // a planet of the accent rising over the horizon
      const d = W * 1.5;
      bg.innerHTML = `<i style="position:absolute;left:${(W - d) / 2 + W * 0.18}px;width:${d}px;height:${d}px;border-radius:50%;background:var(--accent)"></i>`;
      const disc = bg.firstElementChild;
      bgDraw = (lt) => { disc.style.top = H * 0.8 - k(lt, 0, 0.5, E.out) * 70 * u - lt * 24 * u + 'px'; };
    } else if (sc.kind === 'point') { // a slanted floor of colour that slides in
      bg.innerHTML = `<i style="position:absolute;left:-5%;right:-5%;height:${H * 0.4}px;background:${sc.i % 2 ? 'var(--accent)' : 'var(--night)'};clip-path:polygon(0 18%,100% 0,100% 100%,0 100%)"></i>`;
      const floor = bg.firstElementChild;
      bgDraw = (lt) => { floor.style.top = H * 0.73 + (1 - k(lt, 0, 0.45, E.out)) * H * 0.25 - lt * 10 * u + 'px'; };
    } else if (sc.kind === 'proof') { // the number again, huge and outlined, drifting across the bottom
      bg.innerHTML = `<p style="position:absolute;white-space:nowrap;font:var(--display-weight) ${640 * u}px/1 var(--font-display);letter-spacing:-.05em;color:transparent;-webkit-text-stroke:${3 * u}px ${L.ac};opacity:.55">${esc(head)} ${esc(head)}</p>`;
      const big = bg.firstElementChild;
      bgDraw = (lt) => { big.style.left = W * 0.06 - lt * 70 * u + 'px'; big.style.top = H * 0.68 + 'px'; };
    } else if (sc.kind === 'cta') { // rings from the button: tap here
      bg.innerHTML = [0, 1, 2].map(() => `<i style="position:absolute;border-radius:50%;border:${4 * u}px solid var(--on-accent)"></i>`).join('');
      const rings = [...bg.children];
      const btn = layer.querySelector('[data-k="btn"]');
      const cx = W / 2, cy = btn ? btn.offsetTop + btn.offsetHeight / 2 : H / 2;
      bgDraw = (lt) => rings.forEach((r, i) => {
        const p = ((Math.max(0, lt - 0.4) * 0.45 + i / 3) % 1);
        const d = lerp(W * 0.3, W * 1.9, p);
        Object.assign(r.style, { width: d + 'px', height: d + 'px', left: cx - d / 2 + 'px', top: cy - d / 2 + 'px', opacity: (1 - p) * 0.22 * k(lt, 0.3, 0.3) });
      });
    } else if (sc.kind === 'moment') { // the product stands on a slanted floor of the accent
      bg.innerHTML = `<i style="position:absolute;left:-5%;right:-5%;height:${H * 0.4}px;background:var(--accent);clip-path:polygon(0 0,100% 16%,100% 100%,0 100%)"></i>`;
      const floor = bg.firstElementChild;
      bgDraw = (lt) => { floor.style.top = H * 0.72 + (1 - k(lt, 0, 0.45, E.out)) * H * 0.25 - lt * 10 * u + 'px'; };
    }
    const fg = draw;
    draw = (lt) => { bgDraw(lt, dur); fg(lt); };
    const chip = layer.querySelector('[data-k="chip"]');
    if (chip) { chip.firstElementChild.style.fontSize = 46 * u + 'px'; place(chip, S.x + pad, S.y + pad); }
    return { draw, motion };
  }

  function mount(plan) {
    plan = { ...plan, brand: plan.brand || SOCIAL.brand || {} };
    if (!plan.url) plan.url = plan.brand.domain || '';
    const root = document.createElement('div');
    root.className = 'cv sh-root';
    Object.assign(root.style, { width: plan.w + 'px', height: plan.h + 'px', position: 'relative', overflow: 'hidden' });
    document.body.innerHTML = '';
    document.body.style.margin = 0;
    document.body.appendChild(root);
    const u = plan.w / 1080;
    const scenes = plan.scenes.map((sc) => {
      const layer = document.createElement('div');
      root.appendChild(layer);
      const built = buildScene(sc, plan, layer);
      layer.hidden = true;
      return { sc, layer, ...built };
    });
    // captions: one layer above every scene, in the caption band
    const cap = document.createElement('div');
    cap.className = 'sh-cap'; cap.dataset.k = 'caption';
    root.appendChild(cap);
    const B = plan.band;
    Object.assign(cap.style, { position: 'absolute', left: B.x + 'px', top: B.y + 'px', width: B.w + 'px', height: B.h + 'px' });
    const capFont = 62 * u;
    const capNodes = plan.captions.map((c) => {
      const p = document.createElement('p');
      p.className = 'sh-cap-line';
      p.innerHTML = c.words.map((w) => `<span>${esc(w.w)}</span>`).join(' ');
      p.style.fontSize = capFont + 'px';
      cap.appendChild(p);
      // shrink a long chunk until it fits two lines of the band
      let s = capFont;
      for (let i = 0; i < 40 && (p.offsetHeight > B.h + 0.5 || p.scrollWidth > B.w + 0.5) && s > 30 * u; i++) { s *= 0.96; p.style.fontSize = s + 'px'; }
      p.hidden = true;
      return { c, p, spans: [...p.querySelectorAll('span')] };
    });

    // text boxes vs the safe area, each scene measured where it settles
    const S = plan.safe, violations = [], footageText = {};
    for (const s of scenes) {
      s.layer.hidden = false; s.draw(s.sc.end - s.sc.start);
      if (s.sc.footage) {
        const rr = root.getBoundingClientRect(), t = (footageText[s.sc.i] = { boxes: [], colors: [] });
        s.layer.querySelectorAll('[data-safe]').forEach((n) => {
          if (n.hidden || !n.offsetWidth) return;
          const r = n.getBoundingClientRect();
          t.boxes.push([r.left - rr.left, r.top - rr.top, r.width, r.height]);
          for (const c of [n, ...n.querySelectorAll('.sh-ac, .wm')]) t.colors.push(getComputedStyle(c).color);
        });
      }
      s.layer.querySelectorAll('[data-safe]').forEach((n) => {
        if (n.hidden || !n.offsetWidth) return;
        const r = n.getBoundingClientRect(), rr = root.getBoundingClientRect();
        const x = r.left - rr.left, y = r.top - rr.top;
        if (x < S.x - 1 || y < S.y - 1 || x + r.width > S.x + S.w + 1 || y + r.height > S.y + S.h + 1) violations.push({ el: `scene ${s.sc.i + 1} (${s.sc.kind}) ${n.dataset.k}`, box: [x, y, r.width, r.height].map(Math.round), safe: [S.x, S.y, S.w, S.h] });
        if (n.scrollWidth > n.offsetWidth + 1) violations.push({ el: `scene ${s.sc.i + 1} (${s.sc.kind}) ${n.dataset.k}`, overflow: 'text wider than its box' });
      });
      s.layer.hidden = true;
    }

    // motion intervals on the short's clock: each scene's own, plus its transition in
    const motion = [];
    for (const s of scenes) {
      for (const [a, b] of s.motion) motion.push([s.sc.start + a, Math.min(s.sc.end, s.sc.start + b)]);
      if (s.sc.transition !== 'cut') motion.push([s.sc.start, s.sc.start + (s.sc.transition === 'whip' ? WHIP_S : PUSH_S)]);
    }

    function seek(t) {
      let cur = scenes.findIndex((s) => t >= s.sc.start && t < s.sc.end);
      if (cur < 0) cur = scenes.length - 1;
      const s = scenes[cur];
      const tr = s.sc.transition, d = tr === 'whip' ? WHIP_S : PUSH_S;
      const inTr = cur > 0 && tr !== 'cut' && t - s.sc.start < d;
      scenes.forEach((x, i) => { x.layer.hidden = !(i === cur || (inTr && i === cur - 1)); x.layer.style.transform = ''; x.layer.style.filter = ''; });
      s.draw(t - s.sc.start);
      if (inTr) {
        const prev = scenes[cur - 1];
        prev.draw(t - prev.sc.start);
        const p = k(t - s.sc.start, 0, d, tr === 'whip' ? E.inOut : E.out);
        if (tr === 'push') { prev.layer.style.transform = `translateY(${-p * plan.h}px)`; s.layer.style.transform = `translateY(${(1 - p) * plan.h}px)`; }
        else {
          const blur = Math.sin(Math.PI * p) * 28 * u;
          prev.layer.style.transform = `translateX(${-p * plan.w}px)`; s.layer.style.transform = `translateX(${(1 - p) * plan.w}px)`;
          prev.layer.style.filter = s.layer.style.filter = `blur(${blur.toFixed(1)}px)`;
        }
      }
      // the caption showing at t, its spoken word lit
      let shown = null;
      for (const n of capNodes) {
        const on = t >= n.c.start && t < n.c.end;
        n.p.hidden = !on;
        if (!on) continue;
        shown = n;
        const pop = k(t, n.c.start, 0.09, E.out);
        n.p.style.transform = `scale(${lerp(0.92, 1, pop)})`;
        n.spans.forEach((sp, i) => { const w = n.c.words[i]; sp.classList.toggle('on', t >= w.start && (i === n.spans.length - 1 || t < n.c.words[i + 1].start)); });
      }
      // the probe
      const rr = root.getBoundingClientRect();
      const box = (el) => { const r = el.getBoundingClientRect(); return [r.left - rr.left, r.top - rr.top, r.width, r.height]; };
      const hookEl = scenes[0]?.sc.kind === 'hook' && !scenes[0].layer.hidden ? scenes[0].layer.querySelector('[data-hook]') : null;
      const hookLegible = !!hookEl && [...hookEl.querySelectorAll('.sh-w')].every((w) => Number(w.style.opacity || 1) >= 0.95 && Math.abs((new DOMMatrix(getComputedStyle(w).transform)).a - 1) < 0.05);
      const brandEl = scenes[cur].layer.querySelector('[data-brand]');
      const brand = !!brandEl && Number(getComputedStyle(brandEl).opacity) >= 0.9;
      let caption = null;
      if (shown) { const r = shown.p.getBoundingClientRect(); caption = { text: shown.c.text, box: [r.left - rr.left, r.top - rr.top, r.width, r.height] }; }
      return { scene: cur, hook: hookLegible, brand, caption, hookBox: hookEl ? box(hookEl) : null };
    }
    seek(0);
    const night = getComputedStyle(root).getPropertyValue('--night').trim();
    return { seek, motion, violations, footageText, night };
  }
  SOCIAL.shorts = { mount };
})();
