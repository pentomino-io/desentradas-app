import type { Comando } from "../Comando.ts";
import { CrearGrupo } from "../comandos/CrearGrupo.ts";
import { Ingresar } from "../comandos/Ingresar.ts";
import { CobrarGarantia } from "../comandos/CobrarGarantia.ts";
import { RegistrarEncuentro } from "../comandos/RegistrarEncuentro.ts";
import { Pagar } from "../comandos/Pagar.ts";
import { CambiarReglas } from "../comandos/CambiarReglas.ts";
import { formatoInvalido, type Objeto, objeto, texto } from "./Campos.ts";
import type { ReglasJson } from "./ReglasJson.ts";

export type ComandoJson =
  | { tipo: "crear grupo"; nombreDelGrupo: string; reglas: ReglasJson }
  | { tipo: "ingresar"; nombre: string; fecha: string }
  | { tipo: "cobrar garantía"; participante: number; fecha: string }
  | { tipo: "registrar encuentro"; fecha: string; asistentes: readonly number[]; ausentes: readonly number[] }
  | { tipo: "pagar"; participante: number; fecha: string }
  | { tipo: "cambiar reglas"; reglas: ReglasJson };

const lectores: Record<ComandoJson["tipo"], (campos: Objeto) => Comando> = {
  "crear grupo": CrearGrupo.desdeJson,
  ingresar: Ingresar.desdeJson,
  "cobrar garantía": CobrarGarantia.desdeJson,
  "registrar encuentro": RegistrarEncuentro.desdeJson,
  pagar: Pagar.desdeJson,
  "cambiar reglas": CambiarReglas.desdeJson,
};

export const comandoDesdeJson = (json: unknown): Comando => {
  const campos = objeto(json, "El comando");
  const tipo = texto(campos, "tipo");
  if (!Object.hasOwn(lectores, tipo)) throw formatoInvalido(`comando desconocido "${tipo}"`);

  return lectores[tipo as ComandoJson["tipo"]](campos);
};
