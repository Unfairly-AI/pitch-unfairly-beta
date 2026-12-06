# Social: posts and ads for every platform

The social engine renders one campaign to every placement a brand posts or advertises in:
Instagram, Facebook, Threads, LinkedIn, X, TikTok, YouTube, Pinterest, Snapchat, Google Ads and
Reddit. That's 186 formats, each at its exact canvas, inside its safe zone, under its file and
length limits, with copy checked against its character limits. Every number comes from the
platform's own documentation; `npm run social:formats -- --sources` prints them with their links.

You write the campaign (the angles, the product moments, the copy). The engine lays out every
format from its spec, renders it, and checks it. Nothing is placed by hand.

## The loop

1. **`npm run social:new`** writes `social/` from the example: `campaign.json`, `styles.css` and
   one example moment in `moments/`.
2. **Write the campaign** (below). Pick the formats in `formats.include`: `["linkedin.*",
   "instagram.*"]`, or leave it empty for all of them. `npm run social:formats -- linkedin` lists
   what a pattern selects.
3. **`npm run social:check`** checks the campaign without rendering: every angle has the copy each
   size needs, nothing uses a banned phrase, and every line of copy fits the tightest limit
   among the placements it runs in.
4. **`npm run social:build -- --stills`** lays out and checks every format as an image, fast.
   Open `artifacts/social/sheets/<platform>.png` and look at every one. The checks prove sizes,
   limits, safe zones and collisions; only your eyes prove it's good.
5. **`npm run social:build`** renders the videos too (needs `ffmpeg`), stitches document PDFs,
   and writes `artifacts/social/REPORT.md`. Every file is checked again after encoding.

The upload-ready files land in `artifacts/social/<platform>/<format>/`: `A.png`, `A.mp4`,
`card1.png`…, `document.pdf`. `previews/` holds looping GIFs for email and chat.

## campaign.json

```json
{
  "engine": "social@1.2",
  "url": "example.com",
  "cta": "Book a demo",
  "offer": "One line that says what happens when they click.",
  "avoid": ["seamless", "game-changer"],
  "formats": { "include": ["linkedin.*", "instagram.*"] },
  "angles": {
    "A": {
      "head": "The headline for big formats.", "ac": "Its accent line.",
      "sub": "One sentence that makes it concrete.",
      "short": "The same idea, shorter.", "shortAc": "For small formats.",
      "micro": "One line for 320×50",
      "note": "Example data", "tint": "var(--c-yellow)", "dark": false, "moment": "metric"
    }
  },
  "cards": [{ "head": "The hook", "ac": "…", "sub": "…" }, { "angle": "A" }, { "close": true, "head": "The next step", "ac": "…" }],
  "copy": { "linkedin": { "ad": { "A": { "primary": "…", "headline": "…" } } } }
}
```

- **An angle is one idea** said at three lengths. `head` + `ac` carry big formats; `short` +
  `shortAc` carry covers, thumbnails and small ads; `micro` (40 characters at most) carries the
  320×50 strip. Write all three; the engine picks by the room each format has.
- **`moment`** names the file in `social/moments/` that draws the product moment for this angle.
  `tint` colours the block behind it; use the kit's tokens (`var(--surface)`,
  `var(--c-<extra>)`, `var(--night)` with `"dark": true`).
- **`cards`** is the carousel and document sequence (LinkedIn documents become a PDF). A card is
  a hook (`head`, `ac`, `sub`), an angle (`{ "angle": "A" }`, shown with its moment), or the
  close (`"close": true`).
- **`copy`** is keyed by platform (`"instagram"`) or by a format pattern
  (`"facebook.ad.reels.*"`), then `organic` or `ad`, then the angle. Field names are the
  registry's: `primary`, `headline`, `description`, and so on. When one line can't fit every
  placement (Facebook Reels ads cut primary text at 40 characters), give that placement its own
  pattern. The check names the format whose limit you hit.

## Moments: the product, moving

A moment is the real product doing the one thing the angle claims: the panel that shows who
read the proposal, the calculator answering back, the dashboard filling in. It is HTML you write
in `social/moments/<name>.js`, styled in `social/styles.css` with the brand tokens:

