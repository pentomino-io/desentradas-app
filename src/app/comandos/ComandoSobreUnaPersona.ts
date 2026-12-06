import type { Grupo } from "../../models/Grupo.ts";
import type { Participante } from "../../models/Participante.ts";
import { ComandoSobreElGrupo } from "./ComandoSobreElGrupo.ts";

export abstract class ComandoSobreUnaPersona extends ComandoSobreElGrupo {
  protected _nombre: string;
  protected _fecha: Date;

  constructor(nombre: string, fecha: Date) {
    super();
    this._nombre = nombre.trim();
    this._fecha = fecha;
  }

  fecha(): Date {
    return this._fecha;
  }

  protected _participanteEn(grupo: Grupo): Participante {
    return grupo.participanteLlamado(this._nombre);
  }
}
