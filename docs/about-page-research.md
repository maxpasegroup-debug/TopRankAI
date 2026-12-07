# About page research and implementation

Reviewed 7 December 2026. Sources below are the organisations’ own pages. Their company claims and metrics are not reused as TopRank claims.

## Reference patterns

- [Unacademy — About](https://unacademy.com/about) places its mission before its journey, leaders and contact information. The useful pattern is a clear explanation of purpose followed by evidence and a way to reach the company. TopRank’s page follows that sequence using its actual product behaviour instead of borrowing scale metrics or adding unverified leadership details.
- [Adda247 — About us](https://www.adda247.com/about-us.html) connects its vision to the learners it serves and explains how its offering supports that purpose. TopRank’s mission and vision therefore describe the preparation experience it intends to provide, with the syllabus, daily practice and revision as practical examples.
- [Testbook — About us](https://testbook.com/about-us) presents concrete milestones in the development of its learning product. TopRank has no supplied company history to substantiate a timeline, so the page instead explains the connected preparation routine that exists in the product today.

## Content decisions

- Lead with what TopRank does and whom the product serves. Separate mission (the work today) from vision (the intended future).
- Identify TOP RANK AI PRIVATE LIMITED and provide internal routes to contact, privacy and terms.
- Connect values to visible product features: exam and syllabus selection, timed practice, recorded results, marking rules and topic revision. The existing How it works page describes these behaviours.
- Do not invent founding dates, offices, founders, employees, testimonials, success rates, learner counts or accreditation. Do not imply that the illustrative learning image depicts the company’s staff or customers.
- Keep navigation purposeful: exam discovery is the main action; the preparation guide explains the product; contact handles help and suggestions. No action loops to the same About page.

## Visual and interaction decisions

- A dedicated learning image gives this page a distinct identity; it is a decorative illustration rather than a claimed company photograph.
- Complementary mission and vision panels create a clear visual centre, with deliberate burgundy emphasis, fine borders and restrained shadows.
- The preparation method uses an ordered sequence, while commitments use a continuous grouped panel to avoid a page of interchangeable cards.
- Shared theme tokens keep surfaces, copy and borders legible in light, dark and system themes. Mobile layouts stack naturally, preserve gutters and keep action targets at least 44 pixels high.
- Existing progressive reveal behaviour respects reduced motion. Arrow movement also turns off for reduced-motion users. Shared focus-visible styling remains active.

## Integration

- Page: `src/app/about/page.tsx`.
- Scoped stylesheet: `src/styles/about.css`; import after existing campaign styles in the shared Tailwind component layer.
- Required illustration: `public/brand/about-learning.webp`.
- Installed Next.js image and CSS guides were read before implementation.
