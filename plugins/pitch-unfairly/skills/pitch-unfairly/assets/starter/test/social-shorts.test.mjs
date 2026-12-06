import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campaignProblems } from '../bin/social/campaign.mjs';
import { loadRegistry } from '../bin/social/registry.mjs';
import { AD_RULES, SHORTS_RULES, rulesFor, rulesForSpecs } from '../bin/social/shorts-rules.mjs';
import {
  captionBand, chunkCaptions, longestHold, planChecks, planTimeline, readSeconds, renderGroups, resolveShortFormats,
  settleCaptions, shortChecks, shortSafeRect, shortsProblems, splitEven, srtTime, timeWordsByChars, toSrt, voiceClips, wordsFromAlignment,
} from '../bin/social/shorts.mjs';
import { mixFilter, parseLoudnorm } from '../bin/social/shorts-audio.mjs';
import { speak, spoken, tailCut } from '../bin/social/voice.mjs';

const example = JSON.parse(readFileSync(new URL('../social-kit/campaign.json', import.meta.url), 'utf8'));
const { formats } = loadRegistry();
const R = SHORTS_RULES;
const short = () => structuredClone(example.shorts[0]);
const silent = (s) => voiceClips(s).map((c) => ({ ...c, dur: readSeconds(c.text, rulesFor(s)) }));

test('the example campaign has a short, and it is clean', () => {
  assert.ok(example.shorts?.length, 'the kit ships an example short');
  assert.deepEqual(campaignProblems(example), []);
  assert.deepEqual(resolveShortFormats(example.shorts[0], formats).unknown, []);
});

/* ---------- validation ---------- */

const problems = (s, c = {}) => shortsProblems({ engine: 'social@1.2', ...c, shorts: [s] }, { formats });

