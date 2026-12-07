import Image from "next/image";

/** The original supplied artwork, with its white background removed. */
export function Logo() {
  return (
    <span className="tp-logo-plate">
      <Image src="/brand/toprank-logo.webp" alt="TopRank AI Private Limited" width={254} height={61} unoptimized className="tp-logo-image" />
    </span>
  );
}

export function LogoMark({ size = 20, className }: { size?: number; className?: string }) {
  return <Image src="/brand/toprank-mark.png" alt="" width={size} height={size} unoptimized className={className} aria-hidden="true" style={{ borderRadius: "50%" }} />;
}
