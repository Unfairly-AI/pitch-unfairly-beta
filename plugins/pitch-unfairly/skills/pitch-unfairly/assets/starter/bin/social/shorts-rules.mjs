// Every number the shorts engine checks against, in one place. These are the playbook's
// numbers, not opinions. They're tuned on the Steal videos corpus (Dec 2026): 1,294 videos
// watched from 120 companies' YouTube channels and ad libraries, 674 of them Shorts, each
// Short's views compared with its own channel's median (unfairly.ai/steal/videos/playbook).
// They say what the best brands do, not what causes views. Change them here and only here;
// a campaign can override any of them per short with "rules": { ... }.
//
// Times are seconds. Fractions are of the canvas (so one rule holds at 1080×1920 and 1440×2560).

export const SHORTS_RULES = Object.freeze({
  // --- the hook ---
  // The hook's text is on screen from the first frame and fully legible by this second.
  // Platforms report most swipe-aways in the first second; a hook that types itself on
  // loses the viewer before it's read. Corpus: 86% of Shorts have text in frame one.
  hook_visible_by_s: 0.5,
  // The first scene (the hook) runs at most this long before the first cut.
  hook_max_s: 3,

  // --- pacing ---
  // The longest stretch with no visual change (a cut, or something moving into place).
  // Captions changing don't count: the picture has to change. Corpus: the top third of Shorts
  // cut 3.2 times per 10s (about every 3s); 1 cut or fewer per 10s is the weakest band.
  max_hold_s: 3.5,
  // Scene cuts per 10 seconds, at least (a warning, since motion inside a scene also counts).
  min_cuts_per_10s: 2.5,

  // --- length ---
  // The playbook's band for a short, inside whatever the platform itself allows. Corpus:
  // above-median Shorts run 18–58s (p25–p75); consumer Shorts median 21s, B2B 42s.
  length_min_s: 15,
  length_max_s: 45,

  // --- the brand and the ask ---
  // The brand (mark or wordmark) is on screen by this second. Corpus: 53% of the top third of
  // Shorts brand by 2s, and they show the product at a median 1s (vs 4s for the bottom third).
  // Ads are the exception: see AD_RULES.
  brand_by_s: 2,
  // The CTA scene is the last scene, and it is on screen for the whole of the last N seconds:
  // the short ends on the ask, held long enough to act on. Corpus: 61% of ad CTAs and 59% of
  // Short CTAs land in the last 3s.
  cta_last_s: 3,

  // --- captions ---
  // Burned-in captions show 2–5 words at a time, never more than this many characters.
  caption_min_words: 2,
  caption_max_words: 5,
  caption_max_chars: 26,
  // A caption stays up at least this long (a flash can't be read)...
  caption_min_s: 0.45,
  // ...and a pause in the voice longer than this starts a new caption.
  caption_gap_s: 0.35,
  // Captions sit at the bottom of the safe area, in a band this tall (fraction of height).
  caption_band_frac: 0.1,
  // Reading speed used to time captions when there is no voice (or the voice has no word
  // timings): about 2.6 words a second, a brisk but comfortable read.
  read_wps: 2.6,

  // --- the platform's UI ---
  // Every 9:16 feed covers the right edge with its action rail (like, comment, share). The
  // registry's zones hold first; this is the least the rail is given on top of them.
  ui_right_min_frac: 0.12,

  // --- sound ---
  // Loudness of the final mix (integrated LUFS) and its true-peak ceiling (dBTP). -14 LUFS is
  // what YouTube, TikTok and Instagram normalise to.
  loudness_lufs: -14,
  true_peak_db: -1.5,
  // The music bed's level relative to the voice (dB): on its own, and ducked while the voice speaks.
  music_under_voice_db: -18,
  music_alone_db: -8,
  // A voiced scene runs at least as long as its voice plus this gap before the next scene's
  // voice (the picture may cut while the last word rings out)...
  voice_gap_s: 0.2,
  // ...and the last scene holds this long after its voice ends.
  voice_tail_s: 0.35,
});

// Paid placements differ from organic ones. Corpus (270 ads read): ads that brand at 3–5s
// are 8x likelier to score 9/10 than ads with the logo in frame one (16% vs 2%), so an ad
// lets the hook land first and brands by 5s. Six-second bumpers scored a median 5/10, so ads
// run at least 10s.
export const AD_RULES = Object.freeze({
  brand_by_s: 5,
  brand_not_before_s: 1,
  length_min_s: 10,
});

/** The rules for one short: the defaults with the short's own "rules" on top. */
export function rulesFor(short = {}) {
  return { ...SHORTS_RULES, ...(short.rules ?? {}) };
}

/**
 * The rules for one render, given the formats it's delivered as: when every one is a paid
 * placement (surface "ad"), the ad rules apply under the short's own overrides.
 */
export function rulesForSpecs(short = {}, specs = []) {
  const paid = specs.length > 0 && specs.every((s) => s.surface === 'ad');
  return paid ? { ...SHORTS_RULES, ...AD_RULES, ...(short.rules ?? {}) } : rulesFor(short);
}
