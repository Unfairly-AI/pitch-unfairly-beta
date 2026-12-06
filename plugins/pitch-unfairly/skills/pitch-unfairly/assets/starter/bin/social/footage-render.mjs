// The shorts renderer's footage step, per render group (one canvas): decode each scene's clip to
// frames where it shows, measure its motion, mount it, then solve the scrim so the text over it
// passes the contrast check on every sampled frame, and say so in the checks.
// Called from shorts-render.mjs; decisions are footage.mjs's, decoding is footage-sources.mjs's.
import { join } from 'node:path';
import { FOOTAGE_RULES, clipTiming, contrastRatio, frameBox, frameDiff, motionIntervals, parseColor, reframe, relLum, round, scrimStops, solveScrim } from './footage.mjs';
import { extractFrames, greyFrames } from './footage-sources.mjs';

/** The footage rules for a short: the defaults with its own "rules" on top. */
export function footageRulesFor(short = {}) {
  const out = { ...FOOTAGE_RULES };
  for (const k of Object.keys(FOOTAGE_RULES)) if (short.rules?.[k] != null) out[k] = short.rules[k];
  return out;
}

/** The content area shorts.js lays text in (under the brand chip, above the caption band). */
export function contentArea(g, hasCaptions) {
  const u = g.canvas.w / 1080, S = g.safe, B = g.band;
  const pad = Math.round(8 * u), top = S.y + Math.round(54 * u) + Math.round(36 * u);
  const bottom = (hasCaptions ? B.y : S.y + S.h) - Math.round(40 * u);
  return { x: S.x + pad, y: top, w: S.w - 2 * pad, h: bottom - top };
}

/** Decode every footage scene for this group. Returns { mount: { [i]: F }, grey: { [i]: … }, notes }. */
export function prepareFootage({ footage, plan, group, fps, pageDir, shortId, rules }) {
  const W = group.canvas.w, H = group.canvas.h;
  const C = contentArea(group, plan.captions.length > 0);
  const mount = {}, grey = {}, notes = [];
  for (const [i, f] of footage) {
    const sc = plan.scenes.find((x) => x.i === i);
    if (!sc) continue;
    const dur = sc.end - sc.start;
    // a framed clip is picture, not text: like a moment it may pass the safe sides and run behind
    // the captions (they sit on their own pill); the words sit above it inside the safe area
    const top = Math.round(C.y + C.h * 0.3);
    const rect = f.spec.fit === 'frame' ? frameBox({ x: Math.round(W * 0.06), y: top, w: Math.round(W * 0.88), h: Math.round(H * 0.92) - top }, f.src.w / f.src.h) : { x: 0, y: 0, w: W, h: H };
    const crop = reframe(f.src, rect, f.spec.focus, f.spec.zoom);
    const base = { dur, fps, from: f.spec.from, to: f.spec.to, srcDur: f.src.dur, after: f.spec.after, minRate: rules.clip_min_rate };
    const planned = clipTiming(base);
    const dir = join(pageDir, 'footage', shortId, group.key, String(i));
    const n = extractFrames({ file: f.file, from: planned.extract.from, len: planned.extract.len, crop, size: rect, fps, dir });
    if (!n) throw new Error(`footage: scene ${i + 1} decoded no frames from ${f.credit.file}`);
    const t = clipTiming({ ...base, n });
    if (t.note) notes.push(`footage: scene ${i + 1}: ${t.note}`);
    const g = greyFrames(dir, n, rect);
    const diffs = t.indices.map((idx, j) => (j ? frameDiff(g.frames[Math.min(idx, g.frames.length - 1)], g.frames[Math.min(t.indices[j - 1], g.frames.length - 1)]) : 0));
    const motion = motionIntervals(diffs, fps, rules.footage_motion_diff);
    mount[i] = {
      base: `footage/${shortId}/${group.key}/${i}`, n, fit: f.spec.fit, box: rect, fps, indices: t.indices, motion,
      stops: scrimStops([], H, { base: rules.scrim_base, peak: rules.scrim_base, feather: rules.scrim_feather_frac * H }),
    };
    grey[i] = { ...g, rect, indices: t.indices, crop, timing: t, source: f.credit };
  }
  return { mount, grey, notes };
}