```js
SOCIAL.moment('metric', {
  w: 600, h: 440, end: 3.2,            // design size (the engine scales it), when its story ends
  html: `<div class="m-card"><p class="m-n"><span data-k="n">0</span>%</p></div>`,
  update(t, root) {                     // draw the moment at t seconds: pure, so frames are exact
    const { k, q, E } = SOCIAL.anim;
    q(root, 'n').textContent = Math.round(84 * k(t, 0.3, 1.8, E.out));
  },
});
```

- **Real product only.** Rebuild the product's own screens and panels, with its own colours and
  numbers, or use its real screenshots (`social/assets/`). Never draw an imitation of a product.
  Example data says so in the angle's `note`.
- **The story fits in four seconds and reads with the sound off.** One change at a time, each
  one visible: a row arrives, a number counts, a bar fills, a step ticks.
- **`update` is a pure function of `t`.** No timers, no `requestAnimationFrame`, no randomness:
  the renderer seeks frame by frame. Use `SOCIAL.anim`: `k(t, at, dur, ease)` for a step's
  progress, `show(node, x)` to fade one in, `lerp`, `E.out`/`E.expo`/`E.inOut`/`E.back`.
- **Design it at one size.** The engine scales the moment into every format; keep its text
  large enough to read at a third of its size.

## Shorts: 15 to 45 seconds of timed scenes

A short is not an animated ad. It's a 9:16 video for TikTok, YouTube Shorts and Reels, made of
scenes that cut every few seconds, with captions burned in because most people watch with the
sound off, an optional voiceover the captions follow word by word, and an optional music bed.

```json
"shorts": [{
  "id": "S1",
  "formats": ["tiktok.feed.video", "youtube.shorts.video", "instagram.reels"],
  "hook": { "text": "Buyers decide before the demo.", "device": "text-slam" },
  "scenes": [
    { "s": 2.6, "kind": "hook", "head": "Buyers decide", "ac": "before the demo.", "say": "Buyers decide before the demo." },
    { "s": 3, "kind": "point", "head": "They read what you sent.", "ac": "Then they forward it.", "say": "…" },
    { "s": 3.5, "kind": "moment", "moment": "metric", "head": "So show it working.", "note": "Example data", "transition": "push", "say": "…" },
    { "s": 3, "kind": "proof", "head": "84%", "sub": "One number they can repeat to their boss.", "note": "Example data", "say": "…" },
    { "s": 3, "kind": "cta", "head": "Make the first second count.", "say": "Book a demo. We'll build yours." }
  ],
  "voice": { "provider": "elevenlabs" },
  "captions": "burned",
  "music": { "provider": "lyria", "mood": "confident, modern", "energy": "mid" }
}]
```

- **Scenes** run in order, each for `s` seconds. The first is the `hook`, the last the `cta`.
  Between them: `point` (one statement, `head` + `ac`, optional `sub`), `moment` (a product
  moment from `social/moments/`, the same files the ads use, with an optional `head`), and
  `proof` (a number or a short claim in `head`, what it means in `sub`, its source or
  "Example data" in `note`; a number counts up to itself). Each kind has its own layout and
  backdrop in the brand's tokens, so every cut changes the whole frame.
- **The hook's words are on screen from the first frame.** `text-slam` lands them hard;
  `stat` adds a big number above (`"stat": "3×"`); `plain` just shows them. Nothing types on.
- **Transitions** are cuts. `"transition": "push"` or `"whip"` on a scene (or on the short, for
  all of them) moves it in instead. Use them sparingly: a cut is faster.
- **`say`** is what the voice says during that scene. The scene stretches if its voice runs
  longer than `s`; it never cuts the voice off. One `voice.script` for the whole short works
  too: then every scene stretches in proportion.
- **Voice providers:** `elevenlabs` (needs `ELEVENLABS_API_KEY`; real word timings, so captions
  land on the word; set `voice.voice` to a voice id), `gemini-tts` (needs `GEMINI_API_KEY`; it
  returns no timings, so captions are spread over each clip by characters, and the report says
  so; `voice.voice` names a Gemini voice such as `Kore`), or `none`. Without the key, the short
  renders with no voice and a note, never a failure. `voice.speed` (0.8 to 1.5) plays it faster
  or slower without changing its pitch; most voiceovers on Shorts run a little fast. Audio is
  cached by what was said, so a re-render doesn't pay twice.
  Write `say` as it should read on screen. When a word is said differently from how it's written,
  `voice.pronounce` maps it: `{ "unfairly.ai": "unfairly dot A I" }`. The voice says the
  mapping and the captions keep the written word.
