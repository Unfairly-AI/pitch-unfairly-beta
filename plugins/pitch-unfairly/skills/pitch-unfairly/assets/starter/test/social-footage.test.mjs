// Footage in shorts: pure logic only (no network, no ffmpeg, no browser).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  FOOTAGE_RULES, alphaAt, clipTiming, contrastRatio, credit, creditProblems, creditsMarkdown, fallbackScene, footageProblems,
  footageSpec, frameBox, frameDiff, motionIntervals, parseColor, reframe, relLum, scrimStops, solveScrim, worstContrast,
} from '../bin/social/footage.mjs';
import { bestRendition, pickOrder, resolveFootage, AI_GAP } from '../bin/social/footage-sources.mjs';
import { boxPixels, contentArea, footageRulesFor, withFootage } from '../bin/social/footage-render.mjs';
import { shortsProblems } from '../bin/social/shorts.mjs';
import { loadRegistry } from '../bin/social/registry.mjs';

const { formats } = loadRegistry();

/* ---------- reframing ---------- */

test('reframe: a 16:9 source fills 9:16 with a centred crop of full height', () => {
  const r = reframe({ w: 1920, h: 1080 }, { w: 1080, h: 1920 });
  assert.equal(r.h, 1080);
  assert.equal(r.w, 606); // 1080 × 9/16 = 607.5 → even, never wider than the aspect
  assert.ok(Math.abs(r.x + r.w / 2 - 960) <= 2, 'centred');
  assert.equal(r.y, 0);
});

test('reframe: the focus point moves the crop, and the edges stop it', () => {
  const left = reframe({ w: 1920, h: 1080 }, { w: 1080, h: 1920 }, [0.2, 0.5]);
  assert.ok(Math.abs(left.x + left.w / 2 - 384) <= 2, 'centred on x = 0.2');
  const edge = reframe({ w: 1920, h: 1080 }, { w: 1080, h: 1920 }, [0, 0.5]);
  assert.equal(edge.x, 0);
  const far = reframe({ w: 1920, h: 1080 }, { w: 1080, h: 1920 }, [1, 0.5]);
  assert.equal(far.x + far.w, 1920 - (1920 - far.w) % 2);
});

test('reframe: a portrait source into 9:16 crops height; zoom punches in; numbers stay even', () => {
  const r = reframe({ w: 1080, h: 2340 }, { w: 1080, h: 1920 }, [0.5, 0.3]);
  assert.equal(r.w, 1080);
  assert.equal(r.h, 1920);
  assert.equal(r.y, 2 * Math.round((0.3 * 2340 - 960) / 2) < 0 ? 0 : 2 * Math.round((0.3 * 2340 - 960) / 2));
  const z = reframe({ w: 1920, h: 1080 }, { w: 1080, h: 1920 }, [0.5, 0.5], 2);
  assert.equal(z.h, 540);
  for (const v of Object.values(z)) assert.equal(v % 2, 0);
});

test('frameBox: a card at the source aspect, clamped between 4:5 and 16:9, centred in its area', () => {
  const area = { x: 100, y: 600, w: 800, h: 1000 };
  const wide = frameBox(area, 1920 / 1080);
  assert.equal(wide.w, 800);
  assert.equal(wide.h, 450);
  assert.equal(wide.y, 600 + (1000 - 450) / 2);
  const tall = frameBox(area, 9 / 19.5); // a phone recording becomes a 4:5 card, not a sliver
  assert.ok(Math.abs(tall.w / tall.h - 0.8) < 0.01);
  assert.ok(tall.h <= 1000);
});

/* ---------- time ---------- */

test('clipTiming: a clip as long as its scene plays frame for frame', () => {
  const t = clipTiming({ dur: 2, fps: 30, from: 1, srcDur: 10 });
  assert.equal(t.mode, 'play');
  assert.deepEqual(t.extract, { from: 1, len: 2 });
  assert.equal(t.indices.length, 60);
  assert.deepEqual(t.indices.slice(0, 4), [0, 1, 2, 3]);
  assert.equal(t.indices.at(-1), 59);
});

