import { getImageProps } from "next/image";
import { preload } from "react-dom";

/**
 * The official metallic X for the opening animation, served through Next's
 * image optimiser: same artwork, but sized for the screen (about 20-50 KB
 * instead of the 1.1 MB original), so it is ready on a phone connection.
 *
 * The logo shows at clamp(155px, 26vw, 280px), so `sizes` mirrors that.
 */
export function introLogoProps() {
  return getImageProps({
    src: "/brand/prox-x.png",
    alt: "",
    width: 1196,
    height: 852,
    sizes: "(max-width: 596px) 155px, (max-width: 1077px) 26vw, 280px",
  }).props;
}

/** Start downloading the X early (e.g. on the sign-in screen), so the intro can play right away. */
export function preloadIntroLogo() {
  const { src, srcSet, sizes } = introLogoProps();
  preload(src, { as: "image", imageSrcSet: srcSet, imageSizes: sizes, fetchPriority: "high" });
}
