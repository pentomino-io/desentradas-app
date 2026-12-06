import type { Movimiento } from "./Movimiento.ts";
import type { Participante } from "./Participante.ts";

export class Cobro implements Movimiento {
  private _persona: Participante;
  private _total: number;
  private _fecha: Date;
  private _deSaldoAFavor: number;

  static deGarantia(persona: Participante, total: number, fecha: Date, deSaldoAFavor: number): Cobro {
    return new Cobro(persona, total, fecha, deSaldoAFavor);
  }

  private constructor(persona: Participante, total: number, fecha: Date, deSaldoAFavor: number) {
    if (total <= 0) throw new Error("El monto del cobro debe ser positivo");

    this._persona = persona;
    this._total = total;
    this._fecha = fecha;
    this._deSaldoAFavor = deSaldoAFavor;
  }

  persona(): Participante {
    return this._persona;
  }

  total(): number {
    return this._total;
  }

  monto(): number {
    return this._total - this._deSaldoAFavor;
  }

  efectoEnCaja(): number {
    return this.monto();
  }

  montoDeSaldoAFavor(): number {
    return this._deSaldoAFavor;
  }

  loCubreElSaldoAFavor(): boolean {
    return this.monto() === 0;
  }

  fecha(): Date {
    return this._fecha;
  }

  describir(): string {
    return `el cobro de la garantía a ${this._persona.nombre()}`;
  }
}
