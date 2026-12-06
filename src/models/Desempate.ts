import type { Desentrada } from "./Desentrada.ts";
import type { Participante } from "./Participante.ts";

// Los primeros reciben un peso más del sobrante de la desentrada.
export interface Desempate {
  ordenar(participantes: Iterable<Participante>, desentrada: Desentrada): Participante[];
}

export class DesempateAlfabetico implements Desempate {
  ordenar(participantes: Iterable<Participante>, _desentrada: Desentrada): Participante[] {
    return [...participantes].sort((uno, otro) => uno.nombre().localeCompare(otro.nombre()));
  }
}

export class DesempateAleatorioReproducible implements Desempate {
  ordenar(participantes: Iterable<Participante>, desentrada: Desentrada): Participante[] {
    const datos = this._datosDe(desentrada);
    const puntajeDe = (participante: Participante) => cyrb53(`${datos}|${participante.numero()}`);
    return [...participantes].sort((uno, otro) => puntajeDe(uno) - puntajeDe(otro));
  }

  private _datosDe(desentrada: Desentrada): string {
    const encuentroFaltado = desentrada.encuentroFaltado();
    return [desentrada.persona().numero(), encuentroFaltado.fecha().getTime(), desentrada.monto()].join("|");
  }
}

// Hash de 53 bits de un string.
const cyrb53 = (texto: string): number => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const caracter = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ caracter, 2654435761);
    h2 = Math.imul(h2 ^ caracter, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
};
