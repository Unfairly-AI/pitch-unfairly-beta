// Footage for shorts: real video under the engine's type. Everything here is pure (no files, no
// network): what a footage request looks like, how a source frame is reframed to the canvas, how a
// scene's clock maps to the clip's frames, the scrim that keeps text legible over moving
// pictures and the contrast check that proves it, motion from frame differences, and provenance.
// The side effects live in footage-sources.mjs (finding, recording, downloading, extracting).
//
// A scene gets footage two ways:
//   { "kind": "clip", "s": 3, "footage": "team.mp4", "head": "…" }     footage IS the scene
//   { "kind": "hook", "s": 2.4, "footage": { "file": "team.mp4" }, … }  footage behind any scene's type
// "footage" is a file name in social/footage/ (the company's own, the default), or one of
//   { "file": "team.mp4", "from": 2, "to": 6, "focus": [0.4, 0.5], "fit": "cover" | "frame", "after": "slow" | "loop" | "hold" }
//   { "record": { "url": "https://…", "steps": [{ "wait": 0.6 }, { "scroll": 900, "s": 2.5 }, { "click": "a[href='/pricing']" }],
//                 "viewport": { "w": 430, "h": 932 }, "engine": "stepped" | "playwright" }, … }
//   { "stock": { "q": "team planning whiteboard", "pick": 0, "orientation": "vertical" }, … }
//   { "ai": { "prompt": "…" } }   not available yet: falls back, with a note
// from/to/focus/fit/after sit beside any of them. No file, no key, a failed recording: the scene
// falls back to motion graphics ("fallback": { "kind": "point", "head": "…" }), never a failed build.

export const FOOTAGE_SOURCES = ['company-real', 'screen-recording', 'stock', 'ai-generated'];
export const FITS = ['cover', 'frame'];
export const AFTER = ['slow', 'loop', 'hold'];
export const FOOTAGE_EXT = /\.(mp4|mov|m4v|webm|mkv)$/i;

// Thresholds, in the spirit of shorts-rules.mjs: each says why, each overridable per short via "rules".
export const FOOTAGE_RULES = Object.freeze({
  // Text over footage must reach this contrast ratio against the footage+scrim behind it, on every
  // sampled frame. 4.5 is WCAG AA for body text; moving pictures on a phone earn the stricter bar.
  footage_contrast_min: 4.5,
  // ...measured against this percentile of the pixels behind the text (light text: the brightest
  // 5% are ignored, so one specular highlight doesn't fail a whole clip).
  footage_contrast_pct: 0.95,
  // Frames sampled across each clip for the contrast check.
  footage_contrast_samples: 12,
  // The scrim: always at least this much over the whole frame (footage reads as "under" the type),
  // at most this much behind the text (past it, the footage is gone; pick another clip or "fit": "frame").
  scrim_base: 0.12,
  scrim_max: 0.85,
  // The scrim's soft band around the text, in fractions of the canvas height.
  scrim_feather_frac: 0.08,
  // A clip shorter than its scene slows down to fill it, but never below this rate (slower looks broken).
  clip_min_rate: 0.6,
  // Mean absolute frame-to-frame difference (0–1 of luma) above which footage counts as moving
  // for the pacing check. Below it (a still screen, a locked-off empty room) the picture is holding.
  footage_motion_diff: 0.006,
});

