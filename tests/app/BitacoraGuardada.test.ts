import { describe, expect, it } from "vitest";
import { AlmacenamientoEnMemoria } from "../../src/app/AlmacenamientoEnMemoria.ts";
import { Aplicacion } from "../../src/app/Aplicacion.ts";
import { DesempateAleatorioReproducible } from "../../src/models/Desempate.ts";

const bitacoraV3 = `{
  "version": 3,
  "comandos": [
    {
      "tipo": "crear grupo",
      "nombreDelGrupo": "Fútbol de los jueves",
      "reglas": { "rigeDesde": "2026-09-03T22:00:00.000Z", "toleranciaDeFaltas": 2, "desentrada": 1000 }
    },
    { "tipo": "ingresar", "nombre": "ana", "fecha": "2026-09-03T22:10:00.000Z" },
    { "tipo": "cobrar garantía", "nombre": "ana", "fecha": "2026-09-03T22:10:00.000Z" },
    { "tipo": "ingresar", "nombre": "Ana", "fecha": "2026-09-03T22:11:00.000Z" },
    { "tipo": "cobrar garantía", "nombre": "Ana", "fecha": "2026-09-03T22:11:00.000Z" },
    { "tipo": "ingresar", "nombre": "beto", "fecha": "2026-09-03T22:12:00.000Z" },
    { "tipo": "cobrar garantía", "nombre": "beto", "fecha": "2026-09-03T22:12:00.000Z" },
    { "tipo": "ingresar", "nombre": "carla", "fecha": "2026-09-03T22:13:00.000Z" },
    { "tipo": "cobrar garantía", "nombre": "carla", "fecha": "2026-09-03T22:13:00.000Z" },
    {
      "tipo": "registrar encuentro",
      "fecha": "2026-09-10T23:30:00.000Z",
      "asistentes": ["ana", "beto", "carla"],
      "ausentes": ["Ana"]
    },
    {
      "tipo": "registrar encuentro",
      "fecha": "2026-09-17T23:30:00.000Z",
      "asistentes": ["carla", "ana"],
      "ausentes": ["Ana", "beto"]
    },
    { "tipo": "cobrar garantía", "nombre": "beto", "fecha": "2026-09-24T22:05:00.000Z" },
    { "tipo": "pagar", "nombre": "carla", "fecha": "2026-09-24T22:06:00.000Z" },
    { "tipo": "ingresar", "nombre": "dario", "fecha": "2026-09-24T22:07:00.000Z" },
    {
      "tipo": "cambiar reglas",
      "reglas": { "rigeDesde": "2026-09-30T15:00:00.000Z", "toleranciaDeFaltas": 2, "desentrada": 1500 }
    },
    { "tipo": "cobrar garantía", "nombre": "ana", "fecha": "2026-10-01T22:05:00.000Z" }
  ]
}`;

describe("Bitácora guardada", () => {
  it("una bitácora guardada en la versión 3 con desentradas repartidas, garantías cubiertas con saldo a favor, pagos y un aumento de la desentrada se carga con los saldos y movimientos que resultan de volver a ejecutar sus comandos", () => {
    const almacenamiento = new AlmacenamientoEnMemoria();
    almacenamiento.guardar(bitacoraV3);

    const aplicacion = new Aplicacion(
      almacenamiento,
      new DesempateAleatorioReproducible(),
      new AlmacenamientoEnMemoria(),
    );

    expect(aplicacion.errorDeCarga()).toBeUndefined();
    const grupo = aplicacion.grupo();
    expect(grupo.participantes().map((participante) => participante.nombre())).toEqual([
      "ana",
      "Ana",
      "beto",
      "carla",
      "dario",
    ]);
    expect(grupo.saldos().map((saldo) => [saldo.nombre(), saldo.porCobrar(), saldo.aFavor()])).toEqual([
      ["ana", 0, 333],
      ["beto", 500, 0],
      ["carla", 500, 0],
    ]);
    expect(
      grupo
        .caja()
        .movimientos()
        .map((movimiento) => [movimiento.fecha().toISOString(), movimiento.describir(), movimiento.efectoEnCaja()]),
    ).toEqual([
      ["2026-09-03T22:10:00.000Z", "el cobro de la garantía a ana", 1000],
      ["2026-09-03T22:11:00.000Z", "el cobro de la garantía a Ana", 1000],
      ["2026-09-03T22:12:00.000Z", "el cobro de la garantía a beto", 1000],
      ["2026-09-03T22:13:00.000Z", "el cobro de la garantía a carla", 1000],
      ["2026-09-24T22:05:00.000Z", "el cobro de la garantía a beto", 666],
      ["2026-09-24T22:06:00.000Z", "el pago a carla", -833],
    ]);
    expect(grupo.caja().totalEnCaja()).toBe(3833);
  });
});
