import type { Aplicacion } from "./Aplicacion.ts";
import type { Desempate } from "../models/Desempate.ts";
import type { Grupo } from "../models/Grupo.ts";
import type { Participante } from "../models/Participante.ts";
import type { ComandoJson } from "./json/ComandoJson.ts";

export type Asistencia = { presentes: readonly Participante[]; ausentes: readonly Participante[] };

// El grupo no existe hasta que el primer comando lo crea.
export interface Comando {
  ejecutar(grupo: Grupo | undefined, desempate: Desempate): Grupo;
  alDeshacerse(aplicacion: Aplicacion): void;
  fecha(): Date;
  describir(grupo: Grupo): string;
  esElRegistroDeUnEncuentro(): boolean;
  asistencia(grupo: Grupo): Asistencia | undefined;
  aJson(): ComandoJson;
}
