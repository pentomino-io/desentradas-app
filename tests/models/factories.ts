import { Credito } from "../../src/models/Credito.ts";
import { DesempateAlfabetico } from "../../src/models/Desempate.ts";
import { Encuentro } from "../../src/models/Encuentro.ts";
import { Desentrada } from "../../src/models/Desentrada.ts";
import { Grupo } from "../../src/models/Grupo.ts";
import { Participante } from "../../src/models/Participante.ts";
import { Reglas } from "../../src/models/Reglas.ts";

export const dia = (numero: number) => new Date(`2026-09-${String(numero).padStart(2, "0")}T19:00:00`);

export const nuevoEncuentro = ({
  numero = 1,
  asistentes = [participanteLlamado("otra persona")],
  ausentes = [],
}: { numero?: number; asistentes?: Participante[]; ausentes?: Participante[] } = {}) =>
  new Encuentro(dia(numero), asistentes, ausentes);

export const reglas = ({
  rigeDesde = dia(1),
  toleranciaDeFaltas = 2,
  desentrada = 1000,
}: {
  rigeDesde?: Date;
  toleranciaDeFaltas?: number;
  desentrada?: number;
} = {}) => new Reglas(rigeDesde, toleranciaDeFaltas, desentrada);

export const participanteLlamado = (nombre: string, numero = 1) => new Participante(numero, nombre, dia(1));

export const nuevoParticipante = (garantia = 1000) => {
  const participante = participanteLlamado("ana");
  participante.cobrarGarantia(dia(1), garantia);
  return participante;
};

export const desempate = new DesempateAlfabetico();

export const nuevoGrupo = (reglasIniciales = reglas()) => new Grupo("Fútbol de los jueves", reglasIniciales, desempate);

export const grupoCon = (...nombres: string[]) => {
  const grupo = nuevoGrupo();
  nombres.forEach((nombre) => grupo.ingresar(nombre, dia(1)));
  return grupo;
};

export const ingresarCobrandoLaGarantia = (grupo: Grupo, nombre: string, fecha: Date) => {
  const participante = grupo.ingresar(nombre, fecha);
  grupo.cobrarGarantia(participante, fecha);
  return participante;
};

export const participanteEn = (grupo: Grupo, nombre: string) => {
  const participante = grupo.participantes().find((participante) => participante.nombre() === nombre);
  if (participante === undefined) throw new Error(`${nombre} no es participante del grupo`);

  return participante;
};

export const nombresDe = (participantes: Iterable<Participante>) =>
  [...participantes].map((participante) => participante.nombre());

export const saldoAFavorDe = (grupo: Grupo, nombre: string) =>
  grupo.caja().saldoAFavorDe(participanteEn(grupo, nombre));

export const desentrada = ({
  persona = participanteLlamado("ana"),
  monto = 1000,
  numero = 2,
  asistentes,
}: { persona?: Participante; monto?: number; numero?: number; asistentes?: Participante[] } = {}) =>
  new Desentrada(persona, monto, nuevoEncuentro({ numero, asistentes }));

export const nuevoCredito = ({
  acreedor = participanteLlamado("beto"),
  monto = 500,
}: { acreedor?: Participante; monto?: number } = {}) => new Credito(acreedor, monto);
