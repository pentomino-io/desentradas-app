import { Dialogo } from "./Dialogo.ts";
import { alerta, crear, ErrorExplicado, type Hijo } from "./dom.ts";
import type { Entorno } from "./Entorno.ts";
import { explicacionDeLaImportacionFallida } from "./ExplicacionDeErrores.ts";

export class Importacion {
  private _entorno: Entorno;
  private _errores: HTMLOutputElement;

  constructor(entorno: Entorno) {
    this._entorno = entorno;
    this._errores = alerta();
  }

  elementos(): Hijo[] {
    return [crear("label", {}, "Importar ", this._entrada()), this._errores];
  }

  elementosSinEtiqueta(nombre: string): Hijo[] {
    return [this._entrada(nombre), this._errores];
  }

  private _entrada(nombre?: string): HTMLInputElement {
    const archivo = crear("input", {
      type: "file",
      name: "archivo",
      accept: ".json,application/json",
      "aria-label": nombre,
      onchange: () => this._leer(archivo),
    });
    return archivo;
  }

  private _leer(entrada: HTMLInputElement): void {
    const archivo = entrada.files?.[0];
    if (archivo === undefined) return;

    this._errores.textContent = "";
    archivo.text().then(
      (texto) => this._confirmarSiHayQueReemplazar(archivo.name, texto),
      () => (this._errores.textContent = "No se pudo leer el archivo. Probá elegirlo de nuevo."),
    );
    entrada.value = "";
  }

  private _confirmarSiHayQueReemplazar(nombreDelArchivo: string, texto: string): void {
    if (this._entorno.aplicacion().tieneGrupo()) {
      this._confirmar(nombreDelArchivo, texto);
    } else {
      this._entorno.intentarYRefrescar(() => this._importar(texto), this._errores);
    }
  }

  private _confirmar(nombreDelArchivo: string, texto: string): void {
    const aviso = crear(
      "p",
      {},
      `Se va a reemplazar todo lo guardado en este dispositivo por el contenido de "${nombreDelArchivo}" (no se puede deshacer).`,
    );
    new Dialogo(this._entorno, "¿Reemplazar los datos?", [aviso], "Reemplazar", () => this._importar(texto)).abrir();
  }

  private _importar(texto: string): void {
    try {
      this._entorno.aplicacion().importar(texto);
    } catch (error) {
      throw new ErrorExplicado(explicacionDeLaImportacionFallida(error), error);
    }
  }
}
