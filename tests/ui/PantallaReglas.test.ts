import { describe, expect, it } from "vitest";
import { CambioDeGarantia } from "../../src/models/CambioDeGarantia.ts";
import { descripcionDelCambio, efectosEnLaPlata } from "../../src/ui/PantallaReglas.ts";
import { dia, ingresarCobrandoLaGarantia, nuevoGrupo, participanteLlamado, reglas } from "../models/factories.ts";
import { conEspaciosComunes } from "./espacios.ts";

const cambiosDeGarantia = (cantidad: number, monto: number, saldoAFavor: number) =>
  Array.from(
    { length: cantidad },
    (_, numero) => new CambioDeGarantia(participanteLlamado(`participante ${numero}`), monto, saldoAFavor),
  );

const quienesTienenQuePagar = (cantidad: number) => cambiosDeGarantia(cantidad, -500, 0);

const quienesLoCubrenConSuSaldoAFavor = (cantidad: number) => cambiosDeGarantia(cantidad, -500, 500);

const quienesQuedanConSaldoAFavor = (cantidad: number) => cambiosDeGarantia(cantidad, 500, 0);

describe("descripción del cambio de reglas", () => {
  it("cambiar las reglas por otras iguales dice que quedan iguales", () => {
    const grupo = nuevoGrupo();

    const descripcion = descripcionDelCambio(grupo, reglas({ rigeDesde: dia(3) }));

    expect(descripcion.map(conEspaciosComunes)).toEqual(["Las reglas quedan iguales."]);
  });

  it.each([
    {
      caso: "la tolerancia de faltas",
      nuevas: reglas({ rigeDesde: dia(3), toleranciaDeFaltas: 3 }),
      cambio: "La tolerancia de faltas pasa de 2 a 3.",
    },
    {
      caso: "la desentrada",
      nuevas: reglas({ rigeDesde: dia(3), desentrada: 1500 }),
      cambio: "La desentrada pasa de $ 1.000 a $ 1.500.",
    },
    {
      caso: "la tolerancia de faltas y la desentrada",
      nuevas: reglas({ rigeDesde: dia(3), toleranciaDeFaltas: 3, desentrada: 1500 }),
      cambio: "La tolerancia de faltas pasa de 2 a 3. La desentrada pasa de $ 1.000 a $ 1.500.",
    },
  ])("cambiar $caso sin efectos en la plata de nadie solo describe el cambio de las reglas", ({ nuevas, cambio }) => {
    const grupo = nuevoGrupo();

    const descripcion = descripcionDelCambio(grupo, nuevas);

    expect(descripcion.map(conEspaciosComunes)).toEqual([cambio]);
  });

  it("cambiar las reglas con efectos en la plata los dice en un párrafo aparte del cambio de las reglas", () => {
    const grupo = nuevoGrupo();
    ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
    grupo.cambiarReglas(reglas({ rigeDesde: dia(2), desentrada: 1500 }));
    ingresarCobrandoLaGarantia(grupo, "beto", dia(3));

    const descripcion = descripcionDelCambio(grupo, reglas({ rigeDesde: dia(4), desentrada: 1200 }));

    expect(descripcion.map(conEspaciosComunes)).toEqual([
      "La desentrada pasa de $ 1.500 a $ 1.200.",
      "1 participante tiene que pagar en efectivo para completar su garantía. 1 participante queda con saldo a favor.",
    ]);
  });
});

describe("efectos en la plata de cambiar las reglas", () => {
  it.each([
    { cantidad: 1, oracion: "1 participante tiene que pagar en efectivo para completar su garantía." },
    { cantidad: 3, oracion: "3 participantes tienen que pagar en efectivo para completar su garantía." },
  ])(
    "dice cuántos participantes tienen que pagar en efectivo para completar su garantía ($cantidad)",
    ({ cantidad, oracion }) => {
      const efectos = quienesTienenQuePagar(cantidad);

      const oraciones = efectosEnLaPlata(efectos);

      expect(oraciones.map(conEspaciosComunes)).toEqual([oracion]);
    },
  );

  it.each([
    { cantidad: 1, oracion: "1 participante puede completar su garantía con su saldo a favor." },
    { cantidad: 3, oracion: "3 participantes pueden completar su garantía con su saldo a favor." },
  ])(
    "dice cuántos participantes pueden completar su garantía con su saldo a favor ($cantidad)",
    ({ cantidad, oracion }) => {
      const efectos = quienesLoCubrenConSuSaldoAFavor(cantidad);

      const oraciones = efectosEnLaPlata(efectos);

      expect(oraciones.map(conEspaciosComunes)).toEqual([oracion]);
    },
  );

  it.each([
    { cantidad: 1, oracion: "1 participante queda con saldo a favor." },
    { cantidad: 2, oracion: "2 participantes quedan con saldo a favor." },
  ])("dice cuántos participantes quedan con saldo a favor ($cantidad)", ({ cantidad, oracion }) => {
    const efectos = quienesQuedanConSaldoAFavor(cantidad);

    const oraciones = efectosEnLaPlata(efectos);

    expect(oraciones.map(conEspaciosComunes)).toEqual([oracion]);
  });

  it("dice aparte, y en este orden, cuántos tienen que pagar en efectivo, cuántos pueden completarla con su saldo a favor y cuántos quedan con saldo a favor", () => {
    const efectos = [
      ...quienesQuedanConSaldoAFavor(1),
      ...quienesLoCubrenConSuSaldoAFavor(2),
      ...quienesTienenQuePagar(3),
    ];

    const oraciones = efectosEnLaPlata(efectos);

    expect(oraciones.map(conEspaciosComunes)).toEqual([
      "3 participantes tienen que pagar en efectivo para completar su garantía.",
      "2 participantes pueden completarla con su saldo a favor.",
      "1 participante queda con saldo a favor.",
    ]);
  });
});
