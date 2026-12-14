"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { desktopScrollQuery } from "./desktopScrollMotion";

const surfaces = [
  ".support-topic",
  ".portrait-pill",
  ".family-browser",
  ".studio-sheet",
  ".eva-chat",
  ".tp-guide-stages",
  ".wallet-plan",
  ".wallet-packs",
  ".tp-workspace-shortcuts a",
  ".tp-stat",
  ".tp-daily-card",
  ".tp-page .tp-card",
  ".tp-demo-workspace",
  ".tp-admin-card",
].join(",");

const entries = [
  "[data-reveal]",
  "[data-enter]",
  ".support-topic",
  ".tp-guide-subjects article",
  ".legal-reader article > section",
  ".rank-workspace-main .rank-category",
  "main h1",
  "main h2",
  ".index-columns nav a",
  ".route-line > li",
  ".tp-guide-section-head",
  ".tp-page-head",
  ".tp-workspace-shortcuts a",
  ".tp-stat",
  ".wallet-plan",
  ".wallet-packs",
  ".wallet-history",
  ".tp-page .tp-card",
  ".tp-activity-row",
  ".tp-about-commitment-list article",
  ".tp-method-accordions details",
  ".family-browser",
  ".studio-sheet",
  ".eva-chat",
  ".tp-auth-form-surface",
  ".study-context",
  ".learning-totals > div",
].join(",");

