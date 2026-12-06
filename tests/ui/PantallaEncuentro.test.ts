import { describe, expect, it } from "vitest";
import { avisoDeAusentes, avisoDeNombreUsado } from "../../src/ui/PantallaEncuentro.ts";
import {
  dia,
  ingresarCobrandoLaGarantia,
  nuevoEncuentro,
  nuevoGrupo,
  participanteEn,
  participanteLlamado,
} from "../models/factories.ts";

const grupoConAnaFueraDeLaTolerancia = () => {
  const grupo = nuevoGrupo();
  const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
  const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
  const carla = grupo.ingresar("carla", dia(1));
  [2, 3].forEach((numero) => grupo.registrarEncuentro(nuevoEncuentro({ numero, asistentes: [beto], ausentes: [ana] })));
  grupo.registrarEncuentro(nuevoEncuentro({ numero: 4, asistentes: [beto], ausentes: [ana, carla] }));
  return grupo;
};

describe("aviso de ausentes", () => {
  it("nombra a quienes quedan ausentes en orden alfabético", () => {
    const ausentes = ["dani", "carla", "eva"].map((nombre) => participanteLlamado(nombre));

    const aviso = avisoDeAusentes(ausentes);

    expect(aviso).toBe("Quedan ausentes: carla, dani, eva.");
  });

  it("sin ausentes dice que nadie queda ausente", () => {
    const aviso = avisoDeAusentes([]);

    expect(aviso).toBe("Nadie queda ausente.");
  });
});

describe("aviso de nombre usado", () => {
  it("el nombre de quien ya no participa se rechaza explicando cómo hacerlo volver", () => {
    const grupo = grupoConAnaFueraDeLaTolerancia();

    const aviso = avisoDeNombreUsado(grupo, participanteEn(grupo, "ana"));

    expect(aviso).toBe(
      "Ya hay alguien con el nombre ana, que ya no participa. Para que vuelva, usá Reingresar en Participantes.",
    );
  });

  it.each([
    { caso: "alguien que puede asistir", nombre: "beto" },
    { caso: "un inactivo de la lista de asistencia", nombre: "carla" },
  ])("el nombre de $caso se rechaza diciendo solo que ya hay alguien con ese nombre", ({ nombre }) => {
    const grupo = grupoConAnaFueraDeLaTolerancia();

    const aviso = avisoDeNombreUsado(grupo, participanteEn(grupo, nombre));

    expect(aviso).toBe(`Ya hay alguien con el nombre ${nombre}.`);
  });
});
