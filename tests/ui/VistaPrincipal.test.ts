// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AlmacenamientoEnMemoria } from "../../src/app/AlmacenamientoEnMemoria.ts";
import type { Aplicacion } from "../../src/app/Aplicacion.ts";
import { fechaYHora } from "../../src/app/Formato.ts";
import { VistaPrincipal } from "../../src/ui/VistaPrincipal.ts";
import { ahora, aplicacionConGrupo, ingresarCobrandoLaGarantia, nuevaAplicacion } from "../app/factories.ts";
import { dia, reglas } from "../models/factories.ts";

const explicacionDeLaDesentrada =
  "Se adelanta como garantía la primera vez que se asiste; quien falta la pierde y se reparte entre quienes fueron.";

const avisoDeLaCargaFallida = "Los datos guardados no se pudieron leer. Ponete en contacto con los desarrolladores.";

const nuevosAlmacenamientos = () => ({
  bitacora: new AlmacenamientoEnMemoria(),
  planilla: new AlmacenamientoEnMemoria(),
  pantalla: new AlmacenamientoEnMemoria(),
});

const almacenamientosQueNoSePuedenLeer = () => {
  const almacenamientos = nuevosAlmacenamientos();
  almacenamientos.bitacora.guardar("esto no es JSON");
  return almacenamientos;
};

const almacenamientosConGrupoSinParticipantes = () => {
  const almacenamientos = nuevosAlmacenamientos();
  aplicacionConGrupo(almacenamientos);
  return almacenamientos;
};

const almacenamientosConAnaInactiva = () => {
  const almacenamientos = almacenamientosConGrupoSinParticipantes();
  const aplicacion = nuevaAplicacion(almacenamientos);
  ["ana", "beto", "carla", "dani"].forEach((nombre) => ingresarCobrandoLaGarantia(aplicacion, nombre, dia(1)));
  aplicacion.registrarEncuentro(dia(2), ["beto", "carla", "dani"], ["ana"]);
  return almacenamientos;
};

const almacenamientosConAnaInactivaYUnaPlanillaCon = (presentes: string[]) => {
  const almacenamientos = almacenamientosConAnaInactiva();
  const planilla = nuevaAplicacion(almacenamientos).empezarPlanillaDeAsistencia();
  presentes.forEach((nombre) => planilla.marcarComoPresente(nombre));
  return almacenamientos;
};

const almacenamientosConGarantiasIncompletas = () => {
  const almacenamientos = almacenamientosConAnaInactiva();
  const aplicacion = nuevaAplicacion(almacenamientos);
  ["beto", "carla", "dani"].forEach((nombre) => aplicacion.pagar(nombre, dia(3)));
  aplicacion.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1500 }));
  return almacenamientos;
};

const almacenamientosConAnaInactivaConSaldoAFavor = () => {
  const almacenamientos = almacenamientosConGrupoSinParticipantes();
  const aplicacion = nuevaAplicacion(almacenamientos);
  ["ana", "beto", "carla"].forEach((nombre) => ingresarCobrandoLaGarantia(aplicacion, nombre, dia(1)));
  aplicacion.registrarEncuentro(dia(2), ["ana", "beto"], ["carla"]); // ana recibe 500
  aplicacion.registrarEncuentro(dia(3), ["beto"], ["ana"]);
  return almacenamientos;
};

const almacenamientosConAnaFueraDeLaTolerancia = () => {
  const almacenamientos = almacenamientosConAnaInactiva();
  const aplicacion = nuevaAplicacion(almacenamientos);
  aplicacion.registrarEncuentro(dia(3), ["beto", "carla", "dani"], ["ana"]);
  aplicacion.registrarEncuentro(dia(4), ["beto", "carla", "dani"], ["ana"]);
  return almacenamientos;
};

const montar = (almacenamientos = nuevosAlmacenamientos()) => {
  const aplicacion = nuevaAplicacion(almacenamientos);
  const raiz = document.body.appendChild(document.createElement("div"));
  new VistaPrincipal(aplicacion, almacenamientos.pantalla, ahora).montarEn(raiz);
  return { aplicacion, almacenamientos, raiz };
};

const recargar = (almacenamientos: ReturnType<typeof nuevosAlmacenamientos>) => {
  document.body.replaceChildren();
  return montar(almacenamientos);
};

const textoDe = (elemento: Element) => elemento.textContent?.replace(/\s+/g, " ").trim() ?? "";

const buscar = <T extends Element>(selector: string, coincide: (texto: string) => boolean, raiz: ParentNode) =>
  [...raiz.querySelectorAll<T>(selector)].find((elemento) => coincide(textoDe(elemento)));

const elementoConTexto = <T extends Element>(selector: string, texto: string, raiz: ParentNode = document): T => {
  const encontrado = buscar<T>(selector, (textoDelElemento) => textoDelElemento === texto, raiz);
  if (encontrado === undefined) throw new Error(`No se encontró <${selector}> con el texto "${texto}"`);

  return encontrado;
};

const hayElementoConTexto = (selector: string, texto: string, raiz: ParentNode = document) =>
  buscar(selector, (textoDelElemento) => textoDelElemento === texto, raiz) !== undefined;

const hacerClic = (textoDelBoton: string, raiz: ParentNode = document) =>
  elementoConTexto<HTMLButtonElement>("button", textoDelBoton, raiz).click();

const etiqueta = (texto: string, raiz: ParentNode = document) =>
  buscar<HTMLLabelElement>("label", (textoDeLaEtiqueta) => textoDeLaEtiqueta.startsWith(texto), raiz);

const hayEtiqueta = (texto: string, raiz: ParentNode = document) => etiqueta(texto, raiz) !== undefined;

const campo = (texto: string, raiz: ParentNode = document) => {
  const control = etiqueta(texto, raiz)?.control ?? raiz.querySelector(`[aria-label="${texto}"]`);
  if (control == null) throw new Error(`No se encontró el campo "${texto}"`);

  return control as HTMLInputElement;
};

const completar = (etiqueta: string, valor: string, raiz: ParentNode = document) => {
  const control = campo(etiqueta, raiz);
  control.value = valor;
  control.dispatchEvent(new Event("change", { bubbles: true }));
};

const exportar = async () => {
  const crearUrl = vi.spyOn(URL, "createObjectURL");
  const clic = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  try {
    hacerClic("Exportar");
    const [archivo] = crearUrl.mock.calls[0];
    return await (archivo as Blob).text();
  } finally {
    crearUrl.mockRestore();
    clic.mockRestore();
  }
};

const elegirArchivo = (etiqueta: string, contenido: string) => {
  const entrada = campo(etiqueta);
  const transferencia = new DataTransfer();
  transferencia.items.add(new File([contenido], "bitacora.json", { type: "application/json" }));
  entrada.files = transferencia.files;
  entrada.dispatchEvent(new Event("change", { bubbles: true }));
};

const nombresDeParticipantes = (aplicacion: Aplicacion) =>
  aplicacion
    .grupo()
    .participantes()
    .map((participante) => participante.nombre());

const pantallaActual = (raiz: ParentNode = document) => textoDe(raiz.querySelector("main h2")!);

const hayDesplegable = (titulo: string) => hayElementoConTexto("summary", titulo);

// El cambio de hash se avisa en una tarea aparte, como en el navegador.
const esperarElCambioDeHash = () => new Promise((resolver) => setTimeout(resolver, 0));

const navegarA = async (pestania: string) => {
  elementoConTexto<HTMLAnchorElement>("nav a", pestania).click();
  await esperarElCambioDeHash();
};

const textosDeLasCeldas = (fila: Element) => [...fila.querySelectorAll("td")].map(textoDe);

