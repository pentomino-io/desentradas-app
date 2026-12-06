import type { Participante } from "./Participante.ts";

export class Encuentro {
  private _fecha: Date;
  private _asistentes: Set<Participante>;
  private _ausentes: Set<Participante>;

  constructor(fecha: Date, asistentes: Iterable<Participante>, ausentes: Iterable<Participante>) {
    const presentes = new Set(asistentes);
    const faltantes = new Set(ausentes);
    if (presentes.size === 0) throw new Error("Un encuentro debe tener al menos un asistente");
    this._asertarQueNadieFiguraComoAsistenteYAusente(presentes, faltantes);

    this._fecha = fecha;
    this._asistentes = presentes;
    this._ausentes = faltantes;
  }

  fecha(): Date {
    return this._fecha;
  }

  asistentes(): ReadonlySet<Participante> {
    return this._asistentes;
  }

  ausentes(): ReadonlySet<Participante> {
    return this._ausentes;
  }

  private _asertarQueNadieFiguraComoAsistenteYAusente(
    presentes: Set<Participante>,
    faltantes: Set<Participante>,
  ): void {
    const repetido = [...faltantes].find((participante) => presentes.has(participante));
    if (repetido !== undefined) {
      throw new Error(`${repetido.nombre()} no puede figurar a la vez como asistente y como ausente`);
    }
  }
}
