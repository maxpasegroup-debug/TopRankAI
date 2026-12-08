import type { ImgHTMLAttributes } from 'react';

type Props = ImgHTMLAttributes<HTMLImageElement> & { src: string };
export function BrandPhoto({src, ...props}: Props) {
 const base = src.replace('/brand/', '/brand/responsive/').replace(/\.webp$/, '');
 return <img {...props} draggable={false} data-illustration src={`${base}/1280.webp`} srcSet={[480,768,1280,1672].map(width=>`${base}/${width}.webp ${width}w`).join(', ')} sizes={props.sizes ?? '100vw'} width={1672} height={941} decoding="async" />;
}
