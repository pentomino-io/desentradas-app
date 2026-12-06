import { fechaYHora, monto } from "../app/Formato.ts";
import type { PlanillaDeAsistencia } from "../app/PlanillaDeAsistencia.ts";
import type { Grupo } from "../models/Grupo.ts";
import type { Participante } from "../models/Participante.ts";
import { Dialogo, mostrarEnDialogo } from "./Dialogo.ts";
import { DialogoDeCobroDeGarantia, tituloDelCobroDeLaGarantiaA } from "./DialogoDeCobroDeGarantia.ts";
import { DialogoDePagoDeSaldoAFavor } from "./DialogoDePagoDeSaldoAFavor.ts";
import { DialogoDeRegistro, yaHayAlguienConElNombre } from "./DialogoDeRegistro.ts";
import { alerta, boton, botonDeEnvio, crear, fila, formulario, type Hijo, tablaOAviso } from "./dom.ts";
import type { Entorno } from "./Entorno.ts";
import { porNombre } from "./Orden.ts";
import { estadoDe } from "./TextoDeEstado.ts";

// Quien ya no participa no está en la lista de asistencia, así que se explica cómo hacerlo volver.
const avisoDeNombreUsado = (grupo: Grupo, participante: Participante): string => {
  const yaHayAlguien = yaHayAlguienConElNombre(participante.nombre());
  return grupo.quienesYaNoParticipan().includes(participante)
    ? `${yaHayAlguien}, que ya no participa. Para que vuelva, usá Reingresar en Participantes.`
    : `${yaHayAlguien}.`;
};

export class PantallaEncuentro {
  private _entorno: Entorno;
  private _errores: HTMLOutputElement;

  constructor(entorno: Entorno) {
    this._entorno = entorno;
    this._errores = alerta();
  }

  elemento(): HTMLElement {
    return crear(
      "section",
      {},
      crear("h2", {}, "Encuentro"),
      this._entorno.aplicacion().tienePlanillaDeAsistencia()
        ? this._formulario()
        : crear(
            "p",
            {},
            boton("Registrar un encuentro", () => this._empezar()),
          ),
    );
  }

  private _formulario(): HTMLFormElement {
    return formulario(
      () => this._registrar(),
      ...this._tablaDeAsistencia(),
      this._errores,
      crear(
        "p",
        {},
        boton("Descartar", () => this._descartar()),
        " ",
        botonDeEnvio("Guardar encuentro"),
      ),
    );
  }

  private _empezar(): void {
    this._entorno.aplicacion().empezarPlanillaDeAsistencia();
    this._entorno.refrescar();
  }

  private _descartar(): void {
    if (!this._hayAsistentes()) {
      this._entorno.aplicacion().descartarPlanillaDeAsistencia();
      this._entorno.refrescar();
    } else {
      new Dialogo(
        this._entorno,
        "¿Descartar el encuentro empezado?",
        [crear("p", {}, "Se van a perder las marcas de asistencia.")],
        "Sí, descartar",
        () => this._entorno.aplicacion().descartarPlanillaDeAsistencia(),
      )
        .conTextoDeCancelacion("No, volver")
        .abrir();
    }
  }

  private _tablaDeAsistencia(): Hijo[] {
    const posiblesAsistentes = this._entorno.grupo().posiblesAsistentes().toSorted(porNombre);
    return tablaOAviso(
      "Asistencia",
      ["Presente", "Nombre", "Estado", ""],
      posiblesAsistentes.map((participante) => this._filaDe(participante)),
      "Todavía no hay participantes registrados en el grupo",
      boton("Registrar nuevo participante", () => this._abrirIngreso()),
    );
  }

  private _filaDe(participante: Participante): HTMLTableRowElement {
    const nombre = participante.nombre();
    const casilla = crear("input", {
      type: "checkbox",
      name: "asistentes",
      value: nombre,
      "aria-label": `Presente ${nombre}`,
      checked: this._planillaDeAsistencia().asiste(participante),
      disabled: !this._entorno.grupo().puedeAsistir(participante),
      onchange: () => this._marcar(participante, casilla.checked),
    });
    return fila(casilla, nombre, estadoDe(this._entorno.grupo(), participante), this._accionDe(participante));
  }

  private _accionDe(participante: Participante): HTMLElement | false {
    if (!this._entorno.grupo().puedeAsistir(participante))
      return boton("Cobrar garantía y habilitar", () => this._abrirCobro(participante));
    if (!this._planillaDeAsistencia().asiste(participante)) return false;

    const saldoAFavor = this._entorno.grupo().caja().saldoAFavorDe(participante);
    return saldoAFavor > 0 && boton(`Pagarle ${monto(saldoAFavor)}`, () => this._pagar(participante));
  }

  private _hayAsistentes(): boolean {
    return this._planillaDeAsistencia().asistentes().length > 0;
  }

  private _planillaDeAsistencia(): PlanillaDeAsistencia {
    return this._entorno.aplicacion().planillaDeAsistencia();
  }

  private _marcar(participante: Participante, asiste: boolean): void {
    if (asiste) {
      this._planillaDeAsistencia().marcarComoPresente(participante);
    } else {
      this._planillaDeAsistencia().desmarcarComoPresente(participante);
    }
    this._entorno.refrescar();
  }

  private _abrirCobro(participante: Participante): void {
    new DialogoDeCobroDeGarantia(this._entorno, participante, tituloDelCobroDeLaGarantiaA(participante.nombre()), () =>
      this._cobrarGarantia(participante),
    ).abrir();
  }

  private _cobrarGarantia(participante: Participante): void {
    this._entorno.aplicacion().cobrarGarantiaAAsistente(participante, this._entorno.ahora());
  }

  private _pagar(participante: Participante): void {
    new DialogoDePagoDeSaldoAFavor(this._entorno, participante).abrir();
  }

  private _abrirIngreso(): void {
    new DialogoDeRegistro(this._entorno, "Registrar nuevo participante")
      .conPedidoPorNombreUsado((participante) => avisoDeNombreUsado(this._entorno.grupo(), participante))
      .abrir();
  }

  private _registrar(): void {
    if (!this._hayAsistentes()) {
      mostrarEnDialogo(
        this._entorno,
        "Guardar encuentro",
        "Volver",
        crear("p", {}, "No se puede guardar el encuentro sin asistentes."),
      );
    } else {
      this._pedirConfirmacion();
    }
  }

  private _pedirConfirmacion(): void {
    const ausentes = this._entorno
      .aplicacion()
      .ausentesEnPlanillaDeAsistencia()
      .toSorted(porNombre)
      .map((ausente) => ausente.nombre());
    const aviso = ausentes.length === 0 ? "Nadie queda ausente." : `Quedan ausentes: ${ausentes.join(", ")}.`;
    new Dialogo(
      this._entorno,
      "Guardar encuentro",
      [
        crear("p", {}, `Se va a guardar el encuentro con fecha ${fechaYHora(this._entorno.ahora())}.`),
        crear("p", {}, aviso),
      ],
      "Guardar",
      () => {
        this._entorno.aplicacion().registrarEncuentroSegunPlanillaDeAsistencia(this._entorno.ahora());
        this._entorno.irAlHistorial();
      },
    ).abrir();
  }
}
