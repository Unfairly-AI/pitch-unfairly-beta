# Pitch Unfairly

Pitch Unfairly builds presentation decks in your brand and publishes them to a private link, with a PDF. Tell Claude what the deck is for and give it your notes; Pitch Unfairly builds the deck in Unfairly's cloud, writing the story slide by slide, designing each slide for its job, and checking every slide on desktop, phone, and PDF before it publishes. A live storyboard shows the deck coming together, and you approve the story or ask for changes as it goes. Change something later and the same link shows the new version.

## Use it

Ask for a deck in plain words, for example "turn my notes into a 10-slide seed pitch deck I can send as a link". The first time, Claude asks you to sign in to Unfairly. It works the same in Claude on the web, desktop and mobile, Cowork, and Claude Code: the plugin connects Claude to Unfairly's server (`https://mcp.unfairly.ai/mcp`) and adds a short skill. Nothing installs or runs on your device. On Team and Enterprise plans, an Owner adds the Pitch Unfairly connector for the organization first.

In Claude Code, install it with

```
/plugin install pitch-unfairly --marketplace Unfairly-AI/pitch-unfairly-beta
```

It doesn't edit PowerPoint or Google Slides files.

## What it sends and fetches

**To Unfairly** (mcp.unfairly.ai, app.unfairly.ai and pitchunfairly.com): what you ask for and the notes, links and files you give for a deck, your answers to the build's questions, and the changes you ask for. Unfairly builds and hosts the deck, and keeps your workspace's brand and what it learned from earlier decks so later decks start from it.

**From the web:** Unfairly's server reads the public pages you link and your company's public website for its brand and facts.

Published decks are unlisted: they aren't indexed, and anyone with the link can view them until you take them offline. Published decks can show a small "Made with Unfairly" badge. How Unfairly collects, uses, shares, and keeps data, and how to delete it, is in the privacy policy: https://www.unfairly.ai/privacy. Pitch Unfairly is for people 18 and older.

## Support

Questions and account help: support@unfairly.ai or https://www.unfairly.ai/pitch/support/. To report a security issue: security@unfairly.ai.

## License

Licensed for use with Unfairly's service, not for redistribution. See [LICENSE](LICENSE).
