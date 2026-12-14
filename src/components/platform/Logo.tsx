import Image from "next/image";

/** The original supplied artwork, with its white background removed. */
export function Logo(_props: {sidebar?:boolean} = {}) {
  return (
    <span className="tp-logo-plate">
      <img
        draggable={false}
        data-illustration
        src="/brand/toprank-wordmark-240.webp"
        srcSet="/brand/toprank-wordmark-240.webp 240w, /brand/toprank-wordmark-480.webp 480w, /brand/toprank-wordmark-720.webp 720w"
        sizes="(max-width: 40rem) 146px, 190px"
        alt="TopRank AI"
        width={1348}
        height={315}
        decoding="async"
        className="tp-logo-image"
      />
    </span>
  );
}

export function LogoMark({ size = 20, className }: { size?: number; className?: string }) {
  return <Image src="/brand/toprank-mark.png" alt="" width={size} height={size} draggable={false} data-illustration unoptimized className={className} aria-hidden="true" style={{ borderRadius: "50%" }} />;
}
