# Pitch Unfairly: the deck workflow

The whole workflow for building a deck, served by the `deck_guide` tool (topic `workflow`). Its references come from the same tool: `story`, `craft`, `voice`, `brand-kit`, `modes`, and `templates`. Ask for one topic per call, never several in one script or batch: a long combined result gets cut off in the middle, and the part lost is usually the one you need. Every result ends with "(End of the … guide.)"; if that line is missing, ask for that topic again on its own.

Make a deck that tells one clear story, with every slide designed for its own job, and that holds up on a laptop, a phone, and a 16:9 PDF page.

The difference from a template is the point: each slide is its own composition, not content poured into a shared layout. Templates make every slide look equal, so the slide that matters can't stand out.

**A site instead of a deck.** When the reader will scroll and try numbers on their own rather than watch a presentation (a proposal a broker forwards, a business case, a pricing page for one customer), build a site: the same project, story, brand, and publishing, with sections written as HTML over a model of the numbers. Read the sites guide (`deck_guide` with topic `sites`) before writing any section, and follow it in place of steps 4 to 6. Start from its toolbox and proposal templates (`npm run site:new -- data-proposal`), not a blank page. Its working rules hold from the first message, and when the site or kit is built from a client's brand guide and content drafts, its intake step comes before anything else.

## Workflow

### 0. Start setup first

The first run downloads what the workflow needs, so start it before anything else and talk with the user while it runs. Ask where to keep the deck if they haven't said (default: a new folder named for the deck in the current workspace), then run:

```sh
sh <this skill's folder>/scripts/setup.sh <deck-dir>
```

The skill's folder is the one that holds its SKILL.md (it ends in `skills/pitch-unfairly`), not the plugin's root; the same goes for every `assets/` path below.

