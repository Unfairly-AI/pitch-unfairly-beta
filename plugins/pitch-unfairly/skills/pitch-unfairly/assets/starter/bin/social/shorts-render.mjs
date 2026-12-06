// Renders campaign.shorts: voice → timeline → frames (shorts.js in the social page) → sound mix →
// MP4 per format, a poster, an SRT and key frames; then checks each file (shorts.mjs, validate.mjs).
// Called by bin/social-build.mjs with its browser and page server. Writes
//   <out>/shorts/<id>/<format>.mp4   poster.jpg   captions.srt   frames/<n>-<kind>.jpg
// and returns report rows (one per format) for report.json and REPORT.md.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fundamentalsProblems, splitByPin } from '../site/fundamentals.mjs';
import { checkFile, fileFacts } from './validate.mjs';
import { rulesFor, rulesForSpecs } from './shorts-rules.mjs';
import { musicPath, planTimeline, renderGroups, resolveShortFormats, round, sceneHead, shortChecks, toSrt, voiceClips } from './shorts.mjs';
import { speak } from './voice.mjs';
import { mixAudio } from './shorts-audio.mjs';
import { creditsLine, creditsText, musicForShort } from './music.mjs';
import { creditProblems, creditsMarkdown } from './footage.mjs';
import { resolveFootage } from './footage-sources.mjs';
import { footageRulesFor, prepareFootage, solveScrims, withFootage } from './footage-render.mjs';

const ff = (a) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...a]);

/** What shorts.js mounts: the plan plus each scene's words and the group's geometry. */
export function mountPlan(short, plan, group, campaign) {
  return {
    w: group.canvas.w, h: group.canvas.h, safe: group.safe, band: group.band,
    cta: campaign.cta ?? 'Learn more', url: campaign.url ?? '',
    hook: { device: short.hook?.device ?? 'text-slam' },
    scenes: plan.scenes.map((x) => {
      const sc = short.scenes[x.i];
      return { ...x, head: sceneHead(short, sc, campaign), ac: sc.ac ?? null, sub: sc.sub ?? null, note: sc.note ?? null, moment: sc.moment ?? null, bg: sc.bg ?? null, dark: !!sc.dark, stat: sc.stat ?? (sc.kind === 'hook' ? short.hook?.stat ?? null : null) };
    }),
    captions: plan.captions.map((c) => ({ text: c.text, start: c.start, end: c.end, words: c.words.map((w) => ({ w: w.w, start: w.start, end: w.end })) })),
  };
}

export async function renderShorts({ browser, server, campaign, registry, out, fps = 30, stills = false, hasFfmpeg = true, root = '.', only = null, log = console.log }) {
  const rows = [];
  for (const short of campaign.shorts ?? []) {
    if (only && !only.includes(short.id)) continue;
    try {
      rows.push(...await renderShort({ browser, server, campaign, registry, out, fps, stills, hasFfmpeg, root, log, short }));
    } catch (e) {
      // one broken short fails its own row; the rest of the campaign still renders
      rows.push({ id: `${short.id}--render`, spec: `shorts.${short.id}`, platform: 'shorts', name: `Short ${short.id}`, kind: 'short-error', canvas: { w: 1080, h: 1920 }, files: [], ok: false, checks: [{ ok: false, m: `render: ${String(e.message).split('\n')[0]}` }] });
    }
  }
  return rows;
}

