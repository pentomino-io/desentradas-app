import { lista, objeto, type Objeto, texto, textos } from "./Campos.ts";

// Como en la versión 3, el ingreso, el cobro y el pago recortan los nombres, y el registro de un encuentro no.
const migrarComandos = (comandos: unknown[]): Objeto[] => {
  const numeros = new Map<string, number>();
  const numeroDe = (nombre: string): number => {
    const numero = numeros.get(nombre);
    if (numero === undefined) throw new Error(`${nombre} no es participante del grupo`);

    return numero;
  };

  return comandos.map((json) => {
    const comando = objeto(json, "El comando");
    switch (comando.tipo) {
      case "ingresar":
        numeros.set(texto(comando, "nombre").trim(), numeros.size + 1);
        return comando;
      case "cobrar garantía":
      case "pagar":
        return { tipo: comando.tipo, participante: numeroDe(texto(comando, "nombre").trim()), fecha: comando.fecha };
      case "registrar encuentro":
        return {
          ...comando,
          asistentes: textos(comando, "asistentes").map(numeroDe),
          ausentes: textos(comando, "ausentes").map(numeroDe),
        };
      default:
        return comando;
    }
  });
};

export const migrarDesdeLaVersion3 = (bitacora: Objeto): { version: 4; comandos: Objeto[] } => ({
  version: 4,
  comandos: migrarComandos(lista(bitacora, "comandos")),
});