test('clipTiming: a short clip slows to fill its scene, never below the minimum rate, then holds', () => {
  const s = clipTiming({ dur: 3, fps: 30, from: 0, to: 2.4, srcDur: 10 });
  assert.equal(s.mode, 'slow');
  assert.equal(s.rate, 0.8);
  assert.equal(s.indices.length, 90);
  assert.equal(s.indices.at(-1), 71);
  assert.ok(s.indices.every((x, i) => i === 0 || x >= s.indices[i - 1]), 'never runs backwards');
  const h = clipTiming({ dur: 4, fps: 30, from: 0, to: 1, srcDur: 10 });
  assert.equal(h.rate, FOOTAGE_RULES.clip_min_rate);
  assert.match(h.note, /slowed to 0.6× and then held/);
  assert.equal(h.indices.at(-1), 29);
});

test('clipTiming: loop and hold; the range is clamped to the source; the actual frame count wins', () => {
  const l = clipTiming({ dur: 2, fps: 10, from: 0, to: 0.5, srcDur: 9, after: 'loop' });
  assert.deepEqual(l.indices, [0, 1, 2, 3, 4, 0, 1, 2, 3, 4, 0, 1, 2, 3, 4, 0, 1, 2, 3, 4]);
  const hd = clipTiming({ dur: 1, fps: 10, from: 0, to: 0.5, srcDur: 9, after: 'hold' });
  assert.deepEqual(hd.indices, [0, 1, 2, 3, 4, 4, 4, 4, 4, 4]);
  const past = clipTiming({ dur: 2, fps: 30, from: 9, srcDur: 10 });
  assert.equal(past.extract.len, 1);
  const n = clipTiming({ dur: 1, fps: 30, from: 0, srcDur: 10, n: 29 }); // ffmpeg made one frame fewer
  assert.equal(Math.max(...n.indices), 28);
});

/* ---------- legibility ---------- */

test('relative luminance and contrast follow WCAG', () => {
  assert.equal(relLum([255, 255, 255]), 1);
  assert.equal(relLum([0, 0, 0]), 0);
  assert.equal(Math.round(contrastRatio(1, 0) * 10) / 10, 21);
  assert.deepEqual(parseColor('rgb(250, 245, 235)'), [250, 245, 235]);
  assert.deepEqual(parseColor('#1a1612'), [26, 22, 18]);
});

test('scrim stops: base everywhere, peak behind the text, feathered; alphaAt reads them back', () => {
  const st = scrimStops([[0, 400, 900, 200]], 1920, { base: 0.1, peak: 0.6, feather: 100 });
  assert.equal(alphaAt(st, 0), 0.1);
  assert.equal(alphaAt(st, 500), 0.6);
  assert.equal(alphaAt(st, 350), 0.35);
  assert.equal(alphaAt(st, 1900), 0.1);
  // two boxes close together share one band
  const two = scrimStops([[0, 400, 900, 100], [0, 560, 900, 100]], 1920, { base: 0.1, peak: 0.6, feather: 100 });
  assert.equal(alphaAt(two, 530), 0.6);
});

const white = [255, 255, 255], night = [26, 22, 18];
const region = (v, y0 = 400, n = 100) => ({ name: 'head', px: Array.from({ length: n }, (_, i) => ({ y: y0 + i, v: typeof v === 'function' ? v(i) : v })) });

test('contrast over footage: white text on a bright frame fails without a scrim', () => {
  const stops = scrimStops([], 1920, { base: 0, peak: 0, feather: 10 });
  const w = worstContrast([{ t: 1, regions: [region(240)] }], { fg: white, scrim: night, stops });
  assert.ok(w.ratio < 1.2);
  const dark = worstContrast([{ t: 1, regions: [region(20)] }], { fg: white, scrim: night, stops });
  assert.ok(dark.ratio > 15);
});