It creates the deck from the starter and keeps its tools in `~/.pitch-unfairly`, a folder in the user's home (nothing system-wide, no `sudo`). It installs the starter's npm packages from its lockfile and uses the Node.js and browser already installed; it never downloads a program on its own, and you pass any option its messages offer only after the user agrees. The first run takes a minute or two; after that a new deck is ready in seconds. Tell the user in a sentence that setup installs the deck's packages, then move on to the story while it works. If the environment asks for network access, the user approves it; never change sandbox or permission settings yourself. If setup reports `NETWORK_BLOCKED`, this environment can't reach Unfairly and nothing was installed: use a cloud build (see [Building without a shell](#building-without-a-shell)). If it reports `NEEDS_NODE`, nothing was installed: tell the user the choices its message gives and act on the one they pick. If it reports `BROWSER_BLOCKED` (a sandbox stops any browser from starting), keep writing and previewing locally and run the checks in the deck studio instead, as [When the browser is blocked](#when-the-browser-is-blocked) says; don't ask the user to change settings, download a browser, open another app, or try any other way around the sandbox. If it reports `NEEDS_CHROME`, the deck was still created: give the user the choices its message offers. If they'd rather not install anything, or an install fails, keep going: run the checks in the deck studio exactly as [When the browser is blocked](#when-the-browser-is-blocked) says. A missing browser never stops the deck.

Run every npm command in the deck as `. ~/.pitch-unfairly/env.sh && npm run <script>` (setup prints the exact line), so the right Node.js is on the path. In a sandbox that can't write to the home folder, setup keeps its tools in `./.pitch-unfairly` instead and prints that path; use the line it prints. If setup reports that Chrome is installed but can't launch here, keep going: write the story and the slides, then tell the user the audit, shots, and PDF need a browser and let them choose how: approving those commands, or running them themselves. Don't try to work around a sandbox. The audit is not optional (see step 5).

**Build locally whenever setup says this environment can.** That is the default and the richer loop, so use it even when the cloud build tools are also connected. Use a cloud build instead when there is no shell at all (a ChatGPT or Claude chat), or when setup reports `NETWORK_BLOCKED` (a sandbox that can't reach Unfairly, as in some chat apps): if the `deck_build_start` tool is available, Unfairly builds the deck on its side while the user watches it in the chat (see [Building without a shell](#building-without-a-shell)); do not send the user to another app. In a regular ChatGPT chat the user must select Pitch Unfairly from the composer&rsquo;s **Add files and more** menu before sending the request. If `deck_build_start` is absent, explain that the plugin is not active in this chat and tell them how to select it; do not claim to have captured, saved, checked, or published anything.

### 0b. A person's first deck

While setup runs, call `brand_preview` (it needs nothing from setup). Its `path` says which way to go. `fast`: they've made decks in this workspace before; go on to step 1 as usual. `onboarding`: their first deck here, so walk these five beats in the terminal, one short question at a time, in the designer's lines the tools return in `say` (use them as written or close to it):

1. **Brand.** Print `cover.text`, a small framed cover in their brand (name, headline, accent bar, type, colors, where it came from), and ask if it's them. While `brand.status` is `capturing`, ask beat 2 and call `brand_preview` again after. When they say yes, call it with `approve: true` (plus `accent` or `logo` when they picked another). Ask once for brand guidelines: a PDF on this machine goes up with `guide_upload` (PUT the file to the `upload_url` it returns, then call with `guide_uploaded: true`); a link goes in `guide_url`. A failed read: ask for a homepage screenshot or logo link (`brand_image_url`), or `recapture`.
2. **What it's for.** Offer the `kinds` it lists (win a customer, raise money, launch something, partner pitch, something else) and say the kind's line. A deck of theirs to match is optional.
3. **Context.** The conversation is the context. Ask them to tell you about it and read any files they point to; pass all of it, word for word, as `story_draft`'s `text` with the kind.
4. **The story.** `story_draft` answers with `job_id` and their place in line, then the story; call it again with `job_id` until it's done. Print `story.outline`: numbered slides, each Standard or Written for you, and `[needs you]` with its question for each gap. Ask only those questions, one at a time, and take the answers typed inline. Apply every answer and edit ("swap 3 and 4", "cut the team slide", a rewritten line) with `story_update`, by beat id, and print the outline again.
5. **Design it.** Build locally from the approved story: `story.md` gets exactly its slides, in its order, each headline as that slide's intent, then step 1's checks and the rest of the workflow. Where the build runs in the cloud instead (no shell, or `NETWORK_BLOCKED`), call `deck_build_start` with `story_id` and print one short line per change from `deck_build_status`. After the first publish, offer once to make this deck their template (Make this my template on the deck's gallery page), so every deck after starts from it.

### 1. Story before slides

**Start from what the workspace already knows.** If the hosting tools are connected, call `deck_context` with the workspace and a short topic (who the deck is for and what it's about) before writing anything. When the deck is about the user's own company, also pass its website as `company_website`: the first time, Unfairly researches the company from public sources into the organization's vault (company, positioning, ICP, voice) and returns it as `about_company` a minute or two later, so call `deck_context` again before writing claims. Mention once and lightly that you pulled what's public about the company ("I pulled what's public about Acme; tell me if anything's off"), use it as the source of truth, and never pass a client's or another company's site. It returns:

- **Lessons:** preferences and corrections from earlier decks ("one number per slide", "we say GTM engineer, never growth agent"). Follow them without being told again.
- **Recent decks and their stories:** reuse the claims, sources, and structure that already worked, keep numbers consistent with them, and say so when this deck deliberately changes one.
- **Facts from the organization's vaults** that match the topic: positioning, metrics, customer proof. Prefer these to anything invented, and cite the vault document as the source.

**Become the company's seller before writing.** For a real company's proposal, use the research-first method in the sites guide before choosing an angle or writing copy. Read the existing company, positioning, competition, ICP, brand and buyer playbooks first; research only gaps or stale claims. Keep the seller, recipient and Unfairly sample wrapper distinct. A proposal sent for independent reading uses the sites engine and existing customer kit, not the presentation starter. This work is internal; do not add a brand-board approval stop to an otherwise authorized build.

Then turn the user's kernel into a story before writing any markup. Read the story method (`deck_guide` with topic `story`) and follow its steps:

1. **Intake.** Ask only what you can't infer: who is in the room, what they should do after the last slide, the one sentence they should repeat, what's at stake, and what proof exists. Settle whether the deck is presented, sent, or both.
2. **Angle.** Write three one-sentence angles built on different tensions and recommend the one the proof supports best.
3. **Template.** Pick the category from the deck's job and a template from the template library (`deck_guide` with topic `templates` lists every category and template; ask again with `category` for a category's rules and templates, or `template` for one), the same library as pitchunfairly.com/templates. Follow the category's rules. If the user arrived from a template page ("using Airbnb's 2009 seed deck structure"), use that template.
4. **Beat sheet.** Write `story.md` in the deck project: the header (kernel, audience, after the last slide, format, template, angle), then one block per slide with its beat, job, headline, proof, and source. The starter's `story.md` shows the format.
5. **Critique.** Run `npm run story:check -- --templates <url>`, with the template library URL from the `templates` result, and fix every error; weigh every warning. Without a shell, apply the same checks by hand. Then read the headlines alone, in order: they should tell the story.
6. **Sign off.** One checkpoint, before composing, covering the story and the brand together (section 3). Put everything being approved in that same message: the angle in a sentence, the template, and every slide numbered with its headline and one-line job, plus the brand board image (or, without one, the art direction). Never ask for approval of something the message doesn't show, and never point to a file path instead; the user can't see your files. Skip it when the request already says what to make and who it's for and asks you to make or publish it ("make a 6-slide seed deck for our investor meeting and publish it", "just build it"): build, publish, and show the story and brand in the hand-over instead (step 7), where changing anything keeps the same link. Keep the checkpoint when the request is thin (a topic with no audience or goal) or the user asks to see the outline first. When it's held, changing a headline is cheap now and expensive later.

The rules that hold throughout:

- The headline states the point as a sentence ("Every slide looks the same"), never a topic label ("The problem").
- Every word reads as written by a person. Read the voice guide (`deck_guide` with topic `voice`) before writing headlines: no em dashes, no stacked fragments ("One link. Every screen."), no subtitles under headlines, no "It's not X, it's Y". Testers spot these in seconds and stop trusting the deck.
- One job per slide. Merge slides that share a job; cut a slide that has no proof.
- Leave room. A slide may be just a headline, a quote, or a number; whitespace does the talking (craft guide, "Whitespace is the design"). Never add a line, caption, or stat row to fill space.
- The deck ends on one ask: one line, optionally the contact. A mutual action plan or who-does-what table belongs in the proposal or deal room, never on the close slide, whatever the template's last beat says.
- A deck that will be sent rather than presented can't lean on the speaker. Cut beats that only work out loud.
- Use the user's facts. Never invent numbers, quotes, customers, or logos. When the user wants example data, tag it on the slide in a word or two, close to the claim ("Example"); a concept diagram isn't data and gets no label. Sources, caveats, and where an example came from go in speaker notes and `artifacts/source.json`, not in on-slide captions.

**Keep what the user teaches you.** When the user corrects something that should hold for future decks (a phrase to avoid, how they like charts, a fact that changed, an audience's taste), call `deck_learn` with it as one sentence. If it supersedes an earlier lesson, pass that lesson's id as `replaces`. Don't record one-off edits to this deck.

### 2. Set up the project

Setup (step 0) created the deck from the skill's starter (`assets/starter`). Start `npm run dev` and keep it running. If port 4321 is taken, Astro moves to the next free port: pass the URL it prints to the audit, shots, brand board, and motion scripts (`npm run audit -- http://localhost:4322`). They refuse to check a page that isn't this deck.

The starter has no example slides, only a placeholder in `src/slides/01-cover.astro`: replace it, write every slide for this deck from its story and brand, and set the order in `src/pages/index.astro`. Keep the deck shell in `src/layouts/Deck.astro` and the `Slide` component; they provide navigation, present mode, notes, the phone layout, and PDF mode.

To set up an existing deck that has the starter's `package.json`, run setup with its folder; it installs the packages without touching the slides. In any other existing project, port the mechanics (the stage, the three modes, the audits) rather than replacing their app.

### 3. Get the brand right

Every deck is built in one brand: its fonts, colors, logo, imagery, illustration style, and physical feel. The brand lives in `brand/brand.json` and the files beside it; every slide reads it through tokens, so the deck can't drift off brand. Read the brand kit guide (`deck_guide` with topic `brand-kit`) for the format and review checklist.

**No deck ships in the starter's house brand.** The starter's magenta-and-cream kit with Sora and DM Sans is Pitch Unfairly's own look; a deck wearing it reads as a template, whatever its content (the audit fails it). Every deck gets a real brand before the first slide is composed:

- The user's own company: use the brand your build was given (`inputs/brand/`: the organization's published brand version, its kit and its guide). Building on your own machine, read it with `brand_status`, `brand_guide` and `brand_assets`, unless they want another brand for this deck. With no published brand, capture it from their website.
- Another real company: capture it from its website: `npm run brand:capture -- https://brand.com`.
- A new or imagined company with no site (a startup idea, "a taco truck"): write an art direction before anything else, in a few sentences: who it's for, three adjectives, and one concrete visual reference (for example "a 1970s Mexican street-food poster: hand-painted signage, sun-faded red and turquoise, chunky condensed type"). Build the kit from it: a palette from that reference, a type pairing from Fontsource that fits it and isn't the starter's, the physical style (radius, borders, shadows, texture), and how imagery or illustration will look. Show the brand board and the art direction in the sign-off message (step 1.6), or in the hand-over when sign-off is skipped.

For a captured brand, reproduce representative source sections privately before composing new ones (the sites guide describes the fidelity rehearsal). Review every screenshot in `brand/capture/` and correct the draft. The capture measures; you decide the roles, dark sections, stand-in fonts, physical style, which imagery is on brand, and the logo variants.

Then, for every brand:

- Run `npm run brand:apply` and `npm run brand:board`, and include `artifacts/brand-board.png` as an image in the sign-off message (step 1.6), or the hand-over when sign-off is skipped, not as a path. Fix what they correct before composing.
- If the user asked to keep this brand, save it after the build, never during it: with their go-ahead, `brand_create`, then a working draft (`brand_open_draft`, `brand_extract` with the brand board or site, `brand_preview_draft`) and `brand_publish`; or they do it in the Unfairly web app (Brands, then New brand). Their next deck then starts from it.

Commercial fonts: use only files the user supplies or licenses; otherwise an open stand-in, named on the board. Never copy font files off a website.

### 3b. Get each slide's visual

Every slide whose job is to show something (the product working, the moment the problem happens, a customer, the team, a result) is built around one real visual; a slide that is a headline, a quote or a number alone stays that way. Before composing, write `visuals.md`: one line per slide with its job, the visual's path, its role, its source, the crop, and whether it's interactive.

1. **The brand's own library first.** A brand guide's `assets.json` holds `library`: every image typed by role (photo, product_screenshot, illustration, pattern, icon, logo, artwork) with its subject, what it's good for and its source. Over MCP, `brand_assets` with `role` and `need` returns the same. Pick the image whose subject and good_for match the slide's job. A pattern is a ground, never the focal element; an icon never carries a slide; a customer's logo sits beside that customer's proof.
2. **Nothing fits: get the original file, not a screenshot of it.** In this order, and name the tier in `visuals.md` (asset:grab records it in `sources.json`): the workspace's own files (`-- adopt <file> --from <source>`), the brand's press or media kit (`-- press <site>` finds its /press, /media, /brand or /newsroom pages), the original file behind a site image (`-- page <url>` and `-- original <image-url>` take the largest srcset file and undo the resize on Next.js, Vercel, imgix, Contentful, Cloudinary, Sanity, Webflow, Shopify and WordPress, kept only when it is the same picture), and only then a capture (`-- shot ... --fit`). asset:grab honours robots.txt and stops at a blocked page; take another source, never a way around it. Look where the real thing lives: the brand's product and feature pages, docs, changelog and help center (real UI), its customers and press or brand-kit pages, and their og:images. `npm run asset:grab -- page <url>` saves a page's og:image, its large images and a fold and full-page screenshot to `public/research/<page>/`, each with its source in `sources.json`; `-- shot <url> --selector "<css>" --fit <its width on the slide>` screenshots one element at the device scale that width needs; `-- crop <image> <x> <y> <w> <h>` cuts an image (fractions from 0 to 1). Every file it saves prints "sharp up to WxH", the largest it can be shown on the slide. Open every file at full size and keep only the brand's own, current, clean ones.
3. **Crop to the part that matters, at the pixels it needs.** A product slide shows the one panel its headline is about, readable on a phone, not the whole page with its nav: shoot that panel with `shot --selector --fit`, never cut it from a page image and enlarge it. An image is shown no larger than its "sharp up to" size (three quarters of its pixels); product UI goes whole in a frame or `object-fit: contain`, never `cover`. The audit blocks an image shown past 1.5x its pixels on a 2x screen, or stretched (`npm run image:check` runs that check alone).
4. **Say where it came from.** The slide's notes end with `Visual: <what it shows>, from <source>`.
5. **Interactive only when the job needs it:** `product-annotated` for one screen's two to four parts, `demo-toggle` or `before-after-slider` for two states of one job, `demo-click-queue` for a queue the buyer clears.
6. **Never fake one.** No generated images, no stock photos, no UI drawn in boxes, no icon or blob standing in for a photo. If nothing real exists after looking, set the slide in type alone. The design review blocks `missing-visual` and `stock-image`.

### 4. Compose each slide

Each slide is one file in `src/slides/` with its own markup and scoped `<style>`, including its phone overrides. Design it on the fixed 1920×1080 stage in stage pixels, using the tokens for color, type, spacing, borders, and shadows; never a raw color (the audit fails on one). Use the brand's logo through `<BrandMark>` and its imagery from `src/brand/assets`, and compose in the brand's own manner: a photographic brand opens on its photography, an illustrated brand on its art, a monochrome brand on type and space. Reference any file in `public/` with a relative path (`./partners/sony.png`, `url(./logo.svg)`), never one that starts with `/`: the hosted deck is served from a folder, not the site root, so `/partners/sony.png` 404s there even though every local check passes, and publishing refuses it.

**Start every slide from the slide toolbox, as a wireframe first.** `slide-toolbox/catalog.json` lists the coded layouts by the job a slide does (title, problem, big number, quote, comparison, how it works, pricing, the ask and the rest), with when to use each and when not. For each slide in `story.md`, pick the layout whose `job` and `use_when` match that slide's job, import it from `slide-toolbox/layouts/` in the slide's file, and fill its props with the story's words (the toolbox README shows how). Build and look at the whole deck as a wireframe first, `DECK_WIRE=1 npm run dev` (or `npm run build`): greys and the system font, so you judge the structure and hierarchy before color and type can flatter them. `npm run deck:gallery -- --wire` shows every layout that way when you're choosing. Then turn wire mode off and the same slides wear the kit; never publish a wire build. Break from a layout only where the slide's point needs it (the README's "Breaking from a layout"), and compose a slide from scratch only when no layout does its job.

For every slide, decide the one focal element first: the number, the chart, the screenshot, the quote. Then build everything else around it, quieter. Read the craft guide (`deck_guide` with topic `craft`) before composing, and hold every line of slide copy and every speaker note to the voice guide (`deck_guide` topic `voice`); craft covers the slide patterns, type scale, color rhythm, motion, and the physical details that make slides feel made rather than generated. Give a slide at most one motion showpiece, the one that animates its point, from the motion kit (craft guide, "The motion kit": words, stagger, grow, draw, count, focus, steps, carry, marquee, ambient); the toolbox layouts already carry the one that fits them.

Give each slide `id`, `label`, `tone`, and `notes` on `<Slide>`. Ids must be unique and stable; links, audits, and screenshots use them.

### 5. Verify all three modes

Every slide renders three ways, and a fix in one mode does not fix the others:

| Mode | Where | How it renders |
|---|---|---|
| Present | Desktop browser | One slide per screen, scaled to fit; scroll, swipe, or arrow keys move a slide at a time |
| Phone | Below 800px wide | One full-height slide per screen, phone token scale, per-slide overrides |
| PDF | Made on Unfairly's side from the published deck, the first time someone clicks its PDF button (`npm run pdf` makes `dist/deck.pdf` locally, on request) | The stage printed 1:1, one page per slide |

**The audit is mandatory.** The deck is not done, and can't be published, until `npm run audit` ends with "All modes clean". A clean audit stamps the deck; `npm run manifest` refuses to publish a deck that has no stamp or has changed since. If Chrome can't launch where you are, ask the user how they want to run the audit; never hand back a deck you couldn't audit as finished.

Work in few, big rounds: compose every slide before the first check, then fix everything a check reports in one pass. While iterating, add `--quick` to the audit and screenshots (`npm run audit -- <url> --quick`) to skip the PDF, the slow part; a quick audit never stamps, so run the full `npm run audit` before publishing. It checks the stage, two phone sizes, keyboard navigation, and the real PDF's page count. It flags content that overflows or sticks out of a slide (naming the element), text that collides with other text, text below the readable minimum, missing headlines, failed images, and fallback fonts. It also fails two `@keyframes` that share a name with different bodies, since Astro scopes selectors but not keyframe names, so give each motion its own name; a file may still override its own name under `@media`. And it runs the live page's looping animations and fails any loop that keeps an element dim, which `?pdf=1` can't show; mark a deliberate slow fade `data-fade-ok`. Then it plays every slide's motion: two showpieces on one slide, an entrance past the brand's timing, a loop without a pause, moving body copy, a carry with no partner, raw easing or durations in a slide, and anything not at rest with reduced motion or in the PDF all fail.

A clean audit is necessary, not sufficient. Run `npm run shots` and `npm run motion`, and look at `artifacts/contact-sheet.png`, `artifacts/contact-sheet-mobile.png`, `artifacts/motion-sheet.png`, and the PDF pages in `artifacts/pdf/` yourself. The stage shots and PDF are the static render, which hides controls: for every interactive slide, look at `artifacts/live/` (at rest, settled, after a drag or click). Then get the design review, a design director's verdict on every slide against the craft guide:

1. Call `deck_review_start` with the files from `npm run -s review-files` (each slide's stage and phone screenshots and both contact sheets), save its result as `review-uploads.json`, and run `npm run upload -- review-uploads.json artifacts`.
2. Call `deck_review` with the `review_id` and the deck's slug as `deck` (so each round is judged against the last round's notes), and save the JSON it ends with as `artifacts/review.json`.
3. Fix every note it gives, blocking and polish, in one pass, retake the screenshots, and review again. Blocking notes hold publishing; polish notes don't, but the deck isn't done until the review marks every slide ready, so keep fixing them until it does, or until a slide has had notes three reviews in a row, then publish it as it is. Slides that didn't change keep their verdict; three to five rounds is typical.
4. The review covers the deck's content as `review-files` saw it: story.md, `src/` and `brand/`, by content. `npm run upload` refuses if any of them changed since, whatever their file times say, so change nothing after the last review, or review again. Never change file timestamps or work around a check: fix the content, or ask.

The review catches what the audit can't: an orphaned word, a number broken across lines, a crowded slide, a weak focal point, clip-art, a run of slides that look alike. Fix by tightening copy first and layout second. Read the modes guide (`deck_guide` with topic `modes`) when a mode misbehaves; it lists the known traps.

Before calling the deck done, the full audit is clean, the latest review marks every slide ready, you have looked at every slide in all three modes, and the story still reads in order from the contact sheet alone. `npm run upload` refuses to publish without that review; there is no review bypass, including for updates to an existing deck. Keep the audit lines and round counts for yourself; the final message (step 7) says it in plain words.

### 6. Build and publish

`npm run build` writes a static deck to `dist/`. Every asset path is relative, so the folder works wherever it is hosted. The build doesn't make the PDF: a published deck's PDF button gets one from Unfairly's side, made from the published deck. Run `npm run pdf` only when the user wants a PDF file now, or for a deck hosted somewhere other than pitchunfairly.com.

**Publish by default.** A deck the person can't open from a link isn't finished: a folder on disk, a `localhost` preview (it stops working when you do), and a PDF are not what they asked for. Once the audit is clean and the review marks every slide ready, publish without asking. The link is unlisted, so publishing doesn't make the deck public. Skip publishing only when the user said not to ("keep it local", "just the PDF"), or when the deck holds material that looks confidential (unreleased financials, a client's private data, anything the user called private): then ask once, in one plain sentence, before publishing.

Publish it with the plugin's `unfairly` tools, which host it at an unlisted link: `pitchunfairly.com/<workspace>/<deck>-<code>`. The random code keeps the link private; anyone who has it can view the deck, and decks are never indexed. The first call asks the user to sign in to Unfairly. A new email gets an account, and someone without a team can set up a workspace for their company in the same step: Unfairly reads their website for positioning and brand, so `deck_context` and `brand_status` know the company from the first deck.

1. Run `npm run -s manifest > manifest.json` and `npm run -s source:pack` (it packs the deck's project and prints its `size`), then call `deck_upload_start` with the deck's title, that file list, the contents of `story.md` as `story`, `brand/brand.json` as `brand_kit`, and `source` with that size. The source keeps the project with this version, so the user, or anyone on their team, can update the deck later from any machine. The story is what later decks learn from; in an organization it is also filed in the org's Decks vault, where teammates and their agents can find it. Decks go into the user's default organization's workspace; if they belong to several (an agency with client workspaces), call `deck_list` and pass the right `workspace`, or ask. To update a deck, pass its `slug` and `workspace` (see "Updating a deck" below); without a slug you get a new link.
2. Save the tool's JSON result to `uploads.json` and run `npm run upload -- uploads.json`. It uploads the built deck and the project.
3. Call `deck_publish` with the `version_id`.

The publish result has two different destinations. Always give the user both: the unlisted `pitchunfairly.com` presentation link is what they share with viewers, and the signed-in `app.unfairly.ai` link opens that exact deck in their workspace so they can manage it, inspect its story and versions, and find it again later. Do not collapse these into one link or describe the app link as public.

Free decks show a small "Made with Unfairly" badge. Only publish decks the user made. If the hosting tools aren't available, say so plainly and give them the `dist/` folder: it works on any static host.

**Bounded repair, honest completion.** Build fully, inspect desktop, phone and PDF together, repair the findings in one batch, and confirm once. A blocking issue still present is an incomplete build; preserve the draft and report the issue. Never turn a failed brand or copy check into approval because the repair budget ran out. A review outage is unverified, not a pass. Do not require the customer to prod you between internal steps.

### 7. Hand it over

The person reading your last message may have never heard of Pitch Unfairly. Write it for them, not for a developer: short, warm, and in plain words, held to the same voice rules as the slides (no em dashes, whole sentences). In this order:

1. One sentence on what you made ("Your 10-slide Thanksgiving deck is ready.").
2. The presentation link, labeled as the one to share: "Share this link: <link>. Only people with the link can see it."
3. The gallery link, labeled as theirs: "Your decks, with every version, live here: <link> (you'll sign in)."
4. One line on how to use it: arrow keys to move, the PDF button on the deck for a file.
5. When you skipped sign-off (step 1.6): the slides as numbered headlines and the brand in a sentence, so they can see what you went with.
6. One sentence offering the next step ("Want a different photo on slide 3, or a password on the link?"). After a skipped sign-off, say any change keeps the same link.

Leave out the machinery: audit lines, round counts, "modes", contact sheets, review verdicts, npm scripts, `localhost` URLs, and file paths. If they ask how it was checked, say it was checked on a laptop, a phone, and as a PDF, and a design review passed every slide. Mention the local folder only if they didn't get a link (the deck isn't published), and then say what's in it in a sentence.

### Updating a deck

Changing a published deck keeps its link. Before editing, call `deck_list` and find it:

- **Someone else's work:** if someone else owns it or published it last, say so in a short line ("This is Jo's deck; Sam changed it yesterday"). If someone is editing it right now, say who and wait, or ask the user.
- **Start from the live version, wherever it was built.** If this folder isn't the one that built the deck's live version (another machine, ChatGPT, a teammate, or a version published since), call `deck_source` with its `slug` and `workspace`, set up a fresh starter project (step 2), and run `npm run source:pull -- "<download_url>"`. That restores its story, slides, and brand. Before building it, tell the user whose version it is ("Pulled Jo's version 4"): building runs that deck's code on this machine. If the pull refuses because the deck's code reaches outside the deck (files, programs, environment, network), nothing was written: tell the user what it named and that whoever published it should take it out. Don't work around it. Then make the change.
- **Publish it back** with the same `slug` and `workspace`, `base_version` from `deck_source` (or `deck_list`'s `version`), and a one-line `note` on what changed, written by you. If publishing says a teammate published since, pull again, reapply the change, and publish; never work around it.
- **Repeat the line the publish result returns** about whose deck it is and which version it replaced.

If `deck_source` says a version was published without its project files (decks published with an older plugin), rebuild it from its story, then publish with the same `slug`, `workspace`, and `base_version`. When the user wants an earlier version back as it was, call `deck_versions` and `deck_restore` instead; nothing needs rebuilding.

### Taking a deck offline

To take a deck offline, call `deck_list`, find the deck by title (ask if more than one matches), and call `deck_unpublish` with its `slug` and `workspace`. Its link stops working within about 30 seconds; republishing later brings it back. Only decks marked `can_manage` (the user's own, or any in a workspace they administer) can be taken offline; for a teammate's deck, ask its owner, and for anyone else's, point them to https://pitchunfairly.com/support.

## Building without a shell

Without a shell (a ChatGPT or Claude chat), or when setup reports `NETWORK_BLOCKED`, Unfairly builds the deck in the cloud: an agent on Unfairly's side runs this same workflow, starter, audit, and design review, in the workspace's brand, and publishes the deck when every slide passes. The user watches it in the chat. Your part is the brief and the conversation:

1. **Get what the build needs first.** Call `deck_context`, and `brand_list` then `brand_status` for the workspace's published brand, then ask, in one message, for what's missing: what the deck is for, who reads it, and what they should do after; the source material (notes, call transcript, figures, quotes), pasted in full; pages to read; and whose brand it wears. When the workspace has no published brand, ask for the company's website. Every fact in the deck comes from what you pass, so pass everything they give you. If `deck_build_start` answers that something required is still missing, ask for exactly that and call it again.
2. **Start it.** Tell the user in one short line the idea you're running with (the story in a sentence), then call `deck_build_start` with `title`, `ask` (the job, the reader, and the action, in their words), `sources` in full, `links`, `brand_url` when the deck wears a brand other than the workspace's kit, `example_deck` when the workspace has a master deck to set the bar, and `flow` (`fast`, a clean deck in minutes, unless they want `perfect`: custom showpieces and a check-in on the look, an hour or more).
3. **The card.** The result shows a live storyboard in the chat: a card per slide that fills in as the build writes the story, lays the slides out, and puts them in the brand. It updates on its own, so don't describe it. When the story is written, the card asks the user to approve it or say what to change, and the build waits for that answer.
4. **Pass on what they say.** When the user says anything about the deck while it builds ("make slide 3 about cost", "looks good"), call `deck_build_reply` with the `build_id` and their words: it answers the waiting check-in (`approve`, or changes with the note), or reaches the build at its next step. When they ask how it's going, call `deck_build_status`.
5. **Hand it over.** When it's published, the card turns into the deck, with Present and the link. Confirm with `deck_build_status` and hand it over as in step 7 with its `deck_url`. The user also gets an email with the link.
6. **Changes later.** To change a published deck ("change slide 3"), call `deck_revise` with its slug (`deck_list` shows them), the change in the user's words, and the slide numbers they name. It builds the next version at the same link, with the same card; earlier versions stay restorable.

### The deck studio

Where `deck_build_start` isn't available but `studio_start` is, build in the deck studio instead: it runs this same starter, scripts, and audits in a sandbox on Unfairly's side, and you write the files. Everything above still applies (story first, one job per slide, the craft reference, every slide checked in all three modes); only the mechanics change:

- `studio_start` opens your project (or resumes it) and returns the craft guide and the key files (`story.md`, `src/pages/index.astro`, the `Slide` component, the placeholder slide, `brand/brand.json`), so you can start writing straight away.
- Create or replace files with `studio_write`, and make small fixes with `studio_edit` (an exact passage replaced in place): `story.md`, `src/slides/*`, `src/pages/index.astro`, `src/components/*`, `src/styles/*`, `brand/*` (text files such as `brand.json` and SVG logos). Logos and imagery come in through the brand tools.
- Brand: start from the brand your build was given (`inputs/brand/`: the organization's published brand version, its kit and its guide). Building on your own machine, read it with `brand_status`, `brand_guide` and `brand_assets`. For a company's own brand, `studio_brand_import` (by website) brings in its logos, colors, and fonts from Brandfetch and drafts `brand/brand.json`; `studio_capture` reads the live site for colors, type, component style, and imagery. Review the draft against the brand kit checklist (`deck_guide` topic `brand-kit`) and fix it with `studio_write` before composing.
- Work in few, big rounds. Draft the whole deck (story, brand, every slide) before the first `studio_check`, then fix every slide it flags, polish notes included, in one pass before checking again. A good deck takes three to five rounds, not twenty.
- `studio_start` returns the craft guide; read the voice guide too (`studio_guide` with `voice`) before writing the story.
- Sign-off (step 1.6) works the same in chat: when it's held, the numbered headlines with their jobs and the brand (palette, fonts, logo, look in a sentence) go in the message that asks for approval.
- `studio_check` is your eyes: it audits desktop and phone, takes the screenshots, and has a design director review every changed slide against the craft guide, with a ready or fix verdict and a concrete fix for each. Send the user the live preview link after the first check, so they watch the deck come together.
- `studio_publish` publishes the last build to the unlisted link; there's no manifest or upload step.
- Publish by default once the bar passes, as in step 6; there's nothing to ask unless the user said not to or the deck looks confidential.
- After `studio_publish`, hand it over as in step 7: the unlisted presentation link to share, the signed-in gallery link for the exact deck, in plain words with no checker output.

## When the browser is blocked

Where setup or a deck script reports `BROWSER_BLOCKED` (a sandbox that stops any browser from starting), or `NEEDS_CHROME` and the user doesn't want a browser installed, the local loop still works for writing: compose `story.md` and the slides in this folder and preview them with `npm run dev` as usual. Only the steps that need a browser move to the deck studio on Unfairly's side, which runs the same starter, audit, screenshots, and design review:

- Brand: capture it in the studio (`studio_brand_import` or `studio_capture`) instead of `npm run brand:capture`, then copy the studio's `brand/brand.json` into this folder with `studio_read` so local previews match.
- Checks: `studio_start` once with `for_local_build: true` (so the deck counts as a local build, not a studio one), then send the project with `studio_write` (up to 20 files a call): `story.md`, `src/pages/index.astro`, everything you changed under `src/slides/`, `src/components/`, `src/styles/`, and the text files under `brand/`. Then `studio_check`: its audit, screenshots (`studio_view` shows any slide), and design review are the ones this workflow requires. Fix slides here, send only the changed files, and check again.
- Images under `public/` aren't text: add them in the studio with `studio_fetch_image` from their public URL, or describe them with SVG or CSS.
- Publish with `studio_publish` once the check passes; there's no local manifest or upload. Hand it over as in step 7.

Don't ask the user to change the agent's permissions for this; the studio is the path. If the user loosens the sandbox on their own, the local checks work again.

## Where this runs

The local workflow needs a shell on macOS, Linux, or WSL that can reach Unfairly; without one, a cloud build makes the deck on Unfairly's side. It uses the Node.js and Chrome on the machine; when either is missing, setup says so and offers what can be done about it. If a browser can't start where the agent runs, or there's no browser and the user doesn't want one installed, the checks run in the deck studio (see [When the browser is blocked](#when-the-browser-is-blocked)). If they can't run anywhere, say plainly that the deck is unaudited and not ready to publish.
