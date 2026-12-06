import type { Participante } from "./Participante.ts";

export class Credito {
  private _acreedor: Participante;
  private _monto: number;

  static montoTotalDe(creditos: readonly Credito[]): number {
    return creditos.reduce((total, credito) => total + credito.monto(), 0);
  }

  constructor(acreedor: Participante, monto: number) {
    this._acreedor = acreedor;
    this._monto = monto;
  }

  acreedor(): Participante {
    return this._acreedor;
  }

  monto(): number {
    return this._monto;
  }
}
