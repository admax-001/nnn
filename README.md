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

## Cloudflare Pages

Set the build command to `npm run build` and the output directory to `dist`. `_headers` configures security headers and long-lived caching for versioned/static assets. No runtime, account, API key, or external service is required.

## Interactions

- Drag empty canvas space to pan; use the wheel to zoom around the pointer; drag cards to rearrange them.
- Search the canvas from the prompt, toolbar, or `/搜索` command. Use `/摘要`, `/关联`, or `/路径` to explore articles.
- Type `@` to cite an article as context. Choose 问答, 对照, or 路径 from the mode pill.
- Use the outline and reading-flow views, and open the menu for navigation.
- First-visit tips and read markers are stored locally in the browser.

The visual language follows the white, cool-gray, black, and cyan-blue direction in the supplied specification; it is an original implementation, not an imitation of any product's proprietary assets.
