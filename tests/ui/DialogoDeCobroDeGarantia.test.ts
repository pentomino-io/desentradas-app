import { describe, expect, it } from "vitest";
import { Cobro } from "../../src/models/Cobro.ts";
import { avisoDeCobro, registroDelCobro } from "../../src/ui/DialogoDeCobroDeGarantia.ts";
import { dia, participanteLlamado } from "../models/factories.ts";
import { conEspaciosComunes } from "./espacios.ts";

const cobroDeGarantia = (total: number, deSaldoAFavor: number) =>
  Cobro.deGarantia(participanteLlamado("ana"), total, dia(3), deSaldoAFavor);

describe("aviso del cobro de la garantía", () => {
  it.each([
    {
      caso: "sin saldo a favor se le cobra toda en efectivo",
      cobro: cobroDeGarantia(1000, 0),
      desentrada: 1000,
      aviso: "Hay que cobrarle $ 1.000 de garantía.",
    },
    {
      caso: "con saldo a favor se le cobra en parte con él, y el resto en efectivo",
      cobro: cobroDeGarantia(1000, 500),
      desentrada: 1000,
      aviso: "Hay que cobrarle $ 500 en efectivo. Los otros $ 500 de la garantía de $ 1.000 salen de su saldo a favor.",
    },
    {
      caso: "con saldo a favor que la cubre toda no se le cobra nada en efectivo",
      cobro: cobroDeGarantia(400, 400),
      desentrada: 400,
      aviso: "Su saldo a favor cubre la garantía de $ 400. No hay que cobrarle nada en efectivo.",
    },
  ])("a un inactivo $caso", ({ cobro, desentrada, aviso }) => {
    const texto = avisoDeCobro(cobro, "inactivo", desentrada);

    expect(conEspaciosComunes(texto)).toBe(aviso);
  });

  it.each([
    {
      caso: "sin saldo a favor se le cobra la diferencia en efectivo",
      cobro: cobroDeGarantia(500, 0),
      desentrada: 1500,
      aviso: "Hay que cobrarle $ 500 para completar la garantía de $ 1.500.",
    },
    {
      caso: "con saldo a favor se le cobra la diferencia en parte con él, y el resto en efectivo",
      cobro: cobroDeGarantia(500, 334),
      desentrada: 1500,
      aviso:
        "Le faltan $ 500 para completar la garantía de $ 1.500. Hay que cobrarle $ 166 en efectivo. Los otros $ 334 salen de su saldo a favor.",
    },
    {
      caso: "con saldo a favor que cubre la diferencia no se le cobra nada en efectivo",
      cobro: cobroDeGarantia(300, 300),
      desentrada: 1300,
      aviso:
        "Le faltan $ 300 para completar la garantía de $ 1.300. Su saldo a favor lo cubre, así que no hay que cobrarle nada en efectivo.",
    },
  ])("a quien tiene la garantía incompleta $caso", ({ cobro, desentrada, aviso }) => {
    const texto = avisoDeCobro(cobro, "garantía incompleta", desentrada);

    expect(conEspaciosComunes(texto)).toBe(aviso);
  });
});

describe("registro del cobro de la garantía", () => {
  it.each([
    { caso: "toda", cobro: cobroDeGarantia(1000, 0), registro: "Marcar como cobrado ($ 1.000)" },
    { caso: "una parte", cobro: cobroDeGarantia(1000, 500), registro: "Marcar como cobrado ($ 500)" },
  ])("si se cobra en efectivo $caso, se marca como cobrado lo que se cobra en efectivo", ({ cobro, registro }) => {
    const texto = registroDelCobro(cobro);

    expect(conEspaciosComunes(texto)).toBe(registro);
  });

  it("si el saldo a favor la cubre toda, se marca como cobrado desde el saldo a favor", () => {
    const cobro = cobroDeGarantia(400, 400);

    const texto = registroDelCobro(cobro);

    expect(conEspaciosComunes(texto)).toBe("Marcar como cobrado (desde saldo a favor)");
  });
});
