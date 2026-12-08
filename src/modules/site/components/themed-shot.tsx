import Image, { type ImageProps } from "next/image";

/**
 * An app picture in the site's current theme (O, 2026-12-03): the light shot (`name.png`) and the
 * dark one (`name-dark.png`, from tests/e2e/site-shots.spec.ts) are both in the page and site.css
 * hides the one that doesn't match html.dark, so the right picture shows before the page hydrates
 * and switching theme swaps it at once. The hidden one is display: none, so screen readers and lazy
 * loading skip it.
 */
export function ThemedShot({ src, alt, className, ...rest }: ImageProps & { src: string }) {
  const dark = src.replace(/\.png$/, "-dark.png");
  return (
    <>
      <Image {...rest} src={src} alt={alt} className={`${className ?? ""} tm-l`} />
      <Image {...rest} src={dark} alt={alt} className={`${className ?? ""} tm-d`} />
    </>
  );
}
