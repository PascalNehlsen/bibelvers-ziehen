<h1 align="center">Gegenvers</h1>

<p align="center">
  <a href="https://github.com/PascalNehlsen/bibelvers-ziehen/actions/workflows/deploy.yml"><img src="https://github.com/PascalNehlsen/bibelvers-ziehen/actions/workflows/deploy.yml/badge.svg?branch=main" alt="deploy"></a>
  <a href="https://github.com/PascalNehlsen/bibelvers-ziehen/actions/workflows/zizmor.yml"><img src="https://github.com/PascalNehlsen/bibelvers-ziehen/actions/workflows/zizmor.yml/badge.svg?branch=main" alt="zizmor"></a>
</p>

<p align="center"><b>Say what is on your mind, open the Bible, read a verse. Then read the one that pushes back.</b></p>

<p align="center"><b>Live:</b> <a href="https://bibelvers.software-mit-pascal.de">bibelvers.software-mit-pascal.de</a> (in German)</p>

<p align="center">
  <img src="docs/home.png" width="31%" alt="Start screen asking what is on your mind, with eight topics such as fear, grief and gratitude">
  <img src="docs/opening.webp" width="31%" alt="A 3D Bible opens, its pages turn, one verse gets highlighted and becomes a card">
  <img src="docs/counter-verse.png" width="31%" alt="The counter-verse card with a second verse and a short explanation">
</p>

*Gegenvers* is German for "counter-verse". You pick what is on your mind, open a 3D Bible and land on a real page with your verse marked. Four cards follow: the verse, what it means, a second verse that seems to say the opposite, and a short prayer. The Bible holds both, so the app shows both.

> [!NOTE]
> The app is developed in a private repository. This one holds its production build in [`site/`](site) and the pipeline that checks it, ships it and tests the live site.

## Highlights

| Area | What is in place |
|---|---|
| 3D Bible | A WebGL 2 renderer written for this app, without a 3D engine: 18 turning pages, a shadow map, and a zoom that hands over from the rendered page to live text. Slow devices get a lower resolution. With reduced motion or without WebGL, the verse appears right away |
| Bible text | 238 verses and quotes are compared word by word with the public domain Menge translation before every release |
| Performance | 85 pre-rendered pages. Lighthouse for the start page on a simulated phone: 99 performance, 100 accessibility, 100 best practices, 100 SEO (30 December 2026) |
| Privacy | No account, no cookies, no tracking. What you draw and keep stays in your browser. The site only counts how often it is used, see [Counting](#counting) |
| Sharing | Story pictures (1080 × 1920) for every verse, handed to WhatsApp, Instagram or TikTok, and a link preview for every page |
| Supply chain | Actions pinned to a SHA, least-privilege tokens, workflows audited by zizmor, updates through Dependabot with a cooldown |

## Architecture

```mermaid
flowchart TB
  subgraph private["Private source repository"]
    direction LR
    texts["Verses, questions,<br/>prayers"] --> quotes{"Quotes match the<br/>source text?"} --> build["Static export<br/>85 pages"]
  end
  subgraph public["This repository"]
    direction LR
    site["site/"] --> verify{"verify"} --> deploy["GitHub Pages"] --> smoke{"smoke test on<br/>the live site"}
  end
  private -->|signed commit| public
```

| Area | Choice |
|---|---|
| App | Expo SDK 58, React Native 0.88 with React Native Web, Expo Router, TypeScript (strict) |
| Rendering | Static export, one HTML file per page, hydrated in the browser |
| 3D | Own renderer in TypeScript and GLSL |
| Data | Local storage only, there is no backend |
| Hosting | GitHub Pages on a custom subdomain, HTTPS enforced |

## Counting

The site reports four moments to [Umami](https://umami.is) Cloud, each at most once per visit: opened, verse drawn, question read, share button tapped. Links from its own profiles and QR codes also say where they were placed.

- It never sends the topic, the verse or the question. That is why it does without Umami's script, which reports the full address.
- Umami recognizes visitors by IP address, browser and a salt. Every request brings a new salt, so it recognizes nobody, not even within one visit.
- The privacy page has a switch to opt out. Browsers that send Global Privacy Control or Do Not Track are left out from the start.

## Release pipeline

[`deploy.yml`](.github/workflows/deploy.yml) runs on every push to `main`. Pull requests run the checks only.

1. **verify** ([`verify.mjs`](scripts/verify.mjs)): every page in the sitemap exists and has exactly one title, description, canonical address and preview picture. Every internal link resolves. No page loads scripts, styles or pictures from another host. No source maps or other stray files. Budgets for script, page, preview and total size hold.
2. **deploy:** the checked artifact goes to GitHub Pages through OIDC, without stored credentials.
3. **smoke** ([`smoke.mjs`](scripts/smoke.mjs)): the live site has to serve exactly the files of this commit, redirect HTTP to HTTPS, answer unknown addresses with its own 404 page, set no cookies and have a certificate that is valid for at least two more weeks.

Both scripts are plain Node.js without dependencies and run anywhere:

```bash
node scripts/verify.mjs
node scripts/smoke.mjs
```

To roll back, revert the release commit and push. The pipeline ships the previous build.

## Run it locally

```bash
git clone git@github.com:PascalNehlsen/bibelvers-ziehen.git
cd bibelvers-ziehen
npx serve site
```

## Repository layout

| Path | Contents |
|---|---|
| `site/` | Production build. Generated, do not edit |
| `scripts/` | The checks before and after a deployment |
| `docs/` | Pictures for this README |
| `.github/` | Workflows and Dependabot |

## Feedback

Found a mistake in a text, or a verse that is quoted out of context? Please [open an issue](https://github.com/PascalNehlsen/bibelvers-ziehen/issues/new). For vulnerabilities, see [SECURITY.md](SECURITY.md).

## License

© 2026 Pascal Nehlsen. All rights reserved, see [LICENSE](LICENSE).

The Bible text is Hermann Menge's translation, which is in the public domain. The photo of the [Bible from 1763](https://archive.org/details/bibliadasistdieh00unkn) is courtesy of the John Carter Brown Library, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Edited: both pages in one picture, with other colors, sunlight and shade. The fonts Vollkorn and Schibsted Grotesk are licensed under the SIL Open Font License. Their licenses and those of the bundled open source packages are in [`site/lizenzen/`](site/lizenzen).
