// Footage sources for shorts, one small function each, and the ffmpeg work that turns a clip into
// frames the page can show one by one. footage.mjs decides (pure); this file fetches and decodes.
//
//   company-real      social/footage/<file>, the customer's own video (the default, first-class)
//   screen-recording  the company's own site or product, recorded headlessly (never a visible browser)
//   stock             Pixabay videos (PIXABAY_API_KEY), downloaded once into social/footage/stock/
//   ai-generated      not available on our keys yet: falls back, with a note
//
// Everything that's fetched or recorded is kept in social/footage/ (recorded/, stock/) with its
// credit, so a re-render uses the same pixels and the build stays deterministic.
// No file, no key, a failed recording: resolveFootage hands back a motion-graphics scene and a note.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { credit, fallbackScene, footageSpec } from './footage.mjs';

const ff = (a) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...a], { maxBuffer: 1 << 30 });
const today = () => new Date().toISOString().slice(0, 10);
const readJson = (p, d) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return d; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const PIXABAY_TERMS = 'Pixabay Content License (pixabay.com/service/license-summary): commercial use allowed, attribution not required. Not allowed: selling or distributing it unaltered, misleading use, recognisable trademarks/logos/brands used for goods or services, recognisable people in immoral or illegal uses. Check the clip for people and logos before it runs as an ad.';
export const AI_GAP = 'AI-generated footage isn\'t available: none of our keys reach a video model (the Gemini key lists no Veo model)';

/** Width, height (after rotation), duration and fps of a video file. */
export function probe(file) {
  const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate:stream_side_data=rotation:stream_tags=rotate:format=duration', '-of', 'json', file]).toString());
  const s = j.streams?.[0] ?? {};
  const rot = Math.abs(Number(s.side_data_list?.find((d) => d.rotation != null)?.rotation ?? s.tags?.rotate ?? 0)) % 180;
  const [a, b] = String(s.r_frame_rate ?? '30/1').split('/').map(Number);
  return { w: rot === 90 ? s.height : s.width, h: rot === 90 ? s.width : s.height, dur: Number(j.format?.duration ?? 0), fps: b ? a / b : 30 };
}

/**
 * Resolve every scene's footage. Returns { short (scenes that lost their footage fall back to
 * motion graphics), footage: Map(scene index → { spec, file, src, credit }), notes, credits }.
 */
export async function resolveFootage(short, { root = '.', env = process.env, log = () => {}, fetchImpl = fetch, hasFfmpeg = true } = {}) {
  const dir = join(root, 'social/footage');
  const credits = readJson(join(dir, 'credits.json'), {});
  const scenes = [];
  const footage = new Map();
  const notes = [];
  const out = [];
  for (const [i, sc] of (short.scenes ?? []).entries()) {
    const spec = footageSpec(sc);
    if (!spec) { scenes.push(sc); continue; }
    const n = i + 1;
    let got = null, src = null;
    try {
      if (!hasFfmpeg) got = { miss: 'ffmpeg isn\'t installed, so footage can\'t be decoded' };
      else if (spec.source === 'company-real') got = companyReal(spec, dir, credits, n);
      else if (spec.source === 'screen-recording') got = await screenRecording(spec, dir, n, log);
      else if (spec.source === 'stock') got = await stock(spec, dir, n, env, fetchImpl, log);
      else got = { miss: AI_GAP };
      if (!got.miss) { src = probe(got.file); if (!src.w || !src.dur) got = { miss: `${got.credit.file} has no readable video` }; }
    } catch (e) {
      got = { miss: `${spec.source} failed (${String(e.message).split('\n')[0].slice(0, 160)})` };
    }
    if (got.miss) {
      const fb = fallbackScene(sc);
      notes.push(`footage: scene ${n} (${sc.kind}) fell back to a ${fb.kind} scene: ${got.miss}`);
      scenes.push(fb);
      continue;
    }
    const c = { ...got.credit, range: `${spec.from}–${spec.to ?? '…'}s` };
    footage.set(i, { spec, file: got.file, src, credit: c });
    out.push(c);
    scenes.push(sc);
  }
  return { short: { ...short, scenes }, footage, notes, credits: out };
}

