import type { Almacenamiento } from "./Almacenamiento.ts";
import { json, lista, numeros, objeto } from "./json/Campos.ts";
import type { Grupo } from "../models/Grupo.ts";
import type { Participante } from "../models/Participante.ts";

const participantesNumero = (numeros: Iterable<number>, participantes: readonly Participante[]): Participante[] =>
  [...numeros].flatMap((numero) => participantes.filter((participante) => participante.numero() === numero));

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
    return participantesNumero(this._asistentes, this._grupoVigente().participantes());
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
    const conservados = new Set(
      this.asistentes()
        .filter(criterio)
        .map((participante) => participante.numero()),
    );
    if (conservados.size === this._asistentes.size) return;

    this._asistentes = conservados;
    this._guardar();
  }

  private static _asistentesGuardados(texto: string, participantes: readonly Participante[]): Participante[] {
    const campos = objeto(json(texto), "La planilla de asistencia");
    const guardados = lista(campos, "asistentes");
    // Una versión anterior guardaba los nombres en vez de los números.
    if (guardados.every((asistente): asistente is string => typeof asistente === "string")) {
      return guardados.flatMap((nombre) => participantes.filter((participante) => participante.nombre() === nombre));
    }

    return participantesNumero(numeros(campos, "asistentes"), participantes);
  }

  private _guardar(): void {
    this._almacenamiento.guardar(JSON.stringify({ asistentes: [...this._asistentes] }));
  }
}
