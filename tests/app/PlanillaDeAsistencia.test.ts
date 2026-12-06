import { describe, expect, it } from "vitest";
import { AlmacenamientoEnMemoria } from "../../src/app/AlmacenamientoEnMemoria.ts";
import { PlanillaDeAsistencia } from "../../src/app/PlanillaDeAsistencia.ts";
import { dia, grupoCon, nuevoGrupo, participanteEn } from "../models/factories.ts";

describe("PlanillaDeAsistencia", () => {
  it("una planilla nueva queda guardada con los números de sus asistentes", () => {
    const grupo = nuevoGrupo();
    grupo.ingresar("ana", dia(1));
    const beto = grupo.ingresar("beto", dia(1));
    const almacenamiento = new AlmacenamientoEnMemoria();

    const planilla = PlanillaDeAsistencia.nueva(almacenamiento, () => grupo, [beto]);

    expect(planilla.asistentes()).toEqual([beto]);
    expect(JSON.parse(almacenamiento.leer()!)).toEqual({ asistentes: [2] });
  });

  it("marcar a alguien como presente lo deja entre los asistentes", () => {
    const grupo = nuevoGrupo();
    const ana = grupo.ingresar("ana", dia(1));
    const planilla = PlanillaDeAsistencia.nueva(new AlmacenamientoEnMemoria(), () => grupo, []);

    planilla.marcarComoPresente(ana);

    expect(planilla.asistentes()).toEqual([ana]);
    expect(planilla.asiste(ana)).toBe(true);
  });

  it("desmarcar a alguien como presente lo saca de los asistentes", () => {
    const grupo = nuevoGrupo();
    const ana = grupo.ingresar("ana", dia(1));
    const beto = grupo.ingresar("beto", dia(1));
    const planilla = PlanillaDeAsistencia.nueva(new AlmacenamientoEnMemoria(), () => grupo, [ana, beto]);

    planilla.desmarcarComoPresente(ana);

    expect(planilla.asistentes()).toEqual([beto]);
    expect(planilla.asiste(ana)).toBe(false);
  });

  it("los asistentes son los participantes del grupo vigente, aunque se los haya marcado en un grupo anterior", () => {
    let vigente = grupoCon("ana");
    const planilla = PlanillaDeAsistencia.nueva(new AlmacenamientoEnMemoria(), () => vigente, []);
    planilla.marcarComoPresente(participanteEn(vigente, "ana"));
    vigente = grupoCon("ana");

    const [asistente] = planilla.asistentes();

    expect(asistente).toBe(participanteEn(vigente, "ana"));
  });

  it("las marcas de quien no es participante del grupo vigente no cuentan entre los asistentes", () => {
    let vigente = grupoCon("ana", "beto");
    const planilla = PlanillaDeAsistencia.nueva(new AlmacenamientoEnMemoria(), () => vigente, vigente.participantes());
    vigente = grupoCon("ana");

    const asistentes = planilla.asistentes();

    expect(asistentes).toEqual([participanteEn(vigente, "ana")]);
  });

  it("conservar solo a quienes cumplen un criterio desmarca al resto y deja guardada la planilla", () => {
    const grupo = nuevoGrupo();
    const ana = grupo.ingresar("ana", dia(1));
    const beto = grupo.ingresar("beto", dia(1));
    const carla = grupo.ingresar("carla", dia(1));
    const almacenamiento = new AlmacenamientoEnMemoria();
    const planilla = PlanillaDeAsistencia.nueva(almacenamiento, () => grupo, [ana, beto, carla]);

    planilla.conservarSoloA((participante) => participante !== beto);

    expect(planilla.asistentes()).toEqual([ana, carla]);
    expect(JSON.parse(almacenamiento.leer()!)).toEqual({ asistentes: [1, 3] });
  });

  it("conservar solo a quienes cumplen un criterio desmarca a quien ya no está en el grupo vigente", () => {
    let vigente = grupoCon("ana", "beto");
    const planilla = PlanillaDeAsistencia.nueva(new AlmacenamientoEnMemoria(), () => vigente, vigente.participantes());
    vigente = grupoCon("ana");

    planilla.conservarSoloA(() => true);

    expect(planilla.asistentes()).toEqual([participanteEn(vigente, "ana")]);
  });

  it("sin nada guardado no hay planilla", () => {
    const almacenamiento = new AlmacenamientoEnMemoria();

    const planilla = PlanillaDeAsistencia.guardadaEn(almacenamiento, () => nuevoGrupo());

    expect(planilla).toBeUndefined();
  });

  it("la planilla guardada se recupera con sus asistentes", () => {
    const grupo = nuevoGrupo();
    const ana = grupo.ingresar("ana", dia(1));
    const almacenamiento = new AlmacenamientoEnMemoria();
    PlanillaDeAsistencia.nueva(almacenamiento, () => grupo, [ana]);

    const planilla = PlanillaDeAsistencia.guardadaEn(almacenamiento, () => grupo);

    expect(planilla?.asistentes()).toEqual([ana]);
  });

  it("las marcas guardadas de quien no es participante del grupo vigente no cuentan", () => {
    const grupo = grupoCon("ana", "beto");
    const almacenamiento = new AlmacenamientoEnMemoria();
    almacenamiento.guardar(JSON.stringify({ asistentes: [3, 1] }));

    const planilla = PlanillaDeAsistencia.guardadaEn(almacenamiento, () => grupo);

    expect(planilla?.asistentes()).toEqual([participanteEn(grupo, "ana")]);
    expect(JSON.parse(almacenamiento.leer()!)).toEqual({ asistentes: [1] });
  });

  it("una planilla guardada por una versión anterior, con nombres, se recupera con los participantes de esos nombres y queda guardada con sus números", () => {
    const grupo = grupoCon("ana", "beto");
    const almacenamiento = new AlmacenamientoEnMemoria();
    almacenamiento.guardar(JSON.stringify({ asistentes: ["beto"] }));

    const planilla = PlanillaDeAsistencia.guardadaEn(almacenamiento, () => grupo);

    expect(planilla?.asistentes()).toEqual([participanteEn(grupo, "beto")]);
    expect(JSON.parse(almacenamiento.leer()!)).toEqual({ asistentes: [2] });
  });

  it("de una planilla guardada por una versión anterior se descartan los nombres que no son de ningún participante", () => {
    const grupo = grupoCon("ana", "beto");
    const almacenamiento = new AlmacenamientoEnMemoria();
    almacenamiento.guardar(JSON.stringify({ asistentes: ["zoe", "Ana", "ana"] }));

    const planilla = PlanillaDeAsistencia.guardadaEn(almacenamiento, () => grupo);

    expect(planilla?.asistentes()).toEqual([participanteEn(grupo, "ana")]);
  });

  it("una planilla guardada que no se puede leer se ignora y se borra", () => {
    const almacenamiento = new AlmacenamientoEnMemoria();
    almacenamiento.guardar("esto no es JSON");

    const planilla = PlanillaDeAsistencia.guardadaEn(almacenamiento, () => nuevoGrupo());

    expect(planilla).toBeUndefined();
    expect(almacenamiento.leer()).toBeUndefined();
  });

  it("descartar la planilla borra lo guardado", () => {
    const almacenamiento = new AlmacenamientoEnMemoria();
    const planilla = PlanillaDeAsistencia.nueva(almacenamiento, () => nuevoGrupo(), []);

    planilla.descartar();

    expect(almacenamiento.leer()).toBeUndefined();
  });
});
