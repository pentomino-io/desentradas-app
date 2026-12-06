import { campoDeTexto } from "./Campos.ts";
import { Dialogo } from "./Dialogo.ts";
import type { Participante } from "../models/Participante.ts";
import { valorDe } from "./dom.ts";
import type { Entorno } from "./Entorno.ts";

export const yaHayAlguienConElNombre = (nombre: string): string => `Ya hay alguien con el nombre ${nombre}`;

export class DialogoDeRegistro {
  private _entorno: Entorno;
  private _titulo: string;
  private _pedidoPorNombreUsado: (participante: Participante) => string;

  constructor(entorno: Entorno, titulo: string) {
    this._entorno = entorno;
    this._titulo = titulo;
    this._pedidoPorNombreUsado = (participante) => `${yaHayAlguienConElNombre(participante.nombre())}.`;
  }

  conPedidoPorNombreUsado(pedido: (participante: Participante) => string): this {
    this._pedidoPorNombreUsado = pedido;
    return this;
  }

  abrir(): void {
    new Dialogo(this._entorno, this._titulo, [campoDeTexto("Nombre", "nombre")], "Guardar", (formulario) =>
      this._registrar(valorDe(formulario, "nombre").trim()),
    ).abrir();
  }

  private _registrar(nombre: string): void {
    const participante = this._entorno.grupo().participanteConElMismoNombreQue(nombre);
    if (participante !== undefined) throw new Error(this._pedidoPorNombreUsado(participante));

    this._entorno.aplicacion().ingresar(nombre, this._entorno.ahora());
  }
}
