---
name: pitch-unfairly
description: Build a presentation deck (pitch, sales, board or talk slides) in the person's brand and publish it to a private link, or change, share, keep to certain people or take offline a deck they already have. Use when someone asks for a deck, slides or a presentation as a link or PDF. Not for editing PowerPoint or Google Slides files.
---

# Pitch Unfairly

Every deck is built in Unfairly's cloud through the Unfairly connection's tools. Nothing installs or runs on the person's machine, and this skill fetches nothing.

0. **First deck:** call `brand_preview` first. With `path: onboarding`, walk five beats, one short question at a time, in the designer's lines it gives (`say`): the brand (show the cover: the card, or `cover.text`/`cover.image_url`; `approve: true` when it's them; ask once for a guide PDF), what it's for, their context (pass it word for word to `story_draft`), the story (show the numbered outline, ask only the `[needs you]` questions, apply edits with `story_update`), then `deck_build_start` with `story_id`. In a terminal, print the text cover and outline and take answers inline. With `path: fast`, go to step 1.
1. **Build:** call `deck_build_start` with the deck's title, the ask in the person's words (the job, who reads it, what they should do after), every source they gave pasted in full, and their links. If it returns a readiness checklist, ask its `next` question, one at a time, word for word, and call again with the answer.
2. **While it builds:** show the person the storyboard (in the conversation where the host shows it, otherwise as the `watch_url` link). Pass anything they say about the deck, including approving the story or the first slides, with `deck_build_reply`. `deck_build_status` says where it is and gives the deck's link once it's published.
3. **After:** give them the deck's link and their gallery link. Change a published deck with `deck_revise`; bring back an earlier version with `deck_versions` and `deck_restore`.
4. **Share and manage:** `deck_people` (to keep a deck to certain people, turn on Verify email with a code; signed-in Unfairly users on the list open it with no code), `deck_link` (a named link per recipient), `deck_stats` (who viewed), `deck_comments`, `deck_unpublish` (only decks the person can manage; otherwise point them to https://pitchunfairly.com/support).

Facts in a deck come only from what the person gave and the build's research; never add numbers of your own.
