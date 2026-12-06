import { describe, expect, it } from "vitest";
import { DesempateAlfabetico, DesempateAleatorioReproducible } from "../../src/models/Desempate.ts";
import type { Participante } from "../../src/models/Participante.ts";
import { desentrada, participanteLlamado } from "./factories.ts";

const participantes = ["carla", "ana", "beto", "dario", "elena", "fabio"].map((nombre, indice) =>
  participanteLlamado(nombre, indice + 1),
);

const nombresDe = (ordenados: readonly Participante[]) => ordenados.map((participante) => participante.nombre());

const numerosDe = (ordenados: readonly Participante[]) => ordenados.map((participante) => participante.numero());

describe("DesempateAlfabetico", () => {
  it("ordena a los participantes alfabéticamente por nombre", () => {
    const orden = new DesempateAlfabetico().ordenar(participantes, desentrada());

    expect(nombresDe(orden)).toEqual(["ana", "beto", "carla", "dario", "elena", "fabio"]);
  });
});

describe("DesempateAleatorioReproducible", () => {
  const desempate = new DesempateAleatorioReproducible();

  it("produce una permutación de los participantes", () => {
    const orden = desempate.ordenar(participantes, desentrada());

    expect(orden).toHaveLength(participantes.length);
    expect(new Set(orden)).toEqual(new Set(participantes));
  });

  it("no altera la lista de participantes recibida", () => {
    const originales = [...participantes];

    desempate.ordenar(participantes, desentrada());

    expect(participantes).toEqual(originales);
  });

  it("da el mismo orden para dos desentradas con los mismos datos", () => {
    const ana = participanteLlamado("ana");

    const primero = desempate.ordenar(participantes, desentrada({ persona: ana, monto: 1000, numero: 3 }));
    const segundo = desempate.ordenar(participantes, desentrada({ persona: ana, monto: 1000, numero: 3 }));

    expect(segundo).toEqual(primero);
  });

  it("da distinto orden para desentradas con distinta persona, encuentro o monto", () => {
    const porMil = desempate.ordenar(participantes, desentrada({ monto: 1000 }));
    const porQuinientos = desempate.ordenar(participantes, desentrada({ monto: 500 }));
    const otroEncuentro = desempate.ordenar(participantes, desentrada({ numero: 4 }));
    const otraPersona = desempate.ordenar(participantes, desentrada({ persona: participanteLlamado("beto", 2) }));

    expect(nombresDe(porQuinientos)).not.toEqual(nombresDe(porMil));
    expect(nombresDe(otroEncuentro)).not.toEqual(nombresDe(porMil));
    expect(nombresDe(otraPersona)).not.toEqual(nombresDe(porMil));
  });

  it("ordena según los números de los participantes, no según sus nombres", () => {
    const renombrados = participantes.map((participante) =>
      participanteLlamado(`otro ${participante.nombre()}`, participante.numero()),
    );

    const orden = desempate.ordenar(participantes, desentrada({ persona: participanteLlamado("ana", 7) }));
    const ordenDeLosRenombrados = desempate.ordenar(
      renombrados,
      desentrada({ persona: participanteLlamado("otra ana", 7) }),
    );

    expect(numerosDe(ordenDeLosRenombrados)).toEqual(numerosDe(orden));
  });
});