test('contrast is judged on the worst sampled frame, at the percentile (a few hot pixels don\'t decide it)', () => {
  const stops = scrimStops([], 1920, { base: 0, peak: 0, feather: 10 });
  const specks = region((i) => (i < 3 ? 255 : 30)); // 3% of the box is a highlight
  const w = worstContrast([{ t: 0, regions: [specks] }], { fg: white, scrim: night, stops, pct: 0.95 });
  assert.ok(w.ratio > 10);
  const frames = [{ t: 0, regions: [region(30)] }, { t: 2, regions: [region(200)] }];
  assert.equal(worstContrast(frames, { fg: white, scrim: night, stops }).at.t, 2);
});

test('solveScrim: the lightest scrim that reaches the target, and a clear failure when none can', () => {
  const boxes = [[100, 400, 800, 100]];
  const bright = [{ t: 0, regions: [region(150)] }, { t: 1, regions: [region(200)] }];
  const r = solveScrim(bright, boxes, 1920, { fg: white, scrim: night });
  assert.ok(r.ok);
  assert.ok(r.ratio >= FOOTAGE_RULES.footage_contrast_min);
  assert.ok(r.peak > FOOTAGE_RULES.scrim_base && r.peak <= FOOTAGE_RULES.scrim_max);
  const lighter = solveScrim(bright, boxes, 1920, { fg: white, scrim: night, rules: { ...FOOTAGE_RULES, scrim_max: r.peak - 0.05 } });
  assert.equal(lighter.ok, false, 'less scrim than the solved one fails, so the solve is minimal');
  const dark = solveScrim([{ t: 0, regions: [region(10)] }], boxes, 1920, { fg: white, scrim: night });
  assert.equal(dark.peak, FOOTAGE_RULES.scrim_base);
  // dark text over a light scrim (a light brand's "night") is checked the other way round
  const inv = solveScrim([{ t: 0, regions: [region(60)] }], boxes, 1920, { fg: [20, 20, 20], scrim: [250, 250, 250] });
  assert.ok(inv.ok);
});

test('boxPixels maps a canvas box onto a downscaled grey frame (offset for framed clips)', () => {
  const g = { w: 4, h: 4, factor: 10, rect: { x: 100, y: 200 } };
  const frame = Uint8Array.from({ length: 16 }, (_, i) => i);
  const px = boxPixels(g, frame, [110, 210, 20, 10]);
  assert.deepEqual(px.map((p) => p.v), [5, 6]);
  assert.equal(px[0].y, 215);
});

/* ---------- motion ---------- */

test('motion: frame differences above the threshold become intervals; a still screen is a hold', () => {
  const t = FOOTAGE_RULES.footage_motion_diff;
  const diffs = [0, t * 3, t * 3, t * 3, 0, 0, 0, 0, t * 2, t * 2];
  assert.deepEqual(motionIntervals(diffs, 10), [[0, 0.4], [0.7, 1]]);
  assert.deepEqual(motionIntervals(new Array(30).fill(0), 30), []);
  assert.equal(frameDiff(Uint8Array.from([0, 255]), Uint8Array.from([255, 255])), 0.5);
});

/* ---------- specs, validation, fallback ---------- */

test('footageSpec: a file name is company footage; record/stock/ai name their source', () => {
  assert.equal(footageSpec({ footage: 'team.mp4' }).source, 'company-real');
  assert.equal(footageSpec({ footage: { record: { url: 'https://x.com' } } }).source, 'screen-recording');
  assert.equal(footageSpec({ footage: { stock: { q: 'office' } } }).source, 'stock');
  assert.equal(footageSpec({ footage: { ai: { prompt: 'x' } } }).source, 'ai-generated');
  assert.deepEqual(footageSpec({ footage: { file: 'a.mp4', focus: 'center' } }).focus, [0.5, 0.5]);
  assert.equal(footageSpec({}), null);
});

