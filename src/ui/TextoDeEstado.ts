import type { Grupo } from "../models/Grupo.ts";
import type { Participante } from "../models/Participante.ts";

export const situacionDe = (grupo: Grupo, participante: Participante): string => {
  const situacion = grupo.situacionDe(participante);
  return situacion === "garantía incompleta" ? "activo (regularizar garantía)" : situacion;
};

export const estadoDe = (grupo: Grupo, participante: Participante): string => {
  const situacion = situacionDe(grupo, participante);
  if (situacion !== "inactivo" || participante.faltas() === 0) return situacion;

  return `${situacion} (${participante.faltas()}/${grupo.reglas().toleranciaDeFaltas()} faltas)`;
};
