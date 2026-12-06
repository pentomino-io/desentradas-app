import type { Aplicacion } from "../Aplicacion.ts";
import type { Asistencia } from "../Comando.ts";
import type { ComandoJson } from "../json/ComandoJson.ts";
import { Encuentro } from "../../models/Encuentro.ts";
import type { Grupo } from "../../models/Grupo.ts";
import { fecha, type Objeto, textos } from "../json/Campos.ts";
import { ComandoSobreElGrupo } from "./ComandoSobreElGrupo.ts";

export class RegistrarEncuentro extends ComandoSobreElGrupo {
  private _fecha: Date;
  private _asistentes: readonly string[];
  private _ausentes: readonly string[];

  static desdeJson(campos: Objeto): RegistrarEncuentro {
    return new RegistrarEncuentro(fecha(campos, "fecha"), textos(campos, "asistentes"), textos(campos, "ausentes"));
  }

  constructor(fecha: Date, asistentes: Iterable<string>, ausentes: Iterable<string>) {
    super();
    this._fecha = fecha;
    this._asistentes = [...asistentes];
    this._ausentes = [...ausentes];
  }

  protected ejecutarEn(grupo: Grupo): void {
    const { presentes, ausentes } = this.asistencia(grupo);
    grupo.registrarEncuentro(new Encuentro(this._fecha, presentes, ausentes));
  }

  fecha(): Date {
    return this._fecha;
  }

  alDeshacerse(aplicacion: Aplicacion): void {
    aplicacion.restaurarPlanillaDeAsistencia(this.asistencia(aplicacion.grupo()).presentes);
  }

  describir(): string {
    const presentes = this._asistentes.length;
    return `Encuentro con ${presentes}/${presentes + this._ausentes.length} presentes`;
  }

  esElRegistroDeUnEncuentro(): boolean {
    return true;
  }

  asistencia(grupo: Grupo): Asistencia {
    const participantesLlamados = (nombres: readonly string[]) =>
      nombres.map((nombre) => grupo.participanteLlamado(nombre));
    return { presentes: participantesLlamados(this._asistentes), ausentes: participantesLlamados(this._ausentes) };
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
