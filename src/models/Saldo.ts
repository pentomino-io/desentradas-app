import type { Participante } from "./Participante.ts";

// El saldo a favor cubre lo que falta de la garantía recién al cobrarla; hasta entonces, se le puede pagar.
export class Saldo {
  private _participante: Participante;
  private _porCobrar: number;
  private _aFavor: number;

  constructor(participante: Participante, porCobrar: number, aFavor: number) {
    this._participante = participante;
    this._porCobrar = porCobrar;
    this._aFavor = aFavor;
  }

  participante(): Participante {
    return this._participante;
  }

  nombre(): string {
    return this._participante.nombre();
  }

  porCobrar(): number {
    return this._porCobrar;
  }

  aFavor(): number {
    return this._aFavor;
  }

  debe(): boolean {
    return this._porCobrar > 0;
  }

  tieneAFavor(): boolean {
    return this._aFavor > 0;
  }
}
