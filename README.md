# Canvas — a blog you can explore

A zero-dependency, static-first personal blog with an interactive article canvas. Built with Node.js, HTML, CSS, and vanilla JavaScript; the generated `dist/` folder can be deployed directly to Cloudflare Pages.

## Run locally

```sh
npm run build
npx serve dist
```

Open `dist/index.html` directly if you only need to inspect the generated page. All article text is rendered into static HTML; JavaScript enhances canvas navigation and discovery.

## Cloudflare deployment and admin

This repository targets **Cloudflare Pages**, not a standalone Worker entry point. Pages publishes the generated `dist/` directory and deploys the repository-root `functions/` routes as Pages Functions. Configure the Pages project with repository root as the root directory, build command `npm run build`, and output directory `dist`. Do not use `npx wrangler deploy`.

For Git-connected Pages projects, Pages automatically deploys after a successful build. For an existing Pages project deployed manually:

```sh
npm run build
CLOUDFLARE_PAGES_PROJECT=<existing-pages-project-name> npm run deploy:pages
```

Set `CLOUDFLARE_PAGES_BRANCH` to override the default `main` branch. See [Cloudflare Pages setup, D1 binding, secrets, migrations, and admin bootstrap](docs/cloudflare-pages-deployment.md).

The admin login page is available at `/admin/` after deployment. Its API routes require a D1 database binding named `DB`, the SQL migrations, and the server-side `ADMIN_SESSION_SECRET`. Initialize the first administrator with the one-time `ADMIN_BOOTSTRAP_TOKEN` flow; remove or rotate that token immediately afterward.

## In-site Markdown editor

Open `/editor/` to create or edit Markdown posts, fill in title/date/tags/summary/slug front matter, and see a live preview. Drafts are stored in that browser's `localStorage`; publishing uses the configured Pages Functions and D1-backed API as documented in the deployment guide.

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

## Interactions

- Drag empty canvas space to pan; use the wheel to zoom around the pointer; drag cards to rearrange them.
- Search the canvas from the prompt, toolbar, or `/搜索` command. Use `/摘要`, `/关联`, or `/路径` to explore articles.
- Type `@` to cite an article as context. Choose 问答, 对照, or 路径 from the mode pill.
- Visit `/editor/` to write Markdown, preview it, save a local draft, or publish through the configured backend.
- First-visit tips and read markers are stored locally in the browser.
