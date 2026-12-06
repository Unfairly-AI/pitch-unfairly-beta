// Shorts: 15–45 second 9:16 videos made of timed scenes (hook, point, moment, proof, cta), with
// burned-in captions synced to an optional voiceover and an optional music bed.
// Everything here is pure: validation, the safe area, the timeline, caption chunks, SRT and the
// checks. The renderer (shorts-render.mjs) measures; this file decides. Numbers: shorts-rules.mjs.
//
// campaign.json:
//   "shorts": [{
//     "id": "S1",
//     "formats": ["tiktok.feed.video", "youtube.shorts.video", "instagram.reels"],
//     "hook": { "text": "…", "device": "text-slam" },          the words on screen at frame 0
//     "scenes": [
//       { "s": 2.5, "kind": "hook", "say": "…" },
//       { "s": 3, "kind": "point", "head": "…", "say": "…" },
//       { "s": 3.5, "kind": "moment", "moment": "metric", "head": "…", "say": "…" },
//       { "s": 3, "kind": "proof", "head": "84%", "sub": "…", "note": "Example data", "say": "…" },
//       { "s": 3, "kind": "cta", "head": "…", "say": "…" }
//     ],
//     "voice": { "provider": "elevenlabs|gemini-tts|none", "voice": "…", "model": "…", "speed": 1.1, "script": "…" },
//     "captions": "burned" | "none",
//     "music": "none" | "bed.mp3" | { "file": "bed.mp3" } | { "provider": "lyria", "mood": "…", "energy": "mid", "bpm": 110 }
//                                            a file in social/ you own, or generated (music.mjs)
//     "transition": "cut" | "push" | "whip", the default between scenes; a scene may set its own
//     "rules": { "max_hold_s": 4 }           overrides for shorts-rules.mjs
//   }]
// The voice says each scene's "say" (or one "script" for the whole short). Scenes stretch to fit
// what's said; captions come from the same words.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { rulesFor, SHORTS_RULES } from './shorts-rules.mjs';
import { safeRect, selectFormats } from './registry.mjs';
import { musicProblems } from './music.mjs';
import { FOOTAGE_RULES, footageProblems } from './footage.mjs';

export const SCENE_KINDS = ['hook', 'point', 'moment', 'proof', 'cta', 'clip'];
export const HOOK_DEVICES = ['text-slam', 'stat', 'plain'];
export const TRANSITIONS = ['cut', 'push', 'whip'];
export const PROVIDERS = ['elevenlabs', 'gemini-tts', 'none'];
/** Shorts came with this social engine minor. */
export const SHORTS_SINCE = [1, 2];
// The voice starts a beat after its scene does, so the cut lands before the word.
export const VOICE_LEAD_S = 0.12;

const words = (s) => String(s ?? '').trim().split(/\s+/).filter(Boolean);
const num = (x) => typeof x === 'number' && Number.isFinite(x);

/** The 9:16 video formats a short may name. */
export function shortFormats(formats) {
  return formats.filter((f) => (f.media ?? []).includes('video') && f.canvas && Math.abs(f.canvas.w / f.canvas.h - 9 / 16) < 0.01);
}

/** The formats a short's "formats" list selects (exact ids or patterns), and the names that select none. */
export function resolveShortFormats(short, formats) {
  const pool = shortFormats(formats);
  const out = new Map();
  const unknown = [];
  for (const p of short.formats ?? []) {
    const hit = selectFormats(pool, [p]);
    if (!hit.length) unknown.push(p);
    for (const f of hit) out.set(f.id, f);
  }
  return { formats: [...out.values()], unknown, pool };
}

/** The text a scene shows as its headline (the hook falls back to hook.text, the CTA to the campaign's cta). */
export function sceneHead(short, scene, campaign = {}) {
  if (scene.head) return scene.head;
  if (scene.kind === 'hook') return short.hook?.text ?? '';
  if (scene.kind === 'cta') return campaign.cta ?? '';
  return '';
}

