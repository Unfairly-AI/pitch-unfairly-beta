// Check social/campaign.json without rendering: the angles, the cards, the banned phrases,
// and every line of copy against the registry's text limits for its platform, and each short's
// planned timeline (timed at reading speed: the voice can only stretch it).   npm run social:check
import { readFileSync } from 'node:fs';
import { campaignProblems, copyProblems } from './social/campaign.mjs';
import { chooseFormats } from './social/page.mjs';
import { loadRegistry } from './social/registry.mjs';
import { rulesForSpecs } from './social/shorts-rules.mjs';
import { planChecks, planTimeline, readSeconds, resolveShortFormats, voiceClips } from './social/shorts.mjs';

let c;
try { c = JSON.parse(readFileSync('social/campaign.json', 'utf8')); } catch (e) { console.error(`✗ social/campaign.json: ${e.message}. Start one with npm run social:new.`); process.exit(1); }
const { formats } = chooseFormats(c);
const { formats: all } = chooseFormats({ formats: {} });
const problems = [...campaignProblems(c, { root: '.' }), ...copyProblems(c, all).problems];
const { rows } = copyProblems(c, all);
for (const r of rows) console.log(`  ${r.n <= r.max ? '✓' : '✗'} ${r.where}: ${r.n}/${r.max}${r.truncates_at ? ` (about ${r.truncates_at} show before "more")` : ''}`);
console.log(`${formats.length} formats selected: ${[...new Set(formats.map((s) => s.platform))].join(', ')}.`);
// Shorts: the plan at reading speed. A voice that runs longer stretches its scenes, so a short that
// passes here can still fail after the voice is made; social:build checks the real thing.
if (!problems.length) {
  const registry = loadRegistry().formats;
  for (const short of c.shorts ?? []) {
    const { formats: specs } = resolveShortFormats(short, registry);
    const rules = rulesForSpecs(short, specs); // paid-only shorts get the ad rules
    const plan = planTimeline(short, voiceClips(short).map((x) => ({ ...x, dur: readSeconds(x.text, rules) })), rules);
    console.log(`short ${short.id}: ${plan.total.toFixed(1)}s at reading speed, ${plan.scenes.map((x) => `${x.kind} ${(x.end - x.start).toFixed(1)}s`).join(' → ')}; ${specs.map((x) => x.id).join(', ')}`);
    for (const ch of planChecks({ plan, specs, rules })) {
      console.log(`  ${ch.ok ? (ch.warn ? '!' : '✓') : '✗'} ${ch.m}`);
      if (!ch.ok) problems.push(`short ${short.id}: ${ch.m}`);
    }
  }
}
if (problems.length) { console.error(`✗ ${problems.length} problem(s):\n${problems.map((p) => `  ${p}`).join('\n')}`); process.exit(1); }
console.log('✓ campaign.json is ready to render.');
