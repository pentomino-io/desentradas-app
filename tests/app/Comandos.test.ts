import { describe, expect, it } from "vitest";
import { CrearGrupo } from "../../src/app/comandos/CrearGrupo.ts";
import { Ingresar } from "../../src/app/comandos/Ingresar.ts";
import { CobrarGarantia } from "../../src/app/comandos/CobrarGarantia.ts";
import { RegistrarEncuentro } from "../../src/app/comandos/RegistrarEncuentro.ts";
import { Pagar } from "../../src/app/comandos/Pagar.ts";
import { CambiarReglas } from "../../src/app/comandos/CambiarReglas.ts";
import { comandoDesdeJson } from "../../src/app/json/ComandoJson.ts";
import { reglasAJson } from "../../src/app/json/ReglasJson.ts";
import {
  desempate,
  dia,
  ingresarCobrandoLaGarantia,
  nuevoEncuentro,
  nuevoGrupo,
  participanteEn,
  reglas,
  saldoAFavorDe,
} from "../models/factories.ts";

const grupoConAnaInactiva = () => {
  const grupo = nuevoGrupo();
  const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
  const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
  grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [beto], ausentes: [ana] }));
  return grupo;
};

const grupoCon = (...nombres: string[]) => {
  const grupo = nuevoGrupo();
  nombres.forEach((nombre) => grupo.ingresar(nombre, dia(1)));
  return grupo;
};

describe("CrearGrupo", () => {
  it("crea el grupo con su nombre y sus reglas iniciales", () => {
    const reglasIniciales = reglas();
    const comando = new CrearGrupo("Fútbol de los jueves", reglasIniciales);

    const grupo = comando.ejecutar(undefined, desempate);

    expect(grupo.nombre()).toBe("Fútbol de los jueves");
    expect(grupo.reglas()).toBe(reglasIniciales);
    expect(grupo.participantes()).toEqual([]);
  });

  it("se convierte a JSON con el nombre del grupo y las reglas, y vuelve igual", () => {
    const comando = new CrearGrupo("Fútbol de los jueves", reglas());

    const json = comando.aJson();

    expect(json).toEqual({
      tipo: "crear grupo",
      nombreDelGrupo: "Fútbol de los jueves",
      reglas: reglasAJson(reglas()),
    });
    expect(comandoDesdeJson(json).aJson()).toEqual(json);
  });

  it("recuerda el nombre del grupo sin los espacios de los extremos, tanto al describirse como en JSON", () => {
    const comando = new CrearGrupo(" Fútbol de los jueves  ", reglas());

    const descripcion = comando.describir();
    const json = comando.aJson();

    expect(descripcion).toBe('Se creó el grupo "Fútbol de los jueves"');
    expect(json).toEqual({
      tipo: "crear grupo",
      nombreDelGrupo: "Fútbol de los jueves",
      reglas: reglasAJson(reglas()),
    });
  });

  it("conoce el nombre del grupo y las reglas iniciales, para poder volver a pedirlos si se deshace", () => {
    const reglasIniciales = reglas();
    const comando = new CrearGrupo("Fútbol de los jueves", reglasIniciales);

    expect(comando.nombreDelGrupo()).toBe("Fútbol de los jueves");
    expect(comando.reglas()).toBe(reglasIniciales);
  });

  it("no tiene asistencia, porque no es el registro de un encuentro", () => {
    const comando = new CrearGrupo("Fútbol de los jueves", reglas());

    const asistencia = comando.asistencia();

    expect(asistencia).toBeUndefined();
  });

  it("no es el registro de un encuentro", () => {
    const comando = new CrearGrupo("Fútbol de los jueves", reglas());

    const esUnEncuentro = comando.esElRegistroDeUnEncuentro();

    expect(esUnEncuentro).toBe(false);
  });

  it("no se puede crear un grupo con el nombre vacío", () => {
    const comando = new CrearGrupo("   ", reglas());

    expect(() => {
      comando.ejecutar(undefined, desempate);
    }).toThrow("El nombre del grupo no puede estar vacío");
  });

  it("no se puede crear el grupo si ya fue creado", () => {
    const grupo = nuevoGrupo();
    const comando = new CrearGrupo("Fútbol de los jueves", reglas());

    expect(() => {
      comando.ejecutar(grupo, desempate);
    }).toThrow("El grupo ya fue creado");
  });
});