export function RevealProvider() {
  const pathname = usePathname();
  useEffect(() => {
    // WorkspaceFlow owns student route motion and persists across workspace navigation.
    if (pathname === "/app" || pathname.startsWith("/app/")) return;
    const motion = matchMedia(desktopScrollQuery);
    let version = 0;
    let clean = () => {};

    async function start(generation: number) {
      if (!motion.matches) return;
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (generation !== version || !motion.matches) return;

      gsap.registerPlugin(ScrollTrigger);
      const progress = gsap.fromTo(".site-scroll-progress", { scaleX: 0 }, {
        scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: true },
      });
      const readingLines = gsap.utils.toArray<HTMLElement>("[data-reading-line]").map(line =>
        gsap.fromTo(line, { scaleY: 0 }, { scaleY: 1, ease: "none",
          scrollTrigger: { trigger: line.parentElement, start: "top 68%", end: "bottom 55%", scrub: .45 } }));
      const art = new Map<HTMLElement, gsap.core.Tween>();
      function animateArt(root: Element) {
        const items = root.matches("[data-scroll-art]") ? [root] : root.querySelectorAll("[data-scroll-art]");
        for (const element of items) {
          if (!(element instanceof HTMLElement) || art.has(element)) continue;
          const tween = gsap.fromTo(element, { y: 10 }, { y: -22, ease: "none",
            scrollTrigger: { trigger: element.parentElement, start: "top bottom", end: "bottom top", scrub: 0.5 },
          });
          art.set(element, tween);
        }
      }
      const tweens = new Set<gsap.core.Tween>();
      const observer = new IntersectionObserver(
        (records) => {
          const visible = records
            .filter((record) => record.isIntersecting)
            .map((record) => record.target as HTMLElement);
          for (const el of visible) observer.unobserve(el);
          if (!visible.length) return;
          const tween = gsap.fromTo(
            visible,
            { y: 26, opacity: 0.54 },
            {
              y: 0,
              opacity: 1,
              duration: 0.72,
              ease: "power2.out",
              stagger: {
                each: 0.07,
                amount: Math.min(0.30, 0.07 * (visible.length - 1)),
              },
              clearProps: "transform,opacity",
              onComplete: () => {
                tweens.delete(tween);
              },
            },
          );
          tweens.add(tween);
        },
        { threshold: 0, rootMargin: "0px 0px -2% 0px" },
      );

      const seen = new WeakSet<Element>();
      function observe(root: Element) {
        animateArt(root);
        const candidates = root.matches(entries)
          ? [root, ...root.querySelectorAll(entries)]
          : root.querySelectorAll(entries);
        for (const el of candidates) {
          if (
            seen.has(el) ||
            el.closest(
              ".exam-hero-gallery, .exam-marquee, .tp-player, .tp-question-strip, [role=dialog]",
            )
          )
            continue;
          if (el.parentElement?.closest(entries)) continue;
          seen.add(el);
          observer.observe(el);
        }
      }
      observe(document.body);
      const mutations = new MutationObserver((records) => {
        for (const [el, tween] of art) {
          if (!el.isConnected) { tween.revert(); art.delete(el); }
        }
        for (const record of records)
          for (const node of record.addedNodes)
            if (node instanceof HTMLElement) observe(node);
      });
      mutations.observe(document.body, { childList: true, subtree: true });

      let lit: HTMLElement | null = null;
      let frame = 0;
      let pointer: PointerEvent | null = null;
      function clearLight() {
        cancelAnimationFrame(frame);
        frame = 0;
        if (lit) {
          lit.removeAttribute("data-pointer-lit");
          lit.style.removeProperty("--light-x");
          lit.style.removeProperty("--light-y");
          lit = null;
        }
      }
      function paint() {
        frame = 0;
        if (!pointer) {
          clearLight();
          return;
        }
        const el =
          pointer.target instanceof Element
            ? pointer.target.closest<HTMLElement>(surfaces)
            : null;
        if (lit !== el) clearLight();
        if (!el) return;
        const rect = el.getBoundingClientRect();
        lit = el;
        el.dataset.pointerLit = "";
        el.style.setProperty("--light-x", pointer.clientX - rect.left + "px");
        el.style.setProperty("--light-y", pointer.clientY - rect.top + "px");
      }
      function move(event: PointerEvent) {
        if (event.pointerType !== "mouse") return;
        pointer = event;
        if (!frame) frame = requestAnimationFrame(paint);
      }
      const press = document.createElement("span");
      press.className = "control-press";
      press.setAttribute("aria-hidden", "true");
      document.body.append(press);
      let pulse: Animation | undefined;
      function showPress(event: MouseEvent) {
        const el = event.target instanceof Element ? event.target.closest<HTMLElement>(
          "button:not(:disabled), summary, a.tp-btn, .tp-nav-link, .tp-category-option, .tp-side-link, .chapter-nav a, .exam-marquee a"
        ) : null;
        if (!el || !el.getClientRects().length || el.closest("[inert]")) return;
        const rect = el.getBoundingClientRect();
        Object.assign(press.style, { left: rect.left + "px", top: rect.top + "px", width: rect.width + "px",
          height: rect.height + "px", borderRadius: getComputedStyle(el).borderRadius });
        pulse?.cancel();
        pulse = press.animate([{opacity: .75, transform: "scale(.97)"}, {opacity: 0, transform: "scale(1.035)"}],
          {duration: 440, easing: "cubic-bezier(.18,.68,.2,1)"});
      }
      document.addEventListener("click", showPress, true);
      document.addEventListener("pointermove", move, { passive: true });
      document.documentElement.addEventListener("pointerleave", clearLight);
      window.addEventListener("blur", clearLight);
      window.addEventListener("scroll", clearLight, { passive: true });
      clean = () => {
        progress.revert();
        readingLines.forEach(tween => tween.revert());
        art.forEach((tween) => tween.revert());
        document.removeEventListener("click", showPress, true);
        pulse?.cancel();
        press.remove();
        mutations.disconnect();
        observer.disconnect();
        tweens.forEach((tween) => tween.revert());
        clearLight();
        document.removeEventListener("pointermove", move);
        document.documentElement.removeEventListener(
          "pointerleave",
          clearLight,
        );
        window.removeEventListener("blur", clearLight);
        window.removeEventListener("scroll", clearLight);
      };
    }
    // Content is rendered and usable before the animation module loads.
    const enable = () => {
      clean();
      clean = () => {};
      void start(++version).catch(() => {});
    };
    enable();
    motion.addEventListener("change", enable);
    return () => {
      version++;
      motion.removeEventListener("change", enable);
      clean();
    };
  }, [pathname]);
  if (pathname === "/app" || pathname.startsWith("/app/")) return null;
  return <div aria-hidden="true" className="site-scroll-progress" />;
}
