import { getImageProps } from "next/image";

/**
 * Smaller, compressed copies of a store picture for a plain <img>: Vercel makes each size once,
 * as WebP, and keeps it in its cache, so phones fetch a few KB instead of the full photo.
 * `sizes` says how wide the picture shows on screen. Outside links and SVGs pass through as they are.
 */
export function optimized(src: string, sizes: string): { src: string; srcSet?: string; sizes?: string } {
  if (!src || !/^\/(media|img)\//.test(src) || /\.(svg|gif)(\?|$)/i.test(src)) return { src };
  const { props } = getImageProps({ src, alt: "", fill: true, sizes, quality: 75 });
  return { src: props.src, srcSet: props.srcSet, sizes: props.sizes };
}
