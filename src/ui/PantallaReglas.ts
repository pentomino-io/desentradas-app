import type { Grupo } from "../models/Grupo.ts";
import type { Reglas } from "../models/Reglas.ts";
import type { CambioDeGarantia } from "../models/CambioDeGarantia.ts";
import { Dialogo } from "./Dialogo.ts";
import { alerta, botonDeEnvio, crear, desplegable, fila, formulario, intentar, tabla } from "./dom.ts";
import type { Entorno } from "./Entorno.ts";
import { fechaYHora, monto } from "./Formato.ts";
import { camposDeReglas, reglasDesde } from "./FormularioDeReglas.ts";

const faltasSeguidas = (cantidad: number): string =>
  `${cantidad} ${cantidad === 1 ? "falta seguida" : "faltas seguidas"}`;

const valoresDe = (reglas: Reglas): string[] => [
  faltasSeguidas(reglas.toleranciaDeFaltas()),
  monto(reglas.desentrada()),
];

const explicacionDeLaDesentrada =
  "Se adelanta como garantía la primera vez que se asiste; quien falta la pierde y se reparte entre quienes fueron.";

const explicacionDeLaTolerancia = "Quienes falten más veces dejan de aparecer en la lista de asistencia.";

const participantes = (cantidad: number, singular: string, plural: string): string =>
  cantidad === 1 ? `1 participante ${singular}` : `${cantidad} participantes ${plural}`;

export const efectosEnLaPlata = (efectos: readonly CambioDeGarantia[]): string[] => {
  const quedanConSaldoAFavor = efectos.filter((cambio) => cambio.monto() > 0).length;
  const loCubrenConSuSaldoAFavor = efectos.filter((cambio) => cambio.loCubreSuSaldoAFavor()).length;
  const pagan = efectos.length - quedanConSaldoAFavor - loCubrenConSuSaldoAFavor;
  return [
    pagan > 0 && `${participantes(pagan, "tiene", "tienen")} que pagar en efectivo para completar su garantía.`,
    loCubrenConSuSaldoAFavor > 0 &&
      `${participantes(loCubrenConSuSaldoAFavor, "puede", "pueden")} ${pagan > 0 ? "completarla" : "completar su garantía"} con su saldo a favor.`,
    quedanConSaldoAFavor > 0 && `${participantes(quedanConSaldoAFavor, "queda", "quedan")} con saldo a favor.`,
  ].filter((oracion) => oracion !== false);
};

const cambiosEntre = (vigentes: Reglas, nuevas: Reglas): string[] => {
  const cambios = [];
  if (nuevas.toleranciaDeFaltas() !== vigentes.toleranciaDeFaltas()) {
    cambios.push(`La tolerancia de faltas pasa de ${vigentes.toleranciaDeFaltas()} a ${nuevas.toleranciaDeFaltas()}.`);
  }
  if (nuevas.desentrada() !== vigentes.desentrada()) {
    cambios.push(`La desentrada pasa de ${monto(vigentes.desentrada())} a ${monto(nuevas.desentrada())}.`);
  }
  return cambios;
};

export const descripcionDelCambio = (grupo: Grupo, reglas: Reglas): string[] => {
  const cambios = cambiosEntre(grupo.reglas(), reglas);
  if (cambios.length === 0) return ["Las reglas quedan iguales."];

  const enLaPlata = efectosEnLaPlata(grupo.efectosDeCambiarLasReglas(reglas));
  return [cambios.join(" "), enLaPlata.join(" ")].filter((parrafo) => parrafo !== "");
};

export class PantallaReglas {
  private _entorno: Entorno;
  private _errores: HTMLOutputElement;

  constructor(entorno: Entorno) {
    this._entorno = entorno;
    this._errores = alerta();
  }

  elemento(): HTMLElement {
    return crear(
      "section",
      {},
      crear("h2", {}, "Reglas"),
      this._reglasVigentes(),
      desplegable("Cambiar reglas", this._formularioDeCambio()),
      desplegable("Versiones anteriores", this._tablaDeVersiones()),
    );
  }

  private _reglasVigentes(): HTMLElement {
    const [tolerancia, desentrada] = valoresDe(this._entorno.grupo().reglas());
    return crear(
      "dl",
      {},
      crear("dt", {}, "Tolerancia de faltas"),
      crear("dd", {}, tolerancia, crear("small", {}, explicacionDeLaTolerancia)),
      crear("dt", {}, "Desentrada"),
      crear("dd", {}, desentrada, crear("small", {}, explicacionDeLaDesentrada)),
    );
  }

  private _formularioDeCambio(): HTMLFormElement {
    return formulario(
      (completado) => this._cambiar(completado),
      ...camposDeReglas(this._entorno.grupo().reglas()),
      this._errores,
      crear("p", {}, botonDeEnvio("Guardar reglas")),
    );
  }

  private _cambiar(formulario: HTMLFormElement): void {
    intentar(() => this._confirmarCambio(reglasDesde(formulario, this._entorno.ahora())), this._errores);
  }

  private _confirmarCambio(reglas: Reglas): void {
    const descripcion = descripcionDelCambio(this._entorno.grupo(), reglas);
    new Dialogo(
      this._entorno,
      "Cambiar reglas",
      descripcion.map((parrafo) => crear("p", {}, parrafo)),
      "Confirmar",
      () => this._entorno.aplicacion().cambiarReglas(reglas),
    ).abrir();
  }

  private _tablaDeVersiones(): HTMLElement | undefined {
    const anteriores = this._entorno.grupo().reglasAnteriores().toReversed();
    return tabla(
      undefined,
      ["Desde", "Tolerancia", "Desentrada"],
      anteriores.map((reglas) => fila(fechaYHora(reglas.rigeDesde()), ...valoresDe(reglas))),
    );
  }
}
