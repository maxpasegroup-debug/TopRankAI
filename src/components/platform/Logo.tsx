import Image from "next/image";

/** The supplied wordmark, losslessly converted to WebP. */
export function Logo() {
  return (
    <span className="tp-logo-plate">
      <Image src="/brand/toprank-logo.webp" alt="TopRank AI Private Limited" width={252} height={59} unoptimized className="tp-logo-image" />
    </span>
  );
}

export function LogoMark({ size = 20, className }: { size?: number; className?: string }) {
  return <Image src="/brand/toprank-mark.png" alt="" width={size} height={size} unoptimized className={className} aria-hidden="true" style={{ borderRadius: "50%" }} />;
}
