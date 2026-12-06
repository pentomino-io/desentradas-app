import type { Aplicacion } from "../Aplicacion.ts";
import type { ComandoJson } from "../json/ComandoJson.ts";
import { Encuentro } from "../../models/Encuentro.ts";
import type { Grupo } from "../../models/Grupo.ts";
import { fecha, numeros, type Objeto } from "../json/Campos.ts";
import { ComandoSobreElGrupo } from "./ComandoSobreElGrupo.ts";

export class RegistrarEncuentro extends ComandoSobreElGrupo {
  private _fecha: Date;
  private _asistentes: readonly number[];
  private _ausentes: readonly number[];

  static desdeJson(campos: Objeto): RegistrarEncuentro {
    return new RegistrarEncuentro(fecha(campos, "fecha"), numeros(campos, "asistentes"), numeros(campos, "ausentes"));
  }

  constructor(fecha: Date, asistentes: Iterable<number>, ausentes: Iterable<number>) {
    super();
    this._fecha = fecha;
    this._asistentes = [...asistentes];
    this._ausentes = [...ausentes];
  }

  protected ejecutarEn(grupo: Grupo): void {
    grupo.registrarEncuentro(this.encuentro(grupo));
  }

  fecha(): Date {
    return this._fecha;
  }

  alDeshacerse(aplicacion: Aplicacion): void {
    aplicacion.restaurarPlanillaDeAsistencia(this.encuentro(aplicacion.grupo()).asistentes());
  }

  describir(): string {
    const presentes = this._asistentes.length;
    return `Encuentro con ${presentes}/${presentes + this._ausentes.length} presentes`;
  }

  encuentro(grupo: Grupo): Encuentro {
    const participantesNumero = (numeros: readonly number[]) =>
      numeros.map((numero) => grupo.participanteNumero(numero));
    return new Encuentro(this._fecha, participantesNumero(this._asistentes), participantesNumero(this._ausentes));
  }

  aJson(): ComandoJson {
    return {
      tipo: "registrar encuentro",
      fecha: this._fecha.toISOString(),
      asistentes: this._asistentes,
      ausentes: this._ausentes,
    };
  }
}
