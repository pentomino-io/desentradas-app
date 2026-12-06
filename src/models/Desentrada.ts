import type { Encuentro } from "./Encuentro.ts";
import type { Participante } from "./Participante.ts";

export class Desentrada {
  private _persona: Participante;
  private _monto: number;
  private _encuentroFaltado: Encuentro;

  constructor(persona: Participante, monto: number, encuentroFaltado: Encuentro) {
    this._persona = persona;
    this._monto = monto;
    this._encuentroFaltado = encuentroFaltado;
  }

  persona(): Participante {
    return this._persona;
  }

  monto(): number {
    return this._monto;
  }

  encuentroFaltado(): Encuentro {
    return this._encuentroFaltado;
  }
}
