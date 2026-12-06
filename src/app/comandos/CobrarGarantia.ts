import type { ComandoJson } from "../json/ComandoJson.ts";
import type { Grupo } from "../../models/Grupo.ts";
import { fecha, numero, type Objeto } from "../json/Campos.ts";
import { ComandoSobreUnaPersona } from "./ComandoSobreUnaPersona.ts";

export class CobrarGarantia extends ComandoSobreUnaPersona {
  static desdeJson(campos: Objeto): CobrarGarantia {
    return new CobrarGarantia(numero(campos, "participante"), fecha(campos, "fecha"));
  }

  protected ejecutarEn(grupo: Grupo): void {
    grupo.cobrarGarantia(this._participanteEn(grupo), this._fecha);
  }

  describir(grupo: Grupo): string {
    return `Se cobró la garantía a ${this._participanteEn(grupo).nombre()}`;
  }

  aJson(): ComandoJson {
    return { tipo: "cobrar garantía", participante: this._numeroDeParticipante, fecha: this._fecha.toISOString() };
  }
}
