import { Credito } from "./Credito.ts";
import type { Movimiento } from "./Movimiento.ts";
import type { Participante } from "./Participante.ts";

export class Pago implements Movimiento {
  private _fecha: Date;
  private _creditos: readonly Credito[];

  constructor(fecha: Date, creditos: readonly Credito[]) {
    if (creditos.length === 0) throw new Error("Un pago necesita al menos un crédito");

    this._fecha = fecha;
    this._creditos = creditos;
  }

  fecha(): Date {
    return this._fecha;
  }

  acreedor(): Participante {
    return this._creditos[0].acreedor();
  }

  persona(): Participante {
    return this.acreedor();
  }

  describir(): string {
    return `el pago a ${this.acreedor().nombre()}`;
  }

  creditos(): readonly Credito[] {
    return this._creditos;
  }

  monto(): number {
    return Credito.montoTotalDe(this._creditos);
  }

  efectoEnCaja(): number {
    return -this.monto();
  }
}
