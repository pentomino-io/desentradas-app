import type { Participante } from "./Participante.ts";

// Un monto negativo es lo que pasa a faltar de la garantía; uno positivo es el excedente, que se acredita.
export class CambioDeGarantia {
  private _participante: Participante;
  private _monto: number;
  private _saldoAFavor: number;

  constructor(participante: Participante, monto: number, saldoAFavor: number) {
    this._participante = participante;
    this._monto = monto;
    this._saldoAFavor = saldoAFavor;
  }

  participante(): Participante {
    return this._participante;
  }

  monto(): number {
    return this._monto;
  }

  loCubreSuSaldoAFavor(): boolean {
    return this._monto < 0 && this._saldoAFavor >= -this._monto;
  }
}
