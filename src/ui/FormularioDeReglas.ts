import { Reglas } from "../models/Reglas.ts";
import { campoNumerico } from "./Campos.ts";
import { numeroDe } from "./dom.ts";

export const campoDeDesentrada = (desentrada = 1): HTMLElement =>
  campoNumerico("¿De cuánto es la desentrada?", "desentrada", desentrada, 1);

export const camposDeReglas = (reglas: Reglas): HTMLElement[] => [
  campoNumerico(
    "¿Hasta cuántas faltas seguidas sigue apareciendo alguien en la lista de asistencia?",
    "toleranciaDeFaltas",
    reglas.toleranciaDeFaltas(),
    1,
  ),
  campoDeDesentrada(reglas.desentrada()),
];

export const reglasDesde = (formulario: HTMLFormElement, rigeDesde: Date): Reglas =>
  new Reglas(rigeDesde, numeroDe(formulario, "toleranciaDeFaltas"), numeroDe(formulario, "desentrada"));