- **Captions** come from the same words, 2 to 5 at a time, split where the sentence breaks, the
  spoken word lit. They sit at the bottom of the area every chosen platform keeps clear: above
  TikTok's caption and music line, left of the like-and-share rail, inside Reels' 35% bottom
  margin. `captions.srt` lands next to the video for platforms that take a caption file.
  With `"provider": "none"`, captions still run, timed at reading speed.
- **Music** is generated for the short, or a file you own. Either way it fills the short's
  length, fades out, ducks under the voice, and the whole mix is normalised to −14 LUFS. See
  [Music for shorts](#music-for-shorts).

`npm run social:check` prints each short's planned timeline and its checks at reading speed.
`npm run social:build -- --shorts` renders only the shorts (`--shorts S1` for one); a full
build renders them with everything else. Each short writes
`artifacts/social/shorts/<id>/`: `<format>.mp4` for every format, `poster.jpg`, `captions.srt`
and `frames/` with one frame per scene. `artifacts/social/sheets/shorts.png` puts every short's
frames side by side, and `artifacts/social/shorts/index.html` plays them.

**The checks** are the playbook's numbers, tuned on 1,294 videos from 120 brands (the Steal videos
playbook), all in `bin/social/shorts-rules.mjs`: the hook's text legible by 0.5s and the first cut
by 3s; never more than 3.5s without the picture changing, and a warning under 2.5 cuts per 10s;
the brand on screen by 2s; the CTA up for the whole of the last 3 seconds; 15 to 45 seconds,
inside each platform's own limits; every caption inside every platform's safe area; loudness on
target. A short delivered only to paid placements is an ad and follows the ad rules: the hook
lands before the logo (a warning if the logo is in frame one), the brand by 5s, at least 10
seconds. A short that needs different numbers says so in `"rules": { "max_hold_s": 4 }`.

What the corpus says to make, beyond what's checked: open on a pattern interrupt or a skit
rather than an interview; show the product in the first second; use the company's own footage
of its people and product (stock came last of every footage type); and score it with original
music rather than a stock bed (`music.mjs` generates one).

Watch every short with the sound off before you hand it over, then once with it on. The checks
prove timing and placement; only watching proves it holds attention.

### Music for shorts

```json
"music": "none"
"music": "bed.mp3"
"music": { "file": "bed.mp3", "source": "Epidemic Sound", "license": "Commercial plan, account …" }
"music": { "provider": "lyria", "mood": "warm, hopeful", "energy": "low|mid|high", "bpm": 100,
           "prompt": "soft synth pads, light percussion", "beat_sync": true }
```

- **`provider: "lyria"`** generates an instrumental bed with Google Lyria through the Gemini API
  (`GEMINI_API_KEY`, paid tier). A short of 29 s or less uses `lyria-3-clip-preview` (a 30 s clip,
  about $0.04); a longer one uses `lyria-3.5` (a minute or more, about $0.08). `model` picks one
  by hand. The prompt always asks for no vocals and an open midrange, so the bed doesn't fight
  the voice. With no `bpm`, energy picks one: low 85, mid 105, high 124.
- **The track is kept** in `social/music/<hash>.mp3`, with `<hash>.json` beside it holding the
  prompt, model, date and license. The hash covers everything that changes the music, so a
  re-render reuses the same track. Commit `social/music/`: generation isn't repeatable, and an ad
  should keep running with the audio it was approved with.
- **Length.** The bed starts on its first beat and is cut to the short's length. A track that's
  too short loops whole bars with a 60 ms crossfade, or loops with a 1 s crossfade when no tempo
  is found.
- **Beat sync** is on by default. Lyria returns no tempo, so the engine measures one from the
  audio with ffmpeg and an onset autocorrelation, preferring a clear peak near the tempo it asked
  for. Each cut then moves to the nearest beat. A cut never moves so far that it clips a scene's
  voice, the hook stays under 3 s when it can, and the CTA never gets shorter. It needs a `say`
  per scene; a single script for the whole short keeps its cuts where they are. Turn it off with
  `"beat_sync": false`. Files you supply sync too when a tempo is found.
