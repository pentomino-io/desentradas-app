import { fechaYHora, monto } from "../app/Formato.ts";
import type { Grupo } from "../models/Grupo.ts";
import type { Reglas } from "../models/Reglas.ts";
import type { CambioDeGarantia } from "../models/CambioDeGarantia.ts";
import { Dialogo } from "./Dialogo.ts";
import { alerta, botonDeEnvio, crear, desplegable, fila, formulario, intentar, tabla } from "./dom.ts";
import type { Entorno } from "./Entorno.ts";
import { camposDeReglas, reglasDesde } from "./FormularioDeReglas.ts";
import { alfabetico } from "./Orden.ts";

const faltasSeguidas = (cantidad: number): string =>
  `${cantidad} ${cantidad === 1 ? "falta seguida" : "faltas seguidas"}`;

const valoresDe = (reglas: Reglas): string[] => [
  faltasSeguidas(reglas.toleranciaDeFaltas()),
  monto(reglas.desentrada()),
];

const explicacionDeLaDesentrada =
  "Se adelanta como garantía la primera vez que se asiste; quien falta la pierde y se reparte entre quienes fueron.";

const explicacionDeLaTolerancia = "Quienes falten más veces dejan de aparecer en la lista de asistencia.";

const formatoDeEnumeracion = new Intl.ListFormat("es-AR", { type: "conjunction" });
const enumeracion = (nombres: readonly string[]): string => formatoDeEnumeracion.format(nombres);

const efecto = (nombres: readonly string[], cambio: CambioDeGarantia): string => {
  const varios = nombres.length > 1;
  if (cambio.monto() > 0) {
    return `${enumeracion(nombres)} ${varios ? "quedan" : "queda"} con ${monto(cambio.monto())} a favor.`;
  }

  const deuda = `${enumeracion(nombres)} ${varios ? "deben" : "debe"} completar ${monto(-cambio.monto())}`;
  const cobertura = varios ? ", que pueden cubrir con su saldo a favor" : ", que puede cubrir con su saldo a favor";
  const consecuencia = varios ? "hasta entonces no pueden asistir" : "hasta entonces no puede asistir";
  return `${deuda}${cambio.loCubreSuSaldoAFavor() ? cobertura : ""}; ${consecuencia}.`;
};

const efectosEnLaPlata = (efectos: readonly CambioDeGarantia[]): string[] => {
  if (efectos.length === 0) return ["No cambia la plata de nadie."];

  const grupos = new Map<string, CambioDeGarantia[]>();
  const ordenados = efectos.toSorted(
    (uno, otro) =>
      uno.monto() - otro.monto() || Number(uno.loCubreSuSaldoAFavor()) - Number(otro.loCubreSuSaldoAFavor()),
  );
  for (const cambio of ordenados) {
    const clave = `${cambio.monto()} ${cambio.loCubreSuSaldoAFavor()}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), cambio]);
  }
  return [...grupos.values()].map((cambios) =>
    efecto(cambios.map((cambio) => cambio.nombre()).toSorted(alfabetico), cambios[0]),
  );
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

const descripcionDelCambio = (grupo: Grupo, reglas: Reglas): string => {
  const cambios = cambiosEntre(grupo.reglas(), reglas);
  if (cambios.length === 0) return "Las reglas quedan iguales.";

  return [...cambios, ...efectosEnLaPlata(grupo.efectosDeCambiarLasReglas(reglas))].join(" ");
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
    new Dialogo(this._entorno, "Cambiar reglas", [crear("p", {}, descripcion)], "Confirmar", () =>
      this._entorno.aplicacion().cambiarReglas(reglas),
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
