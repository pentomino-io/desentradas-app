import { VersionAnterior, VersionPosterior } from "../app/Bitacora.ts";

export const explicacionDeLaImportacionFallida = (error: unknown): string => {
  if (error instanceof VersionAnterior) {
    return "Esta copia de seguridad es de una versión anterior de la app, y no se puede importar.";
  }
  if (error instanceof VersionPosterior) {
    return "Esta copia de seguridad es de una versión más nueva de la app. Recargá la página para actualizarla e intentá de nuevo.";
  }

  return "El archivo no es una copia de seguridad de Desentradas, o está dañado.";
};

export const explicacionDeLaCargaFallida = (error: Error): string =>
  (error instanceof VersionAnterior
    ? "Los datos guardados son de una versión anterior de la app, y no se pueden usar."
    : "Los datos guardados no se pudieron leer.") + " Ponete en contacto con los desarrolladores.";
