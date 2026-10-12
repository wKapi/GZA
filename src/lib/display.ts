export type Display = { density: "comfortable" | "compact"; text: "normal" | "large"; motion: boolean };
export const DISPLAY_KEY = "gza-studio-display";
export function readDisplay(): Display {
  try { return { density: "comfortable", text: "normal", motion: false, ...JSON.parse(localStorage.getItem(DISPLAY_KEY) ?? "{}") }; } catch { return { density: "comfortable", text: "normal", motion: false }; }
}
export function applyDisplay(d: Display) {
  const el = document.querySelector(".studio");
  if (!el) return;
  el.setAttribute("data-density", d.density);
  el.setAttribute("data-text", d.text);
  el.toggleAttribute("data-reduce-motion", d.motion);
}

