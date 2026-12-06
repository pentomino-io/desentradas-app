import type { Aplicacion } from "./Aplicacion.ts";
import type { Desempate } from "../models/Desempate.ts";
import type { Encuentro } from "../models/Encuentro.ts";
import type { Grupo } from "../models/Grupo.ts";
import type { ComandoJson } from "./json/ComandoJson.ts";

// El grupo no existe hasta que el primer comando lo crea.
export interface Comando {
  ejecutar(grupo: Grupo | undefined, desempate: Desempate): Grupo;
  alDeshacerse(aplicacion: Aplicacion): void;
  fecha(): Date;
  describir(grupo: Grupo): string;
  encuentro(grupo: Grupo): Encuentro | undefined;
  aJson(): ComandoJson;
}
