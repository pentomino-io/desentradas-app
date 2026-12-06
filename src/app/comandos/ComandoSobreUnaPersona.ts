import type { Grupo } from "../../models/Grupo.ts";
import type { Participante } from "../../models/Participante.ts";
import { ComandoSobreElGrupo } from "./ComandoSobreElGrupo.ts";

export abstract class ComandoSobreUnaPersona extends ComandoSobreElGrupo {
  protected _numeroDeParticipante: number;
  protected _fecha: Date;

  constructor(numeroDeParticipante: number, fecha: Date) {
    super();
    this._numeroDeParticipante = numeroDeParticipante;
    this._fecha = fecha;
  }

  fecha(): Date {
    return this._fecha;
  }

  protected _participanteEn(grupo: Grupo): Participante {
    return grupo.participanteNumero(this._numeroDeParticipante);
  }
}
