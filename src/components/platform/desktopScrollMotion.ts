export const desktopScrollQuery = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

type ScrollEffects = (
  gsap: typeof import("gsap").gsap,
  scrollTrigger: typeof import("gsap/ScrollTrigger").ScrollTrigger,
) => void | (() => void);

export function withDesktopScrollMotion(effects: ScrollEffects) {
  const preference = window.matchMedia(desktopScrollQuery);
  let disposed = false;
  let stop = () => {};

  async function load() {
    if (!preference.matches) return;
    preference.removeEventListener("change", load);
    const modules = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).catch(() => null);
    if (disposed || !modules) return;
    const [{ gsap }, { ScrollTrigger }] = modules;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add(desktopScrollQuery, () => effects(gsap, ScrollTrigger));
    stop = () => media.revert();
  }

  preference.addEventListener("change", load);
  void load();
  return () => {
    disposed = true;
    preference.removeEventListener("change", load);
    stop();
  };
}
