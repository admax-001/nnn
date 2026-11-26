# Canvas — a blog you can explore

A zero-dependency, static-first personal blog with an interactive article canvas. Built with Node.js, HTML, CSS, and vanilla JavaScript; the generated `dist/` folder can be deployed directly to Cloudflare Pages.

## Run locally

```sh
npm run build
npx serve dist
```

Open `dist/index.html` directly if you only need to inspect the generated page. All article text is rendered into static HTML; JavaScript only enhances canvas navigation and discovery.

## In-site Markdown editor

Open `/editor/` to create or edit Markdown posts, fill in title/date/tags/summary/slug front matter, and see a live preview. Drafts are stored only in that browser's `localStorage`; they are not published until an administrator signs in and selects **Publish to blog**.

The editor is a static page, but publishing is protected by Cloudflare Pages Functions. Configure these Cloudflare Pages **server-side** variables/secrets (never add them to Git or browser build variables):

| Name | Type | Purpose |
| --- | --- | --- |
| `EDITOR_PASSWORD` | Secret | Password required to publish |
| `EDITOR_SESSION_SECRET` | Secret | Random high-entropy secret used to sign short-lived HttpOnly sessions |
| `GITHUB_TOKEN` | Secret | Fine-grained GitHub token with Contents: Read and write permission for this repository only |
| `GITHUB_OWNER` | Variable | GitHub owner, for example `admax-001` |
| `GITHUB_REPO` | Variable | Repository name, for example `nnn` |
| `GITHUB_BRANCH` | Variable | Target branch, normally `main` |
| `CLOUDFLARE_PAGES_DEPLOY_HOOK` | Secret (optional) | Pages Deploy Hook URL; if set, the Pages Function POSTs to it after the GitHub commit |

Use a long, unique editor password and generate a random session secret (at least 32 random bytes). Keep the GitHub token repository-scoped and revoke it if it is ever exposed. A GitHub commit automatically triggers a build when this repository is connected to Cloudflare Pages. The optional Pages Deploy Hook explicitly triggers a deployment too; avoid configuring it if the automatic Git integration is sufficient, to prevent duplicate builds. The editor endpoint commits directly to `content/posts/<slug>.md`, so newly published articles become available after the Pages build completes.

The editor's login session is signed, HttpOnly, SameSite=Strict, and short-lived. The publishing endpoint also checks same-origin requests, validates fields and size, and applies a best-effort per-isolate rate limit. Protect the editor password and do not publish secrets or sensitive data. This is a lightweight single-admin editor, not a multi-user CMS.

## Write a post manually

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

- **Cloudflare Workers AI**: bind a Workers AI resource to the Pages project using the binding name `AI`; set `CF_AI_MODEL` to a model available to your account.
- **OpenRouter**: set `OPENROUTER_API_KEY` as a secret and `OPENROUTER_MODEL` to the exact model ID you want to use. Availability and free-tier eligibility depend on model and can change.

Set `AI_DEFAULT_PROVIDER` to `cloudflare` or `openrouter`. The reader can switch providers; the server checks whether the selected provider is configured. Provider quotas/pricing are controlled by each provider and are not guaranteed to be free.

## Cloudflare Pages deployment

Set build command to `npm run build` and output directory to `dist`. Pages Functions in the repository's root `functions/` directory are deployed alongside the static output. `_headers` configures security headers and caching.

## Interactions

- Drag empty canvas space to pan; use the wheel to zoom around the pointer; drag cards to rearrange them.
- Search the canvas from the prompt, toolbar, or `/搜索` command. Use `/摘要`, `/关联`, or `/路径` to explore articles.
- Type `@` to cite an article as context. Choose 问答, 对照, or 路径 from the mode pill.
- Natural-language questions can use Cloudflare Workers AI or OpenRouter when configured.
- Visit `/editor/` to write Markdown, preview it, save a local draft, or securely publish to GitHub.
- First-visit tips and read markers are stored locally in the browser.

The visual language follows the white, cool-gray, black, and cyan-blue direction in the supplied specification; it is an original implementation, not an imitation of any product's proprietary assets.
