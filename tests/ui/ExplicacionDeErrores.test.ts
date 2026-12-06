import { describe, expect, it } from "vitest";
import { VersionAnterior, VersionPosterior } from "../../src/app/Bitacora.ts";
import { explicacionDeLaCargaFallida, explicacionDeLaImportacionFallida } from "../../src/ui/ExplicacionDeErrores.ts";

describe("explicación de la importación fallida", () => {
  it.each([
    {
      caso: "de una versión anterior de la app dice que no se puede importar",
      error: new VersionAnterior(1),
      explicacion: "Esta copia de seguridad es de una versión anterior de la app, y no se puede importar.",
    },
    {
      caso: "de una versión más nueva de la app pide recargar la página para actualizarla",
      error: new VersionPosterior(5),
      explicacion:
        "Esta copia de seguridad es de una versión más nueva de la app. Recargá la página para actualizarla e intentá de nuevo.",
    },
  ])("una copia de seguridad $caso", ({ error, explicacion }) => {
    const texto = explicacionDeLaImportacionFallida(error);

    expect(texto).toBe(explicacion);
  });

  it("cualquier otro error dice que el archivo no es una copia de seguridad o está dañado", () => {
    const error = new Error("Formato inválido: el texto no es JSON");

    const texto = explicacionDeLaImportacionFallida(error);

    expect(texto).toBe("El archivo no es una copia de seguridad de Desentradas, o está dañado.");
  });
});

describe("explicación de la carga fallida", () => {
  it.each([
    {
      caso: "son de una versión anterior de la app, dice que no se pueden usar",
      error: new VersionAnterior(1),
      explicacion:
        "Los datos guardados son de una versión anterior de la app, y no se pueden usar. Ponete en contacto con los desarrolladores.",
    },
    {
      caso: "no se pueden leer, lo dice",
      error: new Error("Formato inválido: el texto no es JSON"),
      explicacion: "Los datos guardados no se pudieron leer. Ponete en contacto con los desarrolladores.",
    },
  ])("si los datos guardados $caso, y pide ponerse en contacto con los desarrolladores", ({ error, explicacion }) => {
    const texto = explicacionDeLaCargaFallida(error);

    expect(texto).toBe(explicacion);
  });
});