/* ---------------- company-real ---------------- */

function companyReal(spec, dir, credits, n) {
  const file = join(dir, spec.file);
  if (!existsSync(file)) return { miss: `no social/footage/${spec.file}` };
  const c = credits[spec.file] ?? {};
  return {
    file,
    credit: credit({
      scene: n, source: c.source ?? 'company-real', file: `social/footage/${spec.file}`, origin: c.origin ?? null, by: c.by ?? null,
      license: c.license ?? 'Supplied by the company as its own footage (their rights to use it in ads)', commercial: c.commercial ?? true,
      attribution: c.attribution ?? null, note: c.note ?? (credits[spec.file] ? null : 'no entry in social/footage/credits.json: say who shot it and that it may run in ads'),
    }),
  };
}

/* ---------------- screen recording ---------------- */

const recKey = (r) => createHash('sha1').update(JSON.stringify({ url: r.url, steps: r.steps ?? [], viewport: r.viewport ?? null, engine: r.engine ?? 'stepped', dpr: r.dpr ?? null })).digest('hex').slice(0, 12);

async function screenRecording(spec, dir, n, log) {
  const r = spec.record;
  const key = recKey(r);
  const file = join(dir, 'recorded', `${key}.mp4`);
  const meta = join(dir, 'recorded', `${key}.json`);
  if (!existsSync(file)) {
    mkdirSync(join(dir, 'recorded'), { recursive: true });
    log(`footage: recording ${r.url} headlessly (${r.engine ?? 'stepped'})`);
    const engine = r.engine === 'playwright' ? recordPlaywright : recordStepped;
    await engine(r, file);
    writeFileSync(meta, JSON.stringify({ url: r.url, steps: r.steps ?? [], engine: r.engine ?? 'stepped', recorded: today() }, null, 2));
  }
  const m = readJson(meta, {});
  return {
    file,
    credit: credit({
      scene: n, source: 'screen-recording', file: `social/footage/recorded/${key}.mp4`, origin: r.url, by: `recorded ${m.recorded ?? today()} (${m.engine ?? 'stepped'})`,
      license: 'The company\'s own site or product, recorded from its public page', commercial: true, attribution: null,
      terms: 'Screen recordings: record only a site or product the company owns, or has permission to show; third-party content inside it (logos, quotes, photos) keeps its own rights.',
    }),
  };
}

// Steps run in the page: scroll px over s seconds (eased), scroll an element to the top, click, hover, wait.
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

