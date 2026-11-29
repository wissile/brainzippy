import landingCss from "./landing.css?raw";

/** Strip comments and collapse whitespace; enough for a few KB of hand-written CSS. */
export const minifyCss = (css: string) =>
  css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{}:;,>])\s*/g, "$1").replace(/;}/g, "}").trim();

/** Landing-page styles: inlined on "/" only, so the other pages don't carry the hero's CSS. */
export const LANDING_CSS = minifyCss(landingCss);