- **Provenance.** Each short writes `credits.txt` next to its mp4s: the track, its source,
  model, prompt, date, tempo and license. REPORT.md gives the same in one line. Ad platforms and
  rights disputes ask where the music came from, so keep the file with the video.
- **No key, a failed request, or no ffmpeg** renders the short with no music and a note. The build
  never fails because of music.
- **The mix.** The voice is set to −16 LUFS. The bed sits 8 dB under it on its own and ducks
  about 10 dB more while the voice speaks: sidechain ratio 3, threshold 0.025, 700 ms release, so
  it doesn't swell into the pauses between lines. The bed also gives up 4 dB at 2 kHz, where the
  voice is. At the end it fades over 1.5 s. On the example short, the bed measured about 21 dB
  under the voice while she speaks and about 10 dB under in the gaps.

**Which music, and why.** The short is a customer's ad, so the music has to be cleared for paid
use on TikTok, Meta and YouTube, it can't draw a Content ID claim, and an engine has to be able
to get it without a person in the loop. Checked 2026-12-04:

| Source | Paid ads | Content ID risk | API | Cost |
|---|---|---|---|---|
| **Google Lyria** (default) | Gemini API terms: Google claims no ownership of output, user responsible for use. Ads not named, not excluded | Low but not zero. SynthID watermark, nobody registers the track, but Google may give someone similar output | Public, paid tier (`/v1beta/interactions`) | $0.04 a clip, $0.08 a song |
| **File you license** (fallback) | Whatever your plan says. Epidemic Sound, Artlist and Soundstripe business plans cover ads | Managed: Epidemic and Soundstripe clear claims per channel or video | None needed | Your subscription |
| Epidemic Sound Partner API | Partner agreement. The free key is prototype-only | Safelisting API clears YouTube, TikTok and Instagram | Partner-only | Sales |
| Soundstripe / Artlist API | Partner or enterprise deal | Release codes (Soundstripe), Clearlist (Artlist) | Partner-only | Sales |
| ElevenLabs Music | Commercial on paid plans. Reselling or generating for third parties needs Enterprise | Not addressed | Public (`/v1/music`) | Plan |
| Pixabay | Content License allows commercial use | Real: some contributors register tracks with Content ID | **The API serves no music**, only images and video, and bulk downloading is banned | Free |
| YouTube Audio Library | YouTube only | None on YouTube | None. It lives in YouTube Studio | Free |
| CC0 (Freesound, FMA) | Free, no warranty | Uploaders can mislabel or register tracks | Freesound's API is non-commercial | Free |

So the default is **Lyria**. Its output belongs to whoever generates it, nobody else registers it,
it costs cents, and the engine can call it. The fallback is **a file the customer licenses from
Epidemic Sound (or Artlist or Soundstripe)**, given as `{ "file", "source", "license" }`. Use it
for ads under strict brand or legal review. Those services also clear claims per channel. Lyria's
gaps: no page names advertising explicitly, there's no claim-clearing service, and Google may
make similar music for someone else. Keep `credits.txt` as the record. When we can sign a
partner agreement, an Epidemic Sound provider (search by mood and BPM, plus safelisting) is the
integration to add. Don't scrape Pixabay's music: its API doesn't serve it, and its terms ban bulk
downloading.

