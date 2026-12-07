import { describe, expect, it } from "vitest";
import type { CambioDeGarantia } from "../../src/models/CambioDeGarantia.ts";
import { Grupo } from "../../src/models/Grupo.ts";
import type { Saldo } from "../../src/models/Saldo.ts";
import {
  desempate,
  dia,
  ingresarCobrandoLaGarantia,
  nuevoEncuentro,
  nuevoGrupo,
  participanteLlamado,
  reglas,
} from "./factories.ts";

const grupoConAnaInactiva = () => {
  const grupo = nuevoGrupo();
  const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
  const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
  grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [beto], ausentes: [ana] }));
  return { grupo, ana, beto };
};

const grupoConGarantiaInactivaIncompletaYCompleta = () => {
  const { grupo, ana, beto } = grupoConAnaInactiva();
  grupo.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1500 }));
  const carla = ingresarCobrandoLaGarantia(grupo, "carla", dia(3));
  return { grupo, ana, beto, carla };
};

const grupoConAnaInactivaConSaldoAFavor = () => {
  const grupo = nuevoGrupo(reglas({ desentrada: 1000 }));
  const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
  const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
  const carla = ingresarCobrandoLaGarantia(grupo, "carla", dia(1));
  grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [ana, beto], ausentes: [carla] })); // ana recibe 500
  grupo.registrarEncuentro(nuevoEncuentro({ numero: 3, asistentes: [beto], ausentes: [ana] }));
  return { grupo, ana, beto, carla };
};

const movimientosDe = (grupo: Grupo) =>
  grupo
    .caja()
    .movimientos()
    .map((movimiento) => [movimiento.fecha(), movimiento.persona().nombre(), movimiento.efectoEnCaja()]);

