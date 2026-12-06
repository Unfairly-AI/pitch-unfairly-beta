// Shorts music: provider selection, the cache key, trim/loop math, beat-synced cuts, credits and the
// no-key fallback. No network: the one test that "generates" passes a fake fetchTrack.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  creditsLine, creditsText, detectTempo, getMusic, LYRIA_CLIP, LYRIA_SONG, loopFilter, loopPlan, musicForShort,
  musicHash, musicProblems, musicPrompt, musicSpec, pickModel, snapScenes,
} from '../bin/social/music.mjs';
import { musicPath, planTimeline } from '../bin/social/shorts.mjs';
import { SHORTS_RULES } from '../bin/social/shorts-rules.mjs';

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

test('music specs: none, a file, a provider with defaults', () => {
  assert.deepEqual(musicSpec('none'), { kind: 'none' });
  assert.deepEqual(musicSpec(undefined), { kind: 'none' });
  assert.deepEqual(musicSpec('bed.mp3'), { kind: 'file', file: 'bed.mp3' });
  assert.equal(musicSpec({ file: 'bed.mp3', source: 'Epidemic Sound' }).source, 'Epidemic Sound');
  const p = musicSpec({ provider: 'lyria' });
  assert.equal(p.kind, 'provider');
  assert.equal(p.energy, 'mid');
  assert.ok(p.mood);
  assert.equal(p.beat_sync, true);
  assert.equal(musicSpec({ provider: 'lyria', beat_sync: false }).beat_sync, false);
  assert.equal(musicSpec({ bpm: 100 }).kind, 'invalid');
});