**Defaults, from the corpus.** A study of 120 top brands' Shorts found sound on almost every one:
voice-led 65%, music-led 31%, trending sound 3%, none 1%. Among shorts where the music could be
labelled, only 3% had none. The top third by lift skewed further toward voice-led (73% against 63%
in the bottom third). So the example short ships with a generated bed under the voice
(`reports/steal-videos/stats.json` in unfairly-app's steal-videos study). The music label is
unknown for 85% of that corpus, and the study measured no levels. The ducking numbers above are
tuned by ear and by measurement on one short. Treat mood, energy and levels as provisional until
a study measures them. A short with no `music` field still gets none: generation costs money and
needs a key, so it's opt-in.

### Footage: real video under the type

A scene can play real video. `"kind": "clip"` makes footage the scene (a short headline over it),
and `"footage"` on a `hook`, `point`, `proof` or `cta` puts footage behind that scene's own layout.

```json
{ "s": 3, "kind": "clip", "head": "We check every piece.", "footage": "review.mp4", "say": "…" },
{ "s": 2.6, "kind": "hook", "head": "Made with AI.", "footage": { "file": "team.mp4", "from": 2, "focus": [0.4, 0.5] } },
{ "s": 3, "kind": "clip", "head": "One idea.", "footage": { "record": { "url": "https://example.com", "steps": [{ "wait": 0.4 }, { "scroll": 900, "s": 3 }] } } },
{ "s": 3, "kind": "clip", "head": "…", "footage": { "stock": { "q": "designer at a desk", "orientation": "vertical" } } }
```

- **Where it comes from**, in order of preference: the company's own video in `social/footage/`
  (a file name: the default), a screen recording of the company's own site or product
  (`record`: a url and a scripted path of `wait`, `scroll` px over `s` seconds, `to` a selector,
  `click`, `hover`; recorded headlessly, never in a visible browser; `"engine": "playwright"`
  uses Playwright's recordVideo when it's installed, the default steps Puppeteer frame by frame,
  which is sharper and repeatable), or stock (`stock`: Pixabay, needs `PIXABAY_API_KEY`).
  AI-generated footage isn't available yet. Recordings and stock land in `social/footage/recorded/`
  and `social/footage/stock/` and are reused, so a re-render shows the same pixels.
- **Credits.** Every clip is credited in `REPORT.md` and `shorts/<id>/credits.json`: source, file,
  where it came from, licence, whether commercial use is allowed. Say who shot the company's own
  files in `social/footage/credits.json` (`{ "team.mp4": { "by": "…", "license": "Owned by …" } }`).
  Stock is the Pixabay Content License: commercial use allowed, no attribution needed, but no
  recognisable logos used for goods or services and no misleading use of recognisable people; look.
- **Reframing.** Footage is cropped to 9:16 around `focus` (`[x, y]`, fractions of the source;
  centre by default), `zoom` punches in. `"fit": "frame"` shows it as a card on the brand instead,
  which suits wide screen recordings.
- **Time.** `from`/`to` pick the range. A clip shorter than its scene slows to fill it (never below
  0.6×, then holds); `"after": "loop"` or `"hold"` instead. Clips are decoded frame by frame at the
  short's fps, so every render is identical.
- **Legibility.** Text over full-bleed footage gets a scrim of the brand's night colour, strongest
  behind the words. Its strength is solved from the footage: twelve frames across the clip are
  sampled behind every text box and the scrim is the lightest that keeps the text at 4.5:1 or
  better on all of them. If no scrim up to 85% gets there, the check fails: choose a darker stretch,
  `"fit": "frame"`, or fewer words. Moving footage counts as a change of picture for the pacing check;
  a still screen doesn't.
- **Nothing to play** (no file, no key, a failed recording): the scene renders as motion graphics
  (a `clip` becomes a `point` with its words, or `"fallback": { "kind": "moment", "moment": "metric" }`)
  and the report says why. Footage never fails a build.

## What the engine does for you

- **Layout by shape.** A strip (728×90) is logo, headline and button in one row; a landscape
  format puts the copy left and the moment right; squares, portraits and stories stack. Covers,
  thumbnails, profile images and wide logos have their own layouts. Headlines shrink until they
  fit their box.
- **Safe zones.** Text stays out of what the platform covers: Meta's Stories and Reels UI, the
  Snapchat and Pinterest bars, YouTube's channel-art crop, and the Instagram grid's 3:4 tile.
  Where a platform publishes none (TikTok, Shorts), a conservative house margin holds, and the
  report says so.
- **Checks.** Every file's size, type, bytes and duration against the spec; every text box against
  the safe zone; no text box overlapping another or the moment; every font actually loaded; every
  line of copy against its limits.
- **Square feed ads leave out the button** (the platform adds its own); stories land the CTA after
  the moment; videos below a placement's minimum length hold their last frame.

## Rules

- Copy follows the voice guide (`deck_guide` topic `voice`): plain, concrete, the buyer's words.
  No invented numbers: a figure in an ad is the brand's own or a cited source.
- One angle, one idea. Don't make a format say two things because it has room.
- Look at every sheet before you hand anything over. A passing report means it fits; it doesn't
  mean it's good.
