// circuit breaker en memoria por fuente externa.
// tras varios fallos seguidos la fuente queda "abierta" (no se consulta) durante una pausa;
// al terminar la pausa se permite un intento: si funciona se cierra, si falla se vuelve a abrir.

import { CIRCUITO } from "../config/fuentesExternas.js";

const estados = new Map();

const estadoDe = (fuente) => estados.get(fuente) || { fallos: 0, abiertoHasta: 0 };

export function circuitoAbierto(fuente, ahora = Date.now()) {
  return estadoDe(fuente).abiertoHasta > ahora;
}

export function registrarExito(fuente) {
  estados.delete(fuente);
}

export function registrarFallo(fuente, ahora = Date.now()) {
  const fallos = estadoDe(fuente).fallos + 1;
  const abiertoHasta = fallos >= CIRCUITO.umbralFallos ? ahora + CIRCUITO.pausaMs : 0;
  estados.set(fuente, { fallos, abiertoHasta });
}

// resumen para el panel de estado (solo admin)
export function estadoCircuitos(fuentes, ahora = Date.now()) {
  return Object.fromEntries(
    fuentes.map((fuente) => {
      const { fallos, abiertoHasta } = estadoDe(fuente);
      const abierto = abiertoHasta > ahora;
      return [fuente, { abierto, fallosSeguidos: fallos, reintentaEn: abierto ? new Date(abiertoHasta).toISOString() : null }];
    })
  );
}

// usado por las pruebas para partir de cero
export function reiniciarCircuitos() {
  estados.clear();
}
