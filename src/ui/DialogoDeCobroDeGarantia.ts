import type { Cobro } from "../models/Cobro.ts";
import type { Participante } from "../models/Participante.ts";
import type { Situacion } from "../models/estados/Estado.ts";
import { Dialogo } from "./Dialogo.ts";
import { crear } from "./dom.ts";
import type { Entorno } from "./Entorno.ts";
import { monto } from "./Formato.ts";

export const tituloDelCobroDeLaGarantiaA = (nombre: string): string => `Cobrar la garantía a ${nombre}`;

const cobroDeLaGarantia = (cobro: Cobro): string => {
  const total = monto(cobro.total());
  if (cobro.loCubreElSaldoAFavor())
    return `Su saldo a favor cubre la garantía de ${total}. No hay que cobrarle nada en efectivo.`;

  if (cobro.montoDeSaldoAFavor() === 0) return `Hay que cobrarle ${total} de garantía.`;

  return `Hay que cobrarle ${monto(cobro.monto())} en efectivo. Los otros ${monto(cobro.montoDeSaldoAFavor())} de la garantía de ${total} salen de su saldo a favor.`;
};

const avisoDeCompletarLaGarantia = (cobro: Cobro, desentrada: number): string => {
  const total = monto(cobro.total());
  const completar = `completar la garantía de ${monto(desentrada)}`;
  if (cobro.montoDeSaldoAFavor() === 0) return `Hay que cobrarle ${total} para ${completar}.`;

  const faltante = `Le faltan ${total} para ${completar}.`;
  if (cobro.loCubreElSaldoAFavor())
    return `${faltante} Su saldo a favor lo cubre, así que no hay que cobrarle nada en efectivo.`;

  return `${faltante} Hay que cobrarle ${monto(cobro.monto())} en efectivo. Los otros ${monto(cobro.montoDeSaldoAFavor())} salen de su saldo a favor.`;
};

export const avisoDeCobro = (cobro: Cobro, situacion: Situacion, desentrada: number): string =>
  situacion === "inactivo" ? cobroDeLaGarantia(cobro) : avisoDeCompletarLaGarantia(cobro, desentrada);

export const registroDelCobro = (cobro: Cobro): string => {
  if (cobro.loCubreElSaldoAFavor()) return "Marcar como cobrado (desde saldo a favor)";

  return `Marcar como cobrado (${monto(cobro.monto())})`;
};

export class DialogoDeCobroDeGarantia extends Dialogo {
  private _aviso: HTMLParagraphElement;

  constructor(
    entorno: Entorno,
    participante: Participante,
    titulo: string,
    cobrar = () => entorno.aplicacion().cobrarGarantia(participante, entorno.ahora()),
  ) {
    const grupo = entorno.grupo();
    const cobro = grupo.cobroDeGarantiaA(participante, entorno.ahora());
    const aviso = crear("p", {}, avisoDeCobro(cobro, grupo.situacionDe(participante), grupo.reglas().desentrada()));
    super(entorno, titulo, [aviso], registroDelCobro(cobro), cobrar);
    this._aviso = aviso;
  }

  conAclaracion(aclaracion: string): this {
    this._aviso.append(` ${aclaracion}`);
    return this;
  }
}
