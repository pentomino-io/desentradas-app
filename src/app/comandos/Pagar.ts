import type { ComandoJson } from "../json/ComandoJson.ts";
import type { Grupo } from "../../models/Grupo.ts";
import { fecha, type Objeto, texto } from "../json/Campos.ts";
import { ComandoSobreUnaPersona } from "./ComandoSobreUnaPersona.ts";

export class Pagar extends ComandoSobreUnaPersona {
  static desdeJson(campos: Objeto): Pagar {
    return new Pagar(texto(campos, "nombre"), fecha(campos, "fecha"));
  }

  protected ejecutarEn(grupo: Grupo): void {
    grupo.pagar(grupo.participanteLlamado(this._nombre), this._fecha);
  }

  describir(): string {
    return `Se le pagó su saldo a favor a ${this._nombre}`;
  }

  aJson(): ComandoJson {
    return { tipo: "pagar", nombre: this._nombre, fecha: this._fecha.toISOString() };
  }
}
