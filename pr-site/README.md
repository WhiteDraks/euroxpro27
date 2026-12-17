# XPRO'27 partners site (sponsorship + media/PR)

Static site, no build step and no JavaScript dependencies. Deployed as its own
Vercel project `euroxpro27sponsorship` with Root Directory `pr-site`.

Two audiences, two pages, two teams:

| Page | For | Content | Contact |
| --- | --- | --- | --- |
| `index.html` (`/`) | everyone | congress facts, choose a path, previous congress videos, AIESEC Türkiye partner names, contact router | both teams |
| `sponsorluk.html` (`/sponsorluk`) | sponsors and partners (PD) | everything in `XPRO27-Sponsorluk-Teklifi-TR.pdf`: programme formats, benefits, options, hiring, the three packages and price ranges, package picker (value-offer matrix), quote request form, FAQ | partnership team |
| `medya.html` (`/medya`) | media and PR partners | `XPRO27-PR-Booklet-TR.pdf`: media opportunities, why partner, collaboration areas, press kit (boilerplate, key facts, logos), media request form, FAQ | PR team |

- `site.css` / `site.js`: shared styles and behaviour (section nav, package picker, request forms, copy button, video player, redirect of old `/#paketler`-style links). Bump `?v=` in the pages when you change them.
- Request forms build an e-mail in the visitor's own mail app (`mailto:`); nothing is sent to or stored on this site.
- Package data (16 value offers, which cluster includes which) is in the matrix rows of `sponsorluk.html` (`data-in="1 2 3"`). Counts must stay 16 / 11 / 6 as in the PDF. No prices other than the PDF's are published.
- Sponsor pages use bordeaux as the action colour, media pages black (`body.t-pr`).
- Look: brand colours as full-width bands (black `.s.dk`, bordeaux `.s.bx`, cream `.s.cr`) with a light grain overlay (`.grain`), serif italic headlines (EXP Headline), big-number bands (`.band`), photo arches in the page headers (`.arch`, the media page shows the tulip X mark) and editorial rows (`.rows`). Content below the fold fades in as it scrolls into view (`site.js`, off under reduced motion).
- `img/f-*.jpg`: photos cropped from the sales booklet pages (`f-grup` is the cover photo, `f-sahne` the panel photo from the last page). `img/og.png`: link preview image.

## Deploy

Project settings in Vercel: Root Directory `pr-site`, Framework Preset `Other`,
no build command and no output directory. `cleanUrls` serves `sponsorluk.html`
at `/sponsorluk`. A push to `main` that touches `pr-site/` deploys this project.
The main site (`euroxpro27`) ignores `pr-site/` changes (see the root
`vercel.json` `ignoreCommand`).
