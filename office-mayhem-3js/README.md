# Office Mayhem · prototipo isométrico

Prototipo web con Three.js y Vite. Para ejecutarlo localmente:

```sh
npm install
npm run dev
```

## Estructura del código

`src/main.js` es el punto de entrada. Crea `Game` e inicia el bucle. `src/game/Game.js` coordina la creación de sistemas y el orden de cada fotograma.

- `src/world/OfficeWorld.js`: geometría de la oficina y datos de colisión.
- `src/world/materials.js`: materiales compartidos.
- `src/entities/Player.js`: personaje, modelo y pistola.
- `src/systems/Input.js`: estado de teclado y ratón.
- `src/systems/IsoCamera.js`: cámara isométrica y ajuste al tamaño de pantalla.
- `src/systems/Renderer.js`: configuración y renderizado WebGL.
- `src/ui/Minimap.js`: dibujo del mapa, jugador y zombies.
- `src/combat.js`: enemigos de prueba, daño, impactos, rutas y muertes.
- `src/style.css`: HUD y estilos.

`Game.frame()` ejecuta el orden principal: movimiento, cámara, puntería, combate, minimapa y renderizado. La coordinación vive en `Game`; los detalles están en sus módulos.

## Siguiente orden técnico recomendado

1. Separar el estado de partida (jugando, pausa, derrota) de la interfaz y reemplazar las modificaciones directas del DOM por eventos de juego.
2. Unificar colisiones de jugador y zombies en un sistema común con resolución por ejes, radios y obstáculos.
3. Expresar la IA como estados claros (patrulla, alerta, persecución, ataque y recuperación) y validar rutas entre habitaciones.
4. Hacer salud y daño reutilizables; emitir eventos de impacto para que HUD, efectos y depuración reaccionen sin depender unos de otros.
5. Mover la disposición de niveles y los recursos visuales a datos configurables para cambiar modelos sin reescribir sistemas.
6. Añadir controles de depuración y medir rendimiento antes de ampliar el número de enemigos.

El estado de vida y munición ya está separado en `GameState`. El siguiente paso de código recomendado es unificar colisiones de jugador y zombies; después, separar los estados de IA y emitir eventos de combate para HUD y efectos.
