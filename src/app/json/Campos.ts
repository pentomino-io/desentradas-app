export type Objeto = Record<string, unknown>;

export const formatoInvalido = (detalle: string): Error => new Error(`Formato inválido: ${detalle}`);

export const json = (texto: string): unknown => {
  try {
    return JSON.parse(texto);
  } catch {
    throw formatoInvalido("el texto no es JSON");
  }
};

export const objeto = (json: unknown, descripcion: string): Objeto => {
  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    throw formatoInvalido(`${descripcion} debe ser un objeto`);
  }

  return json as Objeto;
};

export const texto = (objeto: Objeto, campo: string): string => {
  const valor = objeto[campo];
  if (typeof valor !== "string") throw formatoInvalido(`"${campo}" debe ser un texto`);

  return valor;
};

export const numero = (objeto: Objeto, campo: string): number => {
  const valor = objeto[campo];
  if (typeof valor !== "number" || !Number.isFinite(valor)) throw formatoInvalido(`"${campo}" debe ser un número`);

  return valor;
};

export const fecha = (objeto: Objeto, campo: string): Date => {
  const valor = new Date(texto(objeto, campo));
  if (Number.isNaN(valor.getTime())) throw formatoInvalido(`"${campo}" debe ser una fecha en formato ISO`);

  return valor;
};

export const lista = (objeto: Objeto, campo: string): unknown[] => {
  const valor = objeto[campo];
  if (!Array.isArray(valor)) throw formatoInvalido(`"${campo}" debe ser una lista`);

  return valor;
};

export const textos = (objeto: Objeto, campo: string): string[] => {
  const valor = lista(objeto, campo);
  if (!valor.every((elemento) => typeof elemento === "string")) {
    throw formatoInvalido(`"${campo}" debe ser una lista de textos`);
  }

  return valor;
};

export const numeros = (objeto: Objeto, campo: string): number[] => {
  const valor = lista(objeto, campo);
  if (!valor.every((elemento): elemento is number => typeof elemento === "number" && Number.isFinite(elemento))) {
    throw formatoInvalido(`"${campo}" debe ser una lista de números`);
  }

  return valor;
};

export const segunTipo = <T>(
  objeto: Objeto,
  lectores: Record<string, (campos: Objeto) => T>,
  mensajeSiNoHayLector: string,
): T => {
  const tipo = texto(objeto, "tipo");
  const lector = Object.hasOwn(lectores, tipo) ? lectores[tipo] : undefined;
  if (lector === undefined) throw formatoInvalido(`${mensajeSiNoHayLector} "${tipo}"`);

  return lector(objeto);
};