describe("Grupo", () => {
  describe("nombre", () => {
    it("se crea con su nombre", () => {
      const grupo = new Grupo("Fútbol de los jueves", reglas(), desempate);

      const nombre = grupo.nombre();

      expect(nombre).toBe("Fútbol de los jueves");
    });

    it("se guarda sin espacios al principio ni al final", () => {
      const grupo = new Grupo("  Fútbol de los jueves ", reglas(), desempate);

      const nombre = grupo.nombre();

      expect(nombre).toBe("Fútbol de los jueves");
    });

    it("no puede estar vacío", () => {
      expect(() => {
        new Grupo("   ", reglas(), desempate);
      }).toThrow("El nombre del grupo no puede estar vacío");
    });
  });

  describe("reglas", () => {
    it("se crea con sus reglas iniciales, que son la única versión del historial", () => {
      const reglasIniciales = reglas();

      const grupo = nuevoGrupo(reglasIniciales);

      expect(grupo.reglas()).toBe(reglasIniciales);
      expect(grupo.historialDeReglas()).toEqual([reglasIniciales]);
    });

    it("las reglas anteriores son todas las versiones salvo la vigente, de la más antigua a la más nueva", () => {
      const reglasIniciales = reglas();
      const grupo = nuevoGrupo(reglasIniciales);
      const segundasReglas = reglas({ rigeDesde: dia(3) });
      grupo.cambiarReglas(segundasReglas);

      grupo.cambiarReglas(reglas({ rigeDesde: dia(5) }));

      expect(grupo.reglasAnteriores()).toEqual([reglasIniciales, segundasReglas]);
    });

    it("cambiar las reglas siempre agrega una versión al historial, aunque las vigentes todavía no se hayan usado", () => {
      const reglasIniciales = reglas();
      const grupo = nuevoGrupo(reglasIniciales);
      const nuevasReglas = reglas({ rigeDesde: dia(4) });

      grupo.cambiarReglas(nuevasReglas);

      expect(grupo.reglas()).toBe(nuevasReglas);
      expect(grupo.historialDeReglas()).toEqual([reglasIniciales, nuevasReglas]);
    });

    it("no se pueden cambiar las reglas en una fecha anterior al último encuentro", () => {
      const reglasIniciales = reglas();
      const grupo = nuevoGrupo(reglasIniciales);
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 9, asistentes: [beto] }));

      expect(() => {
        grupo.cambiarReglas(reglas({ rigeDesde: dia(8) }));
      }).toThrow("El cambio de reglas no puede ser anterior al último encuentro");
      expect(grupo.historialDeReglas()).toEqual([reglasIniciales]);
    });

    it("no se pueden cambiar las reglas en una fecha anterior a un ingreso", () => {
      const reglasIniciales = reglas();
      const grupo = nuevoGrupo(reglasIniciales);
      grupo.ingresar("ana", dia(5));

      expect(() => {
        grupo.cambiarReglas(reglas({ rigeDesde: dia(4) }));
      }).toThrow("El cambio de reglas no puede ser anterior al ingreso de ana");
      expect(grupo.historialDeReglas()).toEqual([reglasIniciales]);
    });

    it("no se pueden cambiar las reglas en una fecha anterior al último cambio de reglas", () => {
      const grupo = nuevoGrupo();
      grupo.cambiarReglas(reglas({ rigeDesde: dia(5) }));

      expect(() => {
        grupo.cambiarReglas(reglas({ rigeDesde: dia(4) }));
      }).toThrow("El cambio de reglas no puede ser anterior al último cambio de reglas");
      expect(grupo.historialDeReglas()).toHaveLength(2);
    });
  });

  describe("cambio de desentrada", () => {
    it("bajar la desentrada les deja a favor el excedente de garantía a quienes participan, y nada a los inactivos", () => {
      const { grupo, ana, beto } = grupoConAnaInactiva(); // beto tiene $ 1.000 a favor

      grupo.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 600 }));

      expect(beto.garantia()).toBe(600);
      expect(grupo.caja().saldoAFavorDe(beto)).toBe(1400);
      expect(ana.garantia()).toBe(0);
      expect(grupo.caja().saldoAFavorDe(ana)).toBe(0);
    });

    it("subir la desentrada deja con la garantía incompleta a quien tiene menos, aunque tenga saldo a favor, que no se toca", () => {
      const { grupo, beto } = grupoConAnaInactiva(); // beto tiene $ 1.000 a favor

      grupo.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1500 }));

      expect(grupo.situacionDe(beto)).toBe("garantía incompleta");
      expect(grupo.garantiaPorCobrarA(beto)).toBe(500);
      expect(grupo.caja().saldoAFavorDe(beto)).toBe(1000);
    });
  });

  describe("efectos de cambiar las reglas", () => {
    const comoLista = (efecto: CambioDeGarantia) => [
      efecto.participante().nombre(),
      efecto.monto(),
      efecto.loCubreSuSaldoAFavor(),
    ];

    const grupoConGarantiasDistintas = () => {
      const grupo = nuevoGrupo(reglas({ desentrada: 1000 }));
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      const carla = ingresarCobrandoLaGarantia(grupo, "carla", dia(1));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [beto, carla], ausentes: [ana] }));
      grupo.pagar(beto, dia(3));
      grupo.pagar(carla, dia(3));
      grupo.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1200 })); // beto y carla deben $ 200
      ingresarCobrandoLaGarantia(grupo, "dani", dia(3));
      return grupo;
    };

    it("son lo que pasa a deber quien queda con la garantía incompleta y el excedente de quien tiene de más, sin los inactivos", () => {
      const grupo = grupoConGarantiasDistintas();

      const efectos = grupo.efectosDeCambiarLasReglas(reglas({ rigeDesde: dia(4), desentrada: 1100 }));

      expect(efectos.map(comoLista)).toEqual([
        ["beto", -100, false],
        ["carla", -100, false],
        ["dani", 100, false],
      ]);
    });

    it("se sabe si el saldo a favor de alguien cubre lo que le falta, aunque no se aplique solo", () => {
      const { grupo } = grupoConAnaInactiva(); // beto tiene $ 1.000 a favor

      const efectos = grupo.efectosDeCambiarLasReglas(reglas({ rigeDesde: dia(3), desentrada: 1500 }));

      expect(efectos.map(comoLista)).toEqual([["beto", -500, true]]);
    });

    it("el saldo a favor que no alcanza para lo que falta no lo cubre", () => {
      const { grupo } = grupoConAnaInactiva(); // beto tiene $ 1.000 a favor

      const efectos = grupo.efectosDeCambiarLasReglas(reglas({ rigeDesde: dia(3), desentrada: 2500 }));

      expect(efectos.map(comoLista)).toEqual([["beto", -1500, false]]);
    });

    it("no hay efectos si nadie pasa a deber otra cosa ni tiene un excedente", () => {
      const grupo = grupoConGarantiasDistintas();

      const efectos = grupo.efectosDeCambiarLasReglas(
        reglas({ rigeDesde: dia(4), desentrada: 1200, toleranciaDeFaltas: 3 }),
      );

      expect(efectos).toEqual([]);
    });
  });

  describe("ingreso", () => {
    it("al ingresar, la persona queda en el grupo inactiva sin faltas, sin cobrarle nada, como posible asistente que no puede asistir", () => {
      const grupo = nuevoGrupo();

      const ana = grupo.ingresar("ana", dia(1));

      expect(ana.estado()).toBe("inactivo");
      expect(ana.faltas()).toBe(0);
      expect(grupo.participantes()).toEqual([ana]);
      expect(movimientosDe(grupo)).toEqual([]);
      expect(grupo.posiblesAsistentes()).toEqual([ana]);
      expect(grupo.puedeAsistir(ana)).toBe(false);
    });

    it("el participante con el mismo nombre es quien ingresó con ese nombre, aunque cambien las mayúsculas o los acentos", () => {
      const grupo = nuevoGrupo();
      const jose = grupo.ingresar("jose", dia(1));

      expect(grupo.participanteConElMismoNombreQue("JOSÉ")).toBe(jose);
    });

    it("el participante con el mismo nombre es quien ingresó con ese nombre, aunque se lo busque con espacios al principio o al final", () => {
      const grupo = nuevoGrupo();
      const jose = grupo.ingresar("jose", dia(1));

      expect(grupo.participanteConElMismoNombreQue("  José ")).toBe(jose);
    });

    it("la ñ no es una n con acento, así que un nombre con ñ en lugar de n es otro nombre", () => {
      const grupo = nuevoGrupo();
      grupo.ingresar("nuno", dia(1));

      expect(grupo.participanteConElMismoNombreQue("ñuño")).toBeUndefined();
    });

    it("una persona que ya está en el grupo no puede volver a ingresar", () => {
      const { grupo } = grupoConAnaInactiva();

      expect(() => {
        grupo.ingresar("ana", dia(3));
      }).toThrow("ana ya está en el grupo");
      expect(grupo.participantes()).toHaveLength(2);
      expect(grupo.caja().movimientos()).toHaveLength(2);
    });

    it("no se puede ingresar en una fecha anterior a otro ingreso", () => {
      const grupo = nuevoGrupo();
      grupo.ingresar("beto", dia(3));

      expect(() => {
        grupo.ingresar("ana", dia(2));
      }).toThrow("El ingreso no puede ser anterior al ingreso de beto");
      expect(grupo.participantes()).toHaveLength(1);
    });

    it("no se puede ingresar en una fecha anterior al último encuentro", () => {
      const { grupo } = grupoConAnaInactiva();

      expect(() => {
        grupo.ingresar("carla", dia(1));
      }).toThrow("El ingreso no puede ser anterior al último encuentro");
      expect(grupo.participantes()).toHaveLength(2);
      expect(grupo.caja().movimientos()).toHaveLength(2);
    });

    it("no se puede ingresar en una fecha anterior al último cambio de reglas, porque las reglas rigen desde que se cambian", () => {
      const grupo = nuevoGrupo();
      grupo.cambiarReglas(reglas({ rigeDesde: dia(5) }));

      expect(() => {
        grupo.ingresar("ana", dia(4));
      }).toThrow("El ingreso no puede ser anterior al último cambio de reglas");
      expect(grupo.participantes()).toEqual([]);
    });

    it("no se puede ingresar en una fecha anterior a la creación del grupo", () => {
      const grupo = nuevoGrupo(reglas({ rigeDesde: dia(5) }));

      expect(() => {
        grupo.ingresar("ana", dia(4));
      }).toThrow("El ingreso no puede ser anterior a la creación del grupo");
    });

    it("el nombre de la persona se guarda sin espacios al principio ni al final", () => {
      const grupo = nuevoGrupo();

      const ana = grupo.ingresar("  ana ", dia(1));

      expect(ana.nombre()).toBe("ana");
    });

    it("el nombre de la persona no puede estar vacío", () => {
      const grupo = nuevoGrupo();

      expect(() => {
        grupo.ingresar("   ", dia(1));
      }).toThrow("El nombre no puede estar vacío");
      expect(grupo.participantes()).toEqual([]);
    });

    it("los nombres distinguen mayúsculas de minúsculas", () => {
      const grupo = nuevoGrupo();

      const ana = grupo.ingresar("ana", dia(1));
      const anaConMayuscula = grupo.ingresar("Ana", dia(1));

      expect(grupo.participantes()).toEqual([ana, anaConMayuscula]);
    });

    it("los participantes se numeran según el orden de ingreso, empezando por 1", () => {
      const grupo = nuevoGrupo();

      const beto = grupo.ingresar("beto", dia(1));
      const ana = grupo.ingresar("ana", dia(2));
      const carla = grupo.ingresar("carla", dia(2));

      expect([beto.numero(), ana.numero(), carla.numero()]).toEqual([1, 2, 3]);
    });

    it("se encuentra a un participante por su número", () => {
      const grupo = nuevoGrupo();
      grupo.ingresar("beto", dia(1));
      const ana = grupo.ingresar("ana", dia(1));

      const encontrado = grupo.participanteNumero(2);

      expect(encontrado).toBe(ana);
    });

    it("no hay participante con un número que nadie tiene", () => {
      const grupo = nuevoGrupo();
      grupo.ingresar("ana", dia(1));

      expect(() => {
        grupo.participanteNumero(7);
      }).toThrow("No hay un participante número 7");
    });
  });

  describe("cobro de garantía", () => {
    it("a quien acaba de ingresar se le cobra en efectivo toda la desentrada vigente y queda participando", () => {
      const grupo = nuevoGrupo(reglas({ desentrada: 1000 }));
      grupo.cambiarReglas(reglas({ rigeDesde: dia(2), desentrada: 1500 }));
      const ana = grupo.ingresar("ana", dia(3));

      grupo.cobrarGarantia(ana, dia(4));

      expect(ana.estado()).toBe("participando");
      expect(ana.garantia()).toBe(1500);
      expect(grupo.puedeAsistir(ana)).toBe(true);
      expect(movimientosDe(grupo)).toEqual([[dia(4), "ana", 1500]]);
    });

    it("cobrarle la garantía a un inactivo la cobra en efectivo según las reglas vigentes y lo vuelve a hacer participar", () => {
      const { grupo, ana } = grupoConAnaInactiva();
      grupo.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 2000 }));

      grupo.cobrarGarantia(ana, dia(4));

      expect(ana.estado()).toBe("participando");
      expect(ana.garantia()).toBe(2000);
      expect(movimientosDe(grupo).at(-1)).toEqual([dia(4), "ana", 2000]);
    });

    it("cobrarle la garantía a quien la tiene incompleta cobra en efectivo la diferencia y ya puede asistir", () => {
      const grupo = nuevoGrupo(reglas({ desentrada: 1000 }));
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      grupo.cambiarReglas(reglas({ rigeDesde: dia(2), desentrada: 1500 }));

      grupo.cobrarGarantia(ana, dia(3));

      expect(ana.garantia()).toBe(1500);
      expect(grupo.puedeAsistir(ana)).toBe(true);
      expect(movimientosDe(grupo).at(-1)).toEqual([dia(3), "ana", 500]);
    });

    it("cobrarle la garantía a un inactivo con saldo a favor usa el saldo para cubrir parte y cobra en efectivo sólo el resto", () => {
      const { grupo, ana } = grupoConAnaInactivaConSaldoAFavor();

      grupo.cobrarGarantia(ana, dia(4));

      expect(ana.garantia()).toBe(1000);
      expect(grupo.caja().saldoAFavorDe(ana)).toBe(0);
      expect(movimientosDe(grupo).at(-1)).toEqual([dia(4), "ana", 500]);
    });

    it("cobrarle la garantía a quien la tiene incompleta usa primero su saldo a favor para la diferencia", () => {
      const { grupo, beto } = grupoConAnaInactiva(); // beto tiene $ 1.000 a favor
      grupo.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 2500 }));

      grupo.cobrarGarantia(beto, dia(4));

      expect(grupo.puedeAsistir(beto)).toBe(true);
      expect(grupo.caja().saldoAFavorDe(beto)).toBe(0);
      expect(movimientosDe(grupo).at(-1)).toEqual([dia(4), "beto", 500]);
    });

    it("cobrarle la garantía a quien tiene saldo a favor que la cubre toda no cobra nada en efectivo y le deja el resto a favor", () => {
      const { grupo, ana } = grupoConAnaInactivaConSaldoAFavor();
      grupo.cambiarReglas(reglas({ rigeDesde: dia(4), desentrada: 400 }));

      grupo.cobrarGarantia(ana, dia(5));

      expect(grupo.puedeAsistir(ana)).toBe(true);
      expect(grupo.caja().saldoAFavorDe(ana)).toBe(100);
      expect(movimientosDe(grupo).filter(([, persona]) => persona === "ana")).toEqual([[dia(1), "ana", 1000]]);
    });

    it("el cobro de la garantía que se le haría a alguien tiene el total, la parte que sale de su saldo a favor y la que se cobra en efectivo, sin registrarse", () => {
      const { grupo, ana } = grupoConAnaInactivaConSaldoAFavor(); // ana tiene $ 500 a favor
      const movimientosAntes = movimientosDe(grupo);

      const cobro = grupo.cobroDeGarantiaA(ana, dia(4));

      expect(cobro.persona()).toBe(ana);
      expect(cobro.fecha()).toEqual(dia(4));
      expect(cobro.total()).toBe(1000);
      expect(cobro.montoDeSaldoAFavor()).toBe(500);
      expect(cobro.monto()).toBe(500);
      expect(ana.estado()).toBe("inactivo");
      expect(grupo.caja().saldoAFavorDe(ana)).toBe(500);
      expect(movimientosDe(grupo)).toEqual(movimientosAntes);
    });

    it("el cobro de la garantía que se le haría a quien tiene saldo a favor que alcanza para toda lo cubre su saldo a favor", () => {
      const { grupo, ana } = grupoConAnaInactivaConSaldoAFavor(); // ana tiene $ 500 a favor
      grupo.cambiarReglas(reglas({ rigeDesde: dia(4), desentrada: 400 }));

      const cobro = grupo.cobroDeGarantiaA(ana, dia(5));

      expect(cobro.total()).toBe(400);
      expect(cobro.loCubreElSaldoAFavor()).toBe(true);
    });

    it("el cobro de la garantía que se le haría a quien no tiene saldo a favor es todo en efectivo", () => {
      const { grupo, ana } = grupoConAnaInactiva();

      const cobro = grupo.cobroDeGarantiaA(ana, dia(3));

      expect(cobro.montoDeSaldoAFavor()).toBe(0);
      expect(cobro.monto()).toBe(1000);
    });

    it("la garantía por cobrar es lo que falta para llegar a la desentrada vigente: toda para un inactivo, la diferencia para quien la tiene incompleta, nada para quien la tiene completa", () => {
      const { grupo, ana, beto, carla } = grupoConGarantiaInactivaIncompletaYCompleta();

      const porCobrar = [ana, beto, carla].map((participante) => grupo.garantiaPorCobrarA(participante));

      expect(porCobrar).toEqual([1500, 500, 0]);
    });

    it("no se le puede cobrar la garantía a quien no es participante del grupo", () => {
      const grupo = nuevoGrupo();
      const ana = participanteLlamado("ana");

      expect(() => {
        grupo.cobrarGarantia(ana, dia(2));
      }).toThrow("ana no es participante del grupo");
    });

    it("no hay cobro de la garantía que se le haría a quien no es participante del grupo", () => {
      const grupo = nuevoGrupo();
      const ana = participanteLlamado("ana");

      expect(() => {
        grupo.cobroDeGarantiaA(ana, dia(2));
      }).toThrow("ana no es participante del grupo");
    });

    it("no se le puede cobrar la garantía a quien la tiene completa", () => {
      const { grupo, beto } = grupoConAnaInactiva();

      expect(() => {
        grupo.cobrarGarantia(beto, dia(3));
      }).toThrow("beto ya tiene la garantía completa");
      expect(grupo.caja().movimientos()).toHaveLength(2);
    });

    it("no se puede cobrar la garantía en una fecha anterior al último encuentro", () => {
      const { grupo, ana } = grupoConAnaInactiva();

      expect(() => {
        grupo.cobrarGarantia(ana, dia(1));
      }).toThrow("El cobro de la garantía no puede ser anterior al último encuentro");
      expect(ana.estado()).toBe("inactivo");
      expect(grupo.caja().movimientos()).toHaveLength(2);
    });

    it("no se le puede cobrar la garantía a alguien en una fecha anterior a su ingreso", () => {
      const grupo = nuevoGrupo();
      const ana = grupo.ingresar("ana", dia(5));

      expect(() => {
        grupo.cobrarGarantia(ana, dia(4));
      }).toThrow("El cobro de la garantía no puede ser anterior al ingreso de ana");
      expect(ana.estado()).toBe("inactivo");
    });

    it("no se puede cobrar la garantía en una fecha anterior al último pago", () => {
      const { grupo, ana, beto } = grupoConAnaInactiva();
      grupo.pagar(beto, dia(5));

      expect(() => {
        grupo.cobrarGarantia(ana, dia(4));
      }).toThrow("El cobro de la garantía no puede ser anterior al pago a beto");
      expect(ana.estado()).toBe("inactivo");
    });
  });

  describe("encuentros", () => {
    it("registrar un encuentro hace ir a los asistentes y faltar a los ausentes", () => {
      const grupo = nuevoGrupo();
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      const encuentro = nuevoEncuentro({ asistentes: [ana], ausentes: [beto] });

      grupo.registrarEncuentro(encuentro);

      expect(ana.historial().at(-1)?.disparador()).toBe("voy");
      expect(beto.estado()).toBe("inactivo");
      expect(grupo.encuentros()).toEqual([encuentro]);
    });

    it("un encuentro no afecta a los participantes que no figuran ni como asistentes ni como ausentes", () => {
      const grupo = nuevoGrupo();
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      const carla = ingresarCobrandoLaGarantia(grupo, "carla", dia(1));

      grupo.registrarEncuentro(nuevoEncuentro({ asistentes: [ana], ausentes: [beto] }));

      expect(carla.historial()).toHaveLength(2);
    });

    it("la desentrada de quien falta se reparte entre los asistentes", () => {
      const grupo = nuevoGrupo(reglas({ desentrada: 1000 }));
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      const carla = ingresarCobrandoLaGarantia(grupo, "carla", dia(1));

      grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [beto, carla], ausentes: [ana] }));

      expect(grupo.caja().saldoAFavorDe(beto)).toBe(500);
      expect(grupo.caja().saldoAFavorDe(carla)).toBe(500);
    });

    it("quien falta con la garantía incompleta pierde la que tiene y queda inactivo", () => {
      const grupo = nuevoGrupo(reglas({ desentrada: 1000 }));
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      grupo.cambiarReglas(reglas({ rigeDesde: dia(2), desentrada: 2000 }));
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(2));

      grupo.registrarEncuentro(nuevoEncuentro({ numero: 3, asistentes: [beto], ausentes: [ana] }));

      expect(grupo.caja().saldoAFavorDe(beto)).toBe(1000);
      expect(ana.estado()).toBe("inactivo");
      expect(ana.faltas()).toBe(1);
    });

    it("quien ya estaba inactivo no pierde nada más al volver a faltar", () => {
      const { grupo, ana, beto } = grupoConAnaInactiva();

      grupo.registrarEncuentro(nuevoEncuentro({ numero: 9, asistentes: [beto], ausentes: [ana] }));

      expect(grupo.caja().saldoAFavorDe(beto)).toBe(1000);
    });

    it("no se puede marcar ausente a quien superó la tolerancia de faltas", () => {
      const grupo = nuevoGrupo(reglas({ toleranciaDeFaltas: 1 }));
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [beto], ausentes: [ana] }));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 9, asistentes: [beto], ausentes: [ana] })); // ana supera la tolerancia

      expect(() => {
        grupo.registrarEncuentro(nuevoEncuentro({ numero: 16, asistentes: [beto], ausentes: [ana] }));
      }).toThrow("ana no puede faltar");
      expect(ana.faltas()).toBe(2);
      expect(grupo.encuentros()).toHaveLength(2);
    });

    it("quien tiene la garantía incompleta no puede figurar como asistente de un encuentro", () => {
      const grupo = nuevoGrupo(reglas({ desentrada: 1000 }));
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      grupo.cambiarReglas(reglas({ rigeDesde: dia(2), desentrada: 1500 }));

      expect(() => {
        grupo.registrarEncuentro(nuevoEncuentro({ numero: 3, asistentes: [ana] }));
      }).toThrow("ana no puede asistir");
      expect(grupo.encuentros()).toEqual([]);
    });

    it("no se puede registrar un encuentro anterior al último registrado", () => {
      const grupo = nuevoGrupo();
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 9, asistentes: [beto] }));

      expect(() => {
        grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [beto] }));
      }).toThrow("El encuentro debe ser posterior al último registrado");
    });

    it("no se puede registrar un encuentro en la misma fecha que el último registrado", () => {
      const grupo = nuevoGrupo();
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 9, asistentes: [beto] }));

      expect(() => {
        grupo.registrarEncuentro(nuevoEncuentro({ numero: 9, asistentes: [beto] }));
      }).toThrow("El encuentro debe ser posterior al último registrado");
    });

    it("no se puede registrar un encuentro anterior a un ingreso", () => {
      const grupo = nuevoGrupo();
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      grupo.ingresar("ana", dia(5));

      expect(() => {
        grupo.registrarEncuentro(nuevoEncuentro({ numero: 4, asistentes: [beto] }));
      }).toThrow("El encuentro no puede ser anterior al ingreso de ana");
      expect(beto.historial()).toHaveLength(2);
      expect(grupo.encuentros()).toEqual([]);
    });

    it("no se puede registrar un encuentro anterior al cobro de una garantía", () => {
      const { grupo, ana, beto } = grupoConAnaInactiva();
      grupo.cobrarGarantia(ana, dia(5));

      expect(() => {
        grupo.registrarEncuentro(nuevoEncuentro({ numero: 4, asistentes: [beto] }));
      }).toThrow("El encuentro no puede ser anterior al cobro de la garantía a ana");
      expect(grupo.encuentros()).toHaveLength(1);
    });

    it("no se puede registrar un encuentro anterior al cobro de una garantía cubierta con saldo a favor", () => {
      const { grupo, ana, beto } = grupoConAnaInactivaConSaldoAFavor();
      grupo.cambiarReglas(reglas({ rigeDesde: dia(4), desentrada: 400 }));
      grupo.cobrarGarantia(ana, dia(6));

      expect(() => {
        grupo.registrarEncuentro(nuevoEncuentro({ numero: 5, asistentes: [beto] }));
      }).toThrow("El encuentro no puede ser anterior al cobro de la garantía a ana");
      expect(grupo.encuentros()).toHaveLength(2);
    });

    it("no se puede registrar un encuentro anterior al último pago", () => {
      const { grupo, beto } = grupoConAnaInactiva();
      grupo.pagar(beto, dia(5));

      expect(() => {
        grupo.registrarEncuentro(nuevoEncuentro({ numero: 4, asistentes: [beto] }));
      }).toThrow("El encuentro no puede ser anterior al pago a beto");
      expect(grupo.encuentros()).toHaveLength(1);
    });

    it("se puede registrar un encuentro en la misma fecha que el último cobro y el último pago", () => {
      const { grupo, ana, beto } = grupoConAnaInactiva();
      grupo.cobrarGarantia(ana, dia(9));
      grupo.pagar(beto, dia(9));
      const encuentro = nuevoEncuentro({ numero: 9, asistentes: [ana, beto] });

      grupo.registrarEncuentro(encuentro);

      expect(ana.historial().at(-1)?.disparador()).toBe("voy");
      expect(grupo.encuentros().at(-1)).toBe(encuentro);
    });

    it("los asistentes a un encuentro deben ser participantes del grupo", () => {
      const grupo = nuevoGrupo();
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      const encuentro = nuevoEncuentro({ asistentes: [ana, participanteLlamado("alguien de afuera")] });

      expect(() => {
        grupo.registrarEncuentro(encuentro);
      }).toThrow("alguien de afuera no es participante del grupo");
      expect(ana.historial()).toHaveLength(2);
      expect(grupo.encuentros()).toEqual([]);
    });

    it("los ausentes de un encuentro deben ser participantes del grupo", () => {
      const grupo = nuevoGrupo();
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      const encuentro = nuevoEncuentro({
        asistentes: [ana],
        ausentes: [beto, participanteLlamado("alguien de afuera")],
      });

      expect(() => {
        grupo.registrarEncuentro(encuentro);
      }).toThrow("alguien de afuera no es participante del grupo");
      expect(ana.historial()).toHaveLength(2);
      expect(beto.estado()).toBe("participando");
      expect(grupo.encuentros()).toEqual([]);
    });

    it("un inactivo no puede figurar como asistente de un encuentro", () => {
      const { grupo, ana, beto } = grupoConAnaInactiva();
      const encuentro = nuevoEncuentro({ numero: 9, asistentes: [beto, ana] });

      expect(() => {
        grupo.registrarEncuentro(encuentro);
      }).toThrow("ana no puede asistir");
      expect(ana.estado()).toBe("inactivo");
      expect(beto.historial()).toHaveLength(3);
      expect(grupo.encuentros()).toHaveLength(1);
    });

    it("quien ingresó el mismo día del encuentro puede faltar a él", () => {
      const grupo = nuevoGrupo();
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(2));

      grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [beto], ausentes: [ana] }));

      expect(ana.estado()).toBe("inactivo");
    });
  });

  describe("posibles asistentes", () => {
    it("son quienes están participando y los inactivos que no superan la tolerancia de faltas", () => {
      const grupo = nuevoGrupo(reglas({ toleranciaDeFaltas: 1 }));
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      const carla = ingresarCobrandoLaGarantia(grupo, "carla", dia(1));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [beto], ausentes: [ana, carla] }));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 9, asistentes: [beto], ausentes: [ana] })); // ana supera la tolerancia

      const posibles = grupo.posiblesAsistentes();

      expect(posibles).toEqual([beto, carla]);
    });

    it("pueden asistir quienes tienen la garantía completa", () => {
      const { grupo, ana, beto, carla } = grupoConGarantiaInactivaIncompletaYCompleta();

      const pueden = [ana, beto, carla].map((participante) => grupo.puedeAsistir(participante));

      expect(pueden).toEqual([false, false, true]);
    });

    it("la situación de cada uno distingue a los inactivos, a quienes tienen la garantía incompleta y a quienes la tienen completa", () => {
      const { grupo, ana, beto, carla } = grupoConGarantiaInactivaIncompletaYCompleta();

      const situaciones = [ana, beto, carla].map((participante) => grupo.situacionDe(participante));

      expect(situaciones).toEqual(["inactivo", "garantía incompleta", "participando"]);
    });

    it("quienes ya no participan son los que superaron la tolerancia de faltas", () => {
      const grupo = nuevoGrupo(reglas({ toleranciaDeFaltas: 1 }));
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      const carla = ingresarCobrandoLaGarantia(grupo, "carla", dia(1));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [beto], ausentes: [ana, carla] }));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 9, asistentes: [beto], ausentes: [ana] })); // ana supera la tolerancia

      const quienesYaNoParticipan = grupo.quienesYaNoParticipan();

      expect(quienesYaNoParticipan).toEqual([ana]);
    });

    it("la tolerancia de faltas es la de las reglas vigentes", () => {
      const grupo = nuevoGrupo(reglas({ toleranciaDeFaltas: 1 }));
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [beto], ausentes: [ana] }));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 9, asistentes: [beto], ausentes: [ana] })); // ana supera la tolerancia
      grupo.cambiarReglas(reglas({ rigeDesde: dia(10), toleranciaDeFaltas: 2 }));

      const posibles = grupo.posiblesAsistentes();

      expect(posibles).toEqual([ana, beto]);
    });
  });

  describe("saldos", () => {
    const comoLista = (saldo: Saldo) => [saldo.nombre(), saldo.porCobrar(), saldo.aFavor()];

    it("quien tiene saldo a favor figura en los saldos con ese monto, y quien no tiene nada a favor no figura", () => {
      const grupo = nuevoGrupo(reglas({ desentrada: 1000 }));
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      const carla = ingresarCobrandoLaGarantia(grupo, "carla", dia(1));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [carla], ausentes: [ana, beto] }));

      const saldos = grupo.saldos();

      expect(saldos.map(comoLista)).toEqual([["carla", 0, 2000]]);
    });

    it("el saldo de quien tiene la garantía incompleta tiene por cobrar lo que le falta, aparte de su saldo a favor, y un inactivo no debe nada", () => {
      const { grupo } = grupoConAnaInactiva(); // beto tiene $ 1.000 a favor
      grupo.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 2500 }));

      const saldos = grupo.saldos();

      expect(saldos.map(comoLista)).toEqual([["beto", 1500, 1000]]);
    });

    it("el total por cobrar no descuenta el saldo a favor de quien tiene la garantía incompleta", () => {
      const { grupo } = grupoConAnaInactiva(); // beto tiene $ 1.000 a favor
      grupo.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1500 }));

      const total = grupo.totalPorCobrar();

      expect(total).toBe(500);
    });

    it("el total por cobrar es lo que les falta a quienes tienen la garantía incompleta, sin contar a los inactivos", () => {
      const { grupo } = grupoConGarantiaInactivaIncompletaYCompleta();
      grupo.cambiarReglas(reglas({ rigeDesde: dia(4), desentrada: 2000 })); // beto debe 1.000 y carla 500

      const total = grupo.totalPorCobrar();

      expect(total).toBe(1500);
    });
  });

  describe("pagos", () => {
    it("pagar deja sin saldo a favor a la persona y queda registrado en la caja", () => {
      const { grupo, beto } = grupoConAnaInactiva();

      const pago = grupo.pagar(beto, dia(4));

      expect(pago.monto()).toBe(1000);
      expect(grupo.caja().saldoAFavorDe(beto)).toBe(0);
      expect(grupo.caja().pagos()).toEqual([pago]);
    });

    it("no se le puede pagar a quien no es participante del grupo", () => {
      const { grupo } = grupoConAnaInactiva();

      expect(() => {
        grupo.pagar(participanteLlamado("alguien de afuera"), dia(4));
      }).toThrow("alguien de afuera no es participante del grupo");
    });

    it("no se puede pagar en una fecha anterior al último cobro", () => {
      const { grupo, ana, beto } = grupoConAnaInactiva();
      grupo.cobrarGarantia(ana, dia(5));

      expect(() => {
        grupo.pagar(beto, dia(4));
      }).toThrow("El pago no puede ser anterior al cobro de la garantía a ana");
      expect(grupo.caja().pagos()).toEqual([]);
    });

    it("no se puede pagar en una fecha anterior al último pago", () => {
      const grupo = nuevoGrupo();
      const ana = ingresarCobrandoLaGarantia(grupo, "ana", dia(1));
      const beto = ingresarCobrandoLaGarantia(grupo, "beto", dia(1));
      const carla = ingresarCobrandoLaGarantia(grupo, "carla", dia(1));
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 2, asistentes: [beto, carla], ausentes: [ana] }));
      const pagoABeto = grupo.pagar(beto, dia(5));

      expect(() => {
        grupo.pagar(carla, dia(4));
      }).toThrow("El pago no puede ser anterior al pago a beto");
      expect(grupo.caja().saldoAFavorDe(carla)).toBe(500);
      expect(grupo.caja().pagos()).toEqual([pagoABeto]);
    });

    it("no se puede pagar en una fecha anterior al último encuentro", () => {
      const { grupo, beto } = grupoConAnaInactiva();
      grupo.registrarEncuentro(nuevoEncuentro({ numero: 9, asistentes: [beto] }));

      expect(() => {
        grupo.pagar(beto, dia(5));
      }).toThrow("El pago no puede ser anterior al último encuentro");
      expect(grupo.caja().pagos()).toEqual([]);
    });
  });
});
