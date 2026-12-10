import Image from "next/image";

/** The original supplied artwork, with its white background removed. */
export function Logo({sidebar = false}: {sidebar?:boolean} = {}) {
  return (
    <span className="tp-logo-plate">
      <Image src={sidebar ? "/brand/workspace/wordmark.webp" : "/brand/toprank-wordmark.webp"} alt="TopRank AI" width={1348} height={315} loading="eager" unoptimized className="tp-logo-image" />
    </span>
  );
}

export function LogoMark({ size = 20, className }: { size?: number; className?: string }) {
  return <Image src="/brand/toprank-mark.png" alt="" width={size} height={size} unoptimized className={className} aria-hidden="true" style={{ borderRadius: "50%" }} />;
}
