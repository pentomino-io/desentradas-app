import type { Almacenamiento } from "./Almacenamiento.ts";
import { json, objeto, textos } from "./json/Campos.ts";
import type { Grupo } from "../models/Grupo.ts";
import type { Participante } from "../models/Participante.ts";

export class PlanillaDeAsistencia {
  private _almacenamiento: Almacenamiento;
  private _grupoVigente: () => Grupo;
  private _asistentes: Set<string>;

  static guardadaEn(almacenamiento: Almacenamiento, grupoVigente: () => Grupo): PlanillaDeAsistencia | undefined {
    const texto = almacenamiento.leer();
    if (texto === undefined) return undefined;

    try {
      const campos = objeto(json(texto), "La planilla de asistencia");
      return new PlanillaDeAsistencia(almacenamiento, grupoVigente, textos(campos, "asistentes"));
    } catch {
      almacenamiento.borrar();
      return undefined;
    }
  }

  static nueva(
    almacenamiento: Almacenamiento,
    grupoVigente: () => Grupo,
    asistentes: Iterable<Participante>,
  ): PlanillaDeAsistencia {
    const nombres = [...asistentes].map((asistente) => asistente.nombre());
    const planilla = new PlanillaDeAsistencia(almacenamiento, grupoVigente, nombres);
    planilla._guardar();
    return planilla;
  }

  private constructor(almacenamiento: Almacenamiento, grupoVigente: () => Grupo, nombres: Iterable<string>) {
    this._almacenamiento = almacenamiento;
    this._grupoVigente = grupoVigente;
    this._asistentes = new Set(nombres);
  }

  asistentes(): readonly Participante[] {
    const grupo = this._grupoVigente();
    return [...this._asistentes].map((nombre) => grupo.participanteLlamado(nombre));
  }

  asiste(participante: Participante): boolean {
    return this._asistentes.has(participante.nombre());
  }

  marcarComoPresente(participante: Participante): void {
    this._asistentes.add(participante.nombre());
    this._guardar();
  }

  desmarcarComoPresente(participante: Participante): void {
    this._asistentes.delete(participante.nombre());
    this._guardar();
  }

  conservarSoloA(criterio: (participante: Participante) => boolean): void {
    const grupo = this._grupoVigente();
    this._asistentes = new Set(
      [...this._asistentes].filter((nombre) => {
        const participante = grupo.participante(nombre);
        return participante !== undefined && criterio(participante);
      }),
    );
    this._guardar();
  }

  descartar(): void {
    this._almacenamiento.borrar();
  }

  private _guardar(): void {
    this._almacenamiento.guardar(JSON.stringify({ asistentes: [...this._asistentes] }));
  }
}