/** Frame-by-frame capture with Puppeteer (already the engine's browser): crisp, deterministic scroll. */
export async function recordStepped(r, file, { fps = 30 } = {}) {
  const { default: puppeteer } = await import('puppeteer');
  const vw = r.viewport?.w ?? 430, vh = r.viewport?.h ?? 932, dpr = r.dpr ?? 2.5;
  const browser = await puppeteer.launch({ headless: true }); // never a visible browser
  const tmp = `${file}.frames`;
  rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: vw, height: vh, deviceScaleFactor: dpr, isMobile: vw < 700, hasTouch: vw < 700 });
    await page.goto(r.url, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.body.style.scrollBehavior = 'auto'; });
    await sleep(800);
    let k = 0;
    const shot = () => page.screenshot({ path: join(tmp, `f${String(k++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    const hold = async (s) => { const n = Math.round(s * fps); for (let i = 0; i < n; i++) { await shot(); await sleep(1000 / fps / 2); } };
    const scrollBy = async (px, s) => {
      const from = await page.evaluate(() => window.scrollY);
      const n = Math.max(1, Math.round(s * fps));
      for (let i = 1; i <= n; i++) { await page.evaluate((y) => window.scrollTo(0, y), from + px * ease(i / n)); await shot(); }
    };
    for (const st of r.steps?.length ? r.steps : [{ wait: 0.8 }, { scroll: vh * 1.6, s: 3 }, { wait: 0.6 }]) {
      if (st.wait != null) await hold(st.wait);
      else if (st.scroll != null) await scrollBy(st.scroll, st.s ?? 2);
      else if (st.to) {
        const y = await page.evaluate((sel) => { const e = document.querySelector(sel); return e ? e.getBoundingClientRect().top - 90 : 0; }, st.to);
        await scrollBy(y, st.s ?? 1.2);
      } else if (st.click) { await page.click(st.click).catch(() => {}); await hold(st.s ?? 0.8); }
      else if (st.hover) { await page.hover(st.hover).catch(() => {}); await hold(st.s ?? 0.5); }
    }
    ff(['-framerate', String(fps), '-i', join(tmp, 'f%05d.jpg'), '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-crf', '15', '-pix_fmt', 'yuv420p', file]);
  } finally {
    await browser.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}

/** Playwright's recordVideo, when Playwright is installed: real time, the page's own animations. */
export async function recordPlaywright(r, file) {
  let pw;
  try { pw = await import('playwright'); } catch { throw new Error('Playwright isn\'t installed (npm i -D playwright), or use "engine": "stepped"'); }
  const vw = r.viewport?.w ?? 430, vh = r.viewport?.h ?? 932;
  const tmp = `${file}.video`;
  rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  const browser = await pw.chromium.launch({ headless: true }); // never a visible browser
  try {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, isMobile: vw < 700, hasTouch: vw < 700, recordVideo: { dir: tmp, size: { width: vw, height: vh } } });
    const t0 = Date.now();
    const page = await ctx.newPage();
    await page.goto(r.url, { waitUntil: 'networkidle', timeout: 60000 });
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    await page.waitForTimeout(800);
    const lead = (Date.now() - t0) / 1000;
    let length = 0;
    const scrollBy = async (px, s) => {
      await page.evaluate(([d, ms]) => new Promise((done) => {
        const from = window.scrollY, t = performance.now();
        const e = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
        const tick = (now) => { const p = Math.min(1, (now - t) / ms); window.scrollTo(0, from + d * e(p)); if (p < 1) requestAnimationFrame(tick); else done(); };
        requestAnimationFrame(tick);
      }), [px, s * 1000]);
      length += s;
    };
    for (const st of r.steps?.length ? r.steps : [{ wait: 0.8 }, { scroll: vh * 1.6, s: 3 }, { wait: 0.6 }]) {
      if (st.wait != null) { await page.waitForTimeout(st.wait * 1000); length += st.wait; }
      else if (st.scroll != null) await scrollBy(st.scroll, st.s ?? 2);
      else if (st.to) { const y = await page.evaluate((sel) => document.querySelector(sel)?.getBoundingClientRect().top - 90 || 0, st.to); await scrollBy(y, st.s ?? 1.2); }
      else if (st.click) { await page.click(st.click).catch(() => {}); await page.waitForTimeout((st.s ?? 0.8) * 1000); length += st.s ?? 0.8; }
      else if (st.hover) { await page.hover(st.hover).catch(() => {}); await page.waitForTimeout((st.s ?? 0.5) * 1000); length += st.s ?? 0.5; }
    }
    const video = page.video();
    await ctx.close();
    const webm = await video.path();
    ff(['-ss', String(lead), '-i', webm, '-t', String(length + 0.2), '-c:v', 'libx264', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', '30', file]);
  } finally {
    await browser.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}

/* ---------------- stock ---------------- */

async function stock(spec, dir, n, env, fetchImpl, log) {
  const q = String(spec.stock.q).trim();
  const pick = spec.stock.pick ?? 0;
  const orientation = spec.stock.orientation ?? 'any';
  const sdir = join(dir, 'stock');
  const indexFile = join(sdir, 'index.json');
  const index = readJson(indexFile, {});
  const key = `pixabay|${q}|${orientation}|${pick}`;
  let hit = index[key];
  if (!hit || !existsSync(join(sdir, hit.file))) {
    const apiKey = env.PIXABAY_API_KEY;
    if (!apiKey) return { miss: 'no PIXABAY_API_KEY for stock footage' };
    const res = await fetchImpl(`https://pixabay.com/api/videos/?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(q)}&per_page=30&safesearch=true&video_type=film`, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) return { miss: `Pixabay search answered ${res.status}` };
    const hits = pickOrder((await res.json()).hits ?? [], orientation);
    const h = hits[pick];
    if (!h) return { miss: `Pixabay has no ${orientation === 'any' ? '' : `${orientation} `}video for "${q}" at pick ${pick}` };
    const v = bestRendition(h.videos);
    if (!v) return { miss: `Pixabay video ${h.id} has no downloadable file` };
    mkdirSync(sdir, { recursive: true });
    const fileName = `pixabay-${h.id}.mp4`;
    log(`footage: stock "${q}" → Pixabay ${h.id} (${v.width}×${v.height})`);
    const bytes = new Uint8Array(await (await fetchImpl(v.url, { signal: AbortSignal.timeout(120000) })).arrayBuffer());
    writeFileSync(join(sdir, fileName), bytes);
    hit = { file: fileName, id: h.id, page: h.pageURL, user: h.user, tags: h.tags, w: v.width, h: v.height, duration: h.duration, retrieved: today() };
    index[key] = hit;
    writeFileSync(indexFile, JSON.stringify(index, null, 2));
  }
  return {
    file: join(sdir, hit.file),
    credit: credit({
      scene: n, source: 'stock', file: `social/footage/stock/${hit.file}`, origin: hit.page, by: `${hit.user} on Pixabay`,
      license: 'Pixabay Content License', commercial: true, attribution: 'not required', terms: PIXABAY_TERMS, retrieved: hit.retrieved,
    }),
  };
}

/** Pixabay hits in the order a pick indexes: the wanted orientation first, then the rest. */
export function pickOrder(hits, orientation = 'any') {
  const shape = (h) => { const v = bestRendition(h.videos); return !v ? 'none' : v.height > v.width ? 'vertical' : 'horizontal'; };
  const ok = hits.filter((h) => shape(h) !== 'none');
  if (orientation === 'any') return ok;
  return [...ok.filter((h) => shape(h) === orientation), ...ok.filter((h) => shape(h) !== orientation)];
}
/** The biggest rendition up to 4K short side... in practice large (1920 or 3840) else medium. */
export function bestRendition(videos = {}) {
  for (const k of ['large', 'medium', 'small']) { const v = videos[k]; if (v?.url && v.width) return v; }
  return null;
}

/* ---------------- frames ---------------- */

/**
 * Decode a clip's range at fps, reframed to size: crop (source px) then scale. Writes
 * dir/f00000.jpg… and returns how many frames it made (ffmpeg may land one off the plan).
 */
export function extractFrames({ file, from, len, crop, size, fps, dir }) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  ff(['-ss', String(from), '-i', file, '-t', String(len), '-an',
    '-vf', `fps=${fps},crop=${crop.w}:${crop.h}:${crop.x}:${crop.y},scale=${size.w}:${size.h}:flags=lanczos,setsar=1`,
    '-q:v', '2', '-start_number', '0', join(dir, 'f%05d.jpg')]);
  return readdirSync(dir).filter((f) => /^f\d+\.jpg$/.test(f)).length;
}

/** Extracted frames as small grey images (1/factor of size): [Uint8Array], for motion and contrast. */
export function greyFrames(dir, n, size, factor = 4) {
  const w = Math.max(2, Math.round(size.w / factor)), h = Math.max(2, Math.round(size.h / factor));
  const buf = execFileSync('ffmpeg', ['-loglevel', 'error', '-start_number', '0', '-i', join(dir, 'f%05d.jpg'), '-frames:v', String(n), '-vf', `scale=${w}:${h}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 });
  const frames = [];
  for (let i = 0; i + w * h <= buf.length; i += w * h) frames.push(buf.subarray(i, i + w * h));
  return { frames, w, h, factor: size.w / w };
}
