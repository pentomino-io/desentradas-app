import { fechaYHora, monto, montoConSigno } from "../app/Formato.ts";
import type { Movimiento } from "../models/Movimiento.ts";
import type { Participante } from "../models/Participante.ts";
import type { Saldo } from "../models/Saldo.ts";
import { DialogoDePagoDeSaldoAFavor } from "./DialogoDePagoDeSaldoAFavor.ts";
import { DialogoDeCobroDeGarantia, tituloDelCobroDeLaGarantiaA } from "./DialogoDeCobroDeGarantia.ts";
import { boton, crear, desplegable, fila, type Hijo, tablaConFilaDePie, tablaOAviso } from "./dom.ts";
import type { Entorno } from "./Entorno.ts";
import { porNombre } from "./Orden.ts";
import { situacionDe } from "./TextoDeEstado.ts";

export class PantallaCaja {
  private _entorno: Entorno;

  constructor(entorno: Entorno) {
    this._entorno = entorno;
  }

  elemento(): HTMLElement {
    const saldos = this._entorno.grupo().saldos().toSorted(porNombre);
    return crear(
      "section",
      {},
      crear("h2", {}, "Caja"),
      ...this._totales(),
      ...this._tablaDeSaldos(saldos),
      desplegable("Movimientos", this._tablaDeMovimientos()),
    );
  }

  private _totales(): Hijo[] {
    const porCompletar = this._entorno.grupo().totalPorCobrar();
    const porPagar = this._entorno.grupo().caja().totalDeSaldosAFavor();
    return [
      crear("p", {}, `En caja ${monto(this._entorno.grupo().caja().totalEnCaja())}`),
      porCompletar > 0 && crear("p", { class: "falta" }, `Garantías a regularizar ${monto(porCompletar)}`),
      porPagar > 0 && crear("p", { class: "a-favor" }, `Saldos a favor por pagar ${monto(porPagar)}`),
    ];
  }

  private _tablaDeSaldos(saldos: readonly Saldo[]): Hijo[] {
    return tablaOAviso(
      "Saldos",
      ["Nombre", "Estado", "Saldo", ""],
      saldos.map((saldo) => this._filaDeSaldo(saldo)),
      "No hay nada para cobrar ni pagar",
    );
  }

  private _filaDeSaldo(saldo: Saldo): HTMLTableRowElement {
    return fila(
      saldo.nombre(),
      this._estadoDe(saldo),
      this._montosDe(saldo),
      crear(
        "span",
        {},
        saldo.debe() && boton("Cobrar garantía", () => this._abrirCobro(saldo.participante())),
        saldo.debe() && saldo.tieneAFavor() && " ",
        saldo.tieneAFavor() && boton("Pagar saldo a favor", () => this._abrirPago(saldo.participante())),
      ),
    );
  }

  private _montosDe(saldo: Saldo): HTMLSpanElement {
    return crear(
      "span",
      {},
      saldo.debe() && crear("span", { class: "falta" }, montoConSigno(-saldo.porCobrar())),
      saldo.debe() && saldo.tieneAFavor() && ", ",
      saldo.tieneAFavor() && crear("span", { class: "a-favor" }, montoConSigno(saldo.aFavor())),
    );
  }

  private _estadoDe(saldo: Saldo): string {
    return situacionDe(this._entorno.grupo(), saldo.participante());
  }

  private _tablaDeMovimientos(): HTMLElement | undefined {
    const movimientos = this._entorno.grupo().caja().movimientos().toReversed();
    const total = crear(
      "tr",
      {},
      crear("th", { colspan: 2, scope: "row" }, "Total"),
      crear("td", {}, monto(this._entorno.grupo().caja().totalEnCaja())),
    );
    return tablaConFilaDePie(
      undefined,
      ["Fecha", "Nombre", "Monto"],
      movimientos.map((movimiento) => this._filaDeMovimiento(movimiento)),
      total,
    );
  }

  private _filaDeMovimiento(movimiento: Movimiento): HTMLTableRowElement {
    return fila(
      fechaYHora(movimiento.fecha()),
      movimiento.persona().nombre(),
      montoConSigno(movimiento.efectoEnCaja()),
    );
  }

  private _abrirCobro(participante: Participante): void {
    new DialogoDeCobroDeGarantia(this._entorno, participante, tituloDelCobroDeLaGarantiaA(participante.nombre()))
      .conAclaracion("Puede volver a asistir.")
      .abrir();
  }

  private _abrirPago(participante: Participante): void {
    new DialogoDePagoDeSaldoAFavor(this._entorno, participante).abrir();
  }
}
