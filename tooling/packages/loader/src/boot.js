import { bootShovel } from "./index.js";

function start() {
  void bootShovel();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start);
} else {
  start();
}