test('a short needs an id, 9:16 video formats, and scenes from a hook to a CTA', () => {
  assert.match(shortsProblems({ shorts: {} }, { formats })[0], /should be a list/);
  const s = short();
  delete s.id;
  assert.ok(problems(s).some((p) => /needs an "id"/.test(p)));
  assert.ok(problems({ ...short(), formats: ['linkedin.feed.single_image'] }).some((p) => /isn't a 9:16 video format/.test(p)));
  assert.ok(problems({ ...short(), formats: ['tiktok.organic.video'] }).some((p) => /"tiktok.organic.video" isn't a 9:16 video format. Shorts render to: .*tiktok\.feed\.video/.test(p)));
  assert.ok(problems({ ...short(), scenes: [] }).some((p) => /needs "scenes"/.test(p)));
  const noHook = short(); noHook.scenes.shift();
  assert.ok(problems(noHook).some((p) => /first scene is the hook/.test(p)));
  const noCta = short(); noCta.scenes.pop();
  assert.ok(problems(noCta).some((p) => /last scene is the CTA/.test(p)));
});

test('scenes are checked kind by kind with clear errors', () => {
  const s = short();
  s.scenes[1] = { s: 3, kind: 'slide' };
  s.scenes[2] = { s: -1, kind: 'moment' };
  s.scenes[3] = { s: 3, kind: 'proof' };
  s.scenes[4].transition = 'spin';
  const p = problems(s);
  assert.ok(p.some((x) => /scenes\[1\]: "kind" should be one of hook, point, moment, proof, cta, clip, not "slide"/.test(x)), p.join('\n'));
  assert.ok(p.some((x) => /scenes\[2\]: "s" should be its length in seconds/.test(x)));
  assert.ok(p.some((x) => /scenes\[2\]: a moment scene names its moment/.test(x)));
  assert.ok(p.some((x) => /scenes\[3\]: a proof scene needs a "head"/.test(x)));
  assert.ok(p.some((x) => /scenes\[4\]\.transition: "spin"/.test(x)));
});

test('voice, captions, music, rules and the engine pin are validated', () => {
  assert.ok(problems({ ...short(), voice: { provider: 'polly' } }).some((p) => /provider: "polly" isn't one of elevenlabs, gemini-tts, none/.test(p)));
  assert.ok(problems({ ...short(), voice: { provider: 'none', script: 'Both.' } }).some((p) => /one "script" or a "say" on each scene, not both/.test(p)));
  assert.ok(problems({ ...short(), captions: 'open' }).some((p) => /"burned" or "none"/.test(p)));
  assert.ok(problems({ ...short(), music: 'bed.txt' }).some((p) => /"none" or an audio file/.test(p)));
  assert.ok(shortsProblems({ engine: 'social@1.2', shorts: [{ ...short(), music: 'bed.mp3' }] }, { formats, root: '/nonexistent' }).some((p) => /no social\/bed\.mp3/.test(p)));
  assert.ok(problems({ ...short(), rules: { max_hold: 4 } }).some((p) => /rules\.max_hold: no such rule/.test(p)));
  assert.ok(problems({ ...short(), length_s: 40 }).some((p) => /"length_s" is 40 but the scenes add up to/.test(p)));
  assert.ok(problems(short(), { engine: 'social@1.1' }).some((p) => /shorts need social engine 1\.2 or newer/.test(p)));
  const dup = shortsProblems({ engine: 'social@1.2', shorts: [short(), short()] }, { formats });
  assert.ok(dup.some((p) => /already uses the id "S1"/.test(p)));
});

test('banned phrases in a short are caught', () => {
  const c = structuredClone(example);
  c.shorts[0].scenes[1].say = 'A seamless handoff.';
  assert.ok(campaignProblems(c).some((p) => /shorts\[0\]\.scenes\[1\]\.say: uses "seamless"/.test(p)));
});

/* ---------- timing ---------- */

test('scenes keep their length when the voice fits, and stretch when it runs longer', () => {
  const s = { scenes: [{ s: 2, kind: 'hook', say: 'a' }, { s: 3, kind: 'point', say: 'b' }, { s: 3, kind: 'cta', say: 'c' }] };
  const fits = planTimeline(s, [{ scene: 0, text: 'Short one.', dur: 1 }, { scene: 1, text: 'Two.', dur: 1 }, { scene: 2, text: 'Three.', dur: 1 }], R);
  assert.deepEqual(fits.scenes.map((x) => [x.start, x.end]), [[0, 2], [2, 5], [5, 8]]);
  const long = planTimeline(s, [{ scene: 0, text: 'A long hook line.', dur: 2.5 }, { scene: 1, text: 'Two.', dur: 1 }, { scene: 2, text: 'A long ask.', dur: 3 }], R);
  assert.equal(long.scenes[0].end, 2.5 + R.voice_gap_s, 'a scene lasts its voice plus the gap');
  assert.ok(Math.abs(long.total - long.scenes[2].start - (0.12 + 3 + R.voice_tail_s)) < 1e-6, 'the last scene also holds a tail');
  // each voice starts just after its scene's cut
  assert.deepEqual(long.clips.map((c) => c.at), long.scenes.map((x) => Math.round((x.start + 0.12) * 1000) / 1000));
});

test('one script for the whole short stretches every scene in proportion', () => {
  const s = { voice: { script: 'x' }, scenes: [{ s: 2, kind: 'hook' }, { s: 2, kind: 'cta' }] };
  const p = planTimeline(s, [{ scene: null, text: 'One two three four.', dur: 7.53 }], R);
  assert.equal(p.total, 8);
  assert.equal(p.scenes[0].end, 4);
});

test('a voice with no timings is timed by its characters, sentence ends pausing', () => {
  const ws = timeWordsByChars('Hi there. Go', 3);
  assert.equal(ws.length, 3);
  assert.equal(ws[0].start, 0);
  assert.ok(ws[1].end < ws[2].start, 'a full stop leaves a pause before the next word');
  assert.ok(ws[2].end <= 3);
});

test('ElevenLabs character timings become word timings', () => {
  const chars = [...'Hi yo'];
  const al = { characters: chars, character_start_times_seconds: [0, 0.1, 0.2, 0.3, 0.4], character_end_times_seconds: [0.1, 0.2, 0.3, 0.4, 0.5] };
  assert.deepEqual(wordsFromAlignment(al), [{ w: 'Hi', start: 0, end: 0.2 }, { w: 'yo', start: 0.3, end: 0.5 }]);
});

/* ---------- captions ---------- */

const texts = (s) => chunkCaptions(timeWordsByChars(s, 3), R).map((c) => c.text);

test('captions come 2–5 words at a time, split evenly, breaking at sentence ends', () => {
  assert.deepEqual(texts('Buyers decide before the demo.'), ['Buyers decide', 'before the demo.']);
  assert.deepEqual(texts("So don't describe the product. Show it working."), ["So don't describe", 'the product.', 'Show it working.']);
  assert.deepEqual(texts('They read what you sent, then forward it.'), ['They read what you sent,', 'then forward it.']);
  for (const t of ['Then give them one clear next step and a reason to take it today without asking anyone.', 'Yes. Book it.']) {
    for (const c of chunkCaptions(timeWordsByChars(t, 5), R)) {
      assert.ok(c.words.length <= R.caption_max_words && c.text.length <= R.caption_max_chars, c.text);
    }
  }
});

test('a pause in the voice starts a new caption', () => {
  const ws = [{ w: 'one', start: 0, end: 0.2 }, { w: 'two', start: 0.25, end: 0.4 }, { w: 'three', start: 1.2, end: 1.4 }, { w: 'four', start: 1.45, end: 1.6 }];
  assert.deepEqual(chunkCaptions(ws, R).map((c) => c.text), ['one two', 'three four']);
});

test('splitEven balances characters and never leaves a part empty', () => {
  const ws = 'aa bb cc dd ee ff'.split(' ').map((w) => ({ w }));
  assert.deepEqual(splitEven(ws, 2).map((p) => p.length), [3, 3]);
  assert.deepEqual(splitEven(ws, 6).map((p) => p.length), [1, 1, 1, 1, 1, 1]);
});

test('caption times hold a minimum, bridge short pauses and never overlap', () => {
  const c = settleCaptions([{ text: 'a b', words: [], start: 0, end: 0.2 }, { text: 'c d', words: [], start: 0.5, end: 1 }, { text: 'e f', words: [], start: 2, end: 2.2 }], 3, R);
  assert.equal(c[0].end, 0.5, 'held past its last word and bridged to the next');
  assert.equal(c[1].end, 1, 'a long pause is left empty');
  assert.ok(c[2].end - c[2].start >= R.caption_min_s - 1e-9);
});

test('SRT times and blocks', () => {
  assert.equal(srtTime(3723.456), '01:02:03,456');
  assert.equal(toSrt([{ text: 'Hi there', start: 0.12, end: 1 }]), '1\n00:00:00,120 --> 00:00:01,000\nHi there\n');
});

/* ---------- the safe area ---------- */

const spec = (id) => formats.find((f) => f.id === id);

test('the action rail is kept clear on the right even where the zone says less', () => {
  const reels = spec('instagram.reels');
  const r = shortSafeRect(reels, R);
  assert.equal(1080 - (r.x + r.w), Math.round(1080 * R.ui_right_min_frac), 'Reels zones give 65px; the rail gets more');
  assert.equal(r.y, 269);
  const yt = shortSafeRect(spec('youtube.shorts.video'), R);
  assert.equal(1080 - (yt.x + yt.w), 190, 'a wider zone holds as it is');
});

test('one render per canvas, inside the area every format keeps clear; captions sit at its bottom', () => {
  const specs = resolveShortFormats(example.shorts[0], formats).formats;
  const groups = renderGroups(specs, R);
  assert.equal(groups.length, 1);
  const g = groups[0];
  for (const s of specs) {
    const r = shortSafeRect(s, R);
    assert.ok(g.safe.x >= r.x && g.safe.y >= r.y && g.safe.x + g.safe.w <= r.x + r.w && g.safe.y + g.safe.h <= r.y + r.h, s.id);
  }
  assert.deepEqual(g.band, captionBand(g.safe, g.canvas, R));
  assert.equal(g.band.y + g.band.h, g.safe.y + g.safe.h);
});

/* ---------- checks ---------- */

const plan = () => planTimeline(example.shorts[0], silent(example.shorts[0]), R);
const specsOf = () => resolveShortFormats(example.shorts[0], formats).formats;
const good = (p) => {
  const g = renderGroups(specsOf(), R)[0];
  return { hookVisibleAt: 0.2, brandAt: 0, motion: p.scenes.map((s) => [s.start, s.start + 1]), canvas: g.canvas, captionBoxes: p.captions.map((c) => ({ t: c.start, text: c.text, box: [g.band.x + 40, g.band.y + 20, g.band.w - 80, g.band.h - 20] })) };
};
const failing = (checks) => checks.filter((c) => !c.ok).map((c) => c.m);

test('the example plan passes every check', () => {
  const p = plan();
  assert.deepEqual(failing(shortChecks({ plan: p, measured: good(p), specs: specsOf(), rules: R })), []);
  assert.deepEqual(failing(planChecks({ plan: p, specs: specsOf(), rules: R })), []);
});

test('a late hook, a long hold, a late brand and captions outside the safe area fail', () => {
  const p = plan();
  p.scenes[2].end = p.scenes[3].end; p.scenes.splice(3, 1); // one 6-second scene with nothing moving
  const m = { ...good(p), hookVisibleAt: 0.8, brandAt: 6, motion: [] };
  m.captionBoxes = [{ t: 1, text: 'too low', box: [100, 1700, 400, 80] }, ...m.captionBoxes.slice(1)];
  const f = failing(shortChecks({ plan: p, measured: m, specs: specsOf(), rules: R }));
  assert.ok(f.some((x) => /hook: text legible at 0\.80s \(by 0\.5s\)/.test(x)), f.join('\n'));
  assert.ok(f.some((x) => /pacing: longest hold/.test(x)));
  assert.ok(f.some((x) => /brand: on screen at 6\.0s \(by 2s\)/.test(x)));
  assert.ok(f.some((x) => /captions: "too low" leaves tiktok\.feed\.video's safe area/.test(x)));
});

test('length outside the band, a CTA that is not last or not held to the end, and a long hook fail', () => {
  const short10 = { scenes: [{ s: 4, kind: 'hook', head: 'x' }, { s: 2, kind: 'cta' }, { s: 4, kind: 'point', head: 'y' }] };
  const p = planTimeline(short10, [], R);
  const f = failing(planChecks({ plan: p, specs: [], rules: R }));
  assert.ok(f.some((x) => /length: 10\.0s, playbook band 15–45s/.test(x)), f.join('\n'));
  assert.ok(f.some((x) => /last scene isn't the CTA/.test(x)));
  assert.ok(f.some((x) => /hook: 4s before the first cut/.test(x)));
  const shortCta = planTimeline({ scenes: [{ s: 3, kind: 'hook', head: 'x' }, { s: 13, kind: 'point', head: 'y' }, { s: 1.5, kind: 'cta' }] }, [], R);
  assert.ok(failing(planChecks({ plan: shortCta, specs: [], rules: R })).some((x) => /cta: up from 16\.0s .*the whole of the last 3s/.test(x)));
});

test('a platform\'s own maximum fails a short over it', () => {
  const p = planTimeline({ scenes: [{ s: 3, kind: 'hook', head: 'x' }, ...Array.from({ length: 10 }, () => ({ s: 3.4, kind: 'point', head: 'y' })), { s: 3, kind: 'cta' }] }, [], R);
  const f = failing(planChecks({ plan: p, specs: [{ id: 'x.reels', video: { max_s: 30 } }], rules: R }));
  assert.ok(f.some((x) => /over x\.reels's 30s maximum/.test(x)), f.join('\n'));
});

test('a short can loosen a rule for itself', () => {
  const s = { ...example.shorts[0], rules: { length_min_s: 30 } };
  const p = planTimeline(s, silent(s), rulesFor(s));
  assert.ok(failing(planChecks({ plan: p, specs: [], rules: rulesFor(s) })).some((x) => /playbook band 30–45s/.test(x)));
});

test('the longest hold counts cuts and motion as change', () => {
  const scenes = [{ start: 0, end: 4 }, { start: 4, end: 8 }];
  assert.deepEqual(longestHold(scenes, [[0, 1], [4, 5]], 8), { s: 3, from: 1, to: 4 });
  assert.equal(longestHold(scenes, [[0, 3.5], [4, 7]], 8).s, 1);
});

/* ---------- sound ---------- */

test('the mix places each voice clip, ducks the bed under the voice, and runs the full length', () => {
  const f = mixFilter({ voices: [{ at: 0.12 }, { at: 3.4 }], music: true, total: 18.4, rules: R });
  assert.match(f, /\[0:a\].*adelay=120\|120\[v0\]/);
  assert.match(f, /adelay=3400\|3400\[v1\]/);
  assert.match(f, /\[2:a\].*atrim=0:18\.4.*loudnorm=I=-24:.*\[bed\]/, 'the bed sits 8 dB under the levelled voice');
  assert.match(f, /\[bedeq\]\[vkey\]sidechaincompress=/);
  assert.match(f, /\[vmain\]\[duck\]amix=inputs=2/);
  assert.equal(mixFilter({ voices: [], music: true, total: 10, rules: R }).endsWith('[bed]anull[mix]'), true);
  assert.equal(mixFilter({ voices: [{ at: 0 }], music: false, total: 10, rules: R }).endsWith('[voice]anull[mix]'), true);
});

test('loudnorm\'s measurement is read from ffmpeg\'s output', () => {
  const out = 'noise\n[Parsed_loudnorm_0 @ 0x1]\n{\n\t"input_i" : "-20.1",\n\t"input_tp" : "-3.0",\n\t"target_offset" : "0.2"\n}\n';
  assert.equal(parseLoudnorm(out).input_i, '-20.1');
  assert.equal(parseLoudnorm('nothing'), null);
});

/* ---------- voice fallbacks (no network) ---------- */

test('no key falls back to no voice with a note, never a failure', async () => {
  const clips = voiceClips(example.shorts[0]);
  for (const provider of ['elevenlabs', 'gemini-tts']) {
    const v = await speak(clips, { provider }, { env: {}, rules: R, cacheDir: '/nonexistent' });
    assert.equal(v.provider, 'none');
    assert.match(v.notes[0], provider === 'elevenlabs' ? /no ELEVENLABS_API_KEY/ : /no GEMINI_API_KEY/);
    assert.equal(v.clips.length, clips.length);
    assert.ok(v.clips.every((c) => c.audio === null && c.dur > 0));
  }
  const none = await speak(clips, { provider: 'none' }, { env: {}, rules: R });
  assert.deepEqual(none.notes, []);
});

test('a click after the speech\'s closing silence is cut off', () => {
  assert.equal(tailCut('silence_start: 2.1\nsilence_end: 2.35 | silence_duration: 0.25\n', 2.5), 2.1);
  assert.equal(tailCut('silence_start: 1\nsilence_end: 1.3\n', 3), null, 'a pause mid-speech stays');
  assert.equal(tailCut('silence_start: 2.4\n', 2.5), null, 'trailing silence alone is trimmed elsewhere');
});

test('voice.pronounce changes what the voice says, never the captions', async () => {
  const p = { 'unfairly.ai': 'unfairly dot A I' };
  assert.equal(spoken('Try unfairly.ai.', p), 'Try unfairly dot A I.');
  assert.equal(spoken('see notunfairly.ai', p), 'see notunfairly.ai');
  assert.equal(spoken('no map', undefined), 'no map');
  const s = short();
  s.voice = { provider: 'none', pronounce: p };
  s.scenes.at(-1).say = 'Steal it at unfairly.ai.';
  assert.deepEqual(shortsProblems({ shorts: [s] }), []);
  const plan = planTimeline(s, silent(s));
  assert.ok(plan.captions.some((c) => /unfairly\.ai/.test(c.text)));
  assert.ok(!plan.captions.some((c) => /dot A I/.test(c.text)));
  const bad = short();
  bad.voice = { provider: 'none', pronounce: ['x'] };
  assert.ok(shortsProblems({ shorts: [bad] }).some((m) => /pronounce/.test(m)));
});

test('paid-only shorts get the ad rules; organic and mixed keep the Shorts rules', () => {
  const s = short();
  assert.equal(rulesForSpecs(s, [{ surface: 'organic' }]).brand_by_s, R.brand_by_s);
  assert.equal(rulesForSpecs(s, [{ surface: 'ad' }, { surface: 'organic' }]).brand_by_s, R.brand_by_s);
  const ad = rulesForSpecs(s, [{ surface: 'ad' }]);
  assert.equal(ad.brand_by_s, AD_RULES.brand_by_s);
  assert.equal(ad.length_min_s, AD_RULES.length_min_s);
  s.rules = { brand_by_s: 4 };
  assert.equal(rulesForSpecs(s, [{ surface: 'ad' }]).brand_by_s, 4);
});

test('pacing warns under the corpus cut rate, and an ad with the logo in frame one is warned', () => {
  const plan = { total: 20, scenes: [{ kind: 'hook', start: 0, end: 10 }, { kind: 'cta', start: 10, end: 20 }], captions: [] };
  const slow = planChecks({ plan, specs: [], rules: R }).find((c) => /cuts per 10s/.test(c.m));
  assert.ok(slow.ok && slow.warn);
  const measured = { hookVisibleAt: 0, brandAt: 0, motion: [], canvas: { w: 1080, h: 1920 }, captionBoxes: [] };
  const ad = shortChecks({ plan, measured, specs: [], rules: { ...R, ...AD_RULES } });
  assert.ok(ad.some((c) => c.warn && /frame one/.test(c.m)));
  assert.ok(!shortChecks({ plan, measured, specs: [], rules: R }).some((c) => /frame one/.test(c.m)));
});
