# TopRank AI website assets

The wordmark uses the user's original `TopRankAi-logo.jpeg`. The lettering, AI mark, proportions and colours were retained. Only the surrounding white background was removed. White inside the circular AI mark remains part of the original artwork.

- `public/brand/toprank-logo-original-size.png`: transparent 254 × 61 PNG at the original cropped resolution.
- `public/brand/toprank-logo.png`: transparent 1016 × 244 PNG, enlarged with Lanczos resampling.
- `public/brand/toprank-logo.webp`: lossless WebP of the enlarged transparent logo, used on the site.
- `public/brand/toprank-mark.png` and `src/app/icon.png`: the original circular mark with transparent corners, enlarged to 240 × 240.

These are raster conversions, not reconstructed vector artwork. Enlargement avoids blocky nearest-neighbour scaling but cannot recover detail absent from the small source JPEG. No recreated SVG logo is used.

The header, footer and workspace logo wrappers have no background. Dark mode adds a fine light edge around the original artwork to keep the black lettering distinguishable without recolouring it.

## Landing-page artwork

`public/brand/study-original.webp` is a lossless 1672 × 941 WebP converted from the original generated PNG. The split hero displays it within a smaller image area instead of stretching it across the viewport. On phones, the photo follows the text and uses a landscape crop. Next.js serves it without another lossy encoding pass. The earlier quality-86 `study-hero.webp` is no longer used. This artwork is separate from the user's unchanged logo.

Generation prompt:

> Create a premium editorial photographic hero image for TopRank AI, an Indian competitive exam preparation website. Wide landscape 16:9 composition. A real, aspirational study moment in a beautiful contemporary Indian public library: three adult Indian learners of different ages, a young woman about 20 in cream cotton shirt in the foreground right concentrating on handwritten notes with an open book, a man about 28 a little further back, and a woman about 40 studying in the background. Natural candid expressions, mature and welcoming to adults at every life stage. Warm side sunlight, deep walnut and burgundy details, cream paper, tasteful dark burgundy clothing accents, tactile film photography, clean architectural lines. Frame all people mostly in the right half, very wide shot with a clear dark softly defocused library and desk area on the entire left half for a large website headline overlay. No text, no logos, no lettering, no UI, no cards, no watermarks. Restrained and sophisticated cinematic color, realistic skin and hands, editorial education campaign, high production value. The image must reach all edges; no white border or margin.
