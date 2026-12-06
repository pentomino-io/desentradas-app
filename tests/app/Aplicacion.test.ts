import { describe, expect, it } from "vitest";
import { AlmacenamientoEnMemoria } from "../../src/app/AlmacenamientoEnMemoria.ts";
import { VersionAnterior } from "../../src/app/Bitacora.ts";
import { CrearGrupo } from "../../src/app/comandos/CrearGrupo.ts";
import { CobrarGarantia } from "../../src/app/comandos/CobrarGarantia.ts";
import { Ingresar } from "../../src/app/comandos/Ingresar.ts";
import { RegistrarEncuentro } from "../../src/app/comandos/RegistrarEncuentro.ts";
import { reglasAJson } from "../../src/app/json/ReglasJson.ts";
import { dia, nombresDe, reglas, saldoAFavorDe } from "../models/factories.ts";
import {
  type Almacenamientos,
  aplicacionConGrupo,
  ingresarCobrandoLaGarantia,
  nuevaAplicacion,
  participanteDe,
  registrarEncuentroEntre,
} from "./factories.ts";

const aplicacionSinPoderLeerLoGuardado = () => {
  const almacenamiento = new AlmacenamientoEnMemoria();
  almacenamiento.guardar("esto no es JSON");
  return nuevaAplicacion({ bitacora: almacenamiento });
};

const aplicacionConAnaYBeto = (almacenamientos: Almacenamientos = {}) => {
  const aplicacion = aplicacionConGrupo(almacenamientos);
  ingresarCobrandoLaGarantia(aplicacion, "ana", dia(1));
  ingresarCobrandoLaGarantia(aplicacion, "beto", dia(1));
  return aplicacion;
};

const aplicacionConAnaInactiva = (almacenamientos: Almacenamientos = {}) => {
  const aplicacion = aplicacionConAnaYBeto(almacenamientos);
  registrarEncuentroEntre(aplicacion, dia(2), ["beto"], ["ana"]);
  return aplicacion;
};

const aplicacionConAnaFueraDeLaTolerancia = () => {
  const aplicacion = aplicacionConAnaInactiva();
  registrarEncuentroEntre(aplicacion, dia(3), ["beto"], ["ana"]);
  registrarEncuentroEntre(aplicacion, dia(4), ["beto"], ["ana"]);
  return aplicacion;
};

