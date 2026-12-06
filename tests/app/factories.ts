import { AlmacenamientoEnMemoria } from "../../src/app/AlmacenamientoEnMemoria.ts";
import { Aplicacion } from "../../src/app/Aplicacion.ts";
import type { Participante } from "../../src/models/Participante.ts";
import { desempate, dia, participanteEn, reglas } from "../models/factories.ts";

export const ahora = () => dia(5);

export type Almacenamientos = { bitacora?: AlmacenamientoEnMemoria; planilla?: AlmacenamientoEnMemoria };

export const nuevaAplicacion = ({
  bitacora = new AlmacenamientoEnMemoria(),
  planilla = new AlmacenamientoEnMemoria(),
}: Almacenamientos = {}) => new Aplicacion(bitacora, desempate, planilla);

export const aplicacionConGrupo = (almacenamientos: Almacenamientos = {}) => {
  const aplicacion = nuevaAplicacion(almacenamientos);
  aplicacion.crearGrupo("Fútbol de los jueves", reglas());
  return aplicacion;
};

export const participanteDe = (aplicacion: Aplicacion, nombre: string) => participanteEn(aplicacion.grupo(), nombre);

export const nombresDe = (participantes: Iterable<Participante>) =>
  [...participantes].map((participante) => participante.nombre());

export const ingresarCobrandoLaGarantia = (aplicacion: Aplicacion, nombre: string, fecha: Date) => {
  aplicacion.ingresar(nombre, fecha);
  aplicacion.cobrarGarantia(participanteDe(aplicacion, nombre), fecha);
};

export const registrarEncuentroEntre = (
  aplicacion: Aplicacion,
  fecha: Date,
  asistentes: string[],
  ausentes: string[],
) =>
  aplicacion.registrarEncuentro(
    fecha,
    asistentes.map((nombre) => participanteDe(aplicacion, nombre)),
    ausentes.map((nombre) => participanteDe(aplicacion, nombre)),
  );
