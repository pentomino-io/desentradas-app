import { monto } from "../app/Formato.ts";
import type { Participante } from "../models/Participante.ts";
import { Dialogo } from "./Dialogo.ts";
import { crear } from "./dom.ts";
import type { Entorno } from "./Entorno.ts";

export class DialogoDePagoDeSaldoAFavor extends Dialogo {
  constructor(entorno: Entorno, participante: Participante) {
    const nombre = participante.nombre();
    const aPagar = monto(entorno.grupo().caja().saldoAFavorDe(participante));
    super(
      entorno,
      `Pagarle a ${nombre} su saldo a favor`,
      [crear("p", {}, `Hay que pagarle ${aPagar}.`)],
      `Marcar como pagado (${aPagar})`,
      () => entorno.aplicacion().pagar(participante, entorno.ahora()),
    );
  }
}
