import type { Almacenamiento } from "./Almacenamiento.ts";
import { json, lista, numeros, objeto, textos } from "./json/Campos.ts";
import type { Grupo } from "../models/Grupo.ts";
import type { Participante } from "../models/Participante.ts";

export class PlanillaDeAsistencia {
  private _almacenamiento: Almacenamiento;
  private _grupoVigente: () => Grupo;
  private _asistentes: Set<number>;

  static guardadaEn(almacenamiento: Almacenamiento, grupoVigente: () => Grupo): PlanillaDeAsistencia | undefined {
    const texto = almacenamiento.leer();
    if (texto === undefined) return undefined;

    let asistentes: Participante[];
    try {
      asistentes = PlanillaDeAsistencia._asistentesGuardados(texto, grupoVigente().participantes());
    } catch {
      almacenamiento.borrar();
      return undefined;
    }
    return PlanillaDeAsistencia.nueva(almacenamiento, grupoVigente, asistentes);
  }

  static nueva(
    almacenamiento: Almacenamiento,
    grupoVigente: () => Grupo,
    asistentes: Iterable<Participante>,
  ): PlanillaDeAsistencia {
    const numeros = [...asistentes].map((asistente) => asistente.numero());
    const planilla = new PlanillaDeAsistencia(almacenamiento, grupoVigente, numeros);
    planilla._guardar();
    return planilla;
  }

  private constructor(almacenamiento: Almacenamiento, grupoVigente: () => Grupo, numeros: Iterable<number>) {
    this._almacenamiento = almacenamiento;
    this._grupoVigente = grupoVigente;
    this._asistentes = new Set(numeros);
  }

  asistentes(): readonly Participante[] {
    const grupo = this._grupoVigente();
    return [...this._asistentes].map((numero) => grupo.participanteNumero(numero));
  }

  asiste(participante: Participante): boolean {
    return this._asistentes.has(participante.numero());
  }

  marcarComoPresente(participante: Participante): void {
    this._asistentes.add(participante.numero());
    this._guardar();
  }

  desmarcarComoPresente(participante: Participante): void {
    this._asistentes.delete(participante.numero());
    this._guardar();
  }

  conservarSoloA(criterio: (participante: Participante) => boolean): void {
    const participantes = this._grupoVigente().participantes();
    this._asistentes = new Set(
      [...this._asistentes].filter((numero) =>
        participantes.some((participante) => participante.numero() === numero && criterio(participante)),
      ),
    );
    this._guardar();
  }

  descartar(): void {
    this._almacenamiento.borrar();
  }

  private static _asistentesGuardados(texto: string, participantes: readonly Participante[]): Participante[] {
    const campos = objeto(json(texto), "La planilla de asistencia");
    // Una versión anterior guardaba los nombres en vez de los números.
    if (lista(campos, "asistentes").every((asistente) => typeof asistente === "string")) {
      return textos(campos, "asistentes").flatMap((nombre) =>
        participantes.filter((participante) => participante.nombre() === nombre),
      );
    }

    return numeros(campos, "asistentes").flatMap((numero) =>
      participantes.filter((participante) => participante.numero() === numero),
    );
  }

  private _guardar(): void {
    this._almacenamiento.guardar(JSON.stringify({ asistentes: [...this._asistentes] }));
  }
}
