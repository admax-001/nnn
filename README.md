# Canvas — a blog you can explore

A zero-dependency, static-first personal blog with an interactive article canvas. Built with Node.js, HTML, CSS, and vanilla JavaScript; the generated `dist/` folder can be deployed directly to Cloudflare Pages.

## Run locally

```sh
npm run build
npx serve dist
```

Open `dist/index.html` directly if you only need to inspect the generated page. All article text is rendered into static HTML; JavaScript only enhances canvas navigation and discovery.

## Write a post

Add a Markdown file under `content/posts/` with YAML-like front matter:

```md
---
title: Your article title
date: 2026-11-26
tags: [Design, Notes]
summary: A short description for the canvas card.
---

Your article text...
```

Then run `npm run build`. The builder emits the home page, individual `/blog/<slug>/` pages, inline canvas data, and static assets into `dist/`.

## Optional AI Q&A (Cloudflare Pages)

The site remains static-first: without a deployed Pages Function, article browsing, local search, and slash skills continue to work. Natural-language questions can optionally be sent to a same-origin Pages Function. Provider credentials are read only in the function and are never placed in generated HTML or browser JavaScript.

### Providers

- **Cloudflare Workers AI**: bind a Workers AI resource to the Pages project using the binding name `AI`; set `CF_AI_MODEL` to a model available to your account (for example, a currently supported `@cf/...` model). No API key is put in the client.
- **OpenRouter**: set `OPENROUTER_API_KEY` as a secret and `OPENROUTER_MODEL` to the exact model ID you want to use. Availability, free-tier eligibility, and limits depend on the selected model and can change; check OpenRouter's official model/pricing pages before choosing one.

Set `AI_DEFAULT_PROVIDER` to `cloudflare` or `openrouter` to choose the initial provider shown in the prompt card. The reader can switch providers; the server still checks that the selected provider is configured. Configure secrets and bindings in Cloudflare Pages project settings, separately for Preview and Production as appropriate. Never add keys to repository files, build variables exposed to the browser, or `src/`.

For local function development, use Wrangler Pages dev with the project output directory (`dist`) and configure local bindings/secrets via Wrangler's supported local secrets workflow. A static file server or `file://` does not provide `/api/chat`; the page will show a helpful unavailable message and the static features remain usable.

The function enforces same-origin requests, JSON and prompt/context size limits, a short upstream timeout, output limits, and a best-effort per-isolate request throttle. The throttle is not a distributed quota; consider Cloudflare WAF/rate-limiting rules for a public deployment. Do not send sensitive personal data. AI responses can be inaccurate; verify claims against the cited articles. Provider quotas/pricing are controlled by each provider and are not guaranteed to be free.

## Cloudflare Pages deployment

Set build command to `npm run build` and output directory to `dist`. Pages Functions in the repository's root `functions/` directory are deployed alongside the static output. `_headers` configures security headers and caching; the chat endpoint is same-origin and needs no cross-origin access.

## Interactions

- Drag empty canvas space to pan; use the wheel to zoom around the pointer; drag cards to rearrange them.
- Search the canvas from the prompt, toolbar, or `/搜索` command. Use `/摘要`, `/关联`, or `/路径` to explore articles.
- Type `@` to cite an article as context. Choose 问答, 对照, or 路径 from the mode pill.
- Natural-language questions can use Cloudflare Workers AI or OpenRouter when configured.
- Use the outline and reading-flow views, and open the menu for navigation.
- First-visit tips and read markers are stored locally in the browser.

The visual language follows the white, cool-gray, black, and cyan-blue direction in the supplied specification; it is an original implementation, not an imitation of any product's proprietary assets.
