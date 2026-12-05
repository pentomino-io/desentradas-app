import { monto } from "../app/Formato.ts";
import type { Grupo } from "../models/Grupo.ts";
import type { Participante } from "../models/Participante.ts";
import { Dialogo } from "./Dialogo.ts";
import { crear } from "./dom.ts";
import type { Entorno } from "./Entorno.ts";

export const tituloDelCobroDeLaGarantiaA = (nombre: string): string => `Cobrar la garantía a ${nombre}`;

const efectivoParaLaGarantiaDe = (grupo: Grupo, participante: Participante): number =>
  grupo.garantiaPorCobrarA(participante) - grupo.saldoAFavorParaLaGarantiaDe(participante);

const cobroDeLaGarantiaA = (grupo: Grupo, participante: Participante): string => {
  const porCobrar = grupo.garantiaPorCobrarA(participante);
  if (grupo.suSaldoAFavorCubreLaGarantiaDe(participante))
    return `Su saldo a favor cubre la garantía de ${monto(porCobrar)}. No hay que cobrarle nada en efectivo.`;

  const deSaldoAFavor = grupo.saldoAFavorParaLaGarantiaDe(participante);
  if (deSaldoAFavor === 0) return `Hay que cobrarle ${monto(porCobrar)} de garantía.`;

  const enEfectivo = monto(porCobrar - deSaldoAFavor);
  return `Hay que cobrarle ${enEfectivo} en efectivo. Los otros ${monto(deSaldoAFavor)} de la garantía de ${monto(porCobrar)} salen de su saldo a favor.`;
};

const avisoDeCompletarLaGarantia = (grupo: Grupo, participante: Participante): string => {
  const porCobrar = grupo.garantiaPorCobrarA(participante);
  const deSaldoAFavor = grupo.saldoAFavorParaLaGarantiaDe(participante);
  const completar = `completar la garantía de ${monto(grupo.reglas().desentrada())}`;
  if (deSaldoAFavor === 0) return `Hay que cobrarle ${monto(porCobrar)} para ${completar}.`;

  const faltante = `Le faltan ${monto(porCobrar)} para ${completar}.`;
  if (grupo.suSaldoAFavorCubreLaGarantiaDe(participante))
    return `${faltante} Su saldo a favor lo cubre, así que no hay que cobrarle nada en efectivo.`;

  const enEfectivo = monto(porCobrar - deSaldoAFavor);
  return `${faltante} Hay que cobrarle ${enEfectivo} en efectivo. Los otros ${monto(deSaldoAFavor)} salen de su saldo a favor.`;
};

const avisoDeCobro = (grupo: Grupo, participante: Participante): string =>
  grupo.situacionDe(participante) === "inactivo"
    ? cobroDeLaGarantiaA(grupo, participante)
    : avisoDeCompletarLaGarantia(grupo, participante);

const registroDelCobroA = (grupo: Grupo, participante: Participante): string => {
  if (grupo.suSaldoAFavorCubreLaGarantiaDe(participante)) return "Marcar como cobrado (desde saldo a favor)";

  return `Marcar como cobrado (${monto(efectivoParaLaGarantiaDe(grupo, participante))})`;
};

export class DialogoDeCobroDeGarantia extends Dialogo {
  private _aviso: HTMLParagraphElement;

  constructor(
    entorno: Entorno,
    participante: Participante,
    titulo: string,
    cobrar = () => entorno.aplicacion().cobrarGarantia(participante.nombre(), entorno.ahora()),
  ) {
    const aviso = crear("p", {}, avisoDeCobro(entorno.grupo(), participante));
    super(entorno, titulo, [aviso], registroDelCobroA(entorno.grupo(), participante), cobrar);
    this._aviso = aviso;
  }

  conAclaracion(aclaracion: string): this {
    this._aviso.append(` ${aclaracion}`);
    return this;
  }
}