describe("ComandoSobreElGrupo", () => {
  it("ejecutarlo sobre el grupo creado lo modifica sin reemplazarlo", () => {
    const grupo = nuevoGrupo();
    const comando = new Ingresar("ana", dia(1));

    const resultado = comando.ejecutar(grupo, desempate);

    expect(resultado).toBe(grupo);
    expect(grupo.participantes()).toHaveLength(1);
  });

  it("sólo el registro de un encuentro recuerda una asistencia", () => {
    const grupo = grupoCon("ana");
    const comando = new Ingresar("ana", dia(1));

    const asistencia = comando.asistencia(grupo);

    expect(asistencia).toBeUndefined();
  });

  it("los demás comandos sobre el grupo no son el registro de un encuentro", () => {
    const comando = new Ingresar("ana", dia(1));

    const esUnEncuentro = comando.esElRegistroDeUnEncuentro();

    expect(esUnEncuentro).toBe(false);
  });

  it("no se puede ejecutar antes de crear el grupo", () => {
    const comando = new Ingresar("ana", dia(1));

    expect(() => {
      comando.ejecutar(undefined, desempate);
    }).toThrow("El grupo no está creado");
  });
});

describe("Ingresar", () => {
  it("deja a la persona en el grupo desde la fecha indicada, sin cobrarle la garantía", () => {
    const grupo = nuevoGrupo();
    const comando = new Ingresar("ana", dia(1));

    comando.ejecutar(grupo, desempate);

    const ana = participanteEn(grupo, "ana");
    expect(ana.fechaDeIngreso()).toEqual(dia(1));
    expect(ana.estado()).toBe("inactivo");
    expect(grupo.caja().movimientos()).toEqual([]);
  });

  it("se convierte a JSON con el nombre y la fecha en formato ISO, y vuelve igual", () => {
    const comando = new Ingresar("ana", dia(1));

    const json = comando.aJson();

    expect(json).toEqual({ tipo: "ingresar", nombre: "ana", fecha: dia(1).toISOString() });
    expect(comandoDesdeJson(json).aJson()).toEqual(json);
  });

  it("recuerda el nombre sin los espacios de los extremos, tanto al describirse como en JSON", () => {
    const grupo = nuevoGrupo();
    const comando = new Ingresar("  ana ", dia(1));
    comando.ejecutar(grupo, desempate);

    const descripcion = comando.describir(grupo);
    const json = comando.aJson();

    expect(descripcion).toBe("Ingresó ana");
    expect(json).toEqual({ tipo: "ingresar", nombre: "ana", fecha: dia(1).toISOString() });
  });
});

describe("CobrarGarantia", () => {
  it("le cobra la garantía a la persona en la fecha indicada", () => {
    const grupo = grupoConAnaInactiva();
    const comando = new CobrarGarantia(1, dia(3));

    comando.ejecutar(grupo, desempate);

    expect(participanteEn(grupo, "ana").estado()).toBe("participando");
    expect(participanteEn(grupo, "ana").fechaDelUltimoCambio()).toEqual(dia(3));
  });

  it("se convierte a JSON con el número de participante y la fecha en formato ISO, y vuelve igual", () => {
    const comando = new CobrarGarantia(1, dia(3));

    const json = comando.aJson();

    expect(json).toEqual({ tipo: "cobrar garantía", participante: 1, fecha: dia(3).toISOString() });
    expect(comandoDesdeJson(json).aJson()).toEqual(json);
  });

  it("no se le puede cobrar la garantía a quien no es participante del grupo", () => {
    const grupo = nuevoGrupo();
    const comando = new CobrarGarantia(1, dia(3));

    expect(() => {
      comando.ejecutar(grupo, desempate);
    }).toThrow("No hay un participante número 1");
  });
});

