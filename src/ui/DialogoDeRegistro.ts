import { campoDeTexto } from "./Campos.ts";
import { Dialogo } from "./Dialogo.ts";
import type { Participante } from "../models/Participante.ts";
import { cobroDeLaGarantiaA, registroDelCobroA } from "./DialogoDeCobroDeGarantia.ts";
import { crear, valorDe } from "./dom.ts";
import type { Entorno } from "./Entorno.ts";

const yaHayAlguien = (nombre: string): string => `Ya hay alguien con el nombre ${nombre}.`;

export class DialogoDeRegistro {
  private _entorno: Entorno;
  private _titulo: string;
  private _cobrarGarantia: (nombre: string) => void;
  private _pedidoPorNombreUsado: (participante: Participante) => string;

  constructor(
    entorno: Entorno,
    titulo: string,
    cobrarGarantia = (nombre: string) => entorno.aplicacion().cobrarGarantia(nombre, entorno.ahora()),
  ) {
    this._entorno = entorno;
    this._titulo = titulo;
    this._cobrarGarantia = cobrarGarantia;
    this._pedidoPorNombreUsado = (participante) => yaHayAlguien(participante.nombre());
  }

  conPedidoPorNombreUsado(pedido: (participante: Participante) => string): this {
    this._pedidoPorNombreUsado = pedido;
    return this;
  }

  abrir(pedido?: string): void {
    new Dialogo(
      this._entorno,
      this._titulo,
      [pedido !== undefined && crear("p", {}, pedido), campoDeTexto("Nombre", "nombre")],
      "Guardar",
      (formulario) => this._registrar(valorDe(formulario, "nombre").trim()),
    ).abrir();
  }

  private _registrar(nombre: string): void {
    const participante = this._entorno.grupo().participante(nombre);
    if (participante === undefined) {
      this._entorno.aplicacion().ingresar(nombre, this._entorno.ahora());
    } else if (this._entorno.grupo().situacionDe(participante) === "inactivo") {
      this._preguntarSiEsLaMismaPersona(participante);
    } else {
      throw new Error(this._pedidoPorNombreUsado(participante));
    }
  }

  private _preguntarSiEsLaMismaPersona(participante: Participante): void {
    const nombre = participante.nombre();
    const pregunta = `${yaHayAlguien(nombre)} ¿Es la misma persona?`;
    const cobro = `En ese caso, ${cobroDeLaGarantiaA(this._entorno.grupo(), participante)}`;
    new Dialogo(
      this._entorno,
      this._titulo,
      [crear("p", {}, `${pregunta} ${cobro}`)],
      registroDelCobroA(this._entorno.grupo(), participante),
      () => this._cobrarGarantia(nombre),
    )
      .conTextoDeCancelacion("No, es otra persona", () => this.abrir(yaHayAlguien(nombre)))
      .abrir();
  }
}