/** Problems with campaign.shorts, as sentences. formats = the registry; root = the project (checks files). */
export function shortsProblems(c, { formats = [], root } = {}) {
  const out = [];
  if (c.shorts == null) return out;
  if (!Array.isArray(c.shorts)) return ['"shorts" should be a list: "shorts": [{ "id": "S1", "formats": [...], "scenes": [...] }]'];
  const pin = /^social@(\d+)(?:\.(\d+))?/.exec(String(c.engine ?? ''));
  if (c.shorts.length && pin && (Number(pin[1]) < SHORTS_SINCE[0] || (Number(pin[1]) === SHORTS_SINCE[0] && Number(pin[2] ?? 0) < SHORTS_SINCE[1]))) {
    out.push(`shorts need social engine ${SHORTS_SINCE.join('.')} or newer: pin "engine": "social@${SHORTS_SINCE.join('.')}"`);
  }
  const seen = new Set();
  for (const [i, s] of c.shorts.entries()) {
    const at = `shorts[${i}]${s?.id ? ` (${s.id})` : ''}`;
    if (!s || typeof s !== 'object') { out.push(`${at}: should be an object`); continue; }
    if (!s.id || !/^[\w-]+$/.test(String(s.id))) out.push(`${at}: needs an "id" of letters, digits, - or _ (it names the folder: artifacts/social/shorts/<id>/)`);
    else if (seen.has(s.id)) out.push(`${at}: another short already uses the id "${s.id}"`);
    seen.add(s.id);
    if (!Array.isArray(s.formats) || !s.formats.length) out.push(`${at}: list its "formats", e.g. ["tiktok.feed.video", "youtube.shorts.video", "instagram.reels"]`);
    else if (formats.length) {
      const { unknown, pool } = resolveShortFormats(s, formats);
      for (const u of unknown) out.push(`${at}: "${u}" isn't a 9:16 video format. Shorts render to: ${pool.map((f) => f.id).join(', ')}`);
    }
    if (s.hook != null) {
      if (typeof s.hook !== 'object') out.push(`${at}.hook: should be { "text": "…", "device": "text-slam" }`);
      else if (s.hook.device && !HOOK_DEVICES.includes(s.hook.device)) out.push(`${at}.hook.device: "${s.hook.device}" isn't one of ${HOOK_DEVICES.join(', ')}`);
      else if (s.hook.device === 'stat' && !s.hook.stat && !(s.scenes ?? []).find((x) => x?.kind === 'hook')?.stat) out.push(`${at}.hook: the "stat" device shows a number: add "stat": "3×" to the hook`);
    }
    const scenes = Array.isArray(s.scenes) ? s.scenes : [];
    if (!scenes.length) out.push(`${at}: needs "scenes", starting with a "hook" and ending with a "cta"`);
    for (const [j, sc] of scenes.entries()) {
      const where = `${at}.scenes[${j}]`;
      if (!SCENE_KINDS.includes(sc?.kind)) { out.push(`${where}: "kind" should be one of ${SCENE_KINDS.join(', ')}${sc?.kind ? `, not "${sc.kind}"` : ''}`); continue; }
      if (!num(sc.s) || sc.s <= 0) out.push(`${where}: "s" should be its length in seconds, e.g. 3`);
      else if (sc.s > 12) out.push(`${where}: ${sc.s}s is one scene; split it (a short changes picture every few seconds)`);
      if (sc.transition && !TRANSITIONS.includes(sc.transition)) out.push(`${where}.transition: "${sc.transition}" isn't one of ${TRANSITIONS.join(', ')}`);
      if (['point', 'proof'].includes(sc.kind) && !sc.head) out.push(`${where}: a ${sc.kind} scene needs a "head"`);
      if (sc.kind === 'hook' && !sc.head && !s.hook?.text) out.push(`${where}: the hook needs words on screen: a "head" here or "hook": { "text": "…" }`);
      if (sc.kind === 'moment') {
        if (!sc.moment) out.push(`${where}: a moment scene names its moment: "moment": "metric" (social/moments/metric.js)`);
        else if (root && !existsSync(join(root, 'social/moments', `${sc.moment}.js`))) out.push(`${where}: no social/moments/${sc.moment}.js`);
      }
      if (sc.say != null && typeof sc.say !== 'string') out.push(`${where}.say: should be the words the voice says in this scene`);
      out.push(...footageProblems(sc, where)); // clip scenes, and footage behind any scene (footage.mjs)
    }
    if (scenes.length && scenes[0]?.kind !== 'hook') out.push(`${at}: the first scene is the hook ("kind": "hook"); it's the only thing most viewers see`);
    if (scenes.length > 1 && scenes.at(-1)?.kind !== 'cta') out.push(`${at}: the last scene is the CTA ("kind": "cta")`);
    if (scenes.filter((x) => x?.kind === 'hook').length > 1) out.push(`${at}: one hook per short`);
    const sum = scenes.reduce((a, x) => a + (num(x?.s) ? x.s : 0), 0);
    if (s.length_s != null && (!num(s.length_s) || Math.abs(s.length_s - sum) > 0.5)) out.push(`${at}: "length_s" is ${s.length_s} but the scenes add up to ${round(sum)}s; drop length_s or make them agree`);
    const v = s.voice;
    if (v != null) {
      if (typeof v !== 'object') out.push(`${at}.voice: should be { "provider": "elevenlabs" | "gemini-tts" | "none" }`);
      else {
        if (v.provider && !PROVIDERS.includes(v.provider)) out.push(`${at}.voice.provider: "${v.provider}" isn't one of ${PROVIDERS.join(', ')}`);
        if (v.script && scenes.some((x) => x?.say)) out.push(`${at}.voice: give one "script" or a "say" on each scene, not both`);
        if (v.pronounce != null && (typeof v.pronounce !== 'object' || Array.isArray(v.pronounce) || Object.values(v.pronounce).some((x) => typeof x !== 'string'))) out.push(`${at}.voice.pronounce: written word to how it's said, e.g. { "unfairly.ai": "unfairly dot A I" }; captions keep the written word`);
        if (v.speed != null && (!num(v.speed) || v.speed < 0.8 || v.speed > 1.5)) out.push(`${at}.voice.speed: a number from 0.8 to 1.5 (1 is as spoken)`);
      }
    }
    if (s.captions != null && !['burned', 'none'].includes(s.captions)) out.push(`${at}.captions: "burned" or "none", not "${s.captions}"`);
    if (s.transition && !TRANSITIONS.includes(s.transition)) out.push(`${at}.transition: "${s.transition}" isn't one of ${TRANSITIONS.join(', ')}`);
    out.push(...musicProblems(s.music, at, { root, find: musicPath }));
    if (s.rules != null) {
      if (typeof s.rules !== 'object') out.push(`${at}.rules: should be an object of overrides, e.g. { "max_hold_s": 4 }`);
      else for (const [k, x] of Object.entries(s.rules)) {
        if (!(k in SHORTS_RULES) && !(k in FOOTAGE_RULES)) out.push(`${at}.rules.${k}: no such rule (rules: ${Object.keys(SHORTS_RULES).join(', ')})`);
        else if (!num(x)) out.push(`${at}.rules.${k}: should be a number`);
      }
    }
  }
  return out;
}

