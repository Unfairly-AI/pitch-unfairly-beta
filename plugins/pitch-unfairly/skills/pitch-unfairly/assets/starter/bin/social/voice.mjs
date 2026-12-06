// The voiceover for a short: text to speech with word timings, cached by what was asked for.
//   elevenlabs   ELEVENLABS_API_KEY   the with-timestamps endpoint: real per-character timings
//   gemini-tts   GEMINI_API_KEY       no timings, so captions are timed by each word's share of the
//                                     characters across the speech (the report says so)
//   none         no audio; captions are timed at the rules' reading speed
// voice.speed (0.8–1.5, default 1) plays the voice faster or slower without changing its pitch.
// A missing key or a failed request never fails the build: the short renders with "none" and a note.
// Keys are read from the environment, sent only in request headers, and never printed.
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSeconds, timeWordsByChars, wordsFromAlignment } from './shorts.mjs';

export const ELEVEN_DEFAULT_VOICE = 'JBFqnCBsd6RMkjVDRZzb'; // a premade ElevenLabs voice
export const ELEVEN_DEFAULT_MODEL = 'eleven_multilingual_v2';
export const GEMINI_MODELS = ['gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts'];
export const GEMINI_DEFAULT_VOICE = 'Kore';
const KEYS = { elevenlabs: 'ELEVENLABS_API_KEY', 'gemini-tts': 'GEMINI_API_KEY' };

/** The cache key for one clip: everything that changes the audio. */
export function clipHash(provider, voice, text) {
  return createHash('sha256').update(JSON.stringify([provider, voice.voice ?? null, voice.model ?? null, voice.style ?? null, text])).digest('hex').slice(0, 20);
}

const probeDuration = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());

/**
 * Where to cut a clip whose speech ends, goes silent, then has a short burst (a click) in its last
 * 0.4 s: the start of that last silence. Reads ffmpeg silencedetect output; null when there's none.
 */