describe("RegistrarEncuentro", () => {
  it("registra el encuentro en el grupo con su fecha, sus asistentes y sus ausentes", () => {
    const grupo = nuevoGrupo();
    const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
    const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
    const comando = new RegistrarEncuentro(dia(2), [2], [1]);

    comando.ejecutar(grupo, desempate);

    const [encuentro] = grupo.encuentros();
    expect(encuentro.fecha()).toEqual(dia(2));
    expect([...encuentro.asistentes()]).toEqual([beto]);
    expect([...encuentro.ausentes()]).toEqual([ana]);
    expect(ana.estado()).toBe("inactivo");
  });

  it("recuerda la asistencia: quiénes del grupo vinieron y qué posibles asistentes no", () => {
    const grupo = nuevoGrupo();
    const ana = grupo.ingresar("ana", dia(1));
    const beto = grupo.ingresar("beto", dia(1));
    const carla = grupo.ingresar("carla", dia(1));
    const comando = new RegistrarEncuentro(dia(2), [2], [1, 3]);

    const asistencia = comando.asistencia(grupo);

    expect(asistencia.presentes).toEqual([beto]);
    expect(asistencia.ausentes).toEqual([ana, carla]);
    expect(asistencia.presentes[0]).toBe(beto);
  });

  it("es el registro de un encuentro", () => {
    const comando = new RegistrarEncuentro(dia(2), [2], [1]);

    const esUnEncuentro = comando.esElRegistroDeUnEncuentro();

    expect(esUnEncuentro).toBe(true);
  });

  it("los asistentes deben ser participantes del grupo", () => {
    const grupo = nuevoGrupo();
    ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
    const comando = new RegistrarEncuentro(dia(2), [1, 2], []);

    expect(() => {
      comando.ejecutar(grupo, desempate);
    }).toThrow("No hay un participante número 2");
  });

  it("los ausentes deben ser participantes del grupo", () => {
    const grupo = nuevoGrupo();
    ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
    const comando = new RegistrarEncuentro(dia(2), [1], [2]);

    expect(() => {
      comando.ejecutar(grupo, desempate);
    }).toThrow("No hay un participante número 2");
  });

  it("se convierte a JSON con la fecha en formato ISO y los números de participante de los asistentes y de los ausentes, y vuelve igual", () => {
    const comando = new RegistrarEncuentro(dia(2), [2, 3], [1]);

    const json = comando.aJson();

    expect(json).toEqual({
      tipo: "registrar encuentro",
      fecha: dia(2).toISOString(),
      asistentes: [2, 3],
      ausentes: [1],
    });
    expect(comandoDesdeJson(json).aJson()).toEqual(json);
  });
});

describe("Pagar", () => {
  it("le paga a la persona su saldo a favor en la fecha indicada", () => {
    const grupo = grupoConAnaInactiva();
    const comando = new Pagar(2, dia(4));

    comando.ejecutar(grupo, desempate);

    expect(saldoAFavorDe(grupo, "beto")).toBe(0);
    const [pago] = grupo.caja().pagos();
    expect(pago.fecha()).toEqual(dia(4));
  });

  it("se convierte a JSON con el número de participante y la fecha en formato ISO, y vuelve igual", () => {
    const comando = new Pagar(2, dia(4));

    const json = comando.aJson();

    expect(json).toEqual({ tipo: "pagar", participante: 2, fecha: dia(4).toISOString() });
    expect(comandoDesdeJson(json).aJson()).toEqual(json);
  });

  it("no se le puede pagar a quien no es participante del grupo", () => {
    const grupo = grupoConAnaInactiva();
    const comando = new Pagar(3, dia(4));

    expect(() => {
      comando.ejecutar(grupo, desempate);
    }).toThrow("No hay un participante número 3");
  });
});

describe("CambiarReglas", () => {
  it("deja vigentes las nuevas reglas", () => {
    const grupo = nuevoGrupo();
    const nuevasReglas = reglas({ rigeDesde: dia(4) });
    const comando = new CambiarReglas(nuevasReglas);

    comando.ejecutar(grupo, desempate);

    expect(grupo.reglas()).toBe(nuevasReglas);
  });

  it("se convierte a JSON con las reglas y vuelve igual", () => {
    const nuevasReglas = reglas({ rigeDesde: dia(4) });
    const comando = new CambiarReglas(nuevasReglas);

    const json = comando.aJson();

    expect(json).toEqual({ tipo: "cambiar reglas", reglas: reglasAJson(nuevasReglas) });
    expect(comandoDesdeJson(json).aJson()).toEqual(json);
  });
});