async function renderShort({ browser, server, campaign, registry, out, fps, stills, hasFfmpeg, root, log, short }) {
  const rows = [];
  const rules = rulesFor(short);
  const { formats } = resolveShortFormats(short, registry);
  const dir = join(out, 'shorts', short.id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, 'frames'), { recursive: true });
  // footage first: a scene whose footage can't be had falls back to motion graphics (footage-sources.mjs)
  const foot = await resolveFootage(short, { root, log, hasFfmpeg: hasFfmpeg && !stills });
  short = foot.short;
  const frules = footageRulesFor(short);
  if (foot.credits.length) writeFileSync(join(dir, 'credits.json'), JSON.stringify(foot.credits, null, 2));
  const voice = await speak(voiceClips(short), short.voice ?? {}, { cacheDir: join(out, '.cache', 'voice'), rules, hasFfmpeg });
  let plan = planTimeline(short, voice.clips, rules);
  mkdirSync(join(out, '.frames'), { recursive: true });
  const sound = await musicForShort({ short, plan, clips: voice.clips, rules, root, hasFfmpeg, bedFile: join(out, '.frames', `short-${short.id}-bed.wav`), find: musicPath, planTimeline });
  plan = sound.plan;
  const credits = join(dir, 'credits.txt');
  if (sound.music) writeFileSync(credits, creditsText({ short: short.id, music: sound.music }));
  const srt = join(dir, 'captions.srt');
  if (plan.captions.length) writeFileSync(srt, toSrt(plan.captions));
  const music = sound.bed;
  const notes = [...voice.notes, ...sound.notes, ...foot.notes];
  if (!hasFfmpeg && !stills) notes.push('video skipped: ffmpeg isn\'t installed (poster and key frames only)');
  log(`short ${short.id}: ${plan.total.toFixed(1)}s, ${plan.scenes.length} scenes, ${plan.captions.length} captions, voice ${voice.provider}${music ? ', music' : ''}`);

  const groups = renderGroups(formats, rules);
  let posterDone = false;
  for (const g of groups) {
    const page = await browser.newPage();
    await page.setViewport({ width: g.canvas.w, height: g.canvas.h, deviceScaleFactor: 1 });
    await page.goto(`${server.url}/?short=${encodeURIComponent(short.id)}`);
    await page.waitForFunction(() => window.__ready === true && window.__mountShort, { timeout: 60000 });
    const fprep = foot.footage.size ? prepareFootage({ footage: foot.footage, plan, group: g, fps, pageDir: join(out, '.page'), shortId: short.id, rules: frules }) : null;
    let mounted = await page.evaluate((p) => window.__mountShort(p), withFootage(mountPlan(short, plan, g, campaign), fprep));
    // the scrim is solved from where the text landed, then the short is mounted again with it
    const fsolved = fprep ? solveScrims({ prep: fprep, mounted, plan, group: g, rules: frules }) : { checks: [], remount: false };
    if (fsolved.remount) mounted = await page.evaluate((p) => window.__mountShort(p), withFootage(mountPlan(short, plan, g, campaign), fprep));
    const footageChecks = [...fsolved.checks, ...(fprep?.notes ?? []).map((m) => ({ ok: true, m })), ...foot.credits.flatMap(creditProblems).map((m) => ({ ok: false, m: `footage: ${m}` }))];
    const seek = (t) => page.evaluate((x) => window.__seek(x), t);
    const shot = (file, quality = 92) => page.screenshot({ path: file, type: 'jpeg', quality, clip: { x: 0, y: 0, width: g.canvas.w, height: g.canvas.h } });
    const measured = { hookVisibleAt: null, brandAt: null, captionBoxes: [], motion: mounted.motion, canvas: g.canvas };
    const seen = new Set();
    const note = (t, p) => {
      if (measured.hookVisibleAt == null && p.hook) measured.hookVisibleAt = round(t, 3);
      if (measured.brandAt == null && p.brand) measured.brandAt = round(t, 3);
      if (p.caption) {
        const i = plan.captions.findIndex((c) => t >= c.start && t < c.end);
        if (i >= 0 && !seen.has(i)) { seen.add(i); measured.captionBoxes.push({ t: round(t, 3), text: p.caption.text, box: p.caption.box }); }
      }
    };
    const n = Math.round(plan.total * fps);
    const frames = join(out, '.frames', `short-${short.id}-${g.key}`);
    const video = hasFfmpeg && !stills;
    if (video) {
      rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });
      for (let i = 0; i < n; i++) {
        const t = i / fps;
        note(t, await seek(t));
        await shot(join(frames, `f${String(i).padStart(5, '0')}.jpg`));
      }
    } else {
      // stills: probe every frame (cheap: no screenshots), so the checks still run
      for (let i = 0; i < n; i++) note(i / fps, await seek(i / fps));
    }
    // Key frames to look at: the hook as the poster, then every scene once it has landed.
    const keys = plan.scenes.map((s) => ({ s, t: Math.min(s.end - 0.05, s.start + Math.max(0.7, (s.end - s.start) * 0.6)) }));
    const keyFiles = [];
    for (const [j, { s, t }] of keys.entries()) {
      await seek(t);
      const f = join(dir, 'frames', `${g.key}-${String(j + 1).padStart(2, '0')}-${s.kind}.jpg`);
      await shot(f, 88);
      keyFiles.push(f);
    }
    if (!posterDone) {
      await seek(Math.min(0.6, plan.scenes[0].end - 0.05));
      await shot(join(dir, 'poster.jpg'), 90);
      posterDone = true;
    }
    // contrast and runts on each scene where it lands
    const fundProblems = [], fundWarnings = [];
    for (const { s, t } of keys) {
      await seek(t);
      const f = splitByPin(await fundamentalsProblems(page, { scope: 'fixed' }), campaign.engine, 2);
      fundProblems.push(...f.problems.map((m) => `scene ${s.i + 1} (${s.kind}): ${m}`));
      fundWarnings.push(...f.warnings.map((m) => `scene ${s.i + 1} (${s.kind}): ${m}`));
    }
    await page.close();

    let lufs = null;
    const made = [];
    if (video) {
      const voices = plan.clips.filter((c) => c.audio).map((c) => ({ audio: c.audio, at: c.at }));
      let mix = null;
      try {
        const r = mixAudio({ voices, music, total: plan.total, rules, out: join(frames, 'mix.wav'), pre: join(frames, 'pre.wav') });
        if (r) { mix = join(frames, 'mix.wav'); lufs = r.lufs; }
      } catch (e) { notes.push(`sound: the mix failed (${String(e.message).split('\n')[0]}); the video has a silent track`); }
      const first = join(dir, `${g.specs[0].id}.mp4`);
      ff(['-framerate', String(fps), '-i', join(frames, 'f%05d.jpg'),
        ...(mix ? ['-i', mix] : ['-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000']),
        '-map', '0:v', '-map', '1:a', '-t', String(plan.total),
        '-c:v', 'libx264', '-profile:v', 'high', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(fps),
        '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart', first]);
      made.push(first);
      for (const s of g.specs.slice(1)) { const f = join(dir, `${s.id}.mp4`); copyFileSync(first, f); made.push(f); }
      rmSync(frames, { recursive: true, force: true });
    }
    const duration = made.length ? fileFacts(made[0]).duration : null;
    const shortCh = shortChecks({ plan, measured: { ...measured, duration: Number.isFinite(duration) ? duration : undefined }, specs: g.specs, rules: rulesForSpecs(short, g.specs) });
    for (const s of g.specs) {
      const mp4 = made.find((f) => f.endsWith(`${s.id}.mp4`));
      const checks = [...shortCh];
      if (mp4) checks.push(...checkFile(s, relative(out, mp4), fileFacts(mp4)));
      for (const v of mounted.violations) checks.push({ ok: false, m: `layout: ${v.el} ${v.overflow ?? `outside the safe area (box ${v.box}, safe ${v.safe.map(Math.round)})`}` });
      for (const m of fundProblems) checks.push({ ok: false, m });
      for (const m of fundWarnings) checks.push({ ok: true, warn: true, m: `warning: ${m}` });
      if (lufs != null) checks.push({ ok: Math.abs(lufs - rules.loudness_lufs) <= 1.5, m: `sound: ${lufs.toFixed(1)} LUFS (target ${rules.loudness_lufs})` });
      checks.push(...footageChecks);
      for (const m of notes) checks.push({ ok: true, m });
      const files = [mp4, join(dir, 'poster.jpg'), plan.captions.length ? srt : null, sound.music ? credits : null].filter(Boolean);
      rows.push({
        id: `${short.id}--${s.id}`, spec: s.id, platform: s.platform, name: `Short ${short.id} · ${s.name}`, kind: 'short', canvas: s.canvas,
        safe_zone_source: s.safe_zone_source ?? null, confidence: s.confidence ?? null,
        files: files.map((f) => ({ path: relative(out, f), kb: fileFacts(f).kb })),
        ok: checks.every((x) => x.ok), checks, sources: (s.sources ?? []).map((x) => x.url),
        short: {
          id: short.id, length_s: round(plan.total, 2), voice: voice.provider, music: sound.music ? { file: sound.music.file, source: sound.music.source, model: sound.music.model ?? null, bpm: sound.music.bpm ?? null, license: sound.music.license, credits: relative(out, credits) } : null,
          scenes: plan.scenes.map((x) => `${x.kind} ${x.start.toFixed(1)}–${x.end.toFixed(1)}s${x.transition !== 'cut' ? ` (${x.transition})` : ''}`),
          captions: plan.captions.length, keyframes: keyFiles.map((f) => relative(out, f)), lufs, credits: foot.credits,
        },
      });
    }
  }
  if (sound.bed) rmSync(sound.bed, { force: true });
  return rows;
}