test('footage validation: clear sentences for each mistake', () => {
  const p = (sc) => footageProblems(sc, 'shorts[0].scenes[1]');
  assert.match(p({ kind: 'clip' })[0], /a clip scene plays footage/);
  assert.match(p({ kind: 'clip', footage: 'deck.pdf' })[0], /should be a video file/);
  assert.match(p({ kind: 'clip', footage: { file: 'a.mp4', stock: { q: 'x' } } })[0], /exactly one source/);
  assert.match(p({ kind: 'clip', footage: { record: { url: 'unfairly.ai' } } })[0], /needs a "url"/);
  assert.match(p({ kind: 'clip', footage: { record: { url: 'https://x.com', steps: [{ jump: 1 }] } } })[0], /steps\[0\]/);
  assert.match(p({ kind: 'clip', footage: { stock: {} } })[0], /needs "q"/);
  assert.match(p({ kind: 'clip', footage: { file: 'a.mp4', from: 3, to: 2 } })[0], /after "from"/);
  assert.match(p({ kind: 'clip', footage: { file: 'a.mp4', focus: [2, 0] } })[0], /fractions/);
  assert.match(p({ kind: 'clip', footage: { file: 'a.mp4', fit: 'stretch' } })[0], /"cover"/);
  assert.deepEqual(p({ kind: 'clip', footage: { file: 'a.mp4', from: 1, to: 4, focus: [0.3, 0.5], fit: 'frame', after: 'loop' } }), []);
  assert.deepEqual(p({ kind: 'point', head: 'x' }), []);
});

test('a short with a clip scene and footage behind its hook validates; footage rules can be overridden', () => {
  const short = {
    id: 'F1', formats: ['tiktok.feed.video'], hook: { text: 'Hook.' }, rules: { footage_contrast_min: 3 },
    scenes: [{ s: 2, kind: 'hook', footage: 'office.mp4' }, { s: 3, kind: 'clip', footage: { stock: { q: 'team' } } }, { s: 3, kind: 'cta', head: 'Go.' }],
  };
  assert.deepEqual(shortsProblems({ engine: 'social@1.2', shorts: [short] }, { formats }), []);
  assert.equal(footageRulesFor(short).footage_contrast_min, 3);
  assert.ok(shortsProblems({ shorts: [{ ...short, rules: { nope: 1 } }] }, { formats }).some((x) => /no such rule/.test(x)));
});

test('fallback: a clip becomes a point scene with its words; footage behind a scene is just dropped', () => {
  assert.deepEqual(fallbackScene({ s: 3, kind: 'clip', footage: 'x.mp4', head: 'Shown.' }), { s: 3, kind: 'point', head: 'Shown.' });
  assert.equal(fallbackScene({ s: 3, kind: 'clip', footage: 'x.mp4', say: 'It works. Really.' }).head, 'It works.');
  assert.deepEqual(fallbackScene({ s: 3, kind: 'clip', footage: 'x.mp4', fallback: { kind: 'moment', moment: 'metric' } }), { s: 3, kind: 'moment', moment: 'metric', head: '' });
  assert.deepEqual(fallbackScene({ s: 2, kind: 'hook', footage: 'x.mp4', head: 'H' }), { s: 2, kind: 'hook', head: 'H' });
});

test('resolveFootage never fails: no file, no key and AI all fall back with a note (no network)', async () => {
  const root = mkdtempSync(join(tmpdir(), 'footage-'));
  let fetched = 0;
  const r = await resolveFootage({
    id: 'S', scenes: [
      { s: 2, kind: 'hook', head: 'H', footage: 'missing.mp4' },
      { s: 3, kind: 'clip', head: 'Stock', footage: { stock: { q: 'office' } } },
      { s: 3, kind: 'clip', head: 'AI', footage: { ai: { prompt: 'x' } } },
      { s: 3, kind: 'cta', head: 'Go' },
    ],
  }, { root, env: {}, fetchImpl: () => { fetched++; throw new Error('no network in tests'); } });
  assert.equal(fetched, 0);
  assert.equal(r.footage.size, 0);
  assert.deepEqual(r.short.scenes.map((x) => x.kind), ['hook', 'point', 'point', 'cta']);
  assert.ok(r.short.scenes.every((x) => !x.footage));
  assert.match(r.notes[0], /scene 1 \(hook\).*no social\/footage\/missing.mp4/);
  assert.match(r.notes[1], /no PIXABAY_API_KEY/);
  assert.ok(r.notes[2].includes(AI_GAP));
});