describe("Comandos en JSON", () => {
  it("no se puede leer un comando de tipo desconocido", () => {
    expect(() => {
      comandoDesdeJson({ tipo: "expulsar", nombre: "ana" });
    }).toThrow('Formato inválido: comando desconocido "expulsar"');
  });

  it("no se puede leer un comando cuyo tipo es una propiedad heredada, como «constructor»", () => {
    expect(() => {
      comandoDesdeJson({ tipo: "constructor" });
    }).toThrow('Formato inválido: comando desconocido "constructor"');
  });

  it("no se puede leer un encuentro cuyos asistentes no son números de participante", () => {
    expect(() => {
      comandoDesdeJson({ tipo: "registrar encuentro", fecha: dia(2).toISOString(), asistentes: ["ana"], ausentes: [] });
    }).toThrow('Formato inválido: "asistentes" debe ser una lista de números');
  });
});

describe("Descripción de los comandos", () => {
  it("crear grupo lleva la fecha desde la que rigen las reglas y se describe como que se creó el grupo con su nombre", () => {
    const comando = new CrearGrupo("Fútbol de los jueves", reglas({ rigeDesde: dia(1) }));

    expect(comando.fecha()).toEqual(dia(1));
    expect(comando.describir()).toBe('Se creó el grupo "Fútbol de los jueves"');
  });

  it("ingresar lleva la fecha de ingreso y se describe como que ingresó la persona", () => {
    const grupo = nuevoGrupo();
    const comando = new Ingresar("ana", dia(1));
    comando.ejecutar(grupo, desempate);

    expect(comando.fecha()).toEqual(dia(1));
    expect(comando.describir(grupo)).toBe("Ingresó ana");
  });

  it("no se puede describir un ingreso que todavía no se ejecutó", () => {
    const grupo = grupoCon("ana");
    const comando = new Ingresar("ana", dia(1));

    expect(() => {
      comando.describir(grupo);
    }).toThrow("No se puede describir el ingreso de ana antes de ejecutarlo");
  });

  it("cobrar garantía lleva la fecha del cobro y se describe como que se le cobró la garantía a la persona", () => {
    const grupo = grupoCon("ana");
    const comando = new CobrarGarantia(1, dia(3));

    expect(comando.fecha()).toEqual(dia(3));
    expect(comando.describir(grupo)).toBe("Se cobró la garantía a ana");
  });

  it("registrar encuentro lleva la fecha del encuentro y se describe como un encuentro con cuántos vinieron de los posibles asistentes", () => {
    const comando = new RegistrarEncuentro(dia(2), [2, 3, 4], [1]);

    expect(comando.fecha()).toEqual(dia(2));
    expect(comando.describir()).toBe("Encuentro con 3/4 presentes");
  });

  it("pagar lleva la fecha del pago y se describe como que se le pagó su saldo a favor a la persona", () => {
    const grupo = grupoCon("beto");
    const comando = new Pagar(1, dia(4));

    expect(comando.fecha()).toEqual(dia(4));
    expect(comando.describir(grupo)).toBe("Se le pagó su saldo a favor a beto");
  });

  it("no se puede describir un comando sobre alguien que no es participante del grupo", () => {
    const grupo = grupoCon("beto");
    const comando = new Pagar(2, dia(4));

    expect(() => {
      comando.describir(grupo);
    }).toThrow("No hay un participante número 2");
  });

  it("cambiar reglas lleva la fecha desde la que rigen las nuevas reglas y se describe como que se cambiaron las reglas, sin más datos", () => {
    const comando = new CambiarReglas(reglas({ rigeDesde: dia(4) }));

    expect(comando.fecha()).toEqual(dia(4));
    expect(comando.describir()).toBe("Se cambiaron las reglas");
  });
});
