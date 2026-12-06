import type { Asistencia, Comando } from "../app/Comando.ts";
import { fechaYHora } from "../app/Formato.ts";
import { Dialogo, mostrarEnDialogo } from "./Dialogo.ts";
import { alerta, boton, crear, descargar, fila, intentar, tabla } from "./dom.ts";
import type { Entorno } from "./Entorno.ts";
import { Importacion } from "./Importacion.ts";
import { porNombre } from "./Orden.ts";

export class PantallaHistorial {
  private _entorno: Entorno;
  private _errores: HTMLOutputElement;

  constructor(entorno: Entorno) {
    this._entorno = entorno;
    this._errores = alerta();
  }

  elemento(): HTMLElement {
    return crear("section", {}, crear("h2", {}, "Historial"), this._errores, this._tabla(), this._copiaDeSeguridad());
  }

  private _copiaDeSeguridad(): HTMLElement {
    return crear(
      "form",
      { onsubmit: (evento: Event) => evento.preventDefault() },
      crear("h3", {}, "Copia de seguridad"),
      boton("Exportar", () => this._exportar()),
      ...new Importacion(this._entorno).elementos(),
    );
  }

  private _exportar(): void {
    descargar(`${this._entorno.grupo().nombre()}.json`, this._entorno.aplicacion().exportar(), "application/json");
  }

  private _tabla(): HTMLElement | undefined {
    const comandos = this._entorno.aplicacion().comandos().toReversed();
    return tabla(
      undefined,
      ["Fecha", "Qué pasó", ""],
      comandos.map((comando, posicion) => this._filaDe(comando, posicion === 0)),
    );
  }

  private _filaDe(comando: Comando, esElUltimo: boolean): HTMLTableRowElement {
    return fila(
      fechaYHora(comando.fecha()),
      comando.describir(this._entorno.grupo()),
      this._accionesSobre(comando, esElUltimo),
    );
  }

  private _accionesSobre(comando: Comando, esElUltimo: boolean): HTMLElement {
    const asistencia = comando.asistencia(this._entorno.grupo());
    return crear(
      "span",
      {},
      asistencia !== undefined && boton("Ver", () => this._verAsistencia(comando.fecha(), asistencia)),
      " ",
      esElUltimo && boton("Deshacer", () => this._deshacer(comando)),
    );
  }

  private _verAsistencia(fecha: Date, asistencia: Asistencia): void {
    const presentes = new Set(asistencia.presentes);
    const filas = [...asistencia.presentes, ...asistencia.ausentes]
      .toSorted(porNombre)
      .map((participante) => fila(participante.nombre(), presentes.has(participante) ? "presente" : "ausente"));
    mostrarEnDialogo(
      this._entorno,
      `Encuentro del ${fechaYHora(fecha)}`,
      "Cerrar",
      tabla(undefined, ["Nombre", "Asistencia"], filas),
    );
  }

  private _deshacer(comando: Comando): void {
    if (comando.esElRegistroDeUnEncuentro() && this._hayMarcasDeAsistencia()) {
      new Dialogo(
        this._entorno,
        "¿Deshacer el encuentro?",
        [
          crear(
            "p",
            {},
            "Hay un encuentro empezado. Sus marcas de asistencia se van a reemplazar por las del encuentro deshecho.",
          ),
        ],
        "Sí, deshacer",
        () => this._entorno.deshacer(),
      )
        .conTextoDeCancelacion("No, volver")
        .abrir();
    } else {
      intentar(() => this._entorno.deshacer(), this._errores);
    }
  }

  private _hayMarcasDeAsistencia(): boolean {
    const aplicacion = this._entorno.aplicacion();
    return aplicacion.tienePlanillaDeAsistencia() && aplicacion.planillaDeAsistencia().asistentes().length > 0;
  }
}