/** The REPORT.md section for shorts. */
export function shortsReport(rows) {
  const byShort = new Map();
  for (const r of rows.filter((x) => x.kind === 'short')) { if (!byShort.has(r.short.id)) byShort.set(r.short.id, []); byShort.get(r.short.id).push(r); }
  if (!byShort.size) return '';
  let md = '\n## Shorts\n';
  for (const [id, rs] of byShort) {
    const s = rs[0].short;
    md += `\n### ${id} · ${s.length_s}s · voice ${s.voice}${s.music ? ` · music ${s.music.source}` : ''}\n\n`;
    md += `Scenes: ${s.scenes.join(' → ')}. ${s.captions} caption chunks${s.lufs != null ? `, mixed to ${s.lufs.toFixed(1)} LUFS` : ''}.\n\n`;
    if (s.music) md += `${creditsLine(s.music)} Credits: \`${s.music.credits}\`.\n\n`;
    md += creditsMarkdown(s.credits ?? []) ? `${creditsMarkdown(s.credits).trim()}\n\n` : '';
    md += `Files: ${[...new Set(rs.flatMap((r) => r.files.map((f) => `\`${f.path}\``)))].join(', ')}. Key frames: \`shorts/${id}/frames/\`.\n\n`;
    const all = rs.flatMap((r) => r.checks.filter((c) => !/^\S+\.mp4:/.test(c.m)));
    const uniq = [...new Map(all.map((c) => [c.m, c])).values()];
    md += uniq.map((c) => `- ${c.ok ? (c.warn ? '!' : '✓') : '✗'} ${c.m}`).join('\n');
    md += '\n';
    for (const r of rs) {
      const file = r.checks.filter((c) => /^\S+\.mp4:/.test(c.m));
      if (file.length) md += `- ${file.every((c) => c.ok) ? '✓' : '✗'} ${r.spec}: ${file.map((c) => c.m.replace(/^\S+\.mp4: /, '')).join(', ')}\n`;
    }
  }
  return md;
}