export function tailCut(silencedetect, duration) {
  const starts = [...silencedetect.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...silencedetect.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  for (let i = starts.length - 1; i >= 0; i--) {
    const end = ends[i];
    if (end != null && end < duration && duration - end <= 0.4 && starts[i] > 0.2) return starts[i];
  }
  return null;
}

/** A safe one-line reason from a failed response: status and the provider's message, never a header. */
async function why(res) {
  let msg = '';
  try { const j = await res.json(); msg = j?.detail?.message ?? j?.detail?.status ?? j?.error?.message ?? ''; } catch {}
  return `HTTP ${res.status}${msg ? `: ${String(msg).replace(/\s+/g, ' ').slice(0, 160)}` : ''}`;
}

async function elevenlabs(text, voice, key, file) {
  const id = voice.voice ?? ELEVEN_DEFAULT_VOICE;
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(id)}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ text, model_id: voice.model ?? ELEVEN_DEFAULT_MODEL }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${await why(res)}`);
  const j = await res.json();
  writeFileSync(file, Buffer.from(j.audio_base64, 'base64'));
  const words = wordsFromAlignment(j.normalized_alignment ?? j.alignment);
  return { words, timing: 'provider' };
}

async function gemini(text, voice, key, file) {
  const models = voice.model ? [voice.model, ...GEMINI_MODELS.filter((m) => m !== voice.model)] : GEMINI_MODELS;
  let last;
  for (const model of models) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({
        // A style direction ("Say cheerfully") is spoken by some TTS models, so it's sent only when asked for.
        contents: [{ parts: [{ text: voice.style ? `${voice.style}: ${text}` : text }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice.voice ?? GEMINI_DEFAULT_VOICE } } } },
      }),
    });
    if (res.status === 404 || res.status === 400) { last = `Gemini ${model} ${await why(res)}`; continue; }
    if (!res.ok) throw new Error(`Gemini ${model} ${await why(res)}`);
    const j = await res.json();
    const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    if (!part) throw new Error(`Gemini ${model} returned no audio`);
    const pcm = `${file}.pcm`;
    writeFileSync(pcm, Buffer.from(part.inlineData.data, 'base64'));
    const rate = /rate=(\d+)/.exec(part.inlineData.mimeType ?? '')?.[1] ?? '24000';
    const raw = ['-f', 's16le', '-ar', rate, '-ac', '1', '-i', pcm];
    // Some replies end with a short click after the speech's closing silence: cut at that silence.
    const len = Buffer.byteLength(part.inlineData.data, 'base64') / 2 / Number(rate);
    const cut = tailCut(spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...raw, '-af', 'silencedetect=n=-50dB:d=0.08', '-f', 'null', '-'], { encoding: 'utf8' }).stderr ?? '', len);
    // Raw 16-bit PCM to a clip with the leading and trailing silence trimmed, so the speech fills it.
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...raw,
      '-af', `${cut ? `atrim=0:${cut},` : ''}silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse`,
      '-ar', '48000', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '160k', file]);
    rmSync(pcm, { force: true });
    return { words: null, timing: 'proportional', model };
  }
  throw new Error(last ?? 'Gemini: no TTS model answered');
}

/**
 * The words as the voice should say them: voice.pronounce maps written words to how they're
 * spoken, e.g. { "unfairly.ai": "unfairly dot A I" }. Matched whole, case-insensitive.
 */
export function spoken(text, pronounce) {
  if (!pronounce || typeof pronounce !== 'object') return text;
  let out = text;
  for (const [w, say] of Object.entries(pronounce).sort((a, b) => b[0].length - a[0].length)) {
    if (!w || typeof say !== 'string') continue;
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`(?<![\\w.])${esc}(?![\\w]|\\.\\w)`, 'gi'), say);
  }
  return out;
}

/**
 * Speak every clip. Returns { provider, notes, clips: [{ scene, text, dur, words, audio, timing }] }.
 * provider "none" (asked for, or fallen back to) gives clips with no audio, timed at reading speed.
 */
export async function speak(clips, voice = {}, { cacheDir, rules, env = process.env, hasFfmpeg = true } = {}) {
  const want = voice.provider ?? 'none';
  const notes = [];
  const silent = () => clips.map((c) => ({ ...c, dur: readSeconds(c.text, rules), words: null, audio: null, timing: 'reading speed' }));
  if (!clips.length || want === 'none') return { provider: 'none', notes, clips: silent() };
  const key = env[KEYS[want]];
  if (!key) { notes.push(`voice: no ${KEYS[want]} in the environment, so this short has no voiceover (captions are timed at reading speed)`); return { provider: 'none', notes, clips: silent() }; }
  if (!hasFfmpeg) { notes.push('voice: ffmpeg isn\'t installed, so this short has no voiceover'); return { provider: 'none', notes, clips: silent() }; }
  mkdirSync(cacheDir, { recursive: true });
  const out = [];
  let cached = 0;
  try {
    for (const c of clips) {
      // Captions show the written words (c.text); the voice may say some of them differently.
      const said = spoken(c.text, voice.pronounce);
      const h = clipHash(want, voice, said);
      const audio = join(cacheDir, `${h}.mp3`), meta = join(cacheDir, `${h}.json`);
      let m;
      if (existsSync(audio) && existsSync(meta)) { m = JSON.parse(readFileSync(meta, 'utf8')); cached++; }
      else {
        const r = want === 'elevenlabs' ? await elevenlabs(said, voice, key, audio) : await gemini(said, voice, key, audio);
        m = { ...r, dur: probeDuration(audio) };
        writeFileSync(meta, `${JSON.stringify(m)}\n`);
      }
      // Provider word timings are for the spoken words; when those differ from the written ones,
      // the written words are timed by their share of the characters instead.
      const own = m.words?.length && said === c.text;
      let words = own ? m.words : timeWordsByChars(c.text, m.dur);
      let file = audio, dur = m.dur;
      // voice.speed: played faster or slower without changing pitch (ffmpeg atempo), timings scaled to match
      const speed = Number(voice.speed ?? 1);
      if (speed !== 1) {
        file = join(cacheDir, `${h}-x${speed}.mp3`);
        if (!existsSync(file)) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', audio, '-af', `atempo=${speed}`, '-c:a', 'libmp3lame', '-b:a', '160k', file]);
        dur = probeDuration(file);
        words = words.map((w) => ({ ...w, start: Math.round((w.start / speed) * 1000) / 1000, end: Math.round((w.end / speed) * 1000) / 1000 }));
      }
      out.push({ ...c, dur, words, audio: file, timing: own ? 'provider' : 'proportional' });
      if (m.model) voice = { ...voice, model: m.model };
    }
  } catch (e) {
    notes.push(`voice: ${want} failed (${e.message}), so this short has no voiceover`);
    return { provider: 'none', notes, clips: silent() };
  }
  if (out.some((c) => c.timing === 'proportional')) notes.push(`voice: ${want} returns no word timings, so captions are aligned by each word's share of the characters across the speech`);
  if (cached) notes.push(`voice: ${cached}/${out.length} clip(s) from the cache`);
  return { provider: want, model: voice.model ?? null, notes, clips: out };
}
