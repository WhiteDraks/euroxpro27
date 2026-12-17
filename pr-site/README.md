# XPRO'27 PR / media and partnership booklet site

Static site (no build step, no JavaScript dependencies), deployed as its own
Vercel project `euroxpro27sponsorship` with Root Directory `pr-site`.

- `index.html`: the whole page. Content is based on `XPRO27-PR-Booklet-TR.pdf` plus general sponsorship information (why sponsor, process, FAQ). The three sponsorship packages and their price ranges come only from `XPRO27-Sponsorluk-Teklifi-TR.pdf` (the sales booklet); no other prices are published.
- `img/og.png`: link preview image (1200x630) used by `og:image`.
- Contact: euroxpro27@gmail.com plus the contact person in the booklet.

## Deploy

Project settings in Vercel: Root Directory `pr-site`, Framework Preset `Other`,
no build command and no output directory. A push to `main` that touches
`pr-site/` deploys this project. The main site (`euroxpro27`) ignores
`pr-site/` changes (see the root `vercel.json` `ignoreCommand`).