describe("Aplicacion", () => {
  describe("creación del grupo", () => {
    it("una aplicación nueva no tiene grupo", () => {
      const aplicacion = nuevaAplicacion();

      expect(aplicacion.tieneGrupo()).toBe(false);
    });

    it("crear grupo deja el grupo creado con su nombre y sus reglas iniciales", () => {
      const aplicacion = nuevaAplicacion();
      const reglasIniciales = reglas();

      aplicacion.crearGrupo("Fútbol de los jueves", reglasIniciales);

      expect(aplicacion.tieneGrupo()).toBe(true);
      expect(aplicacion.grupo().nombre()).toBe("Fútbol de los jueves");
      expect(aplicacion.grupo().reglas()).toBe(reglasIniciales);
    });
  });

  describe("persistencia", () => {
    it("cada comando ejecutado deja guardada la bitácora", () => {
      const almacenamiento = new AlmacenamientoEnMemoria();
      const aplicacion = nuevaAplicacion({ bitacora: almacenamiento });

      aplicacion.crearGrupo("Fútbol de los jueves", reglas());

      expect(almacenamiento.leer()).toBe(aplicacion.exportar());
    });

    it("al iniciar se carga la bitácora guardada", () => {
      const almacenamiento = new AlmacenamientoEnMemoria();
      nuevaAplicacion({ bitacora: almacenamiento }).crearGrupo("Fútbol de los jueves", reglas());

      const aplicacion = nuevaAplicacion({ bitacora: almacenamiento });

      expect(aplicacion.tieneGrupo()).toBe(true);
      expect(aplicacion.grupo().nombre()).toBe("Fútbol de los jueves");
      expect(aplicacion.errorDeCarga()).toBeUndefined();
    });

    it("si lo guardado no se puede leer, se empieza sin grupo y se recuerda por qué", () => {
      const almacenamiento = new AlmacenamientoEnMemoria();
      almacenamiento.guardar("esto no es JSON");

      const aplicacion = nuevaAplicacion({ bitacora: almacenamiento });

      expect(aplicacion.tieneGrupo()).toBe(false);
      expect(aplicacion.errorDeCarga()?.message).toBe("Formato inválido: el texto no es JSON");
    });

    it("si lo guardado es de una versión anterior a la 2, se empieza sin grupo y se recuerda que es de esa versión", () => {
      const almacenamiento = new AlmacenamientoEnMemoria();
      almacenamiento.guardar(JSON.stringify({ version: 1, comandos: [] }));

      const aplicacion = nuevaAplicacion({ bitacora: almacenamiento });

      expect(aplicacion.tieneGrupo()).toBe(false);
      expect(aplicacion.errorDeCarga()).toBeInstanceOf(VersionAnterior);
    });

    it("si lo guardado tiene un comando que el grupo rechaza, se empieza sin grupo y se recuerda por qué", () => {
      const almacenamiento = new AlmacenamientoEnMemoria();
      almacenamiento.guardar(
        JSON.stringify({
          version: 4,
          comandos: [{ tipo: "ingresar", nombre: "ana", fecha: dia(1).toISOString() }],
        }),
      );

      const aplicacion = nuevaAplicacion({ bitacora: almacenamiento });

      expect(aplicacion.tieneGrupo()).toBe(false);
      expect(aplicacion.errorDeCarga()?.message).toBe("El grupo no está creado");
    });

    it("un comando que el grupo rechaza no modifica lo guardado", () => {
      const almacenamiento = new AlmacenamientoEnMemoria();
      const aplicacion = aplicacionConGrupo({ bitacora: almacenamiento });
      aplicacion.ingresar("ana", dia(1));
      const guardadoAntes = almacenamiento.leer();

      expect(() => {
        aplicacion.ingresar("ana", dia(2));
      }).toThrow("ana ya está en el grupo");
      expect(almacenamiento.leer()).toBe(guardadoAntes);
    });

    it("lo guardado con dos nombres que solo cambian en mayúsculas se sigue cargando", () => {
      const almacenamiento = new AlmacenamientoEnMemoria();
      aplicacionConGrupo({ bitacora: almacenamiento }).ingresar("ana", dia(1));
      const guardado = JSON.parse(almacenamiento.leer()!);
      guardado.comandos.push(new Ingresar("Ana", dia(2)).aJson());
      almacenamiento.guardar(JSON.stringify(guardado));

      const aplicacion = nuevaAplicacion({ bitacora: almacenamiento });

      expect(nombresDe(aplicacion.grupo().participantes())).toEqual(["ana", "Ana"]);
    });
  });

  describe("comandos", () => {
    it("ingresar deja a la persona como participante del grupo", () => {
      const aplicacion = aplicacionConGrupo();

      aplicacion.ingresar("ana", dia(1));

      expect(nombresDe(aplicacion.grupo().participantes())).toEqual(["ana"]);
    });

    it("no se puede ingresar a alguien con el nombre de un participante escrito con otras mayúsculas o acentos", () => {
      const aplicacion = aplicacionConGrupo();
      aplicacion.ingresar("jose", dia(1));

      expect(() => {
        aplicacion.ingresar("José", dia(2));
      }).toThrow("jose ya está en el grupo");
    });

    it("registrar encuentro lo agrega al grupo y deja inactivos a los ausentes", () => {
      const aplicacion = aplicacionConAnaYBeto();
      const ana = participanteDe(aplicacion, "ana");

      aplicacion.registrarEncuentro(dia(2), [participanteDe(aplicacion, "beto")], [ana]);

      expect(aplicacion.grupo().encuentros()).toHaveLength(1);
      expect(ana.estado()).toBe("inactivo");
    });

    it("pagar deja sin saldo a favor a la persona", () => {
      const aplicacion = aplicacionConAnaInactiva();

      aplicacion.pagar(participanteDe(aplicacion, "beto"), dia(4));

      expect(saldoAFavorDe(aplicacion.grupo(), "beto")).toBe(0);
      expect(aplicacion.grupo().caja().pagos()).toHaveLength(1);
    });

    it("cobrar la garantía vuelve a hacer participar a quien superó la tolerancia", () => {
      const aplicacion = aplicacionConAnaFueraDeLaTolerancia();
      const ana = participanteDe(aplicacion, "ana");

      aplicacion.cobrarGarantia(ana, dia(5));

      expect(ana.estado()).toBe("participando");
    });

    it("cambiar reglas deja vigentes las nuevas reglas en el grupo", () => {
      const aplicacion = aplicacionConGrupo();
      const nuevasReglas = reglas({ rigeDesde: dia(4) });

      aplicacion.cambiarReglas(nuevasReglas);

      expect(aplicacion.grupo().reglas()).toBe(nuevasReglas);
    });
  });

  describe("historial", () => {
    it("el historial son los comandos ejecutados en orden, empezando por la creación del grupo", () => {
      const aplicacion = aplicacionConGrupo();

      aplicacion.ingresar("ana", dia(1));

      const comandos = aplicacion.comandos();
      expect(comandos).toHaveLength(2);
      expect(comandos[0]).toBeInstanceOf(CrearGrupo);
      expect(comandos[1]).toBeInstanceOf(Ingresar);
    });
  });

  describe("deshacer", () => {
    it("deshacer deja el grupo como estaba antes del último comando", () => {
      const aplicacion = aplicacionConAnaInactiva();

      aplicacion.deshacer();

      expect(aplicacion.grupo().encuentros()).toEqual([]);
      expect(aplicacion.comandos().at(-1)).toBeInstanceOf(CobrarGarantia);
    });

    it("deshacer la creación del grupo la deja disponible para volver a cargarla", () => {
      const aplicacion = nuevaAplicacion();
      const reglasIniciales = reglas();
      aplicacion.crearGrupo("Fútbol de los jueves", reglasIniciales);

      aplicacion.deshacer();

      expect(aplicacion.creacionDeshecha()?.nombreDelGrupo()).toBe("Fútbol de los jueves");
      expect(aplicacion.creacionDeshecha()?.reglas()).toBe(reglasIniciales);
    });

    it("deshacer la creación del grupo olvida que lo guardado no se pudo leer", () => {
      const aplicacion = aplicacionSinPoderLeerLoGuardado();
      aplicacion.crearGrupo("Fútbol de los jueves", reglas());

      aplicacion.deshacer();

      expect(aplicacion.errorDeCarga()).toBeUndefined();
    });

    it("una aplicación nueva no tiene una creación deshecha", () => {
      const aplicacion = nuevaAplicacion();

      expect(aplicacion.creacionDeshecha()).toBeUndefined();
    });

    it("después de crear el grupo no queda una creación deshecha", () => {
      const aplicacion = aplicacionConGrupo();
      aplicacion.deshacer();

      aplicacion.crearGrupo("Fútbol de los viernes", reglas());

      expect(aplicacion.creacionDeshecha()).toBeUndefined();
    });

    it("deshacer un comando que no es la creación del grupo ni un registro de encuentro no empieza una planilla de asistencia ni deja una creación deshecha", () => {
      const aplicacion = aplicacionConGrupo();
      aplicacion.ingresar("ana", dia(1));

      aplicacion.deshacer();

      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(false);
      expect(aplicacion.creacionDeshecha()).toBeUndefined();
    });

    it("deshacer deja guardada la bitácora", () => {
      const almacenamiento = new AlmacenamientoEnMemoria();
      const aplicacion = aplicacionConAnaInactiva({ bitacora: almacenamiento });

      aplicacion.deshacer();

      expect(almacenamiento.leer()).toBe(aplicacion.exportar());
    });
  });

  describe("planilla de asistencia", () => {
    it("empezar la planilla de asistencia la deja sin asistentes y guardada", () => {
      const almacenamientoDePlanilla = new AlmacenamientoEnMemoria();
      const aplicacion = aplicacionConGrupo({ planilla: almacenamientoDePlanilla });

      const planilla = aplicacion.empezarPlanillaDeAsistencia();

      expect(aplicacion.planillaDeAsistencia()).toBe(planilla);
      expect(planilla.asistentes()).toEqual([]);
      expect(JSON.parse(almacenamientoDePlanilla.leer()!)).toEqual({ asistentes: [] });
    });

    it("al principio no hay una planilla de asistencia empezada", () => {
      const aplicacion = aplicacionConGrupo();

      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(false);
      expect(() => {
        aplicacion.planillaDeAsistencia();
      }).toThrow("No hay una planilla de asistencia empezada");
    });

    it("no se puede empezar una planilla de asistencia ya empezada", () => {
      const aplicacion = aplicacionConAnaYBeto();
      aplicacion.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(aplicacion, "ana"));

      expect(() => {
        aplicacion.empezarPlanillaDeAsistencia();
      }).toThrow("Ya hay una planilla de asistencia empezada");
      expect(nombresDe(aplicacion.planillaDeAsistencia().asistentes())).toEqual(["ana"]);
    });

    it("descartar la planilla de asistencia deja a la aplicación sin planilla y borra lo guardado", () => {
      const almacenamientoDePlanilla = new AlmacenamientoEnMemoria();
      const aplicacion = aplicacionConAnaYBeto({ planilla: almacenamientoDePlanilla });
      aplicacion.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(aplicacion, "ana"));

      aplicacion.descartarPlanillaDeAsistencia();

      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(false);
      expect(almacenamientoDePlanilla.leer()).toBeUndefined();
    });

    it("una aplicación nueva sobre el mismo almacenamiento recupera la planilla de asistencia empezada", () => {
      const almacenamientos = { bitacora: new AlmacenamientoEnMemoria(), planilla: new AlmacenamientoEnMemoria() };
      const anterior = aplicacionConAnaYBeto(almacenamientos);
      anterior.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(anterior, "ana"));

      const aplicacion = nuevaAplicacion(almacenamientos);

      expect(nombresDe(aplicacion.planillaDeAsistencia().asistentes())).toEqual(["ana"]);
    });

    it("una aplicación nueva recupera la planilla de asistencia guardada por una versión anterior, con nombres", () => {
      const almacenamientos = { bitacora: new AlmacenamientoEnMemoria(), planilla: new AlmacenamientoEnMemoria() };
      aplicacionConAnaYBeto(almacenamientos);
      almacenamientos.planilla.guardar(JSON.stringify({ asistentes: ["beto"] }));

      const aplicacion = nuevaAplicacion(almacenamientos);

      expect(aplicacion.planillaDeAsistencia().asistentes()).toEqual([participanteDe(aplicacion, "beto")]);
    });

    it("una aplicación nueva recupera la planilla de asistencia guardada sin marcar a quienes ya no pueden asistir", () => {
      const almacenamientos = { bitacora: new AlmacenamientoEnMemoria(), planilla: new AlmacenamientoEnMemoria() };
      const anterior = aplicacionConAnaYBeto(almacenamientos);
      const otraPestana = nuevaAplicacion(almacenamientos);
      const planilla = anterior.empezarPlanillaDeAsistencia();
      planilla.marcarComoPresente(participanteDe(anterior, "ana"));
      planilla.marcarComoPresente(participanteDe(anterior, "beto"));
      otraPestana.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1500 }));
      otraPestana.cobrarGarantia(participanteDe(otraPestana, "beto"), dia(3)); // ana queda con la garantía incompleta

      const aplicacion = nuevaAplicacion(almacenamientos);

      expect(nombresDe(aplicacion.planillaDeAsistencia().asistentes())).toEqual(["beto"]);
    });

    it("sin un grupo guardado que se pueda leer, se descarta la planilla de asistencia guardada", () => {
      const almacenamientos = { bitacora: new AlmacenamientoEnMemoria(), planilla: new AlmacenamientoEnMemoria() };
      const anterior = aplicacionConAnaYBeto(almacenamientos);
      anterior.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(anterior, "ana"));
      almacenamientos.bitacora.guardar("esto no es JSON");

      const aplicacion = nuevaAplicacion(almacenamientos);

      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(false);
      expect(almacenamientos.planilla.leer()).toBeUndefined();
    });

    it("registrar el encuentro según la planilla usa la fecha dada y los marcados como asistentes, y descarta la planilla", () => {
      const aplicacion = aplicacionConAnaYBeto();
      aplicacion.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(aplicacion, "beto"));

      aplicacion.registrarEncuentroSegunPlanillaDeAsistencia(dia(3));

      const [encuentro] = aplicacion.grupo().encuentros();
      expect(encuentro.fecha()).toEqual(dia(3));
      expect(nombresDe(encuentro.asistentes())).toEqual(["beto"]);
      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(false);
    });

    it("registrar el encuentro según la planilla toma como ausentes a los posibles asistentes sin marcar", () => {
      const aplicacion = aplicacionConGrupo();
      ["ana", "beto", "carla"].forEach((nombre) => aplicacion.ingresar(nombre, dia(1)));
      const beto = participanteDe(aplicacion, "beto");
      aplicacion.cobrarGarantia(beto, dia(1));
      aplicacion.empezarPlanillaDeAsistencia().marcarComoPresente(beto);

      aplicacion.registrarEncuentroSegunPlanillaDeAsistencia(dia(3));

      const registro = aplicacion.comandos().at(-1) as RegistrarEncuentro;
      expect(nombresDe(registro.encuentro(aplicacion.grupo()).ausentes())).toEqual(["ana", "carla"]);
    });

    it("un registro de encuentro que el grupo rechaza deja la planilla como estaba", () => {
      const aplicacion = aplicacionConAnaInactiva();
      aplicacion.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(aplicacion, "beto"));

      expect(() => {
        aplicacion.registrarEncuentroSegunPlanillaDeAsistencia(dia(2));
      }).toThrow("El encuentro debe ser posterior al último registrado");
      expect(nombresDe(aplicacion.planillaDeAsistencia().asistentes())).toEqual(["beto"]);
    });

    it("cobrarle la garantía como asistente a quien superó la tolerancia lo deja participando y marcado como presente", () => {
      const aplicacion = aplicacionConAnaFueraDeLaTolerancia();
      const ana = participanteDe(aplicacion, "ana");
      aplicacion.empezarPlanillaDeAsistencia();

      aplicacion.cobrarGarantiaAAsistente(ana, dia(5));

      expect(aplicacion.comandos().at(-1)).toEqual(new CobrarGarantia(ana.numero(), dia(5)));
      expect(ana.estado()).toBe("participando");
      expect(aplicacion.planillaDeAsistencia().asiste(ana)).toBe(true);
    });

    it("los ausentes de la planilla son los posibles asistentes sin marcar, incluso un inactivo que no superó la tolerancia", () => {
      const aplicacion = aplicacionConAnaInactiva();
      aplicacion.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(aplicacion, "beto"));

      const ausentes = aplicacion.ausentesEnPlanillaDeAsistencia();

      expect(nombresDe(ausentes)).toEqual(["ana"]);
    });

    it("quien superó la tolerancia de faltas no figura entre los ausentes en la planilla", () => {
      const aplicacion = aplicacionConAnaFueraDeLaTolerancia();
      aplicacion.empezarPlanillaDeAsistencia();

      const ausentes = aplicacion.ausentesEnPlanillaDeAsistencia();

      expect(nombresDe(ausentes)).toEqual(["beto"]);
    });

    it("no se puede registrar el encuentro según la planilla sin una planilla de asistencia empezada", () => {
      const aplicacion = aplicacionConGrupo();
      aplicacion.ingresar("ana", dia(1));

      expect(() => {
        aplicacion.registrarEncuentroSegunPlanillaDeAsistencia(dia(3));
      }).toThrow("No hay una planilla de asistencia empezada");
      expect(aplicacion.grupo().encuentros()).toEqual([]);
    });

    it("deshacer el registro de un encuentro restaura su planilla", () => {
      const aplicacion = aplicacionConAnaInactiva();

      aplicacion.deshacer();

      expect(nombresDe(aplicacion.planillaDeAsistencia().asistentes())).toEqual(["beto"]);
    });

    it("deshacer el cobro de la garantía a un asistente lo desmarca, porque vuelve a no poder asistir", () => {
      const aplicacion = aplicacionConAnaInactiva();
      aplicacion.empezarPlanillaDeAsistencia();
      aplicacion.cobrarGarantiaAAsistente(participanteDe(aplicacion, "ana"), dia(3));

      aplicacion.deshacer();

      expect(aplicacion.planillaDeAsistencia().asiste(participanteDe(aplicacion, "ana"))).toBe(false);
    });

    it("deshacer no toca las marcas de quienes siguen pudiendo asistir", () => {
      const aplicacion = aplicacionConAnaInactiva();
      aplicacion.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(aplicacion, "beto"));
      aplicacion.ingresar("carla", dia(3));
      aplicacion.cobrarGarantiaAAsistente(participanteDe(aplicacion, "carla"), dia(3));

      aplicacion.deshacer();

      expect(nombresDe(aplicacion.planillaDeAsistencia().asistentes())).toEqual(["beto"]);
    });

    it("después de deshacer, los asistentes de la planilla son los participantes del grupo vigente", () => {
      const aplicacion = aplicacionConAnaYBeto();
      aplicacion.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(aplicacion, "beto"));
      aplicacion.ingresar("carla", dia(3));

      aplicacion.deshacer();

      const [asistente] = aplicacion.planillaDeAsistencia().asistentes();
      expect(asistente).toBe(participanteDe(aplicacion, "beto"));
    });

    it("subir la desentrada desmarca a quienes quedan con la garantía incompleta, porque ya no pueden asistir", () => {
      const aplicacion = aplicacionConAnaYBeto();
      aplicacion.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(aplicacion, "ana"));
      aplicacion.ingresar("carla", dia(3));
      aplicacion.cobrarGarantiaAAsistente(participanteDe(aplicacion, "carla"), dia(3));

      aplicacion.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1500 }));

      expect(aplicacion.planillaDeAsistencia().asistentes()).toEqual([]);
    });

    it("subir la desentrada desmarca también a quien tiene saldo a favor que cubre lo que le falta, porque tiene que aceptar el cobro", () => {
      const aplicacion = aplicacionConAnaInactiva(); // beto tiene $ 1.000 a favor
      aplicacion.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(aplicacion, "beto"));

      aplicacion.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1500 }));

      expect(aplicacion.planillaDeAsistencia().asistentes()).toEqual([]);
    });

    it("deshacer la creación del grupo descarta la planilla de asistencia", () => {
      const aplicacion = aplicacionConGrupo();
      aplicacion.empezarPlanillaDeAsistencia();

      aplicacion.deshacer();

      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(false);
    });

    it("importar una bitácora descarta la planilla", () => {
      const exportado = aplicacionConAnaInactiva().exportar();
      const aplicacion = aplicacionConGrupo();
      ingresarCobrandoLaGarantia(aplicacion, "carla", dia(1));
      aplicacion.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(aplicacion, "carla"));

      aplicacion.importar(exportado);

      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(false);
    });
  });

  describe("exportar e importar", () => {
    it("lo exportado es la bitácora en formato JSON", () => {
      const aplicacion = aplicacionConGrupo();
      aplicacion.ingresar("ana", dia(1));

      const texto = aplicacion.exportar();

      expect(JSON.parse(texto)).toEqual({
        version: 4,
        comandos: [
          { tipo: "crear grupo", nombreDelGrupo: "Fútbol de los jueves", reglas: reglasAJson(reglas()) },
          { tipo: "ingresar", nombre: "ana", fecha: dia(1).toISOString() },
        ],
      });
    });

    it("importar reemplaza la bitácora por la importada", () => {
      const exportado = aplicacionConAnaInactiva().exportar();
      const aplicacion = aplicacionConGrupo();
      aplicacion.ingresar("carla", dia(1));

      aplicacion.importar(exportado);

      expect(aplicacion.exportar()).toBe(exportado);
      expect(nombresDe(aplicacion.grupo().participantes())).toEqual(["ana", "beto"]);
      expect(participanteDe(aplicacion, "ana").estado()).toBe("inactivo");
    });

    it("importar deja guardada la bitácora importada", () => {
      const exportado = aplicacionConAnaInactiva().exportar();
      const almacenamiento = new AlmacenamientoEnMemoria();
      const aplicacion = aplicacionConGrupo({ bitacora: almacenamiento });
      aplicacion.ingresar("carla", dia(1));

      aplicacion.importar(exportado);

      expect(almacenamiento.leer()).toBe(exportado);
    });

    it("importar una copia de seguridad olvida que lo guardado no se pudo leer", () => {
      const exportado = nuevaAplicacion().exportar();
      const aplicacion = aplicacionSinPoderLeerLoGuardado();

      aplicacion.importar(exportado);

      expect(aplicacion.errorDeCarga()).toBeUndefined();
    });

    it("importar una copia de seguridad olvida la creación deshecha", () => {
      const exportado = nuevaAplicacion().exportar();
      const aplicacion = aplicacionConGrupo();
      aplicacion.deshacer();

      aplicacion.importar(exportado);

      expect(aplicacion.creacionDeshecha()).toBeUndefined();
    });

    it("no se puede importar un texto que no es JSON", () => {
      const almacenamiento = new AlmacenamientoEnMemoria();
      const aplicacion = aplicacionConGrupo({ bitacora: almacenamiento });
      ingresarCobrandoLaGarantia(aplicacion, "carla", dia(1));
      aplicacion.empezarPlanillaDeAsistencia().marcarComoPresente(participanteDe(aplicacion, "carla"));
      const exportadoAntes = aplicacion.exportar();

      expect(() => {
        aplicacion.importar("esto no es JSON");
      }).toThrow(/^Formato inválido/);
      expect(aplicacion.exportar()).toBe(exportadoAntes);
      expect(almacenamiento.leer()).toBe(exportadoAntes);
      expect(nombresDe(aplicacion.planillaDeAsistencia().asistentes())).toEqual(["carla"]);
    });

    it("no se puede importar una bitácora con un comando que el grupo rechaza", () => {
      const almacenamiento = new AlmacenamientoEnMemoria();
      const aplicacion = aplicacionConGrupo({ bitacora: almacenamiento });
      const exportadoAntes = aplicacion.exportar();
      const invalida = JSON.parse(exportadoAntes);
      invalida.comandos.push({ tipo: "cobrar garantía", participante: 1, fecha: dia(3).toISOString() });

      expect(() => {
        aplicacion.importar(JSON.stringify(invalida));
      }).toThrow("No hay un participante número 1");
      expect(aplicacion.exportar()).toBe(exportadoAntes);
      expect(almacenamiento.leer()).toBe(exportadoAntes);
    });
  });
});