/** A page to watch every short (artifacts/social/shorts/index.html). */
export function shortsIndexHtml(rows, title = 'Shorts') {
  const byShort = new Map();
  for (const r of rows.filter((x) => x.kind === 'short')) { if (!byShort.has(r.short.id)) byShort.set(r.short.id, []); byShort.get(r.short.id).push(r); }
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cards = [...byShort.entries()].map(([id, rs]) => {
    const vids = rs.map((r) => {
      const mp4 = r.files.find((f) => f.path.endsWith('.mp4'));
      return mp4 ? `<figure><video controls playsinline preload="metadata" poster="${esc(`${id}/poster.jpg`)}" src="${esc(mp4.path.replace(/^shorts\//, ''))}"></video><figcaption>${esc(r.spec)} ${r.ok ? '' : '<b>FAIL</b>'}</figcaption></figure>` : '';
    }).join('');
    return `<section><h2>${esc(id)} · ${rs[0].short.length_s}s · voice ${esc(rs[0].short.voice)}</h2><div class="row">${vids}</div></section>`;
  }).join('');
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>body{margin:0;padding:24px 16px;font:14px/1.4 system-ui;background:#ece7de;color:#1a1612}h1{font-size:24px;margin:0 0 8px}h2{font-size:16px;margin:24px 0 10px}.row{display:flex;gap:16px;flex-wrap:wrap}figure{margin:0}video{width:270px;height:480px;background:#000;border-radius:10px;display:block}figcaption{margin-top:6px;font-size:12px}b{color:#b3261e}</style>
<h1>${esc(title)}</h1>${cards}`;
}

/** A contact sheet of every short's key frames. */
export async function shortsSheet(browser, rows, out, file) {
  const seen = new Set();
  const strips = [];
  for (const r of rows.filter((x) => x.kind === 'short')) {
    if (seen.has(r.short.id)) continue;
    seen.add(r.short.id);
    const imgs = r.short.keyframes.map((f) => `<img src="data:image/jpeg;base64,${readFileSync(join(out, f)).toString('base64')}">`).join('');
    strips.push(`<h2>${r.short.id} · ${r.short.length_s}s</h2><div>${imgs}</div>`);
  }
  if (!strips.length) return null;
  const p = await browser.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  await p.setContent(`<style>body{margin:0;padding:16px;background:#ddd8cf;font:13px system-ui}h2{font-size:15px;margin:8px 0}div{display:flex;gap:10px;flex-wrap:wrap}img{height:420px;width:236px;object-fit:cover;box-shadow:0 0 0 1px #0002}</style>${strips.join('')}`);
  await p.screenshot({ path: file, fullPage: true });
  await p.close();
  return file;
}
