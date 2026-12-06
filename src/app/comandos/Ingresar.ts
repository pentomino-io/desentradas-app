import type { ComandoJson } from "../json/ComandoJson.ts";
import type { Grupo } from "../../models/Grupo.ts";
import { fecha, type Objeto, texto } from "../json/Campos.ts";
import { ComandoSobreElGrupo } from "./ComandoSobreElGrupo.ts";

export class Ingresar extends ComandoSobreElGrupo {
  private _nombre: string;
  private _fecha: Date;
  private _numeroDeParticipante: number | undefined;

  static desdeJson(campos: Objeto): Ingresar {
    return new Ingresar(texto(campos, "nombre"), fecha(campos, "fecha"));
  }

  constructor(nombre: string, fecha: Date) {
    super();
    this._nombre = nombre.trim();
    this._fecha = fecha;
    this._numeroDeParticipante = undefined;
  }

  protected ejecutarEn(grupo: Grupo): void {
    this._numeroDeParticipante = grupo.ingresar(this._nombre, this._fecha).numero();
  }

  fecha(): Date {
    return this._fecha;
  }

  describir(grupo: Grupo): string {
    if (this._numeroDeParticipante === undefined) {
      throw new Error(`No se puede describir el ingreso de ${this._nombre} antes de ejecutarlo`);
    }

    return `Ingresó ${grupo.participanteNumero(this._numeroDeParticipante).nombre()}`;
  }

  aJson(): ComandoJson {
    return { tipo: "ingresar", nombre: this._nombre, fecha: this._fecha.toISOString() };
  }
}