/** Where a short's music file is, or null. */
export function musicPath(root, music) {
  for (const p of [join(root, 'social', music), join(root, 'social/assets', music)]) if (existsSync(p)) return p;
  return null;
}

/** Every piece of text a short shows or says, for the campaign's avoid list. */
export function shortsCopy(c) {
  const out = [];
  for (const [i, s] of (Array.isArray(c.shorts) ? c.shorts : []).entries()) {
    if (s?.hook?.text) out.push({ where: `shorts[${i}].hook.text`, value: s.hook.text });
    if (s?.voice?.script) out.push({ where: `shorts[${i}].voice.script`, value: s.voice.script });
    for (const [j, sc] of (s?.scenes ?? []).entries()) for (const f of ['head', 'sub', 'say', 'note']) if (typeof sc?.[f] === 'string') out.push({ where: `shorts[${i}].scenes[${j}].${f}`, value: sc[f] });
  }
  return out;
}

/* ---------------- the safe area ---------------- */

/** A format's safe rect for a short, in canvas px: the registry's zone, plus the action rail on the right. */
export function shortSafeRect(spec, rules = SHORTS_RULES) {
  const r = safeRect(spec);
  const W = spec.canvas.w;
  const rail = Math.round(W * rules.ui_right_min_frac);
  const right = Math.max(W - (r.x + r.w), rail);
  return { x: r.x, y: r.y, w: W - r.x - right, h: r.h };
}