/* ---------- provenance ---------- */

test('provenance: every clip carries its source and licence; stock its page and commercial terms', () => {
  const ok = credit({ scene: 2, source: 'stock', file: 'social/footage/stock/pixabay-1.mp4', origin: 'https://pixabay.com/videos/id-1/', by: 'someone on Pixabay', license: 'Pixabay Content License', commercial: true, attribution: 'not required' });
  assert.deepEqual(creditProblems(ok), []);
  assert.match(creditProblems({ ...ok, license: null })[0], /no licence/);
  assert.match(creditProblems({ ...ok, origin: null })[0], /its page/);
  assert.match(creditProblems({ ...ok, commercial: false }).at(-1), /can't ship in an ad/);
  assert.match(creditProblems(credit({ scene: 1, source: 'screen-recording', file: 'r.mp4', license: 'own' }))[0], /url it recorded/);
  assert.match(creditProblems(credit({ scene: 1, source: 'drone', file: 'r.mp4', license: 'own' }))[0], /isn't one of/);
  const md = creditsMarkdown([ok]);
  assert.match(md, /\| 2 \| stock \| `social\/footage\/stock\/pixabay-1.mp4` \|/);
  assert.match(md, /Pixabay Content License \| yes \| not required/);
  assert.equal(creditsMarkdown([]), '');
});

test('company footage reads its credit from social/footage/credits.json', async () => {
  const root = mkdtempSync(join(tmpdir(), 'footage-'));
  mkdirSync(join(root, 'social/footage'), { recursive: true });
  writeFileSync(join(root, 'social/footage/credits.json'), JSON.stringify({ 'film.mp4': { by: 'Our team', license: 'Owned by Acme', commercial: true } }));
  // no video file: it still falls back (a credit alone isn't footage)
  const r = await resolveFootage({ id: 'S', scenes: [{ s: 3, kind: 'clip', head: 'X', footage: 'film.mp4' }] }, { root });
  assert.equal(r.short.scenes[0].kind, 'point');
});

/* ---------- stock picking, render glue ---------- */

test('Pixabay: the wanted orientation is picked first; the largest rendition with a file wins', () => {
  const v = (w, h) => ({ large: { url: 'u', width: w, height: h } });
  const hits = [{ id: 1, videos: v(1920, 1080) }, { id: 2, videos: v(1080, 1920) }, { id: 3, videos: {} }];
  assert.deepEqual(pickOrder(hits, 'vertical').map((h) => h.id), [2, 1]);
  assert.deepEqual(pickOrder(hits).map((h) => h.id), [1, 2]);
  assert.equal(bestRendition({ large: { url: '', width: 0 }, medium: { url: 'm', width: 1280, height: 720 } }).url, 'm');
});

test('contentArea matches the shorts layout; withFootage attaches frames to their scenes only', () => {
  const g = { canvas: { w: 1080, h: 1920 }, safe: { x: 60, y: 120, w: 840, h: 1500 }, band: { x: 60, y: 1428, w: 840, h: 192 } };
  assert.deepEqual(contentArea(g, true), { x: 68, y: 210, w: 824, h: 1178 });
  const m = withFootage({ scenes: [{ i: 0 }, { i: 1 }] }, { mount: { 1: { base: 'footage/S/1' } } });
  assert.equal(m.scenes[0].footage, undefined);
  assert.equal(m.scenes[1].footage.base, 'footage/S/1');
  assert.equal(withFootage({ scenes: [] }, null).scenes.length, 0);
});