/** The plan shorts.js mounts, with each footage scene's frames attached. */
export function withFootage(mountPlan, prep) {
  if (!prep) return mountPlan;
  return { ...mountPlan, scenes: mountPlan.scenes.map((x) => (prep.mount[x.i] ? { ...x, footage: prep.mount[x.i] } : x)) };
}

/** The pixels of a grey frame inside a canvas box (grey covers rect, 1/factor scale): [{ y, v }]. */
export function boxPixels(g, frame, box) {
  const px = [];
  const [bx, by, bw, bh] = box;
  const x0 = Math.max(0, Math.floor((bx - g.rect.x) / g.factor)), x1 = Math.min(g.w, Math.ceil((bx + bw - g.rect.x) / g.factor));
  const y0 = Math.max(0, Math.floor((by - g.rect.y) / g.factor)), y1 = Math.min(g.h, Math.ceil((by + bh - g.rect.y) / g.factor));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px.push({ y: g.rect.y + (y + 0.5) * g.factor, v: frame[y * g.w + x] });
  return px;
}

/**
 * Solve each full-bleed footage scene's scrim from the text the page measured, update its stops,
 * and return { checks, remount }. Text over a framed clip sits on the brand, so it needs no scrim.
 */
export function solveScrims({ prep, mounted, plan, group, rules }) {
  const checks = [];
  let remount = false;
  const H = group.canvas.h;
  const night = parseColor(mounted.night || '#111');
  for (const [key, F] of Object.entries(prep.mount)) {
    const i = Number(key), sc = plan.scenes.find((x) => x.i === i), g = prep.grey[i];
    const label = `scene ${i + 1} (${sc.kind})`;
    const motion = F.motion.reduce((a, [x, y]) => a + (y - x), 0);
    const dur = sc.end - sc.start;
    checks.push({ ok: true, m: `footage: ${label} plays ${g.source.file} (${g.source.source}), ${g.timing.mode}${g.timing.rate !== 1 ? ` at ${g.timing.rate}×` : ''}, moving ${Math.round((100 * motion) / Math.max(dur, 0.01))}% of the scene` });
    const text = mounted.footageText?.[i];
    if (F.fit === 'frame' || !text?.boxes.length) continue;
    // the text colour that's hardest to read against the night scrim stands for all of them
    const fg = text.colors.map(parseColor).sort((a, b) => contrastRatio(relLum(a), relLum(night)) - contrastRatio(relLum(b), relLum(night)))[0];
    const K = Math.min(rules.footage_contrast_samples, F.indices.length);
    const samples = [];
    for (let k = 0; k < K; k++) {
      const j = K === 1 ? 0 : Math.round((k * (F.indices.length - 1)) / (K - 1));
      const frame = g.frames[Math.min(F.indices[j], g.frames.length - 1)];
      samples.push({ t: round(sc.start + j / F.fps, 2), regions: text.boxes.map((b, n) => ({ name: `text ${n + 1}`, px: boxPixels(g, frame, b) })) });
    }
    const r = solveScrim(samples, text.boxes, H, { fg, scrim: night, rules });
    F.stops = r.stops;
    remount = true;
    checks.push(r.ok
      ? { ok: true, m: `footage: ${label} text ${r.ratio}:1 at worst over ${K} frames (at least ${rules.footage_contrast_min}:1), scrim ${Math.round(r.peak * 100)}% behind the words` }
      : { ok: false, m: `footage: ${label} text only ${r.ratio}:1 at ${r.at?.t}s even under a ${Math.round(r.peak * 100)}% scrim (needs ${rules.footage_contrast_min}:1): pick a darker stretch, "fit": "frame", or fewer words` });
  }
  return { checks, remount };
}
