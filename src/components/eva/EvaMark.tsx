/** Small renditions of the supplied particle shader, for use inside text and controls. */
export function EvaMark({ size = 32 }: { size?: number }) {
  return (
    <picture aria-hidden="true" className="eva-mark" style={{ width: size, height: size }}>
      <source media="(prefers-reduced-motion: no-preference)" srcSet="/brand/eva-mark.webp" />
      <img src="/brand/eva-still.webp" alt="" width={size} height={size} draggable={false} />
    </picture>
  );
}