/** The area every format of a group keeps clear, as fractions {l, t, r, b} of the canvas (the tightest of each side). */
export function sharedSafeFrac(specs, rules = SHORTS_RULES) {
  const f = { l: 0, t: 0, r: 0, b: 0 };
  for (const s of specs) {
    const { w: W, h: H } = s.canvas;
    const r = shortSafeRect(s, rules);
    f.l = Math.max(f.l, r.x / W); f.t = Math.max(f.t, r.y / H);
    f.r = Math.max(f.r, (W - r.x - r.w) / W); f.b = Math.max(f.b, (H - r.y - r.h) / H);
  }
  return f;
}

/** Fractions to a px rect on a canvas (rounded inwards). */
export function fracRect(f, { w: W, h: H }) {
  const x = Math.ceil(f.l * W), y = Math.ceil(f.t * H);
  return { x, y, w: Math.floor(W - f.r * W) - x, h: Math.floor(H - f.b * H) - y };
}

/** The band captions sit in: the bottom of the safe area. */
export function captionBand(safe, canvas, rules = SHORTS_RULES) {
  const h = Math.round(canvas.h * rules.caption_band_frac);
  return { x: safe.x, y: safe.y + safe.h - h, w: safe.w, h };
}

/** Formats grouped by canvas: one render per canvas, laid out inside the area all of them keep clear. */
export function renderGroups(specs, rules = SHORTS_RULES) {
  const by = new Map();
  for (const s of specs) {
    const k = `${s.canvas.w}x${s.canvas.h}`;
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(s);
  }
  const frac = sharedSafeFrac(specs, rules);
  return [...by.entries()].map(([key, group]) => {
    const canvas = group[0].canvas;
    const safe = fracRect(frac, canvas);
    return { key, canvas, specs: group, safe, band: captionBand(safe, canvas, rules) };
  });
}

/* ---------------- words, timing, captions ---------------- */

