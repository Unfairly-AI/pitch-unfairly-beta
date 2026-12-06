// A short's sound: the voice clips placed at their scenes, an optional music bed ducked under the
// voice (sidechain compression keyed by the voice), and the whole mix normalised to the rules'
// loudness (two-pass EBU R128 loudnorm). Needs ffmpeg. With neither voice nor music, the video gets
// a silent track (some placements reject video with no audio stream).
import { execFileSync, spawnSync } from 'node:child_process';
import { SHORTS_RULES } from './shorts-rules.mjs';

const r3 = (x) => Math.round(x * 1000) / 1000;
// The level the voice is set to before mixing; the bed sits music_alone_db below it, and
// music_under_voice_db below it while the voice speaks. The final mix is normalised after.
export const VOICE_LUFS = -16;

/**
 * The filter graph. Inputs are the voice clips in order, then the music (when there is one).
 * Output label [mix]: 48 kHz stereo, exactly `total` seconds.
 */
export function mixFilter({ voices = [], music = false, total, rules = SHORTS_RULES }) {
  const f = [];
  const T = r3(total);
  voices.forEach((v, i) => {
    const ms = Math.max(0, Math.round(v.at * 1000));
    f.push(`[${i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=${ms}|${ms}[v${i}]`);
  });
  // The voice is levelled to VOICE_LUFS first, so the bed's levels below are relative to it.
  if (voices.length) f.push(`${voices.map((_, i) => `[v${i}]`).join('')}amix=inputs=${voices.length}:normalize=0:dropout_transition=0,loudnorm=I=${VOICE_LUFS}:TP=-2:LRA=11,aresample=48000,apad,atrim=0:${T}[voice]`);
  if (music) {
    const m = voices.length;
    // The bed fades over the last 1.5 s on a quadratic curve (half-way through it's 12 dB down):
    // a linear 1.2 s fade sat under the ducker's release and read as a hard cut at the end.
    const fadeOut = Math.max(0, r3(T - 1.5));
    f.push(`[${m}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${T},asetpts=PTS-STARTPTS,afade=t=in:d=0.3,afade=t=out:st=${fadeOut}:d=1.5:curve=qua,loudnorm=I=${VOICE_LUFS + rules.music_alone_db}:TP=-6:LRA=7,aresample=48000[bed]`);
    if (voices.length) {
      // Duck: the bed drops by about (music_alone_db - music_under_voice_db) while the voice speaks,
      // and gives up a little of the voice's presence band (2 kHz, -4 dB) the whole time.
      // Measured on a Gemini voice over a Lyria bed (voice at -16 LUFS): threshold 0.025 with ratio
      // duck/4 lands the bed ~19 dB under the voice for the default 10 dB duck, and the 700 ms
      // release rides over the short pauses between lines instead of swelling into each one. The
      // earlier ratio 5 / threshold 0.015 / 400 ms buried it 25 dB under, then swelled ~17 dB in gaps.
      const duck = Math.max(1, rules.music_alone_db - rules.music_under_voice_db);
      const ratio = Math.min(20, Math.max(2, Math.round(duck / 4)));
      f.push('[voice]asplit=2[vmain][vkey]');
      f.push(`[bed]equalizer=f=2000:t=q:w=1:g=-4[bedeq]`);
      f.push(`[bedeq][vkey]sidechaincompress=threshold=0.025:ratio=${ratio}:attack=20:release=700:makeup=1[duck]`);
      f.push('[vmain][duck]amix=inputs=2:normalize=0:dropout_transition=0[mix]');
    } else f.push('[bed]anull[mix]');
  } else if (voices.length) f.push('[voice]anull[mix]');
  return f.join(';');
}

/** loudnorm's first-pass JSON, from ffmpeg's stderr. */
export function parseLoudnorm(stderr) {
  const m = /\{[^{}]*"input_i"[^{}]*\}/s.exec(stderr);
  return m ? JSON.parse(m[0]) : null;
}

/**
 * Mix to `out` (a .wav). voices: [{ audio, at }], music: a file path or null.
 * Returns { lufs } (the measured loudness after normalising) or null when there is nothing to mix.
 */
export function mixAudio({ voices = [], music = null, total, rules = SHORTS_RULES, out, pre }) {
  if (!voices.length && !music) return null;
  const inputs = voices.flatMap((v) => ['-i', v.audio]);
  if (music) inputs.push('-stream_loop', '-1', '-i', music);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', mixFilter({ voices, music: !!music, total, rules }), '-map', '[mix]', '-t', String(r3(total)), '-ar', '48000', '-ac', '2', pre]);
  const target = `I=${rules.loudness_lufs}:TP=${rules.true_peak_db}:LRA=11`;
  const m1 = measure(pre, target);
  const lin = m1 ? `:measured_I=${m1.input_i}:measured_TP=${m1.input_tp}:measured_LRA=${m1.input_lra}:measured_thresh=${m1.input_thresh}:offset=${m1.target_offset}:linear=true` : '';
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', pre, '-af', `loudnorm=${target}${lin},aresample=48000`, '-ar', '48000', '-ac', '2', '-t', String(r3(total)), out]);
  const m2 = measure(out, target);
  return { lufs: m2 ? Number(m2.input_i) : null };
}

/** loudnorm's measurement of a file (ffmpeg prints it on stderr). */
function measure(file, target) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', `loudnorm=${target}:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
  return parseLoudnorm(r.stderr ?? '');
}
