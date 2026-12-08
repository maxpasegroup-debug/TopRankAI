import type { gsap } from "gsap";

export function animateFlowRow(engine: typeof gsap, row: Element, contents: ArrayLike<Element>, distance: number) {
  return engine.timeline({ scrollTrigger: { trigger: row, start: "top bottom", end: "bottom top", scrub: .42 } })
    .fromTo(contents, { x: distance, y: 6, opacity: .74 }, { x: 0, y: 0, opacity: 1, duration: .24, ease: "sine.out" })
    .to(contents, { x: 0, duration: .52 })
    .to(contents, { x: -distance / 2, y: -3, opacity: .83, duration: .24, ease: "sine.in" });
}
