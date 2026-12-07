# UI journey review — 7 December 2026

## Changes

- Four manually controlled homepage slides for school leavers, graduates, working professionals and people returning to study. Each uses different people, poses and settings. Swipe, labelled controls, keyboard focus and reduced-motion support are included. Images are loaded ahead of selection to avoid empty transitions.
- Photographic, subject-specific exam banners replace the large generic icon illustration. Shared imagery represents an exam category, not an official authority or an individual exam centre. The original TopRank logo is unchanged.
- How it works now includes an interactive, unsaved sample: select an exam and level, answer a question, review the explanation, then continue to registration with the selected exam. Existing product rules remain available in expandable sections.
- Public navigation is centred, including the full-width login and registration header. Directory categories remain pinned and independently reachable during result scrolling.
- Workspace navigation stays available during page scrolling. Readiness uses normal document scrolling, and dashboard actions, daily papers, statistics and goals have clearer visual separation.

## Verification

- Production build and TypeScript passed.
- Eight focused public-directory, guide, navigation and session suites passed: 74 tests.
- Read-only public route audit checked 214 URLs, including all 182 directory entries, without errors.
- Chrome visual checks covered desktop, iPhone 16 (393 × 852) and iPad Mini (768 × 1024), light and dark themes, sticky category scrolling, the public menu, exam imagery and the complete sample-question-to-registration journey.
- Workspace layout was rendered from the actual dashboard and shell with isolated fictional fixtures. No production users, answers or account settings were changed. This checks presentation and scrolling, not an authenticated production paper submission.

## Test limitation

A preview-fixture Vitest configuration initially merged the base include list and unintentionally ran the wider suite. That run had 29 failed tests in 17 files (1,145 passed, two skipped), including backend mocks, migration fingerprints and older authentication/consent expectations. Those backend, migration and test files are unchanged by this UI patch. The wider suite is not claimed to be green. The isolated fixture was then run with an explicit file filter and passed.

## References

Carousel interaction choices were checked against the [W3C carousel tutorial](https://www.w3.org/WAI/tutorials/carousels/). Image prompts, filenames and provenance are recorded in [exam-journey-imagery.md](./exam-journey-imagery.md).
