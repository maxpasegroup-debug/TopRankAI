# TopRank AI website assets

The wordmark uses the user's original `TopRankAi-logo.jpeg`. The lettering, AI mark, proportions and colours were retained. Only the surrounding white background was removed. White inside the circular AI mark remains part of the original artwork.

- `public/brand/toprank-logo-original-size.png`: transparent 254 × 61 PNG at the original cropped resolution.
- `public/brand/toprank-logo.png`: transparent 1016 × 244 PNG, enlarged with Lanczos resampling.
- `public/brand/toprank-logo.webp`: lossless WebP of the enlarged transparent logo, used on the site.
- `public/brand/toprank-mark.png` and `src/app/icon.png`: the original circular mark with transparent corners, enlarged to 240 × 240.

These are raster conversions, not reconstructed vector artwork. Enlargement avoids blocky nearest-neighbour scaling but cannot recover detail absent from the small source JPEG. No recreated SVG logo is used.

The header, footer and workspace logo wrappers have no background. Dark mode adds a fine light edge around the original artwork to keep the black lettering distinguishable without recolouring it.

## Landing-page artwork

`public/brand/study-original.webp` is a lossless 1672 × 941 WebP converted from the original generated PNG. This is the earlier library photograph, retained as an unused asset. The current homepage uses the campus campaign below. Next.js serves it without another lossy encoding pass. The earlier quality-86 `study-hero.webp` is no longer used. This artwork is separate from the user's unchanged logo.

Generation prompt:

> Create a premium editorial photographic hero image for TopRank AI, an Indian competitive exam preparation website. Wide landscape 16:9 composition. A real, aspirational study moment in a beautiful contemporary Indian public library: three adult Indian learners of different ages, a young woman about 20 in cream cotton shirt in the foreground right concentrating on handwritten notes with an open book, a man about 28 a little further back, and a woman about 40 studying in the background. Natural candid expressions, mature and welcoming to adults at every life stage. Warm side sunlight, deep walnut and burgundy details, cream paper, tasteful dark burgundy clothing accents, tactile film photography, clean architectural lines. Frame all people mostly in the right half, very wide shot with a clear dark softly defocused library and desk area on the entire left half for a large website headline overlay. No text, no logos, no lettering, no UI, no cards, no watermarks. Restrained and sophisticated cinematic color, realistic skin and hands, editorial education campaign, high production value. The image must reach all edges; no white border or margin.


## Current campus campaign

Generated using the built-in imagegen tool, then encoded as a lossless WebP with Pillow (no resize or colour edits). Saved at `public/brand/future-campus.webp`, 1672 × 941 pixels. The desktop hero uses a continuous image with a CSS contrast gradient; phones give the text and photo separate layout rows. The logo is unchanged. This is illustrative campaign photography, not a customer testimonial.

Final generation prompt:

> Use case: photorealistic-natural. Asset type: premium full-bleed website campaign photograph for an Indian exam preparation platform. Wide 16:9 landscape, create at the highest available resolution, crisp photographic detail. Scene: a beautiful bright contemporary Indian campus courtyard with warm ivory stone, softly blurred trees, natural morning sunlight and a few architectural shadows. Three adult Indian exam aspirants walking forward together carrying simple burgundy and cream notebooks: a confident woman around 24 in a burgundy cotton kurta in foreground, a man around 30 in an off-white casual shirt just behind her, and a woman around 40 in a muted dusty rose outfit. Candid, relaxed, hopeful and dignified expressions, looking ahead or at each other, no exaggerated stock-photo smiles. Medium wide portrait framing from mid-thigh up, all subjects within the RIGHT 55% of the landscape frame. Keep the LEFT 45% as calm warm ivory architecture with subtle sunlight, genuinely usable negative space for live website typography. Photo fills all edges; no dividing line, no frames, no collage. Editorial photography, realistic skin and facial features, anatomically correct hands, restrained color grading, true optical detail, soft background but sharply focused people. Natural burgundy accents, ivory, green foliage. No cinematic brown tint, no haze, no grain, no excessive blur. No text, letters, numbers, labels, logo, watermark, interface, or signs. This is entirely new campaign photography, not a logo.


## About learning image — 7 December 2026

Asset: `public/brand/about-learning.webp`. Built-in image generation, native 1672×941, converted to WebP losslessly without resizing. Illustrative brand photography; not a real team or testimonial. Original logo unchanged.

Prompt: Create a premium editorial photograph for the About page of TopRank AI, an Indian competitive-exam preparation platform. A naturally candid study discussion among three Indian adult learners of different ages (young adult woman, young adult man, woman around 40) at a bright contemporary library table, explaining a diagram in a notebook together, believable hands, faces and books, calm determination and warmth. Wide landscape composition, subjects well framed with comfortable margins; bright ivory architecture, natural wood, restrained burgundy clothing accent matching #800b30, daylight, crisp photographic detail, refined natural colors, no visual filters. It should communicate accessible learning, mutual support and clear direction. This is illustrative brand photography, not actual employees or a testimonial. No logos, no text, no overlays, no official emblems. Produce at maximum available native resolution.