test('music validation', () => {
  const at = 'shorts[0]';
  assert.deepEqual(musicProblems('none', at), []);
  assert.deepEqual(musicProblems({ provider: 'lyria', mood: 'warm', energy: 'high', bpm: 120 }, at), []);
  assert.ok(musicProblems({ provider: 'suno' }, at).some((p) => /provider: "suno" isn't one of lyria/.test(p)));
  assert.ok(musicProblems({ provider: 'lyria', energy: 'max' }, at).some((p) => /energy: "low", "mid" or "high"/.test(p)));
  assert.ok(musicProblems({ provider: 'lyria', bpm: 300 }, at).some((p) => /bpm: a tempo from 60 to 180/.test(p)));
  assert.ok(musicProblems({ provider: 'lyria', mood: 3 }, at).some((p) => /mood: should be words/.test(p)));
  assert.ok(musicProblems(42, at).some((p) => /should be "none", "bed\.mp3"/.test(p)));
  assert.ok(musicProblems('bed.txt', at).some((p) => /"none" or an audio file/.test(p)));
  assert.ok(musicProblems({ file: 'bed.mp3' }, at, { root: '/nonexistent', find: musicPath }).some((p) => /no social\/bed\.mp3/.test(p)));
});

test('the model follows the short\'s length; an explicit model wins', () => {
  assert.equal(pickModel({}, 20), LYRIA_CLIP);
  assert.equal(pickModel({}, 29), LYRIA_CLIP);
  assert.equal(pickModel({}, 29.5), LYRIA_SONG);
  assert.equal(pickModel({}, 44), LYRIA_SONG);
  assert.equal(pickModel({ model: LYRIA_SONG }, 10), LYRIA_SONG);
});

test('the prompt is instrumental and carries mood, energy and tempo', () => {
  const p = musicPrompt(musicSpec({ provider: 'lyria', mood: 'warm, hopeful', energy: 'high', bpm: 128, prompt: 'analog synths' }), 22);
  assert.match(p, /instrumental/);
  assert.match(p, /no vocals/);
  assert.match(p, /warm, hopeful/);
  assert.match(p, /128 BPM/);
  assert.match(p, /analog synths/);
  assert.match(p, /about 26 seconds/);
  // no bpm: energy picks a tempo
  assert.match(musicPrompt(musicSpec({ provider: 'lyria', energy: 'low' }), 20), /85 BPM/);
});

test('cache key: stable for the same ask, different for a different one', () => {
  const m = musicSpec({ provider: 'lyria', mood: 'warm' });
  const a = musicHash(m, LYRIA_CLIP, musicPrompt(m, 20));
  assert.equal(a, musicHash(musicSpec({ provider: 'lyria', mood: 'warm' }), LYRIA_CLIP, musicPrompt(m, 20)));
  assert.equal(a.length, 20);
  assert.notEqual(a, musicHash(m, LYRIA_SONG, musicPrompt(m, 20)));
  const m2 = musicSpec({ provider: 'lyria', mood: 'tense' });
  assert.notEqual(a, musicHash(m2, LYRIA_CLIP, musicPrompt(m2, 20)));
});

test('tempo: finds 120 BPM and the first beat in a click track', () => {
  const r = 11025, s = new Float32Array(r * 20);
  for (let t = 0.2; t < 19.8; t += 0.5) { const i = Math.round(t * r); for (let j = 0; j < 200; j++) s[i + j] = Math.sin(j / 3) * Math.exp(-j / 40); }
  const t = detectTempo(s, r);
  assert.ok(Math.abs(t.bpm - 120) < 1.5, `bpm ${t.bpm}`);
  assert.ok(Math.abs(t.offset - 0.2) < 0.03, `offset ${t.offset}`);
  assert.equal(detectTempo(new Float32Array(r * 10), r), null); // silence: no pulse
});

test('trim: a long track is cut to length from its first beat', () => {
  assert.deepEqual(loopPlan({ dur: 65, total: 30, offset: 0.36, period: 60 / 110 }), { start: 0.36, len: 30, copies: 1, xfade: 0 });
  // without a tempo, it starts at 0
  assert.equal(loopPlan({ dur: 65, total: 30, offset: 0.36 }).start, 0);
});

test('loop: a short track repeats whole bars with a short crossfade', () => {
  const period = 0.5; // 120 BPM, a bar is 2 s
  const p = loopPlan({ dur: 30, total: 44, offset: 0.2, period });
  assert.equal(p.start, 0.2);
  assert.equal(p.len % 2, 0); // whole bars
  assert.equal(p.len, 28); // 29.8 - 0.5 → 14 bars
  assert.equal(p.xfade, 0.06);
  assert.ok(p.copies * p.len - (p.copies - 1) * p.xfade >= 44);
  assert.equal(p.copies, 2);
  // no tempo: a 1 s crossfade, the last second dropped
  const q = loopPlan({ dur: 10, total: 25 });
  assert.equal(q.len, 9);
  assert.equal(q.xfade, 1);
  assert.ok(q.copies * q.len - (q.copies - 1) * q.xfade >= 25);
  assert.equal(q.copies, 3);
});

test('loop filter: one trim, or a crossfade chain ending on [bed]', () => {
  assert.equal(loopFilter({ start: 0.36, len: 30, copies: 1, xfade: 0 }, 30), '[0:a]atrim=0.36:30.36,asetpts=PTS-STARTPTS,atrim=0:30[bed]');
  const f = loopFilter({ start: 0.2, len: 28, copies: 2, xfade: 0.06 }, 44);
  assert.match(f, /asplit=2\[s0\]\[s1\]/);
  assert.match(f, /\[s0\]atrim=0\.2:28\.26/); // the first copy runs into the crossfade
  assert.match(f, /\[s1\]atrim=0\.2:28\.2,/);
  assert.match(f, /\[c0\]\[c1\]acrossfade=d=0\.06/);
  assert.ok(f.endsWith('[x]atrim=0:44,asetpts=PTS-STARTPTS[bed]'));
});

test('beat sync: cuts move to the nearest beat the voice allows, the hook stays under its cap', () => {
  const period = 0.5;
  const lens = snapScenes([2.6, 3.1, 3.5], [1.9, 3.05, 2], period, { hookMax: 3 });
  const cuts = lens.reduce((a, x) => [...a, (a.at(-1) ?? 0) + x], []);
  for (const c of cuts) assert.ok(Math.abs(c / period - Math.round(c / period)) < 1e-6, `cut ${c} on a beat`);
  assert.equal(lens[0], 2.5); // 2.6 → 2.5 (nearest; the voice needs 1.9)
  assert.ok(lens[1] >= 3.05); // never shorter than its voice
  assert.ok(cuts.at(-1) >= 2.6 + 3.1 + 3.5 - 1e-6); // the CTA only grows
  assert.ok(lens.at(-1) >= 3.5); // and never gets shorter than planned
  // the hook would round up past its cap: it goes down a beat instead when the voice allows
  assert.equal(snapScenes([2.9, 3], [1, 1], 0.4, { hookMax: 3 })[0], 2.8);
});

test('credits name the track, source and license; no music says so', () => {
  const music = { file: 'social/music/abc.mp3', source: 'Google Lyria (Gemini API)', model: LYRIA_CLIP, prompt: 'An instrumental bed', generated_at: '2026-12-04T15:00:00Z', bpm: 110, bpm_from: 'measured', license: 'Generated with Google Lyria', hash: 'abc' };
  const t = creditsText({ short: 'S1', music });
  for (const s of ['Music for short S1', 'Track: social/music/abc.mp3', 'Source: Google Lyria (Gemini API)', `Model: ${LYRIA_CLIP}`, 'Prompt: An instrumental bed', 'Tempo: 110 BPM (measured)', 'License: Generated with Google Lyria']) assert.ok(t.includes(s), s);
  assert.match(creditsText({ short: 'S1', music: null }), /No music\./);
  assert.match(creditsLine(music), /^Music: social\/music\/abc\.mp3, Google Lyria \(Gemini API\) \(lyria-3-clip-preview\), 110 BPM\. License: /);
});

test('no key: no music and a note, never an error', async () => {
  const r = await getMusic({ provider: 'lyria' }, { root: '/nonexistent', total: 20, env: {} });
  assert.equal(r.music, null);
  assert.ok(r.notes.some((n) => /no GEMINI_API_KEY/.test(n)));
  const plan = planTimeline({ scenes: [{ s: 3, kind: 'hook' }, { s: 3, kind: 'cta' }] }, []);
  const s = await musicForShort({ short: { music: { provider: 'lyria' }, scenes: [] }, plan, clips: [], rules: SHORTS_RULES, root: '/nonexistent', env: {}, planTimeline, bedFile: '/nonexistent/bed.wav' });
  assert.equal(s.music, null);
  assert.equal(s.bed, null);
  assert.equal(s.plan, plan);
  // a failing provider falls back the same way
  const f = await getMusic({ provider: 'lyria' }, { root: mkdtempSync(join(tmpdir(), 'music-')), total: 20, env: { GEMINI_API_KEY: 'x' }, fetchTrack: async () => { throw new Error('HTTP 429'); } });
  assert.equal(f.music, null);
  assert.ok(f.notes.some((n) => /Lyria failed \(HTTP 429\)/.test(n)));
  // a missing file
  const m = await getMusic('bed.mp3', { root: '/nonexistent', find: musicPath });
  assert.equal(m.music, null);
});

test('generated once, then from the cache; the bed is cut to the beat-synced length', { skip: !hasFfmpeg && 'needs ffmpeg' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'music-'));
  let calls = 0;
  // a fake provider: a 12 s, 120 BPM click track (no network)
  const fetchTrack = async (prompt, model, key, file) => {
    calls++;
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc='if(lt(mod(t,0.5),0.03),sin(2*PI*880*t),0)':s=44100:d=12", '-ac', '2', file]);
    return { mime: 'audio/mpeg', structure: null };
  };
  const short = { id: 'S1', music: { provider: 'lyria', mood: 'warm' }, scenes: [{ s: 2.6, kind: 'hook' }, { s: 3.1, kind: 'point' }, { s: 3.2, kind: 'cta' }] };
  const plan = planTimeline(short, []);
  const args = { short, plan, clips: [], rules: SHORTS_RULES, root, env: { GEMINI_API_KEY: 'x' }, planTimeline, fetchTrack, find: musicPath };
  const a = await musicForShort({ ...args, bedFile: join(root, 'bed.wav') });
  assert.equal(calls, 1);
  assert.ok(a.music.file.startsWith('social/music/'));
  assert.ok(existsSync(join(root, a.music.file)));
  const meta = JSON.parse(readFileSync(join(root, a.music.file.replace(/\.mp3$/, '.json')), 'utf8'));
  assert.equal(meta.model, LYRIA_CLIP);
  assert.match(meta.license, /Lyria/);
  assert.ok(Math.abs(a.music.bpm - 120) < 2, `bpm ${a.music.bpm}`);
  for (const s of a.plan.scenes.slice(1)) assert.ok(Math.abs(s.start / 0.5 - Math.round(s.start / 0.5)) < 0.05, `cut at ${s.start}`);
  assert.equal(a.music.loop.copies, 1);
  const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', a.bed]).toString());
  assert.ok(Math.abs(dur - a.plan.total) < 0.05, `bed ${dur}s for ${a.plan.total}s`);
  const b = await musicForShort({ ...args, bedFile: join(root, 'bed2.wav') });
  assert.equal(calls, 1); // the cache
  assert.ok(b.notes.some((n) => /from the cache/.test(n)));
  assert.equal(b.music.file, a.music.file);
});
