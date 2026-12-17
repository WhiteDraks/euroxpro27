# XPRO'27 PR / media and partnership booklet site

Static site (no build step, no JavaScript dependencies), deployed as its own
Vercel project `euroxpro27sponsorship` with Root Directory `pr-site`.

- `index.html`: the whole page, in two chapters. "Sponsorluk ve partnerlik" (`#sponsorluk`) carries the full content of `XPRO27-Sponsorluk-Teklifi-TR.pdf` (PD sales booklet): programme formats, benefits, options, hiring, goals, the three packages with their price ranges, the value-offer matrix and the partnership team. "Medya ve PR" (`#medya`) carries `XPRO27-PR-Booklet-TR.pdf`: media opportunities, why partner, collaboration areas and the PR contact. No prices other than the PDF's are published.
- `img/f-*.jpg`: photos cropped from the sales booklet pages.
- `img/og.png`: link preview image (1200x630) used by `og:image`.
- Contact: euroxpro27@gmail.com plus the contact person in the booklet.

## Deploy

Project settings in Vercel: Root Directory `pr-site`, Framework Preset `Other`,
no build command and no output directory. A push to `main` that touches
`pr-site/` deploys this project. The main site (`euroxpro27`) ignores
`pr-site/` changes (see the root `vercel.json` `ignoreCommand`).
