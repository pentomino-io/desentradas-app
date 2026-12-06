import { describe, expect, it } from "vitest";
import { migrarDesdeLaVersion3 } from "../../src/app/json/MigracionDesdeLaVersion3.ts";
import { dia } from "../models/factories.ts";

const fecha = dia(1).toISOString();

const ingresar = (nombre: string) => ({ tipo: "ingresar", nombre, fecha });

const migrar = (...comandos: object[]) => migrarDesdeLaVersion3({ version: 3, comandos }).comandos;

describe("Migración desde la versión 3", () => {
  it("lleva la bitácora a la versión 4", () => {
    const migrada = migrarDesdeLaVersion3({ version: 3, comandos: [] });

    expect(migrada).toEqual({ version: 4, comandos: [] });
  });

  it("«ingresar» queda igual", () => {
    const comandos = migrar(ingresar("ana"));

    expect(comandos).toEqual([ingresar("ana")]);
  });

  it("el cobro de la garantía guarda el número de participante, según el orden de ingreso, en vez del nombre", () => {
    const comandos = migrar(ingresar("ana"), ingresar("beto"), { tipo: "cobrar garantía", nombre: "beto", fecha });

    expect(comandos.at(-1)).toEqual({ tipo: "cobrar garantía", participante: 2, fecha });
  });

  it("el pago guarda el número de participante, según el orden de ingreso, en vez del nombre", () => {
    const comandos = migrar(ingresar("ana"), ingresar("beto"), { tipo: "pagar", nombre: "ana", fecha });

    expect(comandos.at(-1)).toEqual({ tipo: "pagar", participante: 1, fecha });
  });

  it("el registro de un encuentro guarda los números de participante de los asistentes y de los ausentes en vez de sus nombres", () => {
    const comandos = migrar(ingresar("ana"), ingresar("beto"), ingresar("carla"), {
      tipo: "registrar encuentro",
      fecha,
      asistentes: ["carla", "ana"],
      ausentes: ["beto"],
    });

    expect(comandos.at(-1)).toEqual({ tipo: "registrar encuentro", fecha, asistentes: [3, 1], ausentes: [2] });
  });

  it("a quien ingresó con espacios en los extremos se lo reconoce por su nombre sin esos espacios, como lo guarda el grupo", () => {
    const comandos = migrar(ingresar("  ana "), {
      tipo: "registrar encuentro",
      fecha,
      asistentes: ["ana"],
      ausentes: [],
    });

    expect(comandos.at(-1)).toEqual({ tipo: "registrar encuentro", fecha, asistentes: [1], ausentes: [] });
  });

  it("el cobro y el pago buscan a la persona por su nombre sin los espacios de los extremos", () => {
    const comandos = migrar(
      ingresar("ana"),
      { tipo: "cobrar garantía", nombre: " ana  ", fecha },
      { tipo: "pagar", nombre: "ana ", fecha },
    );

    expect(comandos.slice(1)).toEqual([
      { tipo: "cobrar garantía", participante: 1, fecha },
      { tipo: "pagar", participante: 1, fecha },
    ]);
  });

  it("el registro de un encuentro busca a cada persona por su nombre tal como está, con sus espacios", () => {
    expect(() => {
      migrar(ingresar("ana"), { tipo: "registrar encuentro", fecha, asistentes: [" ana"], ausentes: [] });
    }).toThrow(" ana no es participante del grupo");
  });

  it("nombres que difieren en mayúsculas son participantes distintos", () => {
    const comandos = migrar(ingresar("ana"), ingresar("Ana"), { tipo: "cobrar garantía", nombre: "Ana", fecha });

    expect(comandos.at(-1)).toEqual({ tipo: "cobrar garantía", participante: 2, fecha });
  });

  it("no se puede migrar un comando sobre alguien que todavía no ingresó", () => {
    expect(() => {
      migrar({ tipo: "pagar", nombre: "ana", fecha }, ingresar("ana"));
    }).toThrow("ana no es participante del grupo");
  });

  it("los demás comandos quedan igual", () => {
    const reglas = { rigeDesde: fecha, toleranciaDeFaltas: 2, desentrada: 1000 };
    const crearGrupo = { tipo: "crear grupo", nombreDelGrupo: "Fútbol", reglas };
    const cambiarReglas = { tipo: "cambiar reglas", reglas };

    const comandos = migrar(crearGrupo, cambiarReglas);

    expect(comandos).toEqual([crearGrupo, cambiarReglas]);
  });
});