const fila = (nombre: string) => {
  const fila = [...document.querySelectorAll("tbody tr")].find((fila) => textosDeLasCeldas(fila).includes(nombre));
  if (fila === undefined) throw new Error(`No se encontró la fila de "${nombre}"`);

  return fila;
};

const casillaDeAsistencia = (nombre: string) => fila(nombre).querySelector<HTMLInputElement>("input[type=checkbox]")!;

const marcadosComoPresentes = (nombres: string[]) => nombres.filter((nombre) => casillaDeAsistencia(nombre).checked);

const hayDialogoAbierto = () => document.querySelector("dialog[open]") !== null;

const dialogoAbierto = () => {
  const dialogo = document.querySelector<HTMLDialogElement>("dialog[open]");
  if (dialogo === null) throw new Error("No hay un diálogo abierto");

  return dialogo;
};

const filasDe = (raiz: ParentNode) => [...raiz.querySelectorAll("tbody tr")].map(textosDeLasCeldas);

const filasDeQuienesParticipan = () => filasDe(elementoConTexto("caption", "Participantes").parentElement!);

const filasDeQuienesYaNoParticipan = () =>
  filasDe(elementoConTexto("summary", "Quienes ya no participan").parentElement!);

describe("VistaPrincipal", () => {
  beforeEach(() => {
    location.hash = "";
    document.body.replaceChildren();
  });

  it("las tablas sin filas no se muestran, ni el desplegable que las contiene, hasta que tienen algo que mostrar", async () => {
    const almacenamientos = almacenamientosConGrupoSinParticipantes();
    montar(almacenamientos);
    await navegarA("Participantes");
    expect(hayDesplegable("Quienes ya no participan")).toBe(false);
    await navegarA("Caja");
    expect(hayDesplegable("Movimientos")).toBe(false);
    await navegarA("Reglas");
    expect(hayDesplegable("Versiones anteriores")).toBe(false);

    const preparacion = nuevaAplicacion(almacenamientos);
    ingresarCobrandoLaGarantia(preparacion, "ana", dia(1));
    ingresarCobrandoLaGarantia(preparacion, "beto", dia(1));
    [2, 3, 4].forEach((numero) => preparacion.registrarEncuentro(dia(numero), ["beto"], ["ana"])); // ana supera la tolerancia
    recargar(almacenamientos);
    await navegarA("Participantes");
    expect(hayDesplegable("Quienes ya no participan")).toBe(true);
    expect(fila("ana")).toBeDefined();
    await navegarA("Caja");
    expect(hayDesplegable("Movimientos")).toBe(true);
  });

  it("una vista que ya no está en el documento deja de seguir la navegación", async () => {
    const { raiz } = montar(almacenamientosConAnaInactiva());
    document.body.replaceChildren();

    location.hash = "#caja";
    await esperarElCambioDeHash();

    expect(pantallaActual(raiz)).toBe("Encuentro");
  });

  describe("formulario inicial", () => {
    it("crear el grupo, con reglas que rigen desde el momento de crearlo y toleran 3 faltas seguidas, muestra su nombre y las pantallas, empezando por la de participantes", () => {
      const { aplicacion } = montar();
      expect(document.querySelector("nav")).toBeNull();
      expect(pantallaActual()).toBe("Crear el grupo");
      expect(hayEtiqueta("Rige desde")).toBe(false);

      completar("Nombre del grupo", "Fútbol de los jueves");
      completar("¿De cuánto es la desentrada?", "1000");
      hacerClic("Crear");

      expect(aplicacion.grupo().nombre()).toBe("Fútbol de los jueves");
      expect(aplicacion.grupo().reglas().toleranciaDeFaltas()).toBe(3);
      expect(aplicacion.grupo().reglas().desentrada()).toBe(1000);
      expect(aplicacion.grupo().reglas().rigeDesde()).toEqual(ahora());
      expect(textoDe(document.querySelector("h1")!)).toBe("Fútbol de los jueves");
      expect([...document.querySelectorAll("nav a")].map(textoDe)).toEqual([
        "Participantes",
        "Caja",
        "Encuentro",
        "Historial",
        "Reglas",
      ]);
      expect(pantallaActual()).toBe("Participantes");
    });

    it("el formulario inicial no pregunta la tolerancia de faltas", () => {
      montar();

      const preguntaLaTolerancia = hayEtiqueta("¿Hasta cuántas faltas seguidas");

      expect(preguntaLaTolerancia).toBe(false);
    });

    it.each([
      {
        caso: "son de una versión anterior",
        guardado: JSON.stringify({ version: 1, comandos: [] }),
        aviso:
          "Los datos guardados son de una versión anterior de la app, y no se pueden usar. Ponete en contacto con los desarrolladores.",
      },
      {
        caso: "no se pueden leer",
        guardado: "esto no es JSON",
        aviso: avisoDeLaCargaFallida,
      },
    ])("si los datos guardados $caso, el formulario inicial dice qué hacer", ({ guardado, aviso }) => {
      const almacenamientos = nuevosAlmacenamientos();
      almacenamientos.bitacora.guardar(guardado);

      montar(almacenamientos);

      expect(pantallaActual()).toBe("Crear el grupo");
      expect(hayElementoConTexto("[role=alert]", aviso)).toBe(true);
    });

    it("en vez de crear el grupo se puede cargar un archivo de grupo, sin confirmar porque no hay nada que reemplazar", async () => {
      const exportado = nuevaAplicacion(almacenamientosConAnaInactiva()).exportar();
      const { aplicacion } = montar(almacenamientosQueNoSePuedenLeer());

      elegirArchivo("Cargar archivo de grupo", exportado);
      await vi.waitFor(() => expect(aplicacion.tieneGrupo()).toBe(true));

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.grupo().participante("ana")?.estado()).toBe("inactivo");
      expect(textoDe(document.querySelector("h1")!)).toBe("Fútbol de los jueves");
    });

    it("deshacer la creación del grupo vuelve al formulario inicial con lo que se había cargado", async () => {
      const almacenamientos = nuevosAlmacenamientos();
      nuevaAplicacion(almacenamientos).crearGrupo(
        "Fútbol de los jueves",
        reglas({ toleranciaDeFaltas: 3, desentrada: 1500 }),
      );
      const { aplicacion } = montar(almacenamientos);
      await navegarA("Historial");

      hacerClic("Deshacer");

      expect(aplicacion.tieneGrupo()).toBe(false);
      expect(pantallaActual()).toBe("Crear el grupo");
      expect(campo("Nombre del grupo").value).toBe("Fútbol de los jueves");
      expect(campo("¿De cuánto es la desentrada?").value).toBe("1500");
    });

    it("deshacer la creación del grupo después de una carga fallida vuelve al formulario inicial sin el aviso de la carga", async () => {
      montar(almacenamientosQueNoSePuedenLeer());
      completar("Nombre del grupo", "Fútbol de los jueves");
      completar("¿De cuánto es la desentrada?", "1500");
      hacerClic("Crear");
      await navegarA("Historial");

      hacerClic("Deshacer");

      expect(pantallaActual()).toBe("Crear el grupo");
      expect(hayElementoConTexto("[role=alert]", avisoDeLaCargaFallida)).toBe(false);
    });
  });

  describe("pantalla de participantes", () => {
    it("registrar un encuentro lo empieza y pasa a la pantalla del encuentro", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      await navegarA("Participantes");

      hacerClic("Registrar un encuentro");

      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(true);
      expect(pantallaActual()).toBe("Encuentro");
    });

    it("con un encuentro en curso, se puede ir a verlo sin empezar otro", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactivaYUnaPlanillaCon(["beto"]));
      await navegarA("Participantes");

      hacerClic("Ver encuentro en curso");

      expect(pantallaActual()).toBe("Encuentro");
      expect(aplicacion.planillaDeAsistencia().asistentes()).toEqual(["beto"]);
    });

    it("registrar un participante lo registra con la fecha del momento en que se hace", async () => {
      const { aplicacion } = montar(almacenamientosConAnaFueraDeLaTolerancia());
      await navegarA("Participantes");
      hacerClic("Registrar participante");
      expect(hayEtiqueta("Fecha", dialogoAbierto())).toBe(false);
      completar("Nombre", "gus", dialogoAbierto());

      hacerClic("Guardar", dialogoAbierto());
      hacerClic("Cobrar después", dialogoAbierto());

      expect(aplicacion.grupo().participante("gus")?.fechaDeIngreso()).toEqual(ahora());
    });

    it("reingresar a quien ya no participa le cobra la garantía en el momento en que se hace", async () => {
      const { aplicacion } = montar(almacenamientosConAnaFueraDeLaTolerancia());
      await navegarA("Participantes");

      hacerClic("Reingresar", fila("ana"));
      hacerClic("Marcar como cobrado ($ 1.000)", dialogoAbierto());

      expect(aplicacion.grupo().participante("ana")?.fechaDelUltimoCambio()).toEqual(ahora());
    });

    it("reingresar pide confirmar el cobro de la garantía, y después figura entre quienes participan", async () => {
      const { aplicacion } = montar(almacenamientosConAnaFueraDeLaTolerancia());
      await navegarA("Participantes");

      hacerClic("Reingresar", fila("ana"));
      expect(textoDe(dialogoAbierto().querySelector("h3")!)).toBe("Reingresar a ana");
      expect(textoDe(dialogoAbierto())).toContain(
        "Hay que cobrarle $ 1.000 de garantía. Vuelve a la lista de asistencia.",
      );
      hacerClic("Marcar como cobrado ($ 1.000)", dialogoAbierto());

      expect(aplicacion.grupo().participante("ana")?.estado()).toBe("participando");
      expect(filasDeQuienesParticipan()).toContainEqual(["ana", "participando", ""]);
      expect(hayDesplegable("Quienes ya no participan")).toBe(false);
    });

    it("registrar un participante abre el cobro de su garantía, y al confirmarlo figura entre quienes participan", async () => {
      const { aplicacion } = montar(almacenamientosConGrupoSinParticipantes());
      await navegarA("Participantes");
      hacerClic("Registrar participante");
      completar("Nombre", "ana", dialogoAbierto());

      hacerClic("Guardar", dialogoAbierto());
      expect(textoDe(dialogoAbierto().querySelector("h3")!)).toBe("Cobrar la garantía a ana");
      expect(textoDe(dialogoAbierto())).toContain("Hay que cobrarle $ 1.000 de garantía. Puede empezar a asistir.");
      hacerClic("Marcar como cobrado ($ 1.000)", dialogoAbierto());

      expect(aplicacion.comandos().map((comando) => comando.describir())).toEqual([
        'Se creó el grupo "Fútbol de los jueves"',
        "Ingresó ana",
        "Se cobró la garantía a ana",
      ]);
      expect(filasDeQuienesParticipan()).toEqual([["ana", "participando", ""]]);
    });

    it("elegir «Cobrar después» al registrar a alguien lo deja inactivo y sin faltas entre quienes participan, sin cobrarle nada", async () => {
      const { aplicacion } = montar(almacenamientosConGrupoSinParticipantes());
      await navegarA("Participantes");
      hacerClic("Registrar participante");
      completar("Nombre", "ana", dialogoAbierto());
      hacerClic("Guardar", dialogoAbierto());

      hacerClic("Cobrar después", dialogoAbierto());

      expect(hayDialogoAbierto()).toBe(false);
      expect(filasDeQuienesParticipan()).toEqual([["ana", "inactivo (0/2 faltas)", "Cobrar garantía"]]);
      expect(aplicacion.grupo().caja().movimientos()).toEqual([]);
    });

    it("a quien se registró sin cobrarle la garantía se le puede cobrar la garantía desde su fila, y pasa a participar", async () => {
      const almacenamientos = almacenamientosConGrupoSinParticipantes();
      nuevaAplicacion(almacenamientos).ingresar("ana", dia(1));
      const { aplicacion } = montar(almacenamientos);
      await navegarA("Participantes");

      hacerClic("Cobrar garantía", fila("ana"));
      expect(textoDe(dialogoAbierto().querySelector("h3")!)).toBe("Cobrar la garantía a ana");
      expect(textoDe(dialogoAbierto())).toContain("Hay que cobrarle $ 1.000 de garantía. Puede empezar a asistir.");
      hacerClic("Marcar como cobrado ($ 1.000)", dialogoAbierto());

      expect(aplicacion.grupo().participante("ana")?.estado()).toBe("participando");
      expect(filasDeQuienesParticipan()).toEqual([["ana", "participando", ""]]);
    });

    it("registrar el nombre de quien ya no participa pregunta si es la misma persona, y si lo es le cobra la garantía", async () => {
      const { aplicacion } = montar(almacenamientosConAnaFueraDeLaTolerancia());
      await navegarA("Participantes");
      hacerClic("Registrar participante");
      completar("Nombre", "ana", dialogoAbierto());

      hacerClic("Guardar", dialogoAbierto());
      expect(textoDe(dialogoAbierto())).toContain(
        "Ya hay alguien con el nombre ana. ¿Es la misma persona? En ese caso, hay que cobrarle $ 1.000 de garantía.",
      );
      hacerClic("Marcar como cobrado ($ 1.000)", dialogoAbierto());

      expect(hayDialogoAbierto()).toBe(false);
      expect(nombresDeParticipantes(aplicacion)).toEqual(["ana", "beto", "carla", "dani"]);
      expect(aplicacion.grupo().participante("ana")?.estado()).toBe("participando");
    });

    it("registrar el nombre de un inactivo con saldo a favor avisa qué parte de la garantía cubre", async () => {
      montar(almacenamientosConAnaInactivaConSaldoAFavor());
      await navegarA("Participantes");
      hacerClic("Registrar participante");
      completar("Nombre", "ana", dialogoAbierto());

      hacerClic("Guardar", dialogoAbierto());

      expect(textoDe(dialogoAbierto())).toContain(
        "En ese caso, hay que cobrarle $ 500 en efectivo; los otros $ 500 de la garantía de $ 1.000 salen de su saldo a favor.",
      );
    });

    it("registrar el nombre de un inactivo con saldo a favor que cubre toda la garantía avisa que no hay que cobrarle nada", async () => {
      const almacenamientos = almacenamientosConAnaInactivaConSaldoAFavor();
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 400 }));
      montar(almacenamientos);
      await navegarA("Participantes");
      hacerClic("Registrar participante");
      completar("Nombre", "ana", dialogoAbierto());

      hacerClic("Guardar", dialogoAbierto());

      expect(textoDe(dialogoAbierto())).toContain(
        "En ese caso, la garantía de $ 400 la cubre su saldo a favor: no hay que cobrarle nada.",
      );
    });

    it("registrar el nombre de quien ya no participa, si es otra persona, pide otro nombre para registrarla", async () => {
      const { aplicacion } = montar(almacenamientosConAnaFueraDeLaTolerancia());
      await navegarA("Participantes");
      hacerClic("Registrar participante");
      completar("Nombre", "ana", dialogoAbierto());
      hacerClic("Guardar", dialogoAbierto());

      hacerClic("No, es otra persona", dialogoAbierto());
      expect(textoDe(dialogoAbierto())).toContain("Ya hay alguien con el nombre ana. Escribí otro nombre.");
      completar("Nombre", "ana g", dialogoAbierto());
      hacerClic("Guardar", dialogoAbierto());
      hacerClic("Marcar como cobrado ($ 1.000)", dialogoAbierto());

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.grupo().participante("ana g")?.estado()).toBe("participando");
      expect(aplicacion.grupo().participante("ana")?.estado()).toBe("inactivo");
    });

    it("registrar el nombre de alguien que participa pide otro nombre", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      await navegarA("Participantes");
      hacerClic("Registrar participante");
      completar("Nombre", "beto", dialogoAbierto());

      hacerClic("Guardar", dialogoAbierto());

      expect(textoDe(dialogoAbierto().querySelector("[role=alert]")!)).toBe(
        "Ya hay alguien con el nombre beto. Escribí otro nombre.",
      );
      expect(nombresDeParticipantes(aplicacion)).toEqual(["ana", "beto", "carla", "dani"]);
    });

    it("quien tiene la garantía incompleta figura entre quienes participan con ese estado", async () => {
      montar(almacenamientosConGarantiasIncompletas());

      await navegarA("Participantes");

      expect(filasDeQuienesParticipan()).toContainEqual(["beto", "garantía incompleta", ""]);
    });

    it("registrar el nombre de alguien con la garantía incompleta pide otro nombre", async () => {
      montar(almacenamientosConGarantiasIncompletas());
      await navegarA("Participantes");
      hacerClic("Registrar participante");
      completar("Nombre", "beto", dialogoAbierto());

      hacerClic("Guardar", dialogoAbierto());

      expect(textoDe(dialogoAbierto().querySelector("[role=alert]")!)).toBe(
        "Ya hay alguien con el nombre beto. Escribí otro nombre.",
      );
    });

    it("quien superó la tolerancia de faltas figura entre quienes ya no participan, para reingresarlo, y no entre quienes participan", async () => {
      montar(almacenamientosConAnaFueraDeLaTolerancia());

      await navegarA("Participantes");

      expect(filasDeQuienesYaNoParticipan()).toEqual([["ana", "Reingresar"]]);
      expect(filasDeQuienesParticipan().map(([nombre]) => nombre)).toEqual(["beto", "carla", "dani"]);
    });

    it("las faltas de un inactivo se cuentan contra la tolerancia de las reglas vigentes", async () => {
      const almacenamientos = almacenamientosConAnaInactiva();
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), toleranciaDeFaltas: 3 }));
      montar(almacenamientos);

      await navegarA("Participantes");

      expect(textosDeLasCeldas(fila("ana"))).toEqual(["ana", "inactivo (1/3 faltas)", ""]);
    });

    it("sin nadie que participe dice que todavía no hay participantes registrados, y no ofrece registrar un encuentro", async () => {
      montar(almacenamientosConGrupoSinParticipantes());

      await navegarA("Participantes");

      expect(hayElementoConTexto("p", "Todavía no hay participantes registrados en el grupo")).toBe(true);
      expect(document.querySelector("table")).toBeNull();
      expect(hayElementoConTexto("button", "Registrar un encuentro")).toBe(false);
    });
  });

  describe("pantalla de caja", () => {
    it.each([
      {
        caso: "lo cobrado menos lo pagado",
        almacenamientos: almacenamientosConAnaInactiva,
        primerosTotales: ["En caja $ 4.000", "Saldos a favor por pagar $ 1.000"],
      },
      {
        caso: "$ 0 sin movimientos",
        almacenamientos: almacenamientosConGrupoSinParticipantes,
        primerosTotales: ["En caja $ 0"],
      },
    ])(
      "la caja muestra antes que los demás totales cuánta plata hay en caja: $caso",
      async ({ almacenamientos, primerosTotales }) => {
        montar(almacenamientos());

        await navegarA("Caja");

        const parrafos = [...document.querySelectorAll("section > p")].map(textoDe);
        expect(parrafos.slice(0, primerosTotales.length)).toEqual(primerosTotales);
      },
    );

    it("la caja muestra el saldo a favor de cada uno y el total por pagar, y no muestra garantías por completar si no hay ninguna", async () => {
      const almacenamientos = almacenamientosConAnaInactiva(); // beto recibe 334, carla y dani 333
      nuevaAplicacion(almacenamientos).registrarEncuentro(dia(3), ["dani", "carla"], ["ana", "beto"]); // carla y dani reciben 500
      montar(almacenamientos);

      await navegarA("Caja");

      expect(buscar("p", (texto) => texto.startsWith("Garantías por completar"), document)).toBeUndefined();
      expect(hayElementoConTexto("p", "Saldos a favor por pagar $ 2.000")).toBe(true);
      expect(filasDe(elementoConTexto("caption", "Saldos").parentElement!)).toEqual([
        ["beto", "inactivo", "+$ 334", "Pagar saldo a favor"],
        ["carla", "participando", "+$ 833", "Pagar saldo a favor"],
        ["dani", "participando", "+$ 833", "Pagar saldo a favor"],
      ]);
    });

    it("quien tiene la garantía incompleta y saldo a favor muestra las dos cosas, dice si su saldo a favor la cubre, y cuenta en los dos totales, cada uno aparte", async () => {
      const almacenamientos = almacenamientosConAnaInactiva(); // beto recibe 334, carla y dani 333
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1334 }));
      montar(almacenamientos);

      await navegarA("Caja");

      expect(hayElementoConTexto("p", "Garantías por completar $ 1.002")).toBe(true);
      expect(hayElementoConTexto("p", "Saldos a favor por pagar $ 1.000")).toBe(true);
      expect(filasDe(elementoConTexto("caption", "Saldos").parentElement!)).toEqual([
        [
          "beto",
          "garantía incompleta (la cubre su saldo a favor)",
          "−$ 334, +$ 334",
          "Cobrar garantía Pagar saldo a favor",
        ],
        ["carla", "garantía incompleta", "−$ 334, +$ 333", "Cobrar garantía Pagar saldo a favor"],
        ["dani", "garantía incompleta", "−$ 334, +$ 333", "Cobrar garantía Pagar saldo a favor"],
      ]);
      expect(textoDe(fila("beto").querySelector(".falta")!)).toBe("−$ 334");
      expect(textoDe(fila("beto").querySelector(".a-favor")!)).toBe("+$ 334");
    });

    it("cobrar la garantía desde la caja cobra lo que falta para completarla", async () => {
      const { aplicacion } = montar(almacenamientosConGarantiasIncompletas());
      await navegarA("Caja");

      hacerClic("Cobrar garantía", fila("beto"));
      expect(textoDe(dialogoAbierto().querySelector("h3")!)).toBe("Cobrar la garantía a beto");
      expect(textoDe(dialogoAbierto())).toContain(
        "Hay que cobrarle $ 500 para completar la garantía de $ 1.500. Puede volver a asistir.",
      );
      hacerClic("Marcar como cobrado ($ 500)", dialogoAbierto());

      expect(aplicacion.grupo().participante("beto")?.garantia()).toBe(1500);
      expect(hayElementoConTexto("p", "Garantías por completar $ 1.000")).toBe(true);
      expect(textosDeLasCeldas(fila("carla"))).toEqual(["carla", "garantía incompleta", "−$ 500", "Cobrar garantía"]);
      expect(textoDe(fila("carla").querySelector(".falta")!)).toBe("−$ 500");
    });

    it("a quien tiene saldo a favor que cubre lo que le falta de la garantía se la completa con él, sin cobrarle nada", async () => {
      const almacenamientos = almacenamientosConAnaInactiva(); // beto recibe 334
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1300 }));
      const { aplicacion } = montar(almacenamientos);
      await navegarA("Caja");

      hacerClic("Cobrar garantía", fila("beto"));
      expect(textoDe(dialogoAbierto())).toContain(
        "Le faltan $ 300 para completar la garantía de $ 1.300. Lo cubre su saldo a favor: no hay que cobrarle nada.",
      );
      hacerClic("Marcar como cobrado (desde saldo a favor)", dialogoAbierto());

      expect(aplicacion.grupo().puedeAsistir(aplicacion.grupo().participante("beto")!)).toBe(true);
      expect(textosDeLasCeldas(fila("beto"))).toEqual(["beto", "participando", "+$ 34", "Pagar saldo a favor"]);
    });

    it("pagar el saldo a favor lo deja en cero y queda entre los movimientos como plata que sale de la caja", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva()); // beto recibe 334
      await navegarA("Caja");

      hacerClic("Pagar saldo a favor", fila("beto"));
      expect(textoDe(dialogoAbierto().querySelector("h3")!)).toBe("Pagarle a beto su saldo a favor");
      expect(textoDe(dialogoAbierto())).toContain("Hay que pagarle $ 334.");
      hacerClic("Marcar como pagado ($ 334)", dialogoAbierto());

      expect(aplicacion.grupo().caja().saldoAFavorDe("beto")).toBe(0);
      const movimientos = elementoConTexto("summary", "Movimientos").parentElement!;
      expect(filasDe(movimientos)).toEqual([
        [fechaYHora(ahora()), "beto", "−$ 334"],
        ...["dani", "carla", "beto", "ana"].map((nombre) => [fechaYHora(dia(1)), nombre, "+$ 1.000"]),
      ]);
      expect([...movimientos.querySelectorAll(".salida")].map(textoDe)).toEqual(["−$ 334"]);
      expect([...movimientos.querySelectorAll(".entrada")].map(textoDe)).toEqual(Array(4).fill("+$ 1.000"));
    });

    it("sin saldos dice que no hay nada para cobrar ni pagar", async () => {
      montar(almacenamientosConGrupoSinParticipantes());

      await navegarA("Caja");

      expect(hayElementoConTexto("p", "No hay nada para cobrar ni pagar")).toBe(true);
      expect(document.querySelector("table")).toBeNull();
    });
  });

  describe("pantalla del encuentro", () => {
    it("antes de empezar el encuentro sólo se puede empezarlo", () => {
      montar(almacenamientosConAnaInactiva());

      const botones = [...document.querySelectorAll("main button")].map(textoDe);

      expect(botones).toEqual(["Registrar un encuentro"]);
      expect(document.querySelector("main table")).toBeNull();
    });

    it("empezar el encuentro abre la lista de asistencia sin nadie marcado", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());

      hacerClic("Registrar un encuentro");

      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(true);
      expect([...document.querySelectorAll("main th")].map(textoDe)).toEqual(["Presente", "Nombre", "Estado", ""]);
      expect(casillaDeAsistencia("beto").checked).toBe(false);
      expect(hayElementoConTexto("button", "Registrar un encuentro")).toBe(false);
    });

    it("registrar el encuentro toma como presentes a los marcados, incluso a un inactivo al que se le cobró la garantía durante el encuentro, descarta la lista de asistencia y pasa al historial", () => {
      const { aplicacion, almacenamientos } = montar(almacenamientosConAnaInactiva());
      expect(pantallaActual()).toBe("Encuentro");

      hacerClic("Registrar un encuentro");
      casillaDeAsistencia("beto").click();
      casillaDeAsistencia("carla").click();
      expect(casillaDeAsistencia("ana").disabled).toBe(true);
      hacerClic("Cobrar garantía y habilitar", fila("ana"));
      expect(textoDe(dialogoAbierto())).toContain("Hay que cobrarle $ 1.000 de garantía.");
      hacerClic("Marcar como cobrado ($ 1.000)", dialogoAbierto());
      expect(casillaDeAsistencia("ana").disabled).toBe(false);
      expect(casillaDeAsistencia("ana").checked).toBe(true);
      hacerClic("Guardar encuentro");
      expect(textoDe(dialogoAbierto())).toContain("Quedan ausentes: dani.");
      hacerClic("Guardar", dialogoAbierto());

      const [, encuentro] = aplicacion.grupo().encuentros();
      expect(encuentro.fecha()).toEqual(ahora());
      expect(encuentro.asistentes()).toEqual(new Set(["beto", "carla", "ana"]));
      expect(aplicacion.grupo().participante("dani")?.estado()).toBe("inactivo");
      expect(almacenamientos.planilla.leer()).toBeUndefined();
      expect(pantallaActual()).toBe("Historial");
      expect(filasDe(document.querySelector("main")!)[0]).toEqual([
        fechaYHora(ahora()),
        "Encuentro con 3/4 presentes",
        "Ver Deshacer",
      ]);
    });

    it("descartar el encuentro sin nadie marcado no pide confirmación", () => {
      const { aplicacion, almacenamientos } = montar(almacenamientosConAnaInactiva());
      hacerClic("Registrar un encuentro");

      hacerClic("Descartar");

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(false);
      expect(almacenamientos.planilla.leer()).toBeUndefined();
      expect(hayElementoConTexto("button", "Registrar un encuentro")).toBe(true);
    });

    it("descartar el encuentro con alguien marcado pide confirmación antes de perder las marcas", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      hacerClic("Registrar un encuentro");
      casillaDeAsistencia("beto").click();

      hacerClic("Descartar");
      expect(textoDe(dialogoAbierto().querySelector("h3")!)).toBe("¿Descartar el encuentro empezado?");
      expect(textoDe(dialogoAbierto())).toContain("Se van a perder las marcas de asistencia.");
      hacerClic("Sí, descartar", dialogoAbierto());

      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(false);
      expect(hayElementoConTexto("button", "Registrar un encuentro")).toBe(true);
    });

    it("volver de la confirmación de descarte conserva la lista de asistencia con sus marcas", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      hacerClic("Registrar un encuentro");
      casillaDeAsistencia("beto").click();
      hacerClic("Descartar");

      hacerClic("No, volver", dialogoAbierto());

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(true);
      expect(casillaDeAsistencia("beto").checked).toBe(true);
    });

    it("la confirmación del registro dice que el encuentro lleva la fecha del momento de registrarlo", () => {
      montar(almacenamientosConAnaInactiva());
      hacerClic("Registrar un encuentro");
      casillaDeAsistencia("beto").click();

      hacerClic("Guardar encuentro");

      expect(textoDe(dialogoAbierto())).toContain(`Se va a guardar el encuentro con fecha ${fechaYHora(ahora())}.`);
    });

    it("no se puede registrar el encuentro sin asistentes: en vez de pedir confirmación, lo avisa", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      hacerClic("Registrar un encuentro");

      hacerClic("Guardar encuentro");
      expect(textoDe(dialogoAbierto().querySelector("h3")!)).toBe("Guardar encuentro");
      expect(textoDe(dialogoAbierto().querySelector("p")!)).toBe("No se puede guardar el encuentro sin asistentes.");
      expect([...dialogoAbierto().querySelectorAll("button")].map(textoDe)).toEqual(["Volver"]);
      hacerClic("Volver", dialogoAbierto());

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(true);
      expect(aplicacion.grupo().encuentros()).toHaveLength(1);
    });

    it("la confirmación del registro nombra a los posibles asistentes sin marcar, incluso a un inactivo que no superó la tolerancia", () => {
      const almacenamientos = almacenamientosConAnaInactiva();
      const preparacion = nuevaAplicacion(almacenamientos);
      ingresarCobrandoLaGarantia(preparacion, "eva", dia(2));
      preparacion.registrarEncuentro(dia(3), ["beto", "carla", "dani"], ["ana", "eva"]);
      preparacion.registrarEncuentro(dia(4), ["beto", "carla", "dani"], ["ana", "eva"]); // ana supera la tolerancia y eva no
      montar(almacenamientos);

      hacerClic("Registrar un encuentro");
      casillaDeAsistencia("beto").click();
      hacerClic("Guardar encuentro");

      expect(textoDe(dialogoAbierto())).toContain("Quedan ausentes: carla, dani, eva.");
      expect(textoDe(dialogoAbierto())).not.toContain("ana");
    });

    it("si sólo quedan sin marcar quienes superaron la tolerancia, la confirmación del registro dice que nadie queda ausente", () => {
      montar(almacenamientosConAnaFueraDeLaTolerancia());

      hacerClic("Registrar un encuentro");
      ["beto", "carla", "dani"].forEach((nombre) => casillaDeAsistencia(nombre).click());
      hacerClic("Guardar encuentro");

      expect(textoDe(dialogoAbierto())).toContain("Nadie queda ausente.");
    });

    it("la lista de asistencia sobrevive a una recarga y vuelve a abrir la pantalla del encuentro", () => {
      const almacenamientos = almacenamientosConAnaInactiva();
      montar(almacenamientos);
      hacerClic("Registrar un encuentro");
      casillaDeAsistencia("beto").click();
      almacenamientos.pantalla.guardar("participantes");

      recargar(almacenamientos);

      expect(pantallaActual()).toBe("Encuentro");
      expect(casillaDeAsistencia("beto").checked).toBe(true);
      expect(casillaDeAsistencia("carla").checked).toBe(false);
    });

    it("si vino alguien nuevo, después de registrarlo se le cobra la garantía y queda marcado como presente", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      hacerClic("Registrar un encuentro");
      hacerClic("Registrar nuevo participante");
      completar("Nombre", "eva", dialogoAbierto());

      hacerClic("Guardar", dialogoAbierto());
      expect(textoDe(dialogoAbierto())).toContain(
        "Hay que cobrarle $ 1.000 de garantía. Queda presente en este encuentro.",
      );
      hacerClic("Marcar como cobrado ($ 1.000)", dialogoAbierto());

      expect(aplicacion.grupo().participante("eva")?.estado()).toBe("participando");
      expect(casillaDeAsistencia("eva").checked).toBe(true);
    });

    it("si vino alguien nuevo y se elige «Cobrar después», queda inactivo en la lista de asistencia, para cobrarle la garantía y habilitarlo", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      hacerClic("Registrar un encuentro");
      hacerClic("Registrar nuevo participante");
      completar("Nombre", "eva", dialogoAbierto());
      hacerClic("Guardar", dialogoAbierto());

      hacerClic("Cobrar después", dialogoAbierto());

      expect(aplicacion.grupo().participante("eva")?.estado()).toBe("inactivo");
      expect(textosDeLasCeldas(fila("eva"))).toEqual([
        "",
        "eva",
        "inactivo (0/2 faltas)",
        "Cobrar garantía y habilitar",
      ]);
    });

    it("si vuelve alguien que ya no participa y es la misma persona, se le cobra la garantía y queda marcado como presente", () => {
      const { aplicacion } = montar(almacenamientosConAnaFueraDeLaTolerancia());
      hacerClic("Registrar un encuentro");

      hacerClic("Registrar nuevo participante");
      completar("Nombre", "ana", dialogoAbierto());
      hacerClic("Guardar", dialogoAbierto());
      hacerClic("Marcar como cobrado ($ 1.000)", dialogoAbierto());

      expect(aplicacion.grupo().participante("ana")?.estado()).toBe("participando");
      expect(casillaDeAsistencia("ana").checked).toBe(true);
    });

    it("un inactivo figura en la lista de asistencia con sus faltas contra la tolerancia", () => {
      montar(almacenamientosConAnaInactiva());

      hacerClic("Registrar un encuentro");

      expect(textosDeLasCeldas(fila("ana"))).toEqual([
        "",
        "ana",
        "inactivo (1/2 faltas)",
        "Cobrar garantía y habilitar",
      ]);
    });

    it("si vino alguien nuevo con el nombre de alguien que puede asistir, pide marcarlo en la lista de asistencia u otro nombre", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      hacerClic("Registrar un encuentro");
      hacerClic("Registrar nuevo participante");
      completar("Nombre", "beto", dialogoAbierto());

      hacerClic("Guardar", dialogoAbierto());

      expect(textoDe(dialogoAbierto().querySelector("[role=alert]")!)).toBe(
        "beto ya está en la lista de asistencia: marcala ahí. Si es otra persona, escribí otro nombre.",
      );
      expect(nombresDeParticipantes(aplicacion)).toEqual(["ana", "beto", "carla", "dani"]);
    });

    it("si vino alguien nuevo con el nombre de alguien con la garantía incompleta, pide completarla en la lista de asistencia u otro nombre", () => {
      montar(almacenamientosConGarantiasIncompletas());
      hacerClic("Registrar un encuentro");
      hacerClic("Registrar nuevo participante");
      completar("Nombre", "beto", dialogoAbierto());

      hacerClic("Guardar", dialogoAbierto());

      expect(textoDe(dialogoAbierto().querySelector("[role=alert]")!)).toBe(
        "beto ya está en la lista de asistencia: completá su garantía ahí. Si es otra persona, escribí otro nombre.",
      );
    });

    it("si vino alguien nuevo con el nombre de un inactivo de la lista de asistencia, pregunta si es la misma persona", () => {
      montar(almacenamientosConAnaInactiva());
      hacerClic("Registrar un encuentro");
      hacerClic("Registrar nuevo participante");
      completar("Nombre", "ana", dialogoAbierto());

      hacerClic("Guardar", dialogoAbierto());

      expect(textoDe(dialogoAbierto())).toContain(
        "Ya hay alguien con el nombre ana. ¿Es la misma persona? En ese caso, hay que cobrarle $ 1.000 de garantía.",
      );
    });

    it("a quien tiene la garantía incompleta se le cobra la diferencia para habilitarlo, y queda marcado como presente", () => {
      const { aplicacion } = montar(almacenamientosConGarantiasIncompletas());
      hacerClic("Registrar un encuentro");

      hacerClic("Cobrar garantía y habilitar", fila("beto"));
      expect(textoDe(dialogoAbierto().querySelector("h3")!)).toBe("Cobrar la garantía a beto");
      expect(textoDe(dialogoAbierto())).toContain(
        "Hay que cobrarle $ 500 para completar la garantía de $ 1.500. Queda presente en este encuentro.",
      );
      hacerClic("Marcar como cobrado ($ 500)", dialogoAbierto());

      expect(aplicacion.grupo().participante("beto")?.garantia()).toBe(1500);
      expect(casillaDeAsistencia("beto").checked).toBe(true);
      expect(textosDeLasCeldas(fila("carla"))).toEqual([
        "",
        "carla",
        "garantía incompleta",
        "Cobrar garantía y habilitar",
      ]);
    });

    it("a quien tiene saldo a favor se le cobra la garantía en parte con él, y el resto en efectivo", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactivaConSaldoAFavor());
      hacerClic("Registrar un encuentro");

      hacerClic("Cobrar garantía y habilitar", fila("ana"));
      expect(textoDe(dialogoAbierto())).toContain(
        "Hay que cobrarle $ 500 en efectivo; los otros $ 500 de la garantía de $ 1.000 salen de su saldo a favor.",
      );
      hacerClic("Marcar como cobrado ($ 500)", dialogoAbierto());

      expect(aplicacion.grupo().caja().movimientos().at(-1)?.monto()).toBe(500);
      expect(casillaDeAsistencia("ana").checked).toBe(true);
    });

    it("a quien tiene saldo a favor que cubre toda la garantía no se le cobra nada en efectivo", () => {
      const almacenamientos = almacenamientosConAnaInactivaConSaldoAFavor();
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 400 }));
      const { aplicacion } = montar(almacenamientos);
      hacerClic("Registrar un encuentro");

      hacerClic("Cobrar garantía y habilitar", fila("ana"));
      expect(textoDe(dialogoAbierto())).toContain(
        "La garantía de $ 400 la cubre su saldo a favor: no hay que cobrarle nada.",
      );
      hacerClic("Marcar como cobrado (desde saldo a favor)", dialogoAbierto());

      expect(aplicacion.grupo().caja().movimientos()).toHaveLength(3);
      expect(casillaDeAsistencia("ana").checked).toBe(true);
    });

    it("a quien tiene la garantía incompleta y saldo a favor se le cobra la diferencia en parte con él", () => {
      const almacenamientos = almacenamientosConAnaInactiva(); // beto recibe 334
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1500 }));
      const { aplicacion } = montar(almacenamientos);
      hacerClic("Registrar un encuentro");

      hacerClic("Cobrar garantía y habilitar", fila("beto"));
      expect(textoDe(dialogoAbierto())).toContain(
        "Le faltan $ 500 para completar la garantía de $ 1.500. Hay que cobrarle $ 166 en efectivo; los otros $ 334 salen de su saldo a favor.",
      );
      hacerClic("Marcar como cobrado ($ 166)", dialogoAbierto());

      expect(aplicacion.grupo().caja().movimientos().at(-1)?.monto()).toBe(166);
      expect(casillaDeAsistencia("beto").checked).toBe(true);
    });

    it("a un presente se le puede pagar su saldo a favor desde el encuentro, con la misma confirmación que en la caja", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva()); // beto recibe 334
      hacerClic("Registrar un encuentro");
      casillaDeAsistencia("beto").click();

      hacerClic("Pagarle $ 334", fila("beto"));
      expect(textoDe(dialogoAbierto().querySelector("h3")!)).toBe("Pagarle a beto su saldo a favor");
      expect(textoDe(dialogoAbierto())).toContain("Hay que pagarle $ 334.");
      hacerClic("Marcar como pagado ($ 334)", dialogoAbierto());

      expect(aplicacion.grupo().caja().saldoAFavorDe("beto")).toBe(0);
      expect(casillaDeAsistencia("beto").checked).toBe(true);
    });

    it("sin posibles asistentes dice que todavía no hay participantes registrados", async () => {
      montar(almacenamientosConGrupoSinParticipantes());
      await navegarA("Encuentro");

      hacerClic("Registrar un encuentro");

      expect(hayElementoConTexto("p", "Todavía no hay participantes registrados en el grupo")).toBe(true);
      expect(document.querySelector("table")).toBeNull();
    });
  });

  describe("pantalla de reglas", () => {
    it("las reglas cambiadas rigen desde el momento del cambio", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      await navegarA("Reglas");
      expect(hayEtiqueta("Rige desde")).toBe(false);

      completar("¿De cuánto es la desentrada?", "1500");
      hacerClic("Guardar reglas");
      hacerClic("Confirmar", dialogoAbierto());

      expect(aplicacion.grupo().reglas().desentrada()).toBe(1500);
      expect(aplicacion.grupo().reglas().rigeDesde()).toEqual(ahora());
      const versiones = elementoConTexto("summary", "Versiones anteriores").parentElement!;
      expect([...versiones.querySelectorAll("th")].map(textoDe)).toEqual(["Desde", "Tolerancia", "Desentrada"]);
    });

    it("cambiar las reglas pide confirmar antes, diciendo quiénes deben completar la garantía para poder asistir y quiénes quedan con saldo a favor", async () => {
      const almacenamientos = almacenamientosConGarantiasIncompletas();
      ingresarCobrandoLaGarantia(nuevaAplicacion(almacenamientos), "eli", dia(3));
      const { aplicacion } = montar(almacenamientos);
      await navegarA("Reglas");
      completar("¿De cuánto es la desentrada?", "1200");

      hacerClic("Guardar reglas");

      expect(textoDe(dialogoAbierto())).toContain(
        "La desentrada pasa de $ 1.500 a $ 1.200. beto, carla y dani deben completar $ 200; hasta entonces no pueden asistir. eli queda con $ 300 a favor.",
      );
      expect(aplicacion.grupo().reglas().desentrada()).toBe(1500);
    });

    it("cambiar las reglas avisa a quiénes les alcanza el saldo a favor para cubrir lo que les falta", async () => {
      montar(almacenamientosConAnaInactiva()); // beto recibe 334, carla y dani 333
      await navegarA("Reglas");
      completar("¿De cuánto es la desentrada?", "1334");

      hacerClic("Guardar reglas");

      expect(textoDe(dialogoAbierto())).toContain(
        "carla y dani deben completar $ 334; hasta entonces no pueden asistir. beto debe completar $ 334, que puede cubrir con su saldo a favor; hasta entonces no puede asistir.",
      );
    });

    it("cambiar las reglas sin que nadie tenga que completar la garantía ni quede con saldo a favor avisa que no cambia la plata de nadie", async () => {
      montar(almacenamientosConGarantiasIncompletas());
      await navegarA("Reglas");
      completar("¿Hasta cuántas faltas seguidas sigue apareciendo alguien en la lista de asistencia?", "3");

      hacerClic("Guardar reglas");

      expect(textoDe(dialogoAbierto())).toContain(
        "La tolerancia de faltas pasa de 2 a 3. No cambia la plata de nadie.",
      );
    });

    it("cambiar las reglas por otras iguales avisa que quedan iguales", async () => {
      montar(almacenamientosConGarantiasIncompletas());
      await navegarA("Reglas");

      hacerClic("Guardar reglas");

      expect(textoDe(dialogoAbierto().querySelector("p")!)).toBe("Las reglas quedan iguales.");
    });

    it("la tolerancia se cuenta en faltas seguidas y se explica junto a su valor vigente", async () => {
      const almacenamientos = almacenamientosConAnaInactiva();
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), toleranciaDeFaltas: 1 }));
      montar(almacenamientos);

      await navegarA("Reglas");

      const valorVigente = elementoConTexto("dt", "Tolerancia de faltas").nextElementSibling!;
      expect(valorVigente.firstChild?.textContent).toBe("1 falta seguida");
      expect(textoDe(valorVigente.querySelector("small")!)).toBe(
        "Quienes falten más veces dejan de aparecer en la lista de asistencia.",
      );
      expect(filasDe(elementoConTexto("summary", "Versiones anteriores").parentElement!)).toEqual([
        [fechaYHora(dia(1)), "2 faltas seguidas", "$ 1.000"],
      ]);
    });

    it("la desentrada se explica junto a su valor vigente, y no otra vez en el campo para cambiarla", async () => {
      montar(almacenamientosConAnaInactiva());

      await navegarA("Reglas");

      expect(textoDe(elementoConTexto("dt", "Desentrada").nextElementSibling!)).toContain(explicacionDeLaDesentrada);
      const cambio = elementoConTexto("summary", "Cambiar reglas").parentElement!;
      expect(textoDe(etiqueta("¿De cuánto es la desentrada?", cambio)!)).not.toContain(explicacionDeLaDesentrada);
    });
  });

  describe("pantalla del historial", () => {
    it("deshacer el registro de un encuentro restaura su lista de asistencia", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      await navegarA("Historial");
      expect(pantallaActual()).toBe("Historial");

      hacerClic("Deshacer");

      expect(aplicacion.grupo().encuentros()).toEqual([]);
      expect(pantallaActual()).toBe("Encuentro");
      expect(marcadosComoPresentes(["ana", "beto", "carla", "dani"])).toEqual(["beto", "carla", "dani"]);
    });

    it("deshacer el registro de un encuentro con una lista de asistencia empezada que tiene marcas pide confirmación", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactivaYUnaPlanillaCon(["beto"]));
      await navegarA("Historial");

      hacerClic("Deshacer");

      expect(textoDe(dialogoAbierto().querySelector("h3")!)).toBe("¿Deshacer el encuentro?");
      expect(textoDe(dialogoAbierto())).toContain(
        "Hay un encuentro empezado. Sus marcas de asistencia se van a reemplazar por las del encuentro deshecho.",
      );
      expect(aplicacion.grupo().encuentros()).toHaveLength(1);
      expect(aplicacion.planillaDeAsistencia().asistentes()).toEqual(["beto"]);
    });

    it("confirmar que se deshace el encuentro reemplaza la lista de asistencia empezada por la del encuentro deshecho", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactivaYUnaPlanillaCon(["beto"]));
      await navegarA("Historial");
      hacerClic("Deshacer");

      hacerClic("Sí, deshacer", dialogoAbierto());

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.grupo().encuentros()).toEqual([]);
      expect(pantallaActual()).toBe("Encuentro");
      expect(marcadosComoPresentes(["ana", "beto", "carla", "dani"])).toEqual(["beto", "carla", "dani"]);
    });

    it("volver de la confirmación de deshacer el encuentro conserva la lista de asistencia empezada", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactivaYUnaPlanillaCon(["beto"]));
      await navegarA("Historial");
      hacerClic("Deshacer");

      hacerClic("No, volver", dialogoAbierto());

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.grupo().encuentros()).toHaveLength(1);
      expect(aplicacion.planillaDeAsistencia().asistentes()).toEqual(["beto"]);
      expect(pantallaActual()).toBe("Historial");
    });

    it("deshacer el registro de un encuentro con una lista de asistencia empezada sin marcas no pide confirmación", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactivaYUnaPlanillaCon([]));
      await navegarA("Historial");

      hacerClic("Deshacer");

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.grupo().encuentros()).toEqual([]);
      expect(pantallaActual()).toBe("Encuentro");
      expect(marcadosComoPresentes(["ana", "beto", "carla", "dani"])).toEqual(["beto", "carla", "dani"]);
    });

    it("deshacer un comando que no es un registro de encuentro, con una lista de asistencia empezada, no pide confirmación y sigue en el historial", async () => {
      const almacenamientos = almacenamientosConAnaInactivaYUnaPlanillaCon(["beto"]);
      nuevaAplicacion(almacenamientos).cobrarGarantia("ana", dia(3));
      montar(almacenamientos);
      await navegarA("Historial");

      hacerClic("Deshacer");

      expect(hayDialogoAbierto()).toBe(false);
      expect(textoDe(document.querySelector("main")!)).not.toContain(fechaYHora(dia(3)));
      expect(pantallaActual()).toBe("Historial");
    });

    it("deshacer un comando que no es un registro de encuentro, sin lista de asistencia empezada, sigue en el historial", async () => {
      const almacenamientos = almacenamientosConAnaInactiva();
      nuevaAplicacion(almacenamientos).cobrarGarantia("ana", dia(3));
      montar(almacenamientos);
      await navegarA("Historial");

      hacerClic("Deshacer");

      expect(pantallaActual()).toBe("Historial");
    });

    it("un encuentro registrado dice cuántos vinieron de los posibles asistentes, y su detalle quién estuvo presente y quién ausente", async () => {
      montar(almacenamientosConAnaInactiva());
      await navegarA("Historial");

      hacerClic("Ver", fila("Encuentro con 3/4 presentes"));
      expect(textoDe(dialogoAbierto().querySelector("h3")!)).toBe(`Encuentro del ${fechaYHora(dia(2))}`);
      expect([...dialogoAbierto().querySelectorAll("th")].map(textoDe)).toEqual(["Nombre", "Asistencia"]);
      expect(filasDe(dialogoAbierto())).toEqual([
        ["ana", "ausente"],
        ["beto", "presente"],
        ["carla", "presente"],
        ["dani", "presente"],
      ]);
      hacerClic("Cerrar", dialogoAbierto());

      expect(document.querySelector("dialog")).toBeNull();
    });

    it("importar en un dispositivo nuevo lo exportado en otro, tras avisar que no se puede deshacer, reproduce los mismos participantes", async () => {
      const { aplicacion: original } = montar(almacenamientosConAnaInactiva());
      await navegarA("Historial");
      const exportado = await exportar();
      const almacenamientos = nuevosAlmacenamientos();
      nuevaAplicacion(almacenamientos).crearGrupo("Otro grupo", reglas());
      const { aplicacion } = recargar(almacenamientos);
      await navegarA("Historial");

      elegirArchivo("Importar", exportado);
      await vi.waitFor(() => dialogoAbierto());
      expect(textoDe(dialogoAbierto().querySelector("h3")!)).toBe("¿Reemplazar los datos?");
      expect(textoDe(dialogoAbierto())).toContain(
        'Se va a reemplazar todo lo guardado en este dispositivo por el contenido de "bitacora.json" (no se puede deshacer).',
      );
      hacerClic("Reemplazar", dialogoAbierto());

      expect(aplicacion.grupo().nombre()).toBe("Fútbol de los jueves");
      expect(nombresDeParticipantes(aplicacion)).toEqual(nombresDeParticipantes(original));
      expect(aplicacion.grupo().participante("ana")?.estado()).toBe("inactivo");
      expect(textoDe(document.querySelector("h1")!)).toBe("Fútbol de los jueves");
    });

    it("no se puede importar un archivo que no es una copia de seguridad, y se explica con su detalle técnico", async () => {
      const almacenamientos = almacenamientosConAnaInactivaYUnaPlanillaCon(["beto"]);
      const guardado = almacenamientos.bitacora.leer();
      const { aplicacion } = montar(almacenamientos);
      await navegarA("Historial");
      elegirArchivo("Importar", "esto no es JSON");
      await vi.waitFor(() => dialogoAbierto());

      hacerClic("Reemplazar", dialogoAbierto());

      const error = dialogoAbierto().querySelector("[role=alert]")!;
      expect(error.firstChild?.textContent).toBe(
        "El archivo no es una copia de seguridad de Desentradas, o está dañado.",
      );
      expect(textoDe(error.querySelector("small")!)).toBe("Formato inválido: el texto no es JSON");
      expect(almacenamientos.bitacora.leer()).toBe(guardado);
      expect(aplicacion.planillaDeAsistencia().asistentes()).toEqual(["beto"]);
    });

    it.each([
      {
        caso: "anterior de la app",
        version: 1,
        explicacion: "Esta copia de seguridad es de una versión anterior de la app, y no se puede importar.",
      },
      {
        caso: "más nueva de la app",
        version: 4,
        explicacion:
          "Esta copia de seguridad es de una versión más nueva de la app. Recargá la página para actualizarla e intentá de nuevo.",
      },
    ])(
      "no se puede importar una copia de seguridad de una versión $caso, y se explica por qué",
      async ({ version, explicacion }) => {
        montar(almacenamientosConGrupoSinParticipantes());
        await navegarA("Historial");
        elegirArchivo("Importar", JSON.stringify({ version, comandos: [] }));
        await vi.waitFor(() => dialogoAbierto());

        hacerClic("Reemplazar", dialogoAbierto());

        expect(dialogoAbierto().querySelector("[role=alert]")!.firstChild?.textContent).toBe(explicacion);
      },
    );

    it("si no se puede leer el archivo elegido para importar, pide elegirlo de nuevo", async () => {
      montar(almacenamientosConGrupoSinParticipantes());
      await navegarA("Historial");
      const lectura = vi.spyOn(Blob.prototype, "text").mockRejectedValueOnce(new Error("Sin permiso"));

      elegirArchivo("Importar", "{}");

      await vi.waitFor(() =>
        expect(hayElementoConTexto("[role=alert]", "No se pudo leer el archivo. Probá elegirlo de nuevo.")).toBe(true),
      );
      expect(hayDialogoAbierto()).toBe(false);
      lectura.mockRestore();
    });
  });
});