/** Words timed by their share of the characters, over [start, start + dur]. Sentence ends get a pause's worth of weight. */
export function timeWordsByChars(text, dur, start = 0) {
  const ws = words(text);
  const weight = (w) => [...w].length + 1 + (/[.!?]["')\]]*$/.test(w) ? 4 : /[,;:—–]["')\]]*$/.test(w) ? 2 : 0);
  const total = ws.reduce((a, w) => a + weight(w), 0) || 1;
  let acc = 0;
  return ws.map((w) => {
    const a = start + (acc / total) * dur;
    acc += weight(w);
    const pause = weight(w) - [...w].length - 1;
    const b = start + ((acc - pause) / total) * dur;
    return { w, start: round(a, 3), end: round(b, 3) };
  });
}

/** How long a text takes to read (or say) at the rules' reading speed. */
export const readSeconds = (text, rules = SHORTS_RULES) => words(text).length / rules.read_wps;

/** ElevenLabs' character alignment to word timings. */
export function wordsFromAlignment(al) {
  const chars = al?.characters ?? [], s = al?.character_start_times_seconds ?? [], e = al?.character_end_times_seconds ?? [];
  const out = [];
  let cur = null;
  for (let i = 0; i < chars.length; i++) {
    if (/\s/.test(chars[i])) { if (cur) out.push(cur); cur = null; continue; }
    if (!cur) cur = { w: '', start: s[i], end: e[i] };
    cur.w += chars[i]; cur.end = e[i];
  }
  if (cur) out.push(cur);
  return out.map((x) => ({ ...x, start: round(x.start, 3), end: round(x.end, 3) }));
}

const SENTENCE_END = /[.!?]["')\]]*$/;
const CLAUSE_END = /[.!?,;:—–]["')\]]*$/;

/** Split words into n parts of about equal characters (each part non-empty). */
export function splitEven(ws, n) {
  const len = ws.map((x) => [...x.w].length + 1);
  const total = len.reduce((a, b) => a + b, 0);
  const cuts = [];
  let acc = 0, j = 1;
  for (let i = 0; i < ws.length - 1 && j < n; i++) {
    acc += len[i];
    const left = ws.length - 1 - i; // words still after this cut
    const next = acc + len[i + 1];
    // cut here when it lands closer to the j-th mark than the next word would, or when we must
    if (Math.abs(acc - (j * total) / n) <= Math.abs(next - (j * total) / n) || left <= n - j) { cuts.push(i + 1); j++; }
  }
  const out = [];
  let from = 0;
  for (const c of [...cuts, ws.length]) { out.push(ws.slice(from, c)); from = c; }
  return out.filter((p) => p.length);
}

/**
 * Words to caption chunks of 2–5 words. Phrases break at sentence and clause ends and at pauses
 * in the voice; a phrase too long for one caption splits into the fewest even parts that fit,
 * so a line never strands its last word. Returns [{ text, words, start, end }].
 */
export function chunkCaptions(ws, rules = SHORTS_RULES) {
  const chars = (arr) => arr.map((x) => x.w).join(' ').length;
  const fits = (arr) => arr.length <= rules.caption_max_words && chars(arr) <= rules.caption_max_chars;
  const phrases = [];
  let cur = [];
  for (const w of ws) {
    if (cur.length && w.start - cur.at(-1).end > rules.caption_gap_s) { phrases.push(cur); cur = []; }
    cur.push(w);
    if (CLAUSE_END.test(w.w)) { phrases.push(cur); cur = []; }
  }
  if (cur.length) phrases.push(cur);
  const chunks = [];
  for (const p of phrases) {
    if (fits(p)) { chunks.push(p); continue; }
    let parts = null;
    for (let n = 2; n <= p.length && !parts; n++) { const t = splitEven(p, n); if (t.every(fits)) parts = t; }
    chunks.push(...(parts ?? p.map((w) => [w])));
  }
  // A chunk under the minimum joins a neighbour when the pair still fits (never across a sentence end).
  for (let i = 0; i < chunks.length; i++) {
    if (chunks[i].length >= rules.caption_min_words || chunks.length < 2) continue;
    const prev = chunks[i - 1], next = chunks[i + 1];
    const endsSentence = (c) => SENTENCE_END.test(c.at(-1).w);
    if (next && !endsSentence(chunks[i]) && fits([...chunks[i], ...next])) { next.unshift(...chunks[i]); chunks.splice(i--, 1); }
    else if (prev && !endsSentence(prev) && fits([...prev, ...chunks[i]])) { prev.push(...chunks[i]); chunks.splice(i--, 1); }
  }
  return chunks.map((c) => ({ text: c.map((x) => x.w).join(' '), words: c, start: c[0].start, end: c.at(-1).end }));
}

/** Caption display times: each stays up at least caption_min_s, bridges short pauses, and never overlaps the next. */
export function settleCaptions(chunks, total, rules = SHORTS_RULES) {
  const out = chunks.map((c) => ({ ...c }));
  for (let i = 0; i < out.length; i++) {
    const c = out[i], next = out[i + 1];
    let end = Math.max(c.end, c.start + rules.caption_min_s);
    if (next && next.start - end < rules.caption_gap_s) end = next.start;
    if (next) end = Math.min(end, next.start);
    c.end = round(Math.min(end, total), 3);
  }
  return out;
}

const pad = (n, w = 2) => String(n).padStart(w, '0');
export function srtTime(t) {
  const ms = Math.max(0, Math.round(t * 1000));
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
}
/** Captions as SubRip. */
export function toSrt(captions) {
  return captions.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`).join('\n');
}

/* ---------------- the timeline ---------------- */

/**
 * What the voice says, as clips: one per scene that has a "say", or one for the whole "script".
 * Each clip: { scene (index, or null for the script), text }.
 */
export function voiceClips(short) {
  if (short.voice?.script) return [{ scene: null, text: short.voice.script }];
  return (short.scenes ?? []).map((sc, i) => (sc.say ? { scene: i, text: sc.say } : null)).filter(Boolean);
}

/**
 * The short's timeline. clips = voiceClips with what the voice made of each:
 *   { scene, text, dur, words: [{ w, start, end }] (relative to the clip), audio? }
 * A clip without words is timed by its characters over its duration. Scenes stretch so their
 * voice fits; a whole-short script stretches every scene in proportion.
 * Returns { total, scenes: [{ i, kind, start, end, transition }], clips: [{ ..., at }], words, captions }.
 */
export function planTimeline(short, clips = [], rules = rulesFor(short)) {
  const scenes = (short.scenes ?? []).map((sc, i) => ({ i, kind: sc.kind, s: sc.s, transition: i === 0 ? 'cut' : sc.transition ?? short.transition ?? 'cut' }));
  const timed = clips.map((c) => ({ ...c, words: c.words?.length ? c.words : timeWordsByChars(c.text, c.dur) }));
  const perScene = timed.filter((c) => c.scene != null);
  // Each voice starts VOICE_LEAD_S into its scene, so a scene that lasts its voice plus a gap
  // keeps voices from overlapping; the last scene also holds a tail after its voice.
  for (const c of perScene) {
    const sc = scenes[c.scene];
    if (sc) sc.s = Math.max(sc.s, c.scene === scenes.length - 1 ? VOICE_LEAD_S + c.dur + rules.voice_tail_s : c.dur + rules.voice_gap_s);
  }
  const whole = timed.find((c) => c.scene == null);
  if (whole) {
    const sum = scenes.reduce((a, x) => a + x.s, 0);
    const need = VOICE_LEAD_S + whole.dur + rules.voice_tail_s;
    if (need > sum && sum > 0) for (const x of scenes) x.s *= need / sum;
  }
  let t = 0;
  for (const x of scenes) { x.start = round(t, 3); t += x.s; x.end = round(t, 3); }
  const total = round(t, 3);
  const placed = timed.map((c) => ({ ...c, at: round((c.scene == null ? 0 : scenes[c.scene]?.start ?? 0) + VOICE_LEAD_S, 3) }));
  const allWords = [];
  let chunks = [];
  for (const c of placed) {
    const ws = c.words.map((w) => ({ w: w.w, start: round(w.start + c.at, 3), end: round(w.end + c.at, 3) }));
    allWords.push(...ws);
    chunks = chunks.concat(chunkCaptions(ws, rules)); // a caption never spans two clips (two scenes)
  }
  const captions = short.captions === 'none' ? [] : settleCaptions(chunks, total, rules);
  for (const x of scenes) delete x.s;
  return { total, scenes, clips: placed, words: allWords, captions };
}

/* ---------------- checks ---------------- */

/** The longest stretch with no visual change: cuts are changes, motion intervals [a, b] are changes throughout. */
export function longestHold(scenes, motion, total) {
  const marks = [[0, 0], ...scenes.map((s) => [s.start, s.start]), ...motion.map(([a, b]) => [Math.max(0, a), Math.min(total, b)]), [total, total]]
    .filter(([a, b]) => b >= a).sort((p, q) => p[0] - q[0]);
  let reach = 0, best = { s: 0, from: 0, to: 0 };
  for (const [a, b] of marks) {
    if (a - reach > best.s) best = { s: round(a - reach, 3), from: round(reach, 3), to: round(a, 3) };
    reach = Math.max(reach, b);
  }
  return best;
}

const inside = ([x, y, w, h], r, tol = 1) => x >= r.x - tol && y >= r.y - tol && x + w <= r.x + r.w + tol && y + h <= r.y + r.h + tol;

/** The checks that need only the plan (social:check runs these before anything renders). */
export function planChecks({ plan, specs, rules, duration }) {
  const out = [];
  const ok = (cond, m, warn = false) => out.push(cond ? { ok: true, m } : warn ? { ok: true, warn: true, m } : { ok: false, m });
  const len = duration ?? plan.total;
  const hook = plan.scenes[0];
  if (hook) ok(hook.end - hook.start <= rules.hook_max_s + 0.01, `hook: ${round(hook.end - hook.start, 2)}s before the first cut (at most ${rules.hook_max_s}s)`);
  ok(len >= rules.length_min_s - 0.05 && len <= rules.length_max_s + 0.05, `length: ${len.toFixed(1)}s, playbook band ${rules.length_min_s}–${rules.length_max_s}s`);
  for (const s of specs) {
    const v = s.video ?? {};
    if (v.min_s != null && len < v.min_s - 0.05) ok(false, `length: ${len.toFixed(1)}s is under ${s.id}'s ${v.min_s}s minimum`);
    if (v.max_s != null && len > v.max_s + 0.05) ok(false, `length: ${len.toFixed(1)}s is over ${s.id}'s ${v.max_s}s maximum`);
  }
  const cuts = plan.scenes.length - 1;
  if (rules.min_cuts_per_10s && len > 0) {
    const per10 = (cuts / len) * 10;
    ok(per10 >= rules.min_cuts_per_10s - 0.01, `pacing: ${per10.toFixed(1)} cuts per 10s (the top third of Shorts cut ${rules.min_cuts_per_10s}+; motion inside a scene also counts)`, true);
  }
  const last = plan.scenes.at(-1);
  if (!last || last.kind !== 'cta') ok(false, 'cta: the last scene isn\'t the CTA');
  else {
    ok(last.start <= plan.total - rules.cta_last_s + 0.01, `cta: up from ${last.start.toFixed(1)}s to the end at ${plan.total.toFixed(1)}s (the whole of the last ${rules.cta_last_s}s)`);
  }
  const caps = plan.captions ?? [];
  if (caps.length) {
    const long = caps.filter((c) => c.words.length > rules.caption_max_words || c.text.length > rules.caption_max_chars);
    ok(!long.length, long.length ? `captions: ${long.length} over ${rules.caption_max_words} words or ${rules.caption_max_chars} characters ("${long[0].text}")` : `captions: ${caps.length} chunks of ${rules.caption_min_words}–${rules.caption_max_words} words`);
    const lone = caps.filter((c) => c.words.length < rules.caption_min_words);
    if (lone.length) ok(false, `captions: ${lone.length} single-word chunk(s) ("${lone[0].text}")`, true);
    const early = caps.filter((c, i) => i && c.start < caps[i - 1].end - 0.001);
    ok(!early.length, early.length ? `captions: "${early[0].text}" overlaps the one before` : 'captions: in sync with the voice, one at a time');
  } else if (plan.words?.length) ok(false, 'captions: the short has words but no captions; burn them in (most people watch with the sound off)', true);
  return out;
}

/**
 * The checks for one rendered short: the plan's, plus what the renderer measured:
 *   { hookVisibleAt, brandAt, captionBoxes: [{ t, text, box: [x, y, w, h] }], motion: [[a, b]], canvas, duration? }
 * specs = the formats this render is delivered as. Returns [{ ok, m, warn? }].
 */
export function shortChecks({ plan, measured, specs, rules }) {
  const out = planChecks({ plan, specs, rules, duration: measured.duration });
  const ok = (cond, m) => out.push(cond ? { ok: true, m } : { ok: false, m });
  const hv = measured.hookVisibleAt;
  ok(hv != null && hv <= rules.hook_visible_by_s, hv == null ? 'hook: its text never became legible' : `hook: text legible at ${hv.toFixed(2)}s (by ${rules.hook_visible_by_s}s)`);
  const hold = longestHold(plan.scenes, measured.motion ?? [], plan.total);
  ok(hold.s <= rules.max_hold_s + 0.01, `pacing: longest hold ${hold.s.toFixed(1)}s${hold.s > rules.max_hold_s ? ` (${hold.from.toFixed(1)}–${hold.to.toFixed(1)}s)` : ''}, at most ${rules.max_hold_s}s`);
  const ba = measured.brandAt;
  ok(ba != null && ba <= rules.brand_by_s, ba == null ? 'brand: the mark never shows' : `brand: on screen at ${ba.toFixed(1)}s (by ${rules.brand_by_s}s)`);
  if (ba != null && rules.brand_not_before_s && ba < rules.brand_not_before_s) out.push({ ok: true, warn: true, m: `brand: on screen at ${ba.toFixed(1)}s; ads with the logo in frame one score lowest, so let the hook land first` });
  const caps = plan.captions ?? [];
  if (caps.length) {
    const boxes = measured.captionBoxes ?? [];
    if (boxes.length < caps.length) ok(false, `captions: ${caps.length - boxes.length} of ${caps.length} were never measured on screen`);
    const W = measured.canvas.w, H = measured.canvas.h;
    const outVideo = boxes.filter((b) => !inside(b.box, { x: 0, y: 0, w: W, h: H }, 0));
    ok(!outVideo.length, outVideo.length ? `captions: "${outVideo[0].text}" runs off the video` : 'captions: inside the video');
    for (const s of specs) {
      const r = shortSafeRect(s, rules);
      const bad = boxes.filter((b) => !inside(b.box, r));
      ok(!bad.length, bad.length ? `captions: "${bad[0].text}" leaves ${s.id}'s safe area (box ${bad[0].box.map(Math.round)}, safe ${[r.x, r.y, r.w, r.h].map(Math.round)})` : `captions: inside ${s.id}'s safe area`);
    }
  }
  return out;
}

export function round(x, d = 2) { const m = 10 ** d; return Math.round(x * m) / m; }
