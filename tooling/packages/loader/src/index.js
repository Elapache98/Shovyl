import { mountShovelOverlay } from "@shovel/overlay";

/**
 * @returns {boolean}
 */
export function hasStampedElements() {
  return document.querySelectorAll("[data-shovel-source]").length > 0;
}

function readBootConfig() {
  const script =
    document.currentScript instanceof HTMLScriptElement
      ? document.currentScript
      : document.querySelector("script[data-repo], script[src*='shovel']");

  return {
    repo: script?.dataset.repo ?? window.__SHOVEL_CONFIG?.repo ?? "",
    baseBranch:
      script?.dataset.baseBranch ??
      script?.dataset.branch ??
      window.__SHOVEL_CONFIG?.baseBranch ??
      "main",
  };
}

/**
 * Boot Shovel overlay from the current script tag or global config.
 */
export function bootShovel() {
  if (window.__SHOVEL_BOOTED) return;
  window.__SHOVEL_BOOTED = true;
  mountShovelOverlay(readBootConfig());
  console.info("[Shovel] Overlay mounted.");
}
