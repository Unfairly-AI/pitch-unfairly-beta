# Pitch Unfairly: sites

A site is a scrolling page published like a deck: the same link, password, named links, gallery, versions, and views (one per section instead of one per slide). Use one when the reader will scroll, compare, and try numbers on their own, such as a proposal a broker forwards, a pricing page for one customer, or a business case. Use a deck when someone will present it.

A page that paid ads or a campaign send traffic to also follows the `landing-page` guide: the brief, the section order, message match, the ask and measurement.

Start from the toolbox, not a blank page. The starter carries a toolbox of proven components (hero, glance band, what you asked for, calculator, comparison table, plan cards, price builder, scope, tabs, stats, quotes, team, photos, statement, timeline, close, sticky header, sample band) and two proposal templates built from them. They are the default for every common job: copy the component that does the job, then write it for this reader and this point, and adapt its layout where the point needs it. Invent a component only for a job the toolbox doesn't do. Under the components, the starter gives you the machinery that has to be right every time: the numbers, the brand, the controls, the checks, and publishing.

## Working rules

These hold for every site and every proposal kit, from the first message to the hand-over. Each one comes from a 23-page client site that took 27 versions because none of them was followed.

1. **Say early what the engine can't do.** If the engine can't build what was asked (a multi-page site, a component the toolbox doesn't have, a command your engine version lacks), say so to the person in one line within the first five minutes, and say what you'll use instead. "The sites engine builds one scrolling page, so I'll build the 23 pages on its toolbox, craft rules and audit, with a shared header and footer around them." Then use the guide, the toolbox, `craft.md` and the audit around that gap. Never build a parallel stack in silence.
2. **"Done" and "clean" quote the gate.** Never call a build done, clean, fixed or ready unless you can point to the gate's output for that exact build: the audit, the critic's findings and the server review, all on the same fingerprint. Quote the line ("All modes clean", "0 blocking findings"). A reviewer still running means not done. A restyle is not a fix.
3. **Add nothing the brief and the spec don't call for.** No carousel, explorer, picker, tile grid, chip row, hover lift or illustration that nobody asked for. If you think the page needs a new component, write it on the spec sheet as a proposal (what job it does, which guide page or brief line it serves) and build it only once it's accepted.
4. **Rebuild a component on its third fix.** When the same component needs fixing a third time, delete its rules and write it again under fresh class names from the spec. Never stack another override on top. A stylesheet whose sections are named for review rounds is a stylesheet nobody can trust.
5. **A correction becomes a rule in the same turn.** When the founder or client corrects something ("no eyebrows", "no outlined secondary buttons"), add it to the banned list in that same turn, with a detector where one is possible (a selector, a computed-style test, a word pattern), and rerun the check. Project-specific entries go in `brand/brand.json` `rules`; ones that apply to every client go in the engine's banned-patterns file (`bin/site/banned.json`), through the engine. The `banned` guide says how to write the entry and its detector. A memory note or a promise to remember is not enough.

## Understand the company before writing

Use the existing workflow, company Brain, customer kit, layered context and review engine. This is preparation for those tools, not another proposal generator. First identify the seller, buyer, sender, format and sample wrapper. Prefer the customer's promoted kit and its pinned engine. Read `deck_context`, the company/positioning/competition/ICP/brand docs, segment playbooks and accepted lessons. For a prospect sample, keep the prospect's seller research in that prospect's scoped account/project; never seed it as Unfairly's own company context.

Research the website deeply, then go beyond it. Read relevant product, pricing, customer proof, implementation, founder and brand pages. Search the market, buyers and alternatives; open the competitors' own product/pricing pages and credible independent sources. Learn enough to explain:

- What they sell, how they make money, their founder thesis, delivery constraints and what they cannot promise.
- Best-fit and poor-fit ICPs, users, champions, economic buyers, buying committees, triggers, procurement, objections and the cost of doing nothing.
- Market dynamics, direct competitors, substitutes, internal/manual work and the status quo; where each alternative wins and what differentiation the evidence actually supports.
- Customer proof, qualified outcomes, pricing uncertainty, category language and distinctive voice.

Keep findings in the existing Company/Playbooks/Deals layers; a local authoring project can keep a public-only synthesis in `brand/seller-understanding.md`, which the existing source bundle retains. Record source URL, access date, publication date when known, claim/qualifier, confidence, and fact versus hypothesis. Preserve contradictions and questions. Do not manufacture TAM, ROI, superiority or buyer motives. Competitor comparisons must be current and cite the competitor, not merely the seller's claims about it. Private account context stays in the Brain, outside the public authoring bundle.

Before writing, make an internal readiness decision: can you explain the offer, who buys and why, the alternatives, the defensible difference, the proof and the constraints? Answer each from evidence, identify its uncertainty, and name what the proposal will omit. Missing critical positioning or an unresolved contradiction stops unsupported copy. A nonessential gap can remain explicit. A failed search is a gap, never evidence of no competition. Refresh stale research instead of starting over for every proposal.

## Intake: a client's brand guide and content drafts

When a site or kit is built from a client's brand guide plus content drafts (a sitemap, page copy, service write-ups), intake is the required first step. No section, stylesheet or layout is written until it's finished. It turns the guide and the drafts into four files that every later step reads, so the founder corrects the direction once, on paper, instead of across many versions.

When the engine has `site:intake`, run `npm run site:intake -- <guide.pdf> <drafts-dir>` and check what it wrote. Until then, do the steps below by hand, and say so in one line (working rule 1).

### Inputs

- **The brand guide**, as the PDF the client sent, with its date. Rasterize every page at 2000 px wide into `brand/references/guide/p-NN.png` (`pdftoppm -png -scale-to-x 2000 -scale-to-y -1`), extract its text with `pdftotext -layout`, and list its links with `pdfinfo -url`. The download links for logos and assets are link annotations, so they never show up in the text.
- **The content drafts**, one file per page or service, in whatever form the client sent. Extract them, word for word, to the JSON or HTML the build reads, and map each draft to its copy in `site/copy-lock.json`. The engine's copy lock (`npm run site:copy-lock`) then holds every build to the drafts, both ways: no source sentence dropped or moved, nothing added that isn't in a draft. Typos in the drafts are kept and listed for the client in `artifacts/copy-lock/to-confirm.md`, never fixed in silence; a page that quietly corrects one fails as a change. A `{{?…}}` placeholder fails a production build (`-- --draft` lists it instead). Extraction itself is still by hand until `site:intake` exists.
- **The sitemap**, if there is one. It fixes the page list. Don't add pages it doesn't have.
- **The house banned list**, which is the engine's banned-patterns file (`bin/site/banned.json`, listed in the `banned` guide) plus every correction already recorded for this client in `brand/brand.json` `rules`.

### Output 1: `brand/brand.json`

A brand-kit@1 file, as the brand-kit guide describes: colors with their tiers and where each may be used, type roles from the guide's hierarchy page, textures, frames and other graphic elements, messaging, and `rules`.

Logos come from the guide's own download links, never rebuilt. Download every logo and asset file the guide links to, keep it byte for byte in `brand/logos/`, and record in the kit each file's source URL, the guide page that links it and the uses that page allows. Never trace, redraw, recolor, crop or re-letter a lockup, and never assemble one from a mark and live text. If a link is dead or a needed lockup isn't offered, ask the client for the file and leave a visible gap in the meantime, not a stand-in.

### Output 2: `brand/roles.json`, the page-role map

One entry for every guide page that shows an example or defines a system element. Each entry gives the page, the guide's own title for it, its medium, and what it governs on this build:

```json
{ "page": 33, "title": "Clinic example: website headers", "medium": "web",
  "governs": ["header", "hero", "section-heading", "primary-action"],
  "note": "The governing web example. Two variants; the gold grain one is used." }
```

- **`medium`** is `web`, `campaign`, `print` or `system`. A system page (logos, color, type, frames, grain) defines elements every medium uses. A web page is a screen the guide shows on a laptop or phone. A campaign page is an ad, a banner, a bus stop or a social post. A print page is a flyer, a booklet, a poster or merch. A divider or thank-you page gets no entry.
- **`governs`** names the components of this build the page decides. Only `web` and `system` pages govern a site's components. A `campaign` or `print` page governs nothing on a web page, however striking it is; it's evidence for collateral, and its compositions stay there.
- If no web example covers a component, write `"governs"` on the nearest system page and say on the spec sheet that the treatment is derived.

### Output 3: the reproduction of the governing web example

Build the governing web example (the `web` page that governs the hero) in the site project, privately, with the engine and the kit: same header rows, same proportions, same headline treatment, same crop, grain and frame. Screenshot it at 1440 and 390 wide into `brand/references/repro/`, and put the 1440 shot beside the guide page's screen area at the same scale. Fix it until the two read as the same page. The guide shows no phone, so the 390 version applies the guide's rules to a narrow screen, and every decision you make there goes on the spec sheet. This is the Hampton step from "Reproduce the brand", done first and against the client's own guide. The reproduction becomes the site's header and hero; it is not redesigned later.

### Output 4: `brand/spec.md`, the one-page spec sheet

One page, read by the founder and every reviewer:

- **One treatment per role**, each citing its guide page: the hero, the section heading, body text, the primary action, the secondary action, the accent (frame, grain, rule), photos and motion. One treatment means one: a second hero style or a second button style is a spec change, not a design choice made in a section.
- **The banned list** for this build: the engine's entries that apply, plus this client's `rules`.
- **House overrides**, every point where house taste overrides the literal guide, each naming the guide page it contradicts and what is done instead. These can't be found by redesigning, so they are written down before anything is built.
- **Proposals**, any component the brief seems to need that the toolbox and the guide don't supply (working rule 3), marked as proposed until accepted.

The spec sheet ships with version 1 as its own page next to the site, so the founder can correct it there. It informs; it is not a sign-off gate. Every correction to it is applied in the same turn (working rule 5).

### Gate

Intake is done when all four outputs exist, every logo in the kit has a source URL from the guide, every example page has a medium, the reproduction has been compared at 1440 and 390, and the copy lock has extracted every draft. Then, and only then, start composing.

### Worked example: CU Anschutz School of Dental Medicine

The job was a 23-page patient-care site from the SDM brand guide (36 pages, dated 09.02.26) and nineteen drafts. Intake would have taken about two hours. Without it, the site took 27 versions.

**Logos.** Page 17 links "Download Side-by-Side" and "Download Stacked", and page 18 links "Download Full Logos". `pdfinfo -url` lists all three as `cuanschutz.imagerelay.com` links. Page 18 reserves the full logo for formal documents and website mastheads, so the masthead uses it and nothing else does. The early versions redrew the lockup and put two logos in the header; the downloaded files fix both.

**The page-role map.** Pages 23 to 36 sort like this.

| Page | Guide title | Medium | Governs on the site |
|---|---|---|---|
| 23 | Simple headline treatments | system | Headline treatment; the guide pairs it with imagery |
| 24 | Bold headline treatments (stacked repeat, sliced word) | campaign | Nothing. "Best when text is standing on its own": collateral only |
| 25 | Frame elements | system | Photo frames, the framed word, the bracket text box |
| 26 | Grain textures | system | Section grounds and corner accents |
| 27 | Design examples (divider) | no entry | |
| 28 | Education: homepage hero header | web | Header structure only. It's the education site, not the clinics |
| 29 | Education: banner ad | campaign | Nothing |
| 30 | Education: bus stop and pole banners | campaign | Nothing |
| 31 | Education: 1-pager, tee, tumbler | print | Nothing |
| 32 | Clinic: poster ads | print | Nothing on the web; the clinic voice for collateral |
| 33 | Clinic: website headers | web | Header, hero, section heading, primary action. The governing page |
| 34 | Research: booklet | print | Nothing |
| 35 | Variation: one-off campaign | campaign | Nothing |
| 36 | Thank you | no entry | |

The color page (19), the clinical-care color balance (20, "a brighter color scheme overall") and the type hierarchy (21, 22) are system pages and go into the kit.

**The reproduction.** Page 33 is a laptop showing this exact site's header in two variants: a light utility bar with the university mark and text links, the "School of Dental Medicine" masthead row with a gold "Visit Us" button, the nav row, then a hero with the headline "Transforming health through compassionate dental care" in Helvetica Neue Bold on a gold grain ground, the photo bleeding off the right edge, and "Patient Care" below with a gold rule and a "Request an Appointment" button. Rebuilding that at 1440 and 390 is the whole hero decision. On CU the hero was redesigned at least eight times, mostly toward the campaign pages 24, 29 and 30, before it came back to page 33 at version 14.

**The spec sheet.** In part, it reads:

- Hero: page 33, gold grain variant. Headline, one sentence, one primary action. Nothing else.
- Section heading: page 33's "Patient Care", bold with a gold rule.
- Primary action: page 33's solid button. Secondary action: a plain text link.
- Accents: page 25's frames and page 26's fine grain, as accents, not whole-page fills.
- Banned on this build: eyebrows and kickers, gold text on light grounds, gold underlines, outlined or bracketed secondary buttons, sliced or stacked words, image reveals and wipes, blurred blobs and noise filters, clip-art and the supplied vectors used as decoration, hover lifts, an "On this page" bar, chips or a second action in the hero, visible placeholders, paragraphs over the word limit outside a disclosure, native selects.
- House override: page 22 assigns wide-tracked uppercase to "eyebrows, labels, sub-heads", and page 33 sets "CU ANSCHUTZ DENTAL CLINICS" over its headline. The house bans eyebrows, so the hero drops that line and the label style is kept for the utility bar only.
- Proposal: services and locations dropdowns in the header, because the brief asked for them. Nothing else.

## Build from the brand book

When the workspace has a published brand guide (`brand_guide` returns one), that book is the design source for every page, proposal and landing page in its brand, not background reading. A page that takes only its colors, fonts and logo reads as our template in their colors. On the Nov 2026 landing-page eval, judged against each brand's real page, pages built this way were picked 8 to 1 as looking like the brand's own web team made them.

1. **Read it before writing a section**, in this order, using whichever of these the book has: its `SKILL.md` (its "What makes it ..." list ranks the brand's distinctive assets), then `starter/IMAGERY.md` (which image does which job, and how it's framed), `starter/brand.css` and `starter/home.html` (the brand's own page, built in its own CSS), and `guide/DESIGN.md`. A cloud build has them in `inputs/brand/`. On your own machine, `brand_guide` returns `SKILL.md` and the book's sections; the starter files come with the build's inputs only.
2. **Write `brand-moves.md`** next to `story.md`: the book's distinctive assets in its own ranked order, and for each the exact values, CSS rule and files it needs and the sections that carry it. The hero and every major section carry at least one of the top three.
3. **Take treatments from the brand's own CSS.** Grounds and textures, frames for product UI, buttons and pills, quote and proof treatments, radii, shadows, the type scale and section rhythm come from `starter/brand.css` and `home.html`: copy the rule into `site/styles.css`, reading the kit's tokens. Don't re-derive them from tokens.
4. **Pair imagery the way the book does.** An image the book names for a job (hero, product UI, customer proof, mascot or illustration, sign-off) is the first choice for a section doing that job, framed the way the book frames it; get it with `brand_assets`. A customer's proof carries that customer's own logo or portrait, never anyone else's.
5. **The hero and the close are the brand's own.** The hero uses the brand's hero treatment (its ground, display type and hero image); the close uses its call-to-action style.
6. **Check it before the critic.** Each section names the book moves it uses in `brand-moves.md`. If most sections use none, the page isn't done.

This sits on top of the reproduction step below: the book tells you what to reproduce, and the capture shows you how it looks live.

## Reproduce the brand before adapting it

A logo and token palette are the beginning. Capture the home page and two representative product/campaign pages with `brand:capture`; inspect their original desktop and phone screenshots. Prefer approved brand guidelines when supplied. Record representative compositions in `brand/brand.json`'s existing `style.layout_notes`, `illustration_style`, `photo_treatment`, `voice`, `rules` and source evidence: type scale and wrapping, grid proportions, spacing, section rhythm, imagery, borders, buttons, diagrams and meaningful motion. Name required assets and unresolved font substitutions. Never silently treat a stand-in as an exact match.

Once the kit is curated, refresh the evidence with `npm run brand:capture -- --evidence-only <urls>`. It adds reference screenshots to `brand/references/` (with URL, viewport and date) and never rewrites `brand.json`, logos or imagery.

Privately reproduce a hero, an ordinary content section and one distinctive visual section using the existing site files and engine. Match the actual composition first: preserve proportions, alignment, scale, whitespace, image crop and visual treatment. Compare source and reproduction at the same viewport. This is the Hampton lesson: a section-by-section reconstruction was closer than a redesign wearing the same colors. The rehearsal is internal and never becomes a customer proposal by accident. Do not copy an entire application, tracking scripts or source-site forms.

Only then adapt the visual grammar to the buyer's decision. The toolbox supplies mechanics and common structure; it must not flatten every brand into the same cards. Choose custom composition or a missing component where the source evidence calls for it. For each proposal section record the buying question, evidence, focal visual and useful interaction in `story.md`'s existing Job/Proof/Source fields. Keep sources/assumptions accessible without turning the page into a report.

Visual fidelity does not require repeating bad marketing copy. Keep factual meaning, named products, category terms, genuine voice and attributed quotes. Rewrite interchangeable promises, jargon, repetitive slogans and empty superlatives even when they came from the customer's site. Never replace vague copy with invented results. Use the voice guide and existing copy checks on rendered copy, including inherited website wording. `data-copy-ok` is only for an attributed verbatim quote, with `data-copy-source="https://..."`; it is not a blanket exemption for copied headlines or whole sections.

Run the existing site audit and evaluator with the brand kit and representative references. Brand fidelity, persuasion and technical correctness are separate judgments; passing layout checks proves only layout. Review against the source images, not just the kit you inferred. Inspect once across desktop, phone, alternate interaction states and PDF, repair in a batch and confirm once. A remaining material defect stays incomplete. Preserve accepted brand changes in the existing kit release and durable lessons in their existing scoped home.

## The project

A site lives in the same project as a deck, under `site/`:

```
site/site.json          engine, title, description, sample, model, facts
site/header.html        optional, before the sections (a sticky header is <header class="top">)
site/sections/*.html    the page, one file per section, in file-name order: 01-hero.html, 02-...
site/parts/*.html       pieces a section includes: generated maps, or a block several sections share
site/data/              what the tools read: sites.json, map.json, the census summary (never the raw census)
site/footer.html        optional, after the sections
site/toolbox.css        the toolbox's components, copied by site:new (loaded before styles.css)
site/styles.css         the site's own design
site/assets/            images and drawings, referenced as assets/...
site/ai/                a brand guide page's AI-ready files (SKILL.md, DESIGN.md, tokens.json), served at <link>/ai/
brand/brand.json        the brand kit, as for a deck
story.md                the story: audience, the action, and one block per section
```

`site.json` names the engine it was built with, `"engine": "sites@1.3"`. A site keeps building with any newer 1.x, and the check refuses an engine older than its pin or a different major version, so a copy made a year from now still builds the way it did. A new site gets the current pin; update an old one's only when you've rebuilt and looked at it. A rule that came with a newer engine blocks only from its version: on an older pin it's a warning. To see what the newest engine would block without re-pinning, run `npm run site:check -- --latest` (and `npm run site:audit -- --latest` for the browser checks): every rule blocks, and each finding the pin doesn't block is marked `[new in sites@1.N]`. `npm run site:upgrade` prints what re-pinning would newly block, as a dry run; `npm run site:upgrade -- --write` sets the pin to the current engine.

Commands, from the project folder:

- `npm run site:new -- data-proposal` (or `proposal`) writes `site/` from a proposal template: its sections from the toolbox in order, the header and footer, `toolbox.css`, and the example model. `--list` shows the templates.
- `npm run site:gallery` builds every toolbox component on one page in this project's brand (`dist-gallery/`), each labelled. Look at it once the brand is in, before choosing components.
- `npm run site:check` checks the source in a second. Run it often. `-- --latest` checks it as if pinned to the current engine.
- `npm run site:upgrade` lists what the current engine's rules would newly block on an older pin; `-- --write` re-pins `site.json` to it.
- `npm run site:build` builds `dist-site/`, a static folder that works on any host. Beside `index.html` it writes `index.txt`, the page as plain text for AI agents, from the same filled sections. Once published, the host serves it at `<link>/index.txt` behind the link's own gates and points agents at it from the page; decorative text that would only add noise (a marquee repeating a heading) can be marked `data-text="skip"`.
- `npm run site:audit` checks, builds, opens the page at 390, 1280, and 1920 wide, screenshots every section into `artifacts/site/`, works every control, checks tap targets on the phone, runs the QA gate (below), and writes the PDF (`dist-site/deck.pdf`). Publishing needs a clean audit newer than every edit. `-- --latest` audits as if pinned to the current engine.
- `npm run site:gate -- <dir>` runs the QA gate on any built folder, a multi-page site included, and stamps the result.
- `npm run site:copy-lock` holds the copy to the client's drafts (see Intake).
- `npm run -s site:manifest` prints the arguments for `deck_upload_start`.

## Numbers come from the model

Every figure on the page comes from `site.json`, never typed into a section. That's what keeps the page, the calculators, and the PDF agreeing, and it's what makes a site reusable: copy it, change the inputs, and every figure follows. `site:check` refuses dollar amounts, percentages, and multiples typed into a section, and any fact (a name, a date) typed instead of its token, and warns when a plain number in a section equals a model value ("92 of 133 enrolled"), since that's usually the value typed in.

```json
{
  "title": "Catering for Example Co",
  "description": "A catering plan for Example Co.",
  "model": {
    "inputs": { "people": 40, "per_head": 12, "days": 5 },
    "formulas": { "weekly": "people * per_head * days", "yearly": "weekly * 48" },
    "formats": { "weekly": "money", "yearly": "money", "per_head": "money" }
  },
  "facts": { "client": { "name": "Example Co", "short": "Example" }, "start": "March 1, 2027" }
}
```

- **Inputs** are the numbers you were given. **Formulas** run in order, each over the inputs and the formulas before it. The grammar is arithmetic, comparisons, `&&` `||` `!`, `name[i]`, and `min max round floor ceil abs if(cond, a, b) sum(list)`. Nothing else runs.
- **Formats:** `money` ($2,400), `money_k` ($2K), `money_exact` ($27.4), `pct` (0.35 shows 35%), `pct1` (0.075 shows 7.5%, for published averages), `mult` (1.5×), `int` (1,129), `number`.
- **Facts** are text: names, dates, places. Anything that changes from one customer to the next is a fact.

In a section:

- `{{weekly}}` prints a model value, formatted. It's live: when a reader changes an input, it updates.
- `{{facts.client.name}}` prints a fact.
- `{{= yearly / 12 | money}}` prints a one-off formula. Keep comparisons (`<`, `>`) out of these; put them in `site.json` or a `data-when`.
- Tokens work inside attributes too (`alt="{{facts.client.name}}"`), as plain text.

A headline that makes a claim has to stay true when the inputs change. "Pays for itself in year one" is only safe if the model says so; when it might not, write a claim the model guarantees, or show the line only `data-when="ret1 >= 1"`.

## Copy is held to the deck rules

A site's words get the same review a deck's do (`voice.md`), read off the page with its tokens filled in. `site:check` refuses an em dash (or a spaced en dash or double hyphen used as one), fragments strung together with middle dots, and a line that opens with a bold label and a colon. It warns, for you to read and decide, on generated-sounding words (unlock, seamless, empower, streamline, leverage and the like), "not just X but Y", a "Title: subtitle" headline, a headline over 110 characters, and an eyebrow or label that only says "Overview" or "Next steps". Attributed quoted words in a `<blockquote>`, or in an element marked `data-copy-ok` and `data-copy-source="https://..."` (a verbatim quote that keeps its own dash), are someone else's and aren't checked. The blocking rules came with `sites@1.2`; a site pinned to 1.1 sees them as warnings until it's re-pinned.

From engine 1.11 `site:check` also refuses three tells a read of real samples kept finding (warnings on an older pin):

- **"X, not Y" contrast lines.** "A scenario, not an estimate." "Setup follows approval, not a calendar." "Add-ons, not included." Say what the thing is and stop. "Not only", "not yet", "not least", a clause that carries on ("not because..."), quotes and the fine print pass.
- **A FAQ section.** A section headed "Questions", "FAQ", "Your questions, answered" or "What finance teams ask before they sign", or one whose headings and toggles are mostly questions. A proposal answers each question where it comes up: the cost question in the price, the start date in the timeline. The toolbox no longer has a FAQ.
- **Attribution hedges** on the seller's own claims: "per Northline", "as Northline publishes it", "by its own count", "according to its own...", "Northline says". State the claim; its source goes in `site.json` `sources` (and a sources footnote if the page shows one). A third party's claim ("Gartner says") and units ("per seat") pass.

A sources, footnotes or legal block (a class, id or `data-section` naming it, or `<small>`, `<cite>`) is the fine print and isn't read for these. `site:audit` also warns, from 1.11, on running text set in a box: a paragraph of more than twelve words inside a container bordered on three or more sides, or a tinted panel unlike what it sits on. A card in a row of like cards, a figure, a quote, a form or calculator and a band across the page aren't boxes.

The voice guide's "Simplify the copy" rule is measured too, as warnings: a hero headline over 12 words, a hero lede over 30 words or longer than one sentence, a hero with more than one button or more than two figures, a section headline over 18 words, a lede over 35, a paragraph over 60, and a sentence over 30. Detail inside `<details>`, tables and quotes doesn't count: one click away is where it belongs. Read each warning, then cut, or keep the line on purpose.

## Interactivity is attributes

Sections carry no scripts. The page script reads these attributes, so any layout you invent gets working controls:

- **Sections:** each file has exactly one `<section id="..." data-section="name">`. It's what views count, how `#3` links jump, and what the gallery lists.
- **Inputs:** `<input type="number" data-input="people" min="1" max="500">` or `type="range"` change a model input. Buttons `data-step="-1" data-for="people"` step it; `data-reset="people"` returns it to the model's value (and shows only once it differs). A range shows its value in `<output data-out="people">`, formatted by its `data-format`.
- **Presets:** `<button data-preset='{"e1":"cons_e","s1":0.15}'>` sets several inputs at once, from numbers or the model's own names (so a copy keeps working). `data-preset='{}'` puts everything back. Inside a `data-calc` element, a preset resets and marks only that calculator's sliders and presets, so two calculators on one page leave each other alone.
- **Choices:** a `data-choice` group of `<button data-set='{"plan_i":1}'>` buttons is a segmented control: a click sets those inputs and nothing else (the sliders keep their values) and marks itself on. Use it for the option the reader picks (a plan, a deductible).
- **Conditions:** `data-when="sav1 < fee1"` shows an element only while the formula holds. Start it `hidden`.
- **Bars from the model:** inside a `data-scale` parent, `data-bar="name"` sizes each bar against the largest in that parent (or against a model value with `data-scale-to="name"`, so the whole chart grows as an input moves): an SVG `<rect>` grows up from `data-base` (default 190) to `data-max` tall (default 180); anything else sets its width.
- **Pickers:** a `data-picker` holding `role="tab"` buttons with `aria-controls`, and `role="tabpanel"` panels with matching ids. Arrow keys work. Without script, and in the PDF, every panel shows. A panel gets `is-shown` each time it opens, for an entrance you style.
- **Dated paths:** a `data-dates` element whose steps carry `data-date="2026-11-20"`. At load, from the viewer's clock (or `?today=2026-11-25` to check one), the last step on or before today gets `is-now`, earlier ones `is-done`, the next `is-next`; the path gets `--now`, today's position in steps (1.5 is halfway from the second step to the third); and a `data-today` marker moves into the current step's `data-date-label`, hiding before the path starts. Write the classes for the day you build too: without script they stand.
- **Calls to action:** `data-cta="accept"` or `data-cta="book_meeting"` (or the site's own short id: letters, digits, `_` and `-`, up to 40) on a button that should count. On pitchunfairly.com a click posts `deck:cta` to the frame just before the link opens, and the owner sees it with the views. A link out has to open in a new tab (`target="_blank" rel="noopener"`) so the frame stays open to report it; `site:check` says when one doesn't.
- **Toggles:** a `data-toggle` holding `<button data-i="0">` buttons; every `data-values='[18,37,58]'` inside shows the chosen entry, and with `data-of="133"` sets its width as a share.

## Motion

Motion is opt-in and plays once. The motion kit is the deck's, keyed to sections: a section gets `is-active` the first time a quarter of it is on screen, and these classes play then. Each class's resting style is its finished state, so the PDF and reduced motion show the end. Stagger with `style="--d: 120ms"`.

- `rise` lifts in, and `pop` scales in.
- `draw` traces an SVG stroke (give the path `pathLength="1"`): outlines, maps, charts' lines.
- `wipe` reveals left to right: every horizontal bar.
- `grow` grows up from the bottom: every column, SVG `<rect>`s included.
- `type` types one line (set `--chars`), and `breathe` is the one ambient loop.

Animate every chart with the kit, so bars and columns grow into their values. The toolbox's README has "Motion for charts": every headline figure counts up, every chart enters once with a stagger, every `data-bar` glides when an input moves (the engine sets a column's height and y as style, so a CSS transition on them works), changed figures flash, and a figure that replaces another is struck through before the new one lands. `site:check` warns on a `data-bar` with no `wipe` or `grow` and on a toolbox figure without `data-count`. Beyond the kit:

- Each section's blocks below the fold lift in as they arrive.
- `data-count` counts a figure up from zero when it comes into view.
- `data-grow` grows a bar from zero to its width.
- `data-in` adds `is-in` once seen, for an entrance you style; a picker marked `data-in` also plays its open panel's entrance.
- `<img data-draw src="assets/drawing.svg">` traces a line drawing like a pen, then inks it in. Use it on the hero drawing, not everywhere.
- A sticky `<header class="top">` gets a reading-progress hairline.
- Changed figures flash the accent.

All of it respects reduced motion and is finished in the PDF.

## Parts and tools

A section can include a part: `{{> parts/where-map}}` puts `site/parts/where-map.html` there, before tokens are filled, so a part can hold `{{tokens}}` too. Parts can include parts, three deep. Use them for what a tool generates and for a block two sections share; write everything else in the section itself.

Two tools turn a customer's census into parts. Keep the raw census out of `site/`: it describes each employee, and the project's files are published with every version. The tools write only counts.

- `npm run site:census -- <census.csv or .xlsx> --site "Downtown:20005" --out site/data/census.json` reads an enrollment census (one row per employee or dependent, with a ZIP code column) and writes the summary: enrolled and eligible counts, tiers, how many live in each state (`by_state`), and how many live within each distance of the sites (`--radii 5,10,20`). Sites come from `site/data/sites.json` (`{"sites": [{"name", "zip"}]}`) and from each `--site`; the employer's own places go first. A state or ZIP code with fewer than three people is counted but never named (`small_states`), so the summary can't point at anyone. Put the figures in `site.json` and write the sentences yourself.
- `npm run site:map -- --states VA,DC,MD` draws where people live as `site/parts/where-map.html`: real state outlines (from the Census Bureau's boundaries) drawn as an uneven pen line, hatched denser where more people live, with each state's count as a button that shows a callout on hover or tap, and the people elsewhere as one "in N other states" button. Callouts come from `site/data/map-callouts.json` (`{"VA": {"head", "body"}}`); `--frame west,south,east,north` sets the view. With no census summary, write the whole spec in `site/data/map.json` and run `npm run site:map -- --spec site/data/map.json`. A state too small to hold its label is inked solid with a leader to it. The map takes the brand's ink and accent, the kit draws it in, and the PDF shows it finished.

Rerun a tool rather than editing what it wrote.

`npm run site:vendor` saves the brand's fonts into `vendor/fonts/`, so the site then builds with plain Node and no `npm install` (`node bin/site-build.mjs <out-dir>`): from a plain copy of the project, or in a sandbox with no network.

## Design

`brand.css` is loaded first: the kit's tokens (`--paper`, `--surface`, `--ink`, `--ink-muted`, `--accent`, `--accent-dark`, `--night`, `--on-night`, `--accent-on-night`, `--border-color`, `--font-display`, `--font-body`, and the rest from the brand-kit guide), its fonts bundled with the page, and a base that sets body type and headings from them. Write everything else in `site/styles.css`, reading the tokens. A brand with its own vocabulary can name them once at the top (`--poppy: var(--accent)`).

Design it as a web page, not slides stacked vertically:

- One point per section, made in its headline, with the proof beside or below it.
- **The hero is calm.** It holds who it's for, a short two-part headline, one sentence, one primary action with one text link ("See the numbers"), and the art. Nothing else. This isn't a PDF cover: the reader scrolls, so the decision and the three or four numbers that matter go in a glance band right below the hero, each number standing alone with a short label and caption. Every first build crams the hero; check yours against this list.
- Prefer a control over a paragraph when the reader has a choice to make: a picker for three options, a toggle for distances, a calculator for "what if".
- Put assumptions and sources one click away (`<details>`), never in the reader's path.
- One primary action per screen; every other action is a text link.
- Use the toolbox's treatments for quotes and timelines: a large pull quote with a proper attribution, and a dated timeline with owners and today marked. A quote in plain body text or a timeline as a list of dates reads as a document, not a site.
- End with the ask: what happens next, who to contact, and the PDF.
- At 390 wide nothing scrolls sideways (wrap a wide table in `.table-wrap` or `data-scroll` to let it scroll on its own), text is at least 12px, and controls are at least 44px tall.

Everything loads from the site itself: download images into `site/assets/` (the content host blocks requests to other sites).

## The toolbox

The toolbox is in the project at `site-toolbox/`: `toolbox.css`, one snippet per component in `components/`, the example model (`example.json`), and the templates (`templates.json`). Its `README.md` gives each component's job, the hierarchy it enforces, its limits, and its common mistakes; read it before composing. `site:new` copies `toolbox.css` to `site/toolbox.css`; to use a component in a site built some other way, copy that file once and paste the snippet.

The CSS reads only the brand kit's tokens, so it takes any brand, and every class starts with `tb-`, so the site's own `styles.css` adapts it without collisions. Each component already lays out for a phone at 390 and for the PDF.

A sample (`"sample": true`) carries the sample band: one slim band above the header, in the Pitch Unfairly house palette whatever the page's (a yellow, cyan or pink band in DM Sans), saying it is a sample and what's fictional, with at most one "Made by Unfairly" link, to an Unfairly home page (`facts.sample.made_by_href`, `https://unfairly.ai/` in the toolbox). It must never share the provider's hues: set `data-sample-tone` and `data-sample-pill` from `sampleTone(brand)` in `site-toolbox/sample-tone.mjs`. **A sample is never an ad for us.** It is a proposal the seller could send, so the page carries none of Unfairly's pitch: no "Book 30 minutes" or "Email us" buttons of ours, no "yours could look like this", no who-read-it demo, no house close. Our pitch goes in the note that carries the link. From engine 1.10 `site:check` blocks these on every sample, lead or not (a warning on an older pin), and warns on a sample without the band. From 1.11 it also blocks a band link (on screen or in the PDF strip) that goes anywhere but an Unfairly home page, whatever its label: a booking calendar (calendly.com, cal.com), `mailto:`, `tel:`, a claim, sign-up or app flow (`app.unfairly.ai/claim`) or another host; and a PDF strip that prints our contact (`bob@`, `@unfairly.ai`, calendly). The link's facts are `made_by_href` and `made_by_print`; the old `book_href` and `book_print` still fill them, with a warning to rename. On a phone (390 and 320 wide) `site:audit` checks the band still names the seller and the buyer ("Sample: Northline for Harlow Services.") and that its link is in view, not hidden, zero-size or clipped.

| Job | Component | What it holds |
|---|---|---|
| Open the page | `hero` | Who it's for, a two-part headline, one sentence, one button and one text link, the art |
| The decision and the numbers | `glance` | The decision in one sentence; three or four numbers with labels and captions |
| Problem or context | `split` | Headline left; one paragraph and two or three compare bars right |
| A reply to what they asked | `heard` | Three to five asks in the reader's terms, each answered in one line |
| How it works | `cards` | Three or four steps, each a title and one line |
| What's in and what isn't | `scope` | Included, with marks; not included, muted; four to seven phrases a side |
| Try the numbers | `calculator` | Choice, presets and sliders; one big live answer and its consequence; a chart; the detail in a toggle |
| The risk or edge case | `versus` | Two outcomes side by side, the reader's lit |
| Compare terms or plans | `compare` | Options in columns, the recommended one lit, sources as small tags |
| One price, and how it's built | `price` | The figure and what it includes; beside it the arithmetic from the reader's own count (a stepper) to the month and year |
| Plans as cards | `tiers` | Two to four plans, the recommended one lit and the only one with a button |
| Proof | `stats` | Three or four big numbers, each with its exact qualifier |
| Testimonials | `quotes` | One large pull quote, then a row of two or three |
| Facets of one idea | `tabs` | Three to five tabs beside the open panel; each panel a headline, ticked points, one closing line; the PDF prints them all |
| Who they'll work with | `team` | Two to four people: face or monogram, name, role, one line on this account |
| The client's world | `photos` | One lead photo and two beside it, captioned, from the client's own site; stock only for a gap, credited |
| The turn in the argument | `statement` | One sentence set big, once a page |
| The path to the start | `timeline` | Four to six dated steps with owners, today marked |
| The ask | `close` | One action, two or three steps, who to contact, Save as PDF |
| Navigation | `header` | Mark, five to seven nav links, one button |
| A sample | `sample` (the band in `header.html`, `parts/sample.html` for the PDF) | One slim band in the house palette, off the provider's hues: it's a sample, what's fictional, at most a "Made by Unfairly" link |

## Proposal templates

A proposal follows a shape the reader already knows, so start from one of these. Cut a section the reader doesn't need; add one only for a point no section makes.

**The data-heavy proposal** (`npm run site:new -- data-proposal`), for a reader who compares options and tries numbers: a pricing or savings case, a plan with tiers, a business case someone forwards.

| # | Section | Component | What goes in | What doesn't |
|---|---|---|---|---|
| 1 | Hero | `hero` | Who it's for, the promise in two short parts, one sentence, one action | The decision, prices, a row of numbers, a second button |
| 2 | Glance | `glance` (in the hero's file) | The decision in one sentence; the three or four numbers the decision rests on | A fifth number; argument |
| 3 | Problem or context | `split` | What it costs the reader today, with one proof | The market's history; three paragraphs |
| 4 | How it works | `cards` | Three steps or pillars, one line each | Feature lists |
| 5 | The calculator | `calculator` | The choice, the reader's own numbers, one answer | Every assumption in the reader's path |
| 6 | The risk or edge case | `versus` | The case the reader worries about, with its number | A claim the inputs can make false |
| 7 | Terms comparison | `compare` | The options or the market's terms against yours, sourced | Paragraphs in cells |
| 8 | Proof and quotes | `stats`, then `quotes` | Published numbers with qualifiers; one pull quote, two or three more | A wall of quotes |
| 9 | Timeline | `timeline` | Dated steps with owners from today to the start | Undated phases |
| 10 | Close | `close` | The ask by a date, the steps after yes, a named contact, the PDF | A summary of the page |

**The standard proposal** (`npm run site:new -- proposal`), with no calculator: a scope of work, a partnership, a service with one price. Hero and glance, what you asked for (`heard`), how it works (`cards`), the client's photos (`photos`), the scope, the price (`price`), the team, quotes, timeline, close.

**Keep any one screen from overwhelming the reader.** One point and one focal element per screen: the answer in the calculator, the lit column in the comparison, the pull quote. Three to four of anything (numbers, cards, steps of the close), never seven. Detail goes behind `<details>`. If a section needs more than a screen and a half at 1280 wide, it's two sections, or its detail belongs in a toggle. Write the copy short first (voice guide, "Simplify the copy"), then design; `site:check` warns where a line runs long.

## Commitments, sources and partial totals

From engine 1.8 (pinned `sites@1.8` or unpinned). Older pins get these as warnings.

- **Dates and terms.** Every `data-date` or `data-commitment` element carries `data-basis`:
  - `sourced`: a vendor term. Add `data-source="<fact path>"`, with that fact's published entry in `sources`. The element shows `{{facts.<that path>}}` and types no term beside it, so the page says exactly what the source says.
  - `supplied`: a deal fact the seller gave. Add `data-source` naming a supplied entry: `{ "supplied_by": "<who>", "received": "YYYY-MM-DD", "note"? }`. The element shows that fact's token, so the evidence vouches for exactly what's on the page. A real, approved schedule stays as it is.
  - `proposed`: a scenario assumption. A visible `[data-conditional]` note must sit in the same section file ("Proposed: the dates move with contract signature"). A footer disclaimer can't qualify a promise.
  - Unknowns never become promises. With no real dates, order the steps by dependency, not on a calendar.
- **`sources`** in site.json: `{ "<fact path>": { "url": "https://…", "accessed": "YYYY-MM-DD", "verbatim": true|false, "qualifier"?, "scope"? } }`. An entry for an ancestor path covers the facts under it. A fact quoted in a `<blockquote>` must be `"verbatim": true`. Dated proof (ranks, awards, ratings, reports, surveys) read more than 30 days ago warns: re-verify it on publish day.
- **`fictional`** in site.json lists the fact-path prefixes and model inputs that are the fictional buyer's example data, so they need no source. A fictional fact that carries a date, duration or trial must still be a proposed commitment with its conditional.
- **Qualifiers must stay visible.** A `data-conditional` or `data-excludes` must show on the screen and in the PDF.
  - One element can do both, or one each: a `data-pdf-hide` note for the web plus a `.pdf-only` one for the paper.
  - `hidden`, `sr-only`, `display:none` and a closed `<details>` don't count.
  - The audit also checks it's visible, in its section and near its promise, at every width and on each PDF page.
- **`model.types`**: `{ name: "cash"|"capacity"|"time"|"count"|"rate" }`. A capacity, time or count figure formatted as money is an error, inline `{{= … | money}}` expressions included: that's capacity shown as cash. A count or time multiplied by a `cash` or `rate` figure is money (seats × price), so it passes.
- **`model.excludes`**: `{ name: "what this total leaves out" }`. Where such a figure shows, a visible `data-excludes="name"` line must sit in the same section, naming what it leaves out.
- **Scroll links.** A link that only scrolls never starts with Run, Calculate, Compute, Estimate or "Get results": say where it goes ("See the numbers"). Those verbs belong on a control that computes in place.

## Lead samples

A sample built to show a prospect what their own proposal could look like declares `"sample": { "lead": true, "seller": "<Company>", "buyer": "<a health plan>", "exclude_names": [<other prospects>] }` in site.json. Plan it first: `story.md` in site format with `Mode: lead` (see the story guide). In lead mode:

- **A proposal, not a pitch.** The page proposes one specific engagement to the named buyer, the way the seller's real proposals do: what they will do (scope, and what's out), what the buyer gets (deliverables), who does it (team roles), when (phases and their length in weeks, no calendar dates), what the fee depends on (a price only if the seller publishes one or the user supplies it, never invented), and what signing starts. These are `proposed` commitments with their conditional notes beside them, not withheld. Proof (case studies, awards, the seller's own results) supports the proposal in a section or two; it is never the spine. A page whose whole offer is "request a working session" that "commits you to nothing" is a pitch for a meeting, built like a deck, and fails this rule: a reader should finish knowing what they would be signing up for.
- **The sample band.** The band says "Example: a proposal <seller> could send <buyer>" and carries one call to action, "Made by Unfairly". The page names Unfairly at most twice on screen (the band and the footer).
- **No pitch on the page.** Outside the band there is no link to Unfairly's sites, and no copy that names us as maker or sender ("A note from Unfairly", "from Unfairly"); our pitch goes in the note. The seller's own calls to action and offer copy ("Email us for a hospitality quote", "Book 30 minutes", "within 48 hours") are fine. There is also no guarantee or savings projection in our own words, and no other prospect's name.
- **Every claim sourced.** Every `{{facts.*}}` the page uses has a `sources` entry or is `fictional`. A plain number typed into the copy (two or more digits, not a year, not in a link or button label) is an error. Every money figure in the model, inputs included, declares its type. The evaluator flags prose claims about the seller that nothing on the page attributes.
- **No typed commitments.** A date, duration or trial typed as text ("a 30-day evaluation", "Nov 20 kickoff") is an error unless it's a marked commitment.
- **Motion is required.** In lead mode a page with no motion is an error, not a warning.
- **A real buyer, a real showpiece, real numbers.**
  - The fictional buyer needs a real-sounding name ("Quillan Ridge Foods"), never "Example manufacturer". Label it fictional once, in the band or the footer.
  - At least one section gives the buyer two controls that move its figures (their numbers and a choice), not one input times a fixed rate.
  - Money prints as whole dollars (`money`) or cents (`money_exact` always prints two digits), never "$158.4".
- **Conviction.** More than four hedges ("illustrative", "not a forecast", "actual results vary") on a page earns a warning: keep one qualifier beside each figure and say the rest plainly. In the plan, a headline that invites ("Explore…", "Discover…") instead of claiming fails.

## The QA gate

The gate looks at every page the way a reader can reach it, so the founder never has to. It crawls the site from `/` through its internal links, and opens every page at 320, 360, 390, 768, 1024, 1280, 1440 and 1920 wide. On each it scrolls the whole page so lazy images and reveals arrive, then opens every state in turn: every `<details>`, each menu, picker or disclosure (`aria-expanded`), each tab, each pressed-state choice, and each form submitted empty. In every state it checks:

- the page doesn't scroll sideways, and nothing runs off the screen
- no text is cut off by its box, an ellipsis or a line clamp, and no text lies over other text
- no grid leaves an empty cell (a three-up of seven leaves two)
- no column is so narrow it sets about one word per line
- below 768 wide, every tap target is at least 44px each way (a link inside running text is exempt)
- every image loads and the page throws no script errors

At the top of each page the primary action (`data-primary`, a filled `data-cta`, or the first filled button) must be on the first screen; a form page passes when its first field is. Mark a page `data-no-primary` if it truly has none. Each page is also checked for the same photo twice (size variants and formats count as one), and run against the banned list (the `banned` guide) at 1280 and 390 with motion on. The crawl fails any internal link that 404s and any `#fragment` the target page doesn't have.

It writes `artifacts/gate/report.txt`, `gate.json` (the stamp, with every finding), the first screen of every page at every width in `shots/`, and `contact-sheet.png`: a row per page and a column per width, outlined red where something was found. Look at the contact sheet before you call the build clean.

For a one-page engine site, `site:audit` runs the gate on `dist-site` (it blocks from `sites@1.15`, and warns on an older pin) and records it in the audit stamp; `site:manifest` sends that record to the host as `audit` (the gate, whether it was clean, and `dist_digest`, a sha256 over the manifest's own file list, so the host can check it against the files it receives). For a multi-page site built around the engine, build the folder, then `npm run site:gate -- <dir> --brand brand/brand.json` until it says "Gate clean". `node bin/upload.mjs` refuses any folder of pages without a clean stamp for exactly those files (`--gate <stamp>` names one elsewhere). `--widths` or `--pages` give a quick partial look and never stamp clean.

## What the audit checks beyond the screenshots

From engine 1.8, `site:audit` also:

- **Works every control**, at laptop width, and watches the rest of the page while it does: a control that blanks a date, a CTA or a figure in another section fails too. each input must move an answer in its section. With everything at its lowest or off, the page must still read (no blank, NaN or negative-duration figure). Reset must restore the page exactly. A preset must give the same state on its second click. A "Calculate" must compute something.
- **Lays the page out** at 320, 430, 768 and 2560 as well. On a phone it must not hide a `data-cta`, `data-conditional` or `data-excludes`.
- **Counts AI-template tells**: default fonts, unchosen purple, gradient text, glows, a centered hero with a badge, icon-card grids, eyebrows on most sections, stat tiles, one skeleton for every section. Four or more is an error and two or three a warning. A color or font the brand kit names doesn't count.
- **Checks the brand fonts actually rendered**, and warns when every section has the same background.
- **Checks the link preview and page weight**: title, description, `og:title`/`og:description` (and `og:image` from `site.image`). Over 15 MB is an error.
- **Holds the PDF to the rules above.**
  - Before export it marks each interactive section `data-pdf-interactive`: `kept`, or what the export removes.
  - A section whose controls or results are removed must print a `data-pdf-summary` that carries at least one live figure, stating the result and what it assumes.
- **Checks presets that own a label**, if the site opts in. Mark the label with `data-preset-label`; it must not follow inputs the preset doesn't set ("half the published rate" worked from the reader's own numbers fails).

Only public files publish:
- From `brand/`, that means images and fonts, never `brand.json`, notes, `brand/capture/` or `brand/references/`.
- `site/assets/` takes only images, fonts, mp4, webm, mp3 and pdf.
- `site/ai/` (engine 1.23+) takes only `.md` and `.json` files at its top level: a brand guide page's AI-ready files, published at `<link>/ai/` (the host serves `.md` as plain text). Never a font file or a zip: the brand's fonts publish only as the page's own `brand/` fonts.
- A folder named research, story, facts, buyers, notes, seller-understanding, references or capture, anywhere in a path, never publishes, nor does a document or data file (md, json, txt, pdf, csv, html) with such a name. From engine 1.11 an image, video, audio or font file in `site/assets/` is page art whatever it's called (`assets/story-roastery.webp`, `assets/notes-product.png`); in `brand/` the name rule still holds for images. A dotfile, `..`, an absolute path or a backslash never publishes either.
- `site:manifest` and the upload refuse a `dist-site` holding anything else.

A design review comes from the server, never from the builder: `artifacts/review.json` must be the JSON `deck_review` returned, with its `review_id`. `site:manifest` sends that id and the engine version to `deck_upload_start`, and a site on engine 1.8 is refused unless the server holds that finished review for you with no blocking verdict. A builder's own review file is refused locally too.

A design review covers one exact audit:
- `review-files --site` refuses unless laptop and phone hold the same, complete set of section screenshots, byte-identical to the audit stamp.
- Publishing refuses if any audited screenshot, or any copy sent for review, has changed since.

## Locking a site for production

Before a site goes to its real reader, run `npm run site:variants -- lock`. Each toolbox component the site uses is copied into `site/variants/` as it is in this engine, and the build reads only those copies from then on, so a later toolbox change can't move a page the reader has seen. `npm run site:variants -- status` says which components have changed upstream since; `upgrade <component>` takes one on purpose, keeping the site's own adaptations (its skin, below the marker in that variant's file). Check the sections that use an upgraded component before you publish again.

## The PDF

The PDF reads like a deck: each section on its own 16:9 page, in the site's own design, with toggles as the web shows them (closed). A section taller than a page is scaled down to fit, and the audit warns when that drops below 60%: fold the detail into a toggle, or split the section. Two attributes shape it:

- `data-pdf-open` on a `<details>` opens it in the PDF (a year-by-year table the reader would want on paper).
- `data-pdf-hide` leaves an element out of the PDF (controls that only work on the web, like a slider panel or a booking widget).
- `class="pdf-only"` shows an element only in the PDF (the contacts in place of a booking widget).
- `data-pdf-state="<id>"` on a section prints the state after clicking `#<id>` in it (a preset, tab or choice), so the PDF shows a representative scenario rather than only the default.
- `data-pdf-summary` is a printed sentence stating an interactive section's result and what it assumes. Every PDF page with controls must show a result: this, or a live figure.
- `data-pdf-contact` marks the printed contact or next step for when the web CTA is `data-pdf-hide`. The PDF must keep one way to act: a visible `a[data-cta]`, a `mailto:` or `tel:` link, or a `data-pdf-contact`.
- No page may carry a web-only instruction ("move the slider", "click", "tap", "use the toggle"). Hide it, or say what the printed figure assumes.
- While it exports, `<html>` has class `is-pdf`: write `.is-pdf` rules in `styles.css` to lay a section out for the page (side by side instead of stacked, tighter rows, a shorter photo). Each page is laid out at 1280×720 with an even margin and scaled to fill it, so design the page rather than shrinking the web one.

The page also has print styles for someone who prints from the browser; the PDF doesn't use them.

## Copying a site

Every published version keeps its project files. To make a new site from one that worked:

1. `deck_source` for the published site, then `npm run source:pull <download_url>` in a new project folder.
2. Change `site.json`: the inputs, the facts, the title. `npm run site:check` lists everything still pointing at the old customer.
3. Rewrite the sections that should differ, add sections this reader needs, and delete the ones they don't.
4. Update `story.md`, run `npm run site:audit`, and look at every screenshot.

## The critic, before publish

A site built from a client's brand guide gets one design critic before it publishes, never a chain of critics after. It runs on a build that has passed the engine's QA gate (`site:audit` for a one-page engine site, `site:gate` for a multi-page site; both run the banned list), and it is the last look before the server's design review. Nothing reaches the client's link, or the founder's, until it has no blocking findings.

**What the critic is given.** The locked spec sheet (`brand/spec.md`), the banned list (the engine's entries and the kit's `rules`), the page-role map (`brand/roles.json`), and side-by-side screenshots: each component of the build, at 1440 and 390, next to the guide page that governs it according to the map (on CU, the hero beside page 33, frames and grounds beside pages 25 and 26). It is not given campaign or print pages to grade a web page against. A critic shown every page of the guide rewards posters on a website.

**The rubric.** The critic checks each component against its governing page and its spec line, checks the whole page against the banned list, and runs Impeccable's full critique (the `impeccable` skill, `reference/critique.md`): both assessments, the design review and the detector with browser evidence, run as that file says. The detector alone is not the critique. Impeccable's P0 and P1 issues count as blocking here.

**Findings.** Each finding names the component to rebuild (its section file and class), the guide page, spec line or banned entry it breaks, and whether it blocks. A finding that blocks:

- breaks the spec sheet, the page-role map or the banned list
- is an Impeccable P0 or P1
- is a QA gate failure the critic can see

Everything else is noted for the hand-over, not looped on.

**Stop condition.** The critic stops when it has no blocking findings. There is no score target: Impeccable's health score is recorded, not chased. Aiming for a number produced nine rounds and a plateau on CU.

**Fixing.** A finding is fixed by rebuilding the named component from the spec (working rule 4 if it's that component's third time), never by appending CSS. If the right fix needs something the spec doesn't allow, the spec changes first, on the spec sheet.

**One round, one build.** Bug QA (the engine's gate at every width with every state opened) and the design critique run on the same build, with the same fingerprint, in the same round. Fixes from both land together, and both run again on the next build. Run separately, each undoes the other's last pass.

## Publish

1. `npm run site:audit` until it says "All modes clean", then look at every screenshot in `artifacts/site/` (phone, laptop, wide) as you would a deck's. For a site built from a client's brand guide, run the critic on this same build (above) until it has no blocking findings.
2. `npm run -s review-files -- --site --deck <slug>` (after a clean audit of the current source, with the slug you'll publish to) records the exact source state the review covers (fingerprint, story, engine, every laptop and phone section) and prepares the laptop and phone sections plus brand evidence for the existing `deck_review_start` / `deck_review` tools. Upload its file list through that protocol. On the review's first `deck_review` call, also pass `deck` and `files` from `artifacts/review-binding.json`: the host binds the review to that page and that exact build, publishes the page to its client link only from it, and only once. Save the returned review JSON as `artifacts/review.json`. Review at most 16 sections per call. Fix blockers in one batch, rerun the audit and confirm once. Sites pinned to `sites@1.7` or newer require a current site-format review covering every section; the upload command refuses a missing, stale or blocked review. If more than 16 sections are necessary, do not omit any from the review: keep the draft unpublished until complete review coverage is available.
3. `npm run -s source:pack`.
4. `npm run -s site:manifest > artifacts/site-start.json` (it carries the bound `deck` and the gate's `audit`). Pass it to `deck_upload_start` with the workspace, the source size, and a password if the content is confidential. Save the reply as `artifacts/uploads.json`.
5. `node bin/upload.mjs artifacts/uploads.json dist-site`, then `deck_publish`. Upload refuses a build its review wasn't bound to. To put an unreviewed build on the page's private preview instead, pass `draft: true` to `deck_upload_start`; the client link doesn't move. Named links (`deck_link`) and the password (`deck_password`) work as for decks.

## Into the customer's Webflow

When the page should live in the customer's own Webflow site, served on their domain, read the
`webflow` guide. After the audit is clean, `npm run -s site:webflow` puts the page in as native
Webflow classes, tokens and interactions through the customer's Webflow MCP connector, publishes it
to the site's webflow.io address only, and checks the published page against the build.