const num = (x) => typeof x === 'number' && Number.isFinite(x);
export const round = (x, d = 3) => { const m = 10 ** d; return Math.round(x * m) / m; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** A scene's footage request, normalised: { source, file?, record?, stock?, ai?, from, to, focus, fit, after } or null. */
export function footageSpec(sc) {
  const f = sc?.footage;
  if (f == null || f === false) return null;
  const o = typeof f === 'string' ? { file: f } : { ...f };
  const source = o.record ? 'screen-recording' : o.stock ? 'stock' : o.ai ? 'ai-generated' : 'company-real';
  let focus = o.focus ?? [0.5, 0.5];
  if (focus === 'center' || focus === 'centre') focus = [0.5, 0.5];
  return {
    source, file: o.file ?? null, record: o.record ?? null, stock: o.stock ?? null, ai: o.ai ?? null,
    from: num(o.from) ? o.from : 0, to: num(o.to) ? o.to : null,
    focus, fit: o.fit ?? 'cover', after: o.after ?? 'slow', zoom: num(o.zoom) ? o.zoom : 1,
  };
}

/** Problems with a scene's footage, as sentences (where = "shorts[0].scenes[2]"). */
export function footageProblems(sc, where) {
  const out = [];
  if (sc.kind === 'clip' && sc.footage == null) out.push(`${where}: a clip scene plays footage: "footage": "team.mp4" (a file in social/footage/), or { "record" | "stock": … }`);
  if (sc.footage == null) return out;
  const f = sc.footage;
  if (typeof f === 'string') {
    if (!FOOTAGE_EXT.test(f)) out.push(`${where}.footage: "${f}" should be a video file in social/footage/ (.mp4, .mov, .m4v, .webm)`);
    return out;
  }
  if (typeof f !== 'object' || Array.isArray(f)) return [...out, `${where}.footage: a file name, or { "file" | "record" | "stock": … }`];
  const kinds = ['file', 'record', 'stock', 'ai'].filter((k) => f[k] != null);
  if (kinds.length !== 1) out.push(`${where}.footage: name exactly one source: "file", "record", "stock" or "ai"${kinds.length ? ` (it has ${kinds.join(' and ')})` : ''}`);
  if (f.file != null && (typeof f.file !== 'string' || !FOOTAGE_EXT.test(f.file))) out.push(`${where}.footage.file: a video file in social/footage/`);
  if (f.record != null) {
    if (typeof f.record !== 'object' || !/^https?:\/\//.test(String(f.record.url ?? ''))) out.push(`${where}.footage.record: needs a "url" (https://…) to record`);
    else {
      for (const [i, st] of (f.record.steps ?? []).entries()) {
        const k = Object.keys(st ?? {}).filter((x) => ['wait', 'scroll', 'click', 'hover', 'to'].includes(x));
        if (!k.length) out.push(`${where}.footage.record.steps[${i}]: one of { "wait": s }, { "scroll": px, "s": s }, { "to": "selector", "s": s }, { "click": "selector" }, { "hover": "selector" }`);
      }
      if (f.record.engine && !['stepped', 'playwright'].includes(f.record.engine)) out.push(`${where}.footage.record.engine: "stepped" or "playwright"`);
    }
  }
  if (f.stock != null && (typeof f.stock !== 'object' || !String(f.stock.q ?? '').trim())) out.push(`${where}.footage.stock: needs "q", what to search for`);
  if (f.from != null && (!num(f.from) || f.from < 0)) out.push(`${where}.footage.from: seconds into the clip, 0 or more`);
  if (f.to != null && (!num(f.to) || f.to <= (num(f.from) ? f.from : 0))) out.push(`${where}.footage.to: seconds into the clip, after "from"`);
  if (f.fit != null && !FITS.includes(f.fit)) out.push(`${where}.footage.fit: "cover" (full-bleed) or "frame" (a card on the brand)`);
  if (f.after != null && !AFTER.includes(f.after)) out.push(`${where}.footage.after: ${AFTER.join(', ')} (what a clip shorter than its scene does)`);
  if (f.focus != null && !['center', 'centre'].includes(f.focus) && !(Array.isArray(f.focus) && f.focus.length === 2 && f.focus.every((x) => num(x) && x >= 0 && x <= 1))) {
    out.push(`${where}.footage.focus: [x, y] as fractions of the source (0–1), e.g. [0.4, 0.5], or "center"`);
  }
  if (f.zoom != null && (!num(f.zoom) || f.zoom < 1 || f.zoom > 4)) out.push(`${where}.footage.zoom: 1 to 4 (punch in on the focus point)`);
  return out;
}

/* ---------------- reframing ---------------- */

/**
 * The crop of a source frame that fills dst at its aspect, centred on focus (fractions of the
 * source) as far as the edges allow, zoomed in by zoom. Returns { x, y, w, h } in source px,
 * even numbers (what ffmpeg's crop wants for yuv420).
 */
export function reframe(src, dst, focus = [0.5, 0.5], zoom = 1) {
  const a = dst.w / dst.h;
  let w = src.w, h = src.h;
  if (w / h > a) w = h * a; else h = w / a;
  w /= zoom; h /= zoom;
  const even = (v) => Math.max(2, 2 * Math.floor(v / 2));
  w = even(Math.min(w, src.w)); h = even(Math.min(h, src.h));
  const at = (f, size, room) => clamp(2 * Math.round(clamp(f * size - room / 2, 0, size - room) / 2), 0, size - room);
  return { x: at(focus[0], src.w, w), y: at(focus[1], src.h, h), w, h };
}

/**
 * Where a framed clip sits: the content area's width, its height from the source's aspect
 * (held between 4:5 and 16:9 so a card never becomes a sliver), centred in the room left.
 */
export function frameBox(area, srcAspect) {
  const a = clamp(srcAspect, 4 / 5, 16 / 9);
  let w = area.w, h = w / a;
  if (h > area.h) { h = area.h; w = h * a; }
  w = 2 * Math.round(w / 2); h = 2 * Math.round(h / 2);
  return { x: Math.round(area.x + (area.w - w) / 2), y: Math.round(area.y + (area.h - h) / 2), w, h };
}

/* ---------------- time ---------------- */

/**
 * How a scene of dur seconds plays a clip. The clip is [from, to] of a source srcDur long
 * (to defaults to as much as the scene needs). Returns
 *   { extract: { from, len }, n, rate, mode, indices: [frame index per output frame], note? }
 * extract = the range to decode at fps (n frames); indices[i] = which extracted frame output
 * frame i shows. A clip as long as the scene plays 1:1. A shorter one: "slow" stretches it (rate
 * < 1, never below minRate, then holds), "loop" repeats it, "hold" freezes its last frame.
 */
export function clipTiming({ dur, fps, from = 0, to = null, srcDur, after = 'slow', minRate = FOOTAGE_RULES.clip_min_rate, n: nActual = null }) {
  const start = clamp(from, 0, Math.max(0, srcDur - 1 / fps));
  const end = Math.min(srcDur, to ?? start + dur);
  const len = Math.max(1 / fps, end - start);
  const out = Math.max(1, Math.round(dur * fps));
  const n = nActual ?? Math.max(1, Math.round(len * fps));
  let rate = 1, mode = 'play', note;
  if (n < out) {
    if (after === 'loop') mode = 'loop';
    else if (after === 'hold') mode = 'hold';
    else {
      rate = Math.max(minRate, n / out);
      mode = 'slow';
      if (n / out < minRate) note = `the clip is ${round(len, 2)}s for a ${round(dur, 2)}s scene: slowed to ${minRate}× and then held`;
    }
  }
  const indices = [];
  for (let i = 0; i < out; i++) {
    if (mode === 'loop') indices.push(i % n);
    else indices.push(Math.min(n - 1, Math.floor(i * rate + 1e-9)));
  }
  return { extract: { from: round(start, 3), len: round(len, 3) }, n, rate: round(rate, 4), mode, indices, ...(note ? { note } : {}) };
}

/* ---------------- legibility ---------------- */

const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
/** WCAG relative luminance of an sRGB colour [r, g, b] (0–255), or of a grey level (0–255). */
export function relLum(c) {
  if (typeof c === 'number') return lin(c);
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
}
export const contrastRatio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
/** "rgb(250, 245, 235)" / "#faf5eb" → [r, g, b]. */
export function parseColor(s) {
  const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(String(s));
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  const h = /^#?([\da-f]{6})$/i.exec(String(s).trim());
  if (h) return [0, 2, 4].map((i) => parseInt(h[1].slice(i, i + 2), 16));
  return [0, 0, 0];
}
/** The grey level of an sRGB colour, the way ffmpeg's gray format computes it (BT.601 luma). */
export const lumaOf = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;

/**
 * The scrim's alpha down the frame: base everywhere, peak behind each text box (its vertical span),
 * feathering linearly to base over feather px. Returns CSS-ready stops [{ y, a }] sorted by y,
 * from 0 to H, which the page draws as one linear-gradient and alphaAt() reads back.
 */
export function scrimStops(boxes, H, { base, peak, feather }) {
  const spans = boxes.map(([, y, , h]) => [Math.max(0, y), Math.min(H, y + h)]).filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
  const merged = [];
  for (const s of spans) { const l = merged.at(-1); if (l && s[0] <= l[1] + 2 * feather) l[1] = Math.max(l[1], s[1]); else merged.push([...s]); }
  const stops = [{ y: 0, a: base }];
  for (const [a, b] of merged) {
    stops.push({ y: Math.max(0, a - feather), a: base }, { y: a, a: peak }, { y: b, a: peak }, { y: Math.min(H, b + feather), a: base });
  }
  stops.push({ y: H, a: base });
  // feathers clipped at the edges: the edge stop takes the peak
  return stops.sort((p, q) => p.y - q.y || q.a - p.a).filter((s, i, arr) => i === 0 || s.y !== arr[i - 1].y || s.a !== arr[i - 1].a)
    .map((s) => ({ y: round(s.y, 1), a: round(s.a, 3) }));
}
/** The scrim alpha at height y. */
export function alphaAt(stops, y) {
  if (y <= stops[0].y) return stops[0].a;
  for (let i = 1; i < stops.length; i++) {
    const p = stops[i - 1], q = stops[i];
    if (y <= q.y) return q.y === p.y ? Math.max(p.a, q.a) : p.a + ((y - p.y) / (q.y - p.y)) * (q.a - p.a);
  }
  return stops.at(-1).a;
}

/**
 * The worst contrast of text against footage under a scrim. samples = [{ t, regions: [{ name, px:
 * [{ y, v }] }] }] where v is a grey level (0–255) of the footage at canvas height y, inside a
 * text box. fg/scrim = sRGB [r, g, b]. Each region's background is the pct-th worst pixel after the
 * scrim is laid over it. Returns { ratio, at: { t, name } } (the minimum over samples and regions).
 */
export function worstContrast(samples, { fg, scrim, stops, pct = FOOTAGE_RULES.footage_contrast_pct }) {
  const L = relLum(fg), s = lumaOf(scrim);
  const light = L > relLum(scrim);
  let worst = { ratio: Infinity, at: null };
  for (const smp of samples) for (const r of smp.regions) {
    if (!r.px.length) continue;
    const lums = r.px.map(({ y, v }) => { const a = alphaAt(stops, y); return relLum(v * (1 - a) + s * a); }).sort((a, b) => a - b);
    const idx = Math.round((lums.length - 1) * (light ? pct : 1 - pct));
    const ratio = contrastRatio(L, lums[idx]);
    if (ratio < worst.ratio) worst = { ratio: round(ratio, 2), at: { t: smp.t, name: r.name } };
  }
  return worst;
}

/**
 * The lightest scrim that gets every sample to the contrast target: the peak alpha behind the
 * text, searched between base and max. Returns { peak, ratio, ok, stops }; ok false means even
 * the maximum scrim isn't enough (the report says so and suggests another clip or "fit": "frame").
 */
export function solveScrim(samples, boxes, H, { fg, scrim, rules = FOOTAGE_RULES }) {
  const feather = rules.scrim_feather_frac * H;
  const at = (peak) => {
    const stops = scrimStops(boxes, H, { base: rules.scrim_base, peak, feather });
    return { stops, ...worstContrast(samples, { fg, scrim, stops, pct: rules.footage_contrast_pct }) };
  };
  const target = rules.footage_contrast_min;
  let r = at(rules.scrim_base);
  if (r.ratio >= target) return { peak: rules.scrim_base, ok: true, ...r };
  const top = at(rules.scrim_max);
  if (top.ratio < target) return { peak: rules.scrim_max, ok: false, ...top };
  let lo = rules.scrim_base, hi = rules.scrim_max;
  for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (at(mid).ratio >= target) hi = mid; else lo = mid; }
  const peak = Math.ceil(hi * 100) / 100;
  return { peak, ok: true, ...at(peak) };
}

/* ---------------- motion ---------------- */

/**
 * Where footage is moving, as scene-relative intervals [[a, b]], from the mean absolute
 * difference between consecutive frames (diffs[i] = frame i vs i-1, 0–1). A run of moving frames
 * is one interval; stills between them are holds the pacing check will see.
 */
export function motionIntervals(diffs, fps, threshold = FOOTAGE_RULES.footage_motion_diff) {
  const out = [];
  let start = null;
  for (let i = 1; i <= diffs.length; i++) {
    const moving = i < diffs.length && diffs[i] > threshold;
    if (moving && start == null) start = (i - 1) / fps;
    if (!moving && start != null) { out.push([round(start), round(i / fps)]); start = null; }
  }
  return out;
}

/** Mean absolute difference of two grey frames (Uint8Array, same size), 0–1. */
export function frameDiff(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / (a.length * 255);
}

/* ---------------- provenance ---------------- */

/**
 * A footage credit, as the report and credits.json carry it. Every clip that ships says where it
 * came from and under what licence; a credit missing either is a problem, not a footnote.
 */
export function credit({ scene, source, file, origin = null, by = null, license, commercial = null, attribution = null, terms = null, retrieved = null, note = null, range = null }) {
  return { scene, source, file, origin, by, license, commercial, attribution, terms, retrieved, note, range };
}

export function creditProblems(c) {
  const out = [];
  if (!FOOTAGE_SOURCES.includes(c.source)) out.push(`scene ${c.scene}: footage source "${c.source}" isn't one of ${FOOTAGE_SOURCES.join(', ')}`);
  if (!c.file) out.push(`scene ${c.scene}: footage has no file`);
  if (!c.license) out.push(`scene ${c.scene}: footage from ${c.source} has no licence recorded`);
  if (c.source === 'stock' && (!c.origin || c.commercial == null)) out.push(`scene ${c.scene}: stock footage needs its page (origin) and whether commercial use is allowed`);
  if (c.source === 'screen-recording' && !c.origin) out.push(`scene ${c.scene}: a screen recording needs the url it recorded`);
  if (c.commercial === false) out.push(`scene ${c.scene}: ${c.file}'s licence doesn't allow commercial use; it can't ship in an ad`);
  return out;
}

/** The credits as Markdown for REPORT.md. */
export function creditsMarkdown(credits) {
  if (!credits.length) return '';
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|');
  let md = '\n#### Footage\n\n| Scene | Source | File | From | Licence | Commercial | Attribution |\n|---|---|---|---|---|---|---|\n';
  for (const c of credits) {
    md += `| ${c.scene} | ${c.source} | \`${esc(c.file)}\`${c.range ? ` ${c.range}` : ''} | ${esc([c.origin, c.by].filter(Boolean).join(' · ') || '—')} | ${esc(c.license)} | ${c.commercial == null ? '?' : c.commercial ? 'yes' : 'no'} | ${esc(c.attribution ?? 'none')} |\n`;
  }
  const terms = [...new Set(credits.map((c) => c.terms).filter(Boolean))];
  if (terms.length) md += `\n${terms.map((t) => `- ${t}`).join('\n')}\n`;
  return md;
}

/** The scene a footage request falls back to: motion graphics with the same words. */
export function fallbackScene(sc) {
  const fb = sc.fallback ?? {};
  const firstSentence = (s) => (String(s ?? '').match(/^[^.!?]+[.!?]?/) ?? [''])[0].trim();
  const { footage, fallback, ...rest } = sc;
  if (sc.kind !== 'clip') return { ...rest, ...fb };
  const head = fb.head ?? sc.head ?? firstSentence(sc.say) ?? '';
  return { ...rest, kind: fb.kind ?? 'point', ...fb, head };
}
