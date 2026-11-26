import { Game } from "./game/Game.js";

// Entry point: create the game and begin its animation loop.
const loading = document.querySelector(".loading");

try {
  const game = new Game();
  game.start();
} catch (error) {
  console.error("No se pudo iniciar Office Mayhem.", error);
  loading?.classList.add("error");
  const message = loading?.querySelector("span");
  if (message) {
    message.textContent = error.message.includes("WebGL")
      ? "NO SE PUEDE INICIAR WEBGL EN ESTE NAVEGADOR"
      : "NO SE PUDO INICIAR EL JUEGO · REVISA LA CONSOLA";
  }
  loading?.querySelector("i")?.remove();
}
