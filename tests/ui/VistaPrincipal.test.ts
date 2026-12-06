// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AlmacenamientoEnMemoria } from "../../src/app/AlmacenamientoEnMemoria.ts";
import type { Aplicacion } from "../../src/app/Aplicacion.ts";
import { fechaYHora } from "../../src/app/Formato.ts";
import { type NombreDePantalla, VistaPrincipal } from "../../src/ui/VistaPrincipal.ts";
import {
  ahora,
  aplicacionConGrupo,
  ingresarCobrandoLaGarantia,
  nombresDe,
  nuevaAplicacion,
  participanteDe,
  registrarEncuentroEntre,
} from "../app/factories.ts";
import { dia, reglas, saldoAFavorDe } from "../models/factories.ts";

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
  registrarEncuentroEntre(aplicacion, dia(2), ["beto", "carla", "dani"], ["ana"]);
  return almacenamientos;
};

const almacenamientosConAnaInactivaYUnaPlanillaCon = (presentes: string[]) => {
  const almacenamientos = almacenamientosConAnaInactiva();
  const aplicacion = nuevaAplicacion(almacenamientos);
  const planilla = aplicacion.empezarPlanillaDeAsistencia();
  presentes.forEach((nombre) => planilla.marcarComoPresente(participanteDe(aplicacion, nombre)));
  return almacenamientos;
};

const almacenamientosConGarantiasIncompletas = () => {
  const almacenamientos = almacenamientosConAnaInactiva();
  const aplicacion = nuevaAplicacion(almacenamientos);
  ["beto", "carla", "dani"].forEach((nombre) => aplicacion.pagar(participanteDe(aplicacion, nombre), dia(3)));
  aplicacion.cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1500 }));
  return almacenamientos;
};

const almacenamientosConAnaInactivaConSaldoAFavor = () => {
  const almacenamientos = almacenamientosConGrupoSinParticipantes();
  const aplicacion = nuevaAplicacion(almacenamientos);
  ["ana", "beto", "carla"].forEach((nombre) => ingresarCobrandoLaGarantia(aplicacion, nombre, dia(1)));
  registrarEncuentroEntre(aplicacion, dia(2), ["ana", "beto"], ["carla"]); // ana recibe 500
  registrarEncuentroEntre(aplicacion, dia(3), ["beto"], ["ana"]);
  return almacenamientos;
};

const almacenamientosConAnaFueraDeLaTolerancia = () => {
  const almacenamientos = almacenamientosConAnaInactiva();
  const aplicacion = nuevaAplicacion(almacenamientos);
  registrarEncuentroEntre(aplicacion, dia(3), ["beto", "carla", "dani"], ["ana"]);
  registrarEncuentroEntre(aplicacion, dia(4), ["beto", "carla", "dani"], ["ana"]);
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

const desplegable = (titulo: string) => elementoConTexto("summary", titulo).parentElement!;

const tituloDeQuienesYaNoParticipan = "Quienes ya no participan";

const tituloDeLosMovimientos = "Movimientos";

const tituloDeLasVersionesAnteriores = "Versiones anteriores";

// El cambio de hash se avisa en una tarea aparte, como en el navegador.
const esperarElCambioDeHash = () => new Promise((resolver) => setTimeout(resolver, 0));

const navegarA = async (pantalla: NombreDePantalla) => {
  document.querySelector<HTMLAnchorElement>(`nav a[href="#${pantalla}"]`)!.click();
  await esperarElCambioDeHash();
};

const textosDeLasCeldasYEncabezados = (fila: Element) => [...fila.querySelectorAll("th, td")].map(textoDe);

const fila = (nombre: string) => {
  const fila = [...document.querySelectorAll("tbody tr")].find((fila) => datosDeLaFila(fila).includes(nombre));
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

const nombreDelDialogo = () => {
  const titulo = document.getElementById(dialogoAbierto().getAttribute("aria-labelledby") ?? "");
  if (titulo === null) throw new Error("El diálogo abierto no se nombra por ningún elemento");

  return textoDe(titulo);
};

const unicoBotonDelDialogo = (tipo: "submit" | "button") => {
  const botones = dialogoAbierto().querySelectorAll<HTMLButtonElement>(`button[type=${tipo}]`);
  if (botones.length !== 1)
    throw new Error(`El diálogo abierto tiene ${botones.length} botones de tipo "${tipo}", en vez de uno`);

  return botones[0];
};

const botonDeConfirmacion = () => unicoBotonDelDialogo("submit");

const confirmarDialogo = () => botonDeConfirmacion().click();

const cancelarDialogo = () => unicoBotonDelDialogo("button").click();

const cerrarAviso = () => unicoBotonDelDialogo("button").click();

const parrafosDelDialogo = () =>
  [...dialogoAbierto().querySelectorAll("p")]
    .filter((parrafo) => parrafo.querySelector("button") === null)
    .map(textoDe);

const datosDeLaFila = (fila: Element) =>
  [...fila.querySelectorAll("td")].map((celda) => (celda.querySelector("button") === null ? textoDe(celda) : ""));

const accionesDeLaFila = (fila: Element) => [...fila.querySelectorAll("button")].map(textoDe);

const filasDe = (raiz: ParentNode) => [...raiz.querySelectorAll("tbody tr")].map(datosDeLaFila);

const filasDeQuienesParticipan = () => filasDe(elementoConTexto("caption", "Participantes").parentElement!);

const filasDeQuienesYaNoParticipan = () => filasDe(desplegable(tituloDeQuienesYaNoParticipan));

const filasDeLosSaldos = () => filasDe(elementoConTexto("caption", "Saldos").parentElement!);

const etiquetaDelNombreDelGrupo = "Nombre del grupo";

const preguntaDeLaDesentrada = "¿De cuánto es la desentrada?";

const crearGrupo = (nombre: string, desentrada: string) => {
  completar(etiquetaDelNombreDelGrupo, nombre);
  completar(preguntaDeLaDesentrada, desentrada);
  hacerClic("Crear");
};

const completarElNombre = (nombre: string) => completar("Nombre", nombre, dialogoAbierto());

const registrarParticipante = (nombre: string) => {
  hacerClic("Registrar participante");
  completarElNombre(nombre);
};

const registrarNuevoParticipante = (nombre: string) => {
  hacerClic("Registrar nuevo participante");
  completarElNombre(nombre);
};

const reingresarA = (nombre: string) => hacerClic("Reingresar", fila(nombre));

const cobrarGarantiaA = (nombre: string) => hacerClic("Cobrar garantía", fila(nombre));

const cobrarGarantiaParaHabilitarA = (nombre: string) => hacerClic("Cobrar garantía y habilitar", fila(nombre));

const textoParaEmpezarUnEncuentro = "Registrar un encuentro";

const empezarEncuentro = () => hacerClic(textoParaEmpezarUnEncuentro);

const seOfreceEmpezarUnEncuentro = () => hayElementoConTexto("button", textoParaEmpezarUnEncuentro);

const guardarEncuentro = () => hacerClic("Guardar encuentro");

const descartarEncuentro = () => hacerClic("Descartar");

const guardarReglas = () => hacerClic("Guardar reglas");

const deshacer = () => hacerClic("Deshacer");

const importar = (contenido: string) => elegirArchivo("Importar", contenido);

describe("VistaPrincipal", () => {
  beforeEach(() => {
    location.hash = "";
    document.body.replaceChildren();
  });

  it("las tablas sin filas no se muestran, ni el desplegable que las contiene, hasta que tienen algo que mostrar", async () => {
    const almacenamientos = almacenamientosConGrupoSinParticipantes();
    montar(almacenamientos);
    await navegarA("participantes");
    expect(hayDesplegable(tituloDeQuienesYaNoParticipan)).toBe(false);
    await navegarA("caja");
    expect(hayDesplegable(tituloDeLosMovimientos)).toBe(false);
    await navegarA("reglas");
    expect(hayDesplegable(tituloDeLasVersionesAnteriores)).toBe(false);

    const preparacion = nuevaAplicacion(almacenamientos);
    ingresarCobrandoLaGarantia(preparacion, "ana", dia(1));
    ingresarCobrandoLaGarantia(preparacion, "beto", dia(1));
    [2, 3, 4].forEach((numero) => registrarEncuentroEntre(preparacion, dia(numero), ["beto"], ["ana"])); // ana supera la tolerancia
    recargar(almacenamientos);
    await navegarA("participantes");
    expect(hayDesplegable(tituloDeQuienesYaNoParticipan)).toBe(true);
    expect(fila("ana")).toBeDefined();
    await navegarA("caja");
    expect(hayDesplegable(tituloDeLosMovimientos)).toBe(true);
  });

  it("una vista que ya no está en el documento deja de seguir la navegación", async () => {
    const { raiz } = montar(almacenamientosConAnaInactiva());
    document.body.replaceChildren();

    location.hash = "#caja";
    await esperarElCambioDeHash();

    expect(pantallaActual(raiz)).toBe("Encuentro");
  });

  it.each([
    {
      caso: "pide confirmar algo",
      abrir: () => {
        casillaDeAsistencia("beto").click();
        descartarEncuentro();
      },
      titulo: "¿Descartar el encuentro empezado?",
    },
    { caso: "solo avisa algo", abrir: guardarEncuentro, titulo: "Guardar encuentro" },
  ])("un diálogo que $caso se nombra por su título, para los lectores de pantalla", ({ abrir, titulo }) => {
    montar(almacenamientosConAnaInactiva());
    empezarEncuentro();

    abrir();

    expect(nombreDelDialogo()).toBe(titulo);
  });

  describe("formulario inicial", () => {
    it("crear el grupo, con reglas que rigen desde el momento de crearlo y toleran 3 faltas seguidas, muestra su nombre y las pantallas, empezando por la de participantes", () => {
      const { aplicacion } = montar();
      expect(document.querySelector("nav")).toBeNull();
      expect(pantallaActual()).toBe("Crear el grupo");
      expect(hayEtiqueta("Rige desde")).toBe(false);

      crearGrupo("Fútbol de los jueves", "1000");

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
      await navegarA("historial");

      deshacer();

      expect(aplicacion.tieneGrupo()).toBe(false);
      expect(pantallaActual()).toBe("Crear el grupo");
      expect(campo(etiquetaDelNombreDelGrupo).value).toBe("Fútbol de los jueves");
      expect(campo(preguntaDeLaDesentrada).value).toBe("1500");
    });

    it("deshacer la creación del grupo después de una carga fallida vuelve al formulario inicial sin el aviso de la carga", async () => {
      montar(almacenamientosQueNoSePuedenLeer());
      crearGrupo("Fútbol de los jueves", "1500");
      await navegarA("historial");

      deshacer();

      expect(pantallaActual()).toBe("Crear el grupo");
      expect(hayElementoConTexto("[role=alert]", avisoDeLaCargaFallida)).toBe(false);
    });
  });

  describe("pantalla de participantes", () => {
    it("registrar un encuentro lo empieza y pasa a la pantalla del encuentro", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      await navegarA("participantes");

      empezarEncuentro();

      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(true);
      expect(pantallaActual()).toBe("Encuentro");
    });

    it("con un encuentro en curso, se puede ir a verlo sin empezar otro", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactivaYUnaPlanillaCon(["beto"]));
      await navegarA("participantes");

      hacerClic("Ver encuentro en curso");

      expect(pantallaActual()).toBe("Encuentro");
      expect(nombresDe(aplicacion.planillaDeAsistencia().asistentes())).toEqual(["beto"]);
    });

    it("registrar un participante lo registra con la fecha del momento en que se hace", async () => {
      const { aplicacion } = montar(almacenamientosConAnaFueraDeLaTolerancia());
      await navegarA("participantes");
      registrarParticipante("gus");
      expect(hayEtiqueta("Fecha", dialogoAbierto())).toBe(false);

      confirmarDialogo();

      expect(aplicacion.grupo().participante("gus")?.fechaDeIngreso()).toEqual(ahora());
    });

    it("reingresar a quien ya no participa le cobra la garantía en el momento en que se hace", async () => {
      const { aplicacion } = montar(almacenamientosConAnaFueraDeLaTolerancia());
      await navegarA("participantes");

      reingresarA("ana");
      confirmarDialogo();

      expect(aplicacion.grupo().participante("ana")?.fechaDelUltimoCambio()).toEqual(ahora());
    });

    it("reingresar pide confirmar el cobro de la garantía, y después figura entre quienes participan", async () => {
      const { aplicacion } = montar(almacenamientosConAnaFueraDeLaTolerancia());
      await navegarA("participantes");

      reingresarA("ana");
      expect(nombreDelDialogo()).toBe("Reingresar a ana");
      expect(textoDe(dialogoAbierto())).toContain("Hay que cobrarle $ 1.000 de garantía.");
      expect(textoDe(botonDeConfirmacion())).toBe("Marcar como cobrado ($ 1.000)");
      confirmarDialogo();

      expect(aplicacion.grupo().participante("ana")?.estado()).toBe("participando");
      expect(filasDeQuienesParticipan()).toContainEqual(["ana", "participando", ""]);
      expect(hayDesplegable(tituloDeQuienesYaNoParticipan)).toBe(false);
    });

    it("registrar a alguien lo deja inactivo y sin faltas entre quienes participan, sin cobrarle nada", async () => {
      const { aplicacion } = montar(almacenamientosConGrupoSinParticipantes());
      await navegarA("participantes");
      registrarParticipante("ana");

      confirmarDialogo();

      expect(hayDialogoAbierto()).toBe(false);
      expect(filasDeQuienesParticipan()).toEqual([["ana", "inactivo", ""]]);
      expect(aplicacion.grupo().caja().movimientos()).toEqual([]);
    });

    it("a quien se registró sin cobrarle la garantía se le puede cobrar la garantía desde su fila, y pasa a participar", async () => {
      const almacenamientos = almacenamientosConGrupoSinParticipantes();
      nuevaAplicacion(almacenamientos).ingresar("ana", dia(1));
      const { aplicacion } = montar(almacenamientos);
      await navegarA("participantes");

      cobrarGarantiaA("ana");
      expect(nombreDelDialogo()).toBe("Cobrar la garantía a ana");
      expect(textoDe(dialogoAbierto())).toContain(
        "Hay que cobrarle $ 1.000 de garantía. Después, podrá empezar a asistir.",
      );
      confirmarDialogo();

      expect(aplicacion.grupo().participante("ana")?.estado()).toBe("participando");
      expect(filasDeQuienesParticipan()).toEqual([["ana", "participando", ""]]);
    });

    it.each([
      { caso: "alguien que participa", almacenamientos: almacenamientosConAnaInactiva, nombre: "beto" },
      {
        caso: "alguien con la garantía incompleta",
        almacenamientos: almacenamientosConGarantiasIncompletas,
        nombre: "beto",
      },
      { caso: "un inactivo", almacenamientos: almacenamientosConAnaInactiva, nombre: "ana" },
      { caso: "quien ya no participa", almacenamientos: almacenamientosConAnaFueraDeLaTolerancia, nombre: "ana" },
    ])("registrar el nombre de $caso pide otro nombre, sin cobrarle nada", async ({ almacenamientos, nombre }) => {
      const { aplicacion } = montar(almacenamientos());
      const registrados = nombresDeParticipantes(aplicacion);
      const movimientos = aplicacion.grupo().caja().movimientos().length;
      await navegarA("participantes");
      registrarParticipante(nombre);

      confirmarDialogo();

      expect(textoDe(dialogoAbierto().querySelector("[role=alert]")!)).toBe(`Ya hay alguien con el nombre ${nombre}.`);
      expect(nombresDeParticipantes(aplicacion)).toEqual(registrados);
      expect(aplicacion.grupo().caja().movimientos()).toHaveLength(movimientos);
    });

    it("registrar el nombre de alguien con otras mayúsculas pide otro nombre, diciendo cómo está registrado", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      const registrados = nombresDeParticipantes(aplicacion);
      await navegarA("participantes");
      registrarParticipante("Beto");

      confirmarDialogo();

      expect(textoDe(dialogoAbierto().querySelector("[role=alert]")!)).toBe("Ya hay alguien con el nombre beto.");
      expect(nombresDeParticipantes(aplicacion)).toEqual(registrados);
    });

    it("quien tiene la garantía incompleta figura entre quienes participan con ese estado", async () => {
      montar(almacenamientosConGarantiasIncompletas());

      await navegarA("participantes");

      expect(filasDeQuienesParticipan()).toContainEqual(["beto", "activo (regularizar garantía)", ""]);
    });

    it("quien superó la tolerancia de faltas figura entre quienes ya no participan, para reingresarlo, y no entre quienes participan", async () => {
      montar(almacenamientosConAnaFueraDeLaTolerancia());

      await navegarA("participantes");

      expect(filasDeQuienesYaNoParticipan()).toEqual([["ana", ""]]);
      expect(accionesDeLaFila(fila("ana"))).toEqual(["Reingresar"]);
      expect(filasDeQuienesParticipan().map(([nombre]) => nombre)).toEqual(["beto", "carla", "dani"]);
    });

    it("las faltas de un inactivo se cuentan contra la tolerancia de las reglas vigentes", async () => {
      const almacenamientos = almacenamientosConAnaInactiva();
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), toleranciaDeFaltas: 3 }));
      montar(almacenamientos);

      await navegarA("participantes");

      expect(datosDeLaFila(fila("ana"))).toEqual(["ana", "inactivo (1/3 faltas)", ""]);
    });

    it("sin nadie que participe dice que todavía no hay participantes registrados, y no ofrece registrar un encuentro", async () => {
      montar(almacenamientosConGrupoSinParticipantes());

      await navegarA("participantes");

      expect(hayElementoConTexto("p", "Todavía no hay participantes registrados en el grupo")).toBe(true);
      expect(document.querySelector("table")).toBeNull();
      expect(seOfreceEmpezarUnEncuentro()).toBe(false);
    });
  });

  describe("pantalla de caja", () => {
    it.each([
      {
        caso: "cuántas personas tienen saldo pendiente",
        almacenamientos: almacenamientosConAnaInactiva,
        pestania: "Caja 3 pendientes",
      },
      {
        caso: "nada si nadie tiene saldo pendiente",
        almacenamientos: almacenamientosConGrupoSinParticipantes,
        pestania: "Caja",
      },
    ])("la pestaña de la caja muestra $caso", ({ almacenamientos, pestania }) => {
      montar(almacenamientos());

      expect(textoDe(document.querySelector('nav a[href="#caja"]')!)).toBe(pestania);
    });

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

        await navegarA("caja");

        const parrafos = [...document.querySelectorAll("section > p")].map(textoDe);
        expect(parrafos.slice(0, primerosTotales.length)).toEqual(primerosTotales);
      },
    );

    it("la caja muestra el saldo a favor de cada uno y el total por pagar, y no muestra garantías a regularizar si no hay ninguna", async () => {
      const almacenamientos = almacenamientosConAnaInactiva(); // beto recibe 334, carla y dani 333
      registrarEncuentroEntre(nuevaAplicacion(almacenamientos), dia(3), ["dani", "carla"], ["ana", "beto"]); // carla y dani reciben 500
      montar(almacenamientos);

      await navegarA("caja");

      expect(buscar("p", (texto) => texto.startsWith("Garantías a regularizar"), document)).toBeUndefined();
      expect(hayElementoConTexto("p", "Saldos a favor por pagar $ 2.000")).toBe(true);
      expect(filasDeLosSaldos()).toEqual([
        ["beto", "inactivo", "+$ 334", ""],
        ["carla", "participando", "+$ 833", ""],
        ["dani", "participando", "+$ 833", ""],
      ]);
    });

    it("quien tiene la garantía incompleta y saldo a favor muestra las dos cosas y cuenta en los dos totales, cada uno aparte", async () => {
      const almacenamientos = almacenamientosConAnaInactiva(); // beto recibe 334, carla y dani 333
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1334 }));
      montar(almacenamientos);

      await navegarA("caja");

      expect(hayElementoConTexto("p", "Garantías a regularizar $ 1.002")).toBe(true);
      expect(hayElementoConTexto("p", "Saldos a favor por pagar $ 1.000")).toBe(true);
      expect(filasDeLosSaldos()).toEqual([
        ["beto", "activo (regularizar garantía)", "−$ 334, +$ 334", ""],
        ["carla", "activo (regularizar garantía)", "−$ 334, +$ 333", ""],
        ["dani", "activo (regularizar garantía)", "−$ 334, +$ 333", ""],
      ]);
      expect(textoDe(fila("beto").querySelector(".falta")!)).toBe("−$ 334");
      expect(textoDe(fila("beto").querySelector(".a-favor")!)).toBe("+$ 334");
    });

    it("cobrar la garantía desde la caja cobra lo que falta para completarla", async () => {
      const { aplicacion } = montar(almacenamientosConGarantiasIncompletas());
      await navegarA("caja");

      cobrarGarantiaA("beto");
      expect(nombreDelDialogo()).toBe("Cobrar la garantía a beto");
      expect(textoDe(dialogoAbierto())).toContain(
        "Hay que cobrarle $ 500 para completar la garantía de $ 1.500. Puede volver a asistir.",
      );
      confirmarDialogo();

      expect(aplicacion.grupo().participante("beto")?.garantia()).toBe(1500);
      expect(hayElementoConTexto("p", "Garantías a regularizar $ 1.000")).toBe(true);
      expect(datosDeLaFila(fila("carla"))).toEqual(["carla", "activo (regularizar garantía)", "−$ 500", ""]);
      expect(textoDe(fila("carla").querySelector(".falta")!)).toBe("−$ 500");
    });

    it("a quien tiene saldo a favor que cubre lo que le falta de la garantía se la completa con él, sin cobrarle nada en efectivo", async () => {
      const almacenamientos = almacenamientosConAnaInactiva(); // beto recibe 334
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1300 }));
      const { aplicacion } = montar(almacenamientos);
      await navegarA("caja");

      cobrarGarantiaA("beto");
      expect(textoDe(dialogoAbierto())).toContain(
        "Le faltan $ 300 para completar la garantía de $ 1.300. Su saldo a favor lo cubre, así que no hay que cobrarle nada en efectivo.",
      );
      confirmarDialogo();

      expect(aplicacion.grupo().puedeAsistir(aplicacion.grupo().participante("beto")!)).toBe(true);
      expect(datosDeLaFila(fila("beto"))).toEqual(["beto", "participando", "+$ 34", ""]);
    });

    it("pagar el saldo a favor lo deja en cero y queda entre los movimientos como plata que sale de la caja", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva()); // beto recibe 334
      await navegarA("caja");

      hacerClic("Pagar saldo a favor", fila("beto"));
      expect(nombreDelDialogo()).toBe("Pagarle a beto su saldo a favor");
      confirmarDialogo();

      expect(saldoAFavorDe(aplicacion.grupo(), "beto")).toBe(0);
      const movimientos = desplegable(tituloDeLosMovimientos);
      expect(filasDe(movimientos)).toEqual([
        [fechaYHora(ahora()), "beto", "−$ 334"],
        ...["dani", "carla", "beto", "ana"].map((nombre) => [fechaYHora(dia(1)), nombre, "+$ 1.000"]),
      ]);
    });

    it("los movimientos terminan con su total, lo cobrado menos lo pagado", async () => {
      const almacenamientos = almacenamientosConAnaInactiva(); // se cobraron 4 garantías de 1000 y beto recibe 334
      const preparacion = nuevaAplicacion(almacenamientos);
      preparacion.pagar(participanteDe(preparacion, "beto"), dia(3));
      montar(almacenamientos);

      await navegarA("caja");

      const movimientos = desplegable(tituloDeLosMovimientos);
      expect([...movimientos.querySelectorAll("tfoot tr")].map(textosDeLasCeldasYEncabezados)).toEqual([
        ["Total", "$ 3.666"],
      ]);
    });

    it("sin saldos dice que no hay nada para cobrar ni pagar", async () => {
      montar(almacenamientosConGrupoSinParticipantes());

      await navegarA("caja");

      expect(hayElementoConTexto("p", "No hay nada para cobrar ni pagar")).toBe(true);
      expect(document.querySelector("table")).toBeNull();
    });
  });

  describe("pantalla del encuentro", () => {
    it("antes de empezar el encuentro sólo se puede empezarlo", () => {
      montar(almacenamientosConAnaInactiva());

      const botones = [...document.querySelectorAll("main button")].map(textoDe);

      expect(botones).toEqual([textoParaEmpezarUnEncuentro]);
      expect(document.querySelector("main table")).toBeNull();
    });

    it("empezar el encuentro abre la lista de asistencia sin nadie marcado", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());

      empezarEncuentro();

      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(true);
      expect([...document.querySelectorAll("main th")].map(textoDe)).toEqual(["Presente", "Nombre", "Estado", ""]);
      expect(casillaDeAsistencia("beto").checked).toBe(false);
      expect(seOfreceEmpezarUnEncuentro()).toBe(false);
    });

    it("registrar el encuentro toma como presentes a los marcados, incluso a un inactivo al que se le cobró la garantía durante el encuentro, descarta la lista de asistencia y pasa al historial", () => {
      const { aplicacion, almacenamientos } = montar(almacenamientosConAnaInactiva());
      expect(pantallaActual()).toBe("Encuentro");

      empezarEncuentro();
      casillaDeAsistencia("beto").click();
      casillaDeAsistencia("carla").click();
      expect(casillaDeAsistencia("ana").disabled).toBe(true);
      cobrarGarantiaParaHabilitarA("ana");
      confirmarDialogo();
      expect(casillaDeAsistencia("ana").disabled).toBe(false);
      expect(casillaDeAsistencia("ana").checked).toBe(true);
      guardarEncuentro();
      confirmarDialogo();

      const [, encuentro] = aplicacion.grupo().encuentros();
      expect(encuentro.fecha()).toEqual(ahora());
      expect([...encuentro.asistentes()].map((asistente) => asistente.nombre())).toEqual(["beto", "carla", "ana"]);
      expect(aplicacion.grupo().participante("dani")?.estado()).toBe("inactivo");
      expect(almacenamientos.planilla.leer()).toBeUndefined();
      expect(pantallaActual()).toBe("Historial");
      expect(filasDe(document.querySelector("main")!)[0]).toEqual([
        fechaYHora(ahora()),
        "Encuentro con 3/4 presentes",
        "",
      ]);
    });

    it("descartar el encuentro sin nadie marcado no pide confirmación", () => {
      const { aplicacion, almacenamientos } = montar(almacenamientosConAnaInactiva());
      empezarEncuentro();

      descartarEncuentro();

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(false);
      expect(almacenamientos.planilla.leer()).toBeUndefined();
      expect(seOfreceEmpezarUnEncuentro()).toBe(true);
    });

    it("descartar el encuentro con alguien marcado pide confirmación antes de perder las marcas", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      empezarEncuentro();
      casillaDeAsistencia("beto").click();

      descartarEncuentro();
      expect(textoDe(dialogoAbierto())).toContain("Se van a perder las marcas de asistencia.");
      confirmarDialogo();

      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(false);
      expect(seOfreceEmpezarUnEncuentro()).toBe(true);
    });

    it("volver de la confirmación de descarte conserva la lista de asistencia con sus marcas", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      empezarEncuentro();
      casillaDeAsistencia("beto").click();
      descartarEncuentro();

      cancelarDialogo();

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(true);
      expect(casillaDeAsistencia("beto").checked).toBe(true);
    });

    it("la confirmación del registro dice que el encuentro lleva la fecha del momento de registrarlo", () => {
      montar(almacenamientosConAnaInactiva());
      empezarEncuentro();
      casillaDeAsistencia("beto").click();

      guardarEncuentro();

      expect(textoDe(dialogoAbierto())).toContain(`Se va a guardar el encuentro con fecha ${fechaYHora(ahora())}.`);
    });

    it("no se puede registrar el encuentro sin asistentes: en vez de pedir confirmación, lo avisa", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      empezarEncuentro();

      guardarEncuentro();
      expect(textoDe(dialogoAbierto().querySelector("p")!)).toBe("No se puede guardar el encuentro sin asistentes.");
      expect(dialogoAbierto().querySelector("button[type=submit]")).toBeNull();
      cerrarAviso();

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.tienePlanillaDeAsistencia()).toBe(true);
      expect(aplicacion.grupo().encuentros()).toHaveLength(1);
    });

    it("la confirmación del registro nombra a los posibles asistentes sin marcar, incluso a un inactivo que no superó la tolerancia", () => {
      const almacenamientos = almacenamientosConAnaInactiva();
      const preparacion = nuevaAplicacion(almacenamientos);
      ingresarCobrandoLaGarantia(preparacion, "eva", dia(2));
      registrarEncuentroEntre(preparacion, dia(3), ["beto", "carla", "dani"], ["ana", "eva"]);
      registrarEncuentroEntre(preparacion, dia(4), ["beto", "carla", "dani"], ["ana", "eva"]); // ana supera la tolerancia y eva no
      montar(almacenamientos);

      empezarEncuentro();
      casillaDeAsistencia("beto").click();
      guardarEncuentro();

      expect(textoDe(dialogoAbierto())).toContain("Quedan ausentes: carla, dani, eva.");
      expect(textoDe(dialogoAbierto())).not.toContain("ana");
    });

    it("si sólo quedan sin marcar quienes superaron la tolerancia, la confirmación del registro dice que nadie queda ausente", () => {
      montar(almacenamientosConAnaFueraDeLaTolerancia());

      empezarEncuentro();
      ["beto", "carla", "dani"].forEach((nombre) => casillaDeAsistencia(nombre).click());
      guardarEncuentro();

      expect(textoDe(dialogoAbierto())).toContain("Nadie queda ausente.");
    });

    it("la lista de asistencia sobrevive a una recarga y vuelve a abrir la pantalla del encuentro", () => {
      const almacenamientos = almacenamientosConAnaInactiva();
      montar(almacenamientos);
      empezarEncuentro();
      casillaDeAsistencia("beto").click();
      almacenamientos.pantalla.guardar("participantes");

      recargar(almacenamientos);

      expect(pantallaActual()).toBe("Encuentro");
      expect(casillaDeAsistencia("beto").checked).toBe(true);
      expect(casillaDeAsistencia("carla").checked).toBe(false);
    });

    it("si vino alguien nuevo, registrarlo lo deja inactivo en la lista de asistencia, para cobrarle la garantía y habilitarlo", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      empezarEncuentro();
      registrarNuevoParticipante("eva");

      confirmarDialogo();

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.grupo().participante("eva")?.estado()).toBe("inactivo");
      expect(datosDeLaFila(fila("eva"))).toEqual(["", "eva", "inactivo", ""]);
      expect(accionesDeLaFila(fila("eva"))).toEqual(["Cobrar garantía y habilitar"]);
    });

    it("si vino alguien nuevo con el nombre de quien ya no participa, avisa cómo reingresarlo y pide otro nombre, sin cobrarle nada", () => {
      const { aplicacion } = montar(almacenamientosConAnaFueraDeLaTolerancia());
      const movimientos = aplicacion.grupo().caja().movimientos().length;
      empezarEncuentro();
      registrarNuevoParticipante("ana");

      confirmarDialogo();

      expect(textoDe(dialogoAbierto().querySelector("[role=alert]")!)).toBe(
        "Ya hay alguien con el nombre ana, que ya no participa. Para que vuelva, usá Reingresar en Participantes.",
      );
      expect(aplicacion.grupo().participante("ana")?.estado()).toBe("inactivo");
      expect(aplicacion.grupo().caja().movimientos()).toHaveLength(movimientos);
    });

    it("un inactivo figura en la lista de asistencia con sus faltas contra la tolerancia", () => {
      montar(almacenamientosConAnaInactiva());

      empezarEncuentro();

      expect(datosDeLaFila(fila("ana"))).toEqual(["", "ana", "inactivo (1/2 faltas)", ""]);
    });

    it.each([
      { caso: "alguien que puede asistir", almacenamientos: almacenamientosConAnaInactiva, nombre: "beto" },
      {
        caso: "alguien con la garantía incompleta",
        almacenamientos: almacenamientosConGarantiasIncompletas,
        nombre: "beto",
      },
      { caso: "un inactivo de la lista de asistencia", almacenamientos: almacenamientosConAnaInactiva, nombre: "ana" },
    ])(
      "si vino alguien nuevo con el nombre de $caso, pide otro nombre, sin cobrarle nada",
      ({ almacenamientos, nombre }) => {
        const { aplicacion } = montar(almacenamientos());
        const registrados = nombresDeParticipantes(aplicacion);
        const movimientos = aplicacion.grupo().caja().movimientos().length;
        empezarEncuentro();
        registrarNuevoParticipante(nombre);

        confirmarDialogo();

        expect(textoDe(dialogoAbierto().querySelector("[role=alert]")!)).toBe(
          `Ya hay alguien con el nombre ${nombre}.`,
        );
        expect(nombresDeParticipantes(aplicacion)).toEqual(registrados);
        expect(aplicacion.grupo().caja().movimientos()).toHaveLength(movimientos);
      },
    );

    it("a quien tiene la garantía incompleta se le cobra la diferencia para habilitarlo, y queda marcado como presente", () => {
      const { aplicacion } = montar(almacenamientosConGarantiasIncompletas());
      empezarEncuentro();

      cobrarGarantiaParaHabilitarA("beto");
      expect(nombreDelDialogo()).toBe("Cobrar la garantía a beto");
      expect(textoDe(dialogoAbierto())).toContain("Hay que cobrarle $ 500 para completar la garantía de $ 1.500.");
      confirmarDialogo();

      expect(aplicacion.grupo().participante("beto")?.garantia()).toBe(1500);
      expect(casillaDeAsistencia("beto").checked).toBe(true);
      expect(datosDeLaFila(fila("carla"))).toEqual(["", "carla", "activo (regularizar garantía)", ""]);
    });

    it("a quien tiene saldo a favor se le cobra la garantía en parte con él, y el resto en efectivo", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactivaConSaldoAFavor());
      empezarEncuentro();

      cobrarGarantiaParaHabilitarA("ana");
      expect(textoDe(dialogoAbierto())).toContain(
        "Hay que cobrarle $ 500 en efectivo. Los otros $ 500 de la garantía de $ 1.000 salen de su saldo a favor.",
      );
      expect(textoDe(botonDeConfirmacion())).toBe("Marcar como cobrado ($ 500)");
      confirmarDialogo();

      expect(aplicacion.grupo().caja().movimientos().at(-1)?.monto()).toBe(500);
      expect(casillaDeAsistencia("ana").checked).toBe(true);
    });

    it("a quien tiene saldo a favor que cubre toda la garantía no se le cobra nada en efectivo", () => {
      const almacenamientos = almacenamientosConAnaInactivaConSaldoAFavor();
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 400 }));
      const { aplicacion } = montar(almacenamientos);
      empezarEncuentro();

      cobrarGarantiaParaHabilitarA("ana");
      expect(textoDe(dialogoAbierto())).toContain(
        "Su saldo a favor cubre la garantía de $ 400. No hay que cobrarle nada en efectivo.",
      );
      expect(textoDe(botonDeConfirmacion())).toBe("Marcar como cobrado (desde saldo a favor)");
      confirmarDialogo();

      expect(aplicacion.grupo().caja().movimientos()).toHaveLength(3);
      expect(casillaDeAsistencia("ana").checked).toBe(true);
    });

    it("a quien tiene la garantía incompleta y saldo a favor se le cobra la diferencia en parte con él", () => {
      const almacenamientos = almacenamientosConAnaInactiva(); // beto recibe 334
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), desentrada: 1500 }));
      const { aplicacion } = montar(almacenamientos);
      empezarEncuentro();

      cobrarGarantiaParaHabilitarA("beto");
      expect(textoDe(dialogoAbierto())).toContain(
        "Le faltan $ 500 para completar la garantía de $ 1.500. Hay que cobrarle $ 166 en efectivo. Los otros $ 334 salen de su saldo a favor.",
      );
      expect(textoDe(botonDeConfirmacion())).toBe("Marcar como cobrado ($ 166)");
      confirmarDialogo();

      expect(aplicacion.grupo().caja().movimientos().at(-1)?.monto()).toBe(166);
      expect(casillaDeAsistencia("beto").checked).toBe(true);
    });

    it("a un presente se le puede pagar su saldo a favor desde el encuentro, con la misma confirmación que en la caja", () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva()); // beto recibe 334
      empezarEncuentro();
      casillaDeAsistencia("beto").click();

      hacerClic("Pagarle $ 334", fila("beto"));
      expect(nombreDelDialogo()).toBe("Pagarle a beto su saldo a favor");
      expect(textoDe(dialogoAbierto())).toContain("Hay que pagarle $ 334.");
      expect(textoDe(botonDeConfirmacion())).toBe("Marcar como pagado ($ 334)");
      confirmarDialogo();

      expect(saldoAFavorDe(aplicacion.grupo(), "beto")).toBe(0);
      expect(casillaDeAsistencia("beto").checked).toBe(true);
    });

    it("sin posibles asistentes dice que todavía no hay participantes registrados", async () => {
      montar(almacenamientosConGrupoSinParticipantes());
      await navegarA("encuentro");

      empezarEncuentro();

      expect(hayElementoConTexto("p", "Todavía no hay participantes registrados en el grupo")).toBe(true);
      expect(document.querySelector("table")).toBeNull();
    });
  });

  describe("pantalla de reglas", () => {
    it("las reglas cambiadas rigen desde el momento del cambio", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      await navegarA("reglas");
      expect(hayEtiqueta("Rige desde")).toBe(false);

      completar(preguntaDeLaDesentrada, "1500");
      guardarReglas();
      confirmarDialogo();

      expect(aplicacion.grupo().reglas().desentrada()).toBe(1500);
      expect(aplicacion.grupo().reglas().rigeDesde()).toEqual(ahora());
      const versiones = desplegable(tituloDeLasVersionesAnteriores);
      expect([...versiones.querySelectorAll("th")].map(textoDe)).toEqual(["Desde", "Tolerancia", "Desentrada"]);
    });

    it("cambiar las reglas pide confirmar antes, diciendo aparte cuántos tienen que pagar en efectivo para completar la garantía y cuántos quedan con saldo a favor", async () => {
      const almacenamientos = almacenamientosConGarantiasIncompletas();
      ingresarCobrandoLaGarantia(nuevaAplicacion(almacenamientos), "eli", dia(3));
      const { aplicacion } = montar(almacenamientos);
      await navegarA("reglas");
      completar(preguntaDeLaDesentrada, "1200");

      guardarReglas();

      expect(parrafosDelDialogo()).toEqual([
        "La desentrada pasa de $ 1.500 a $ 1.200.",
        "3 participantes tienen que pagar en efectivo para completar su garantía. 1 participante queda con saldo a favor.",
      ]);
      expect(aplicacion.grupo().reglas().desentrada()).toBe(1500);
    });

    it("cambiar las reglas avisa cuántos pueden completar la garantía con su saldo a favor", async () => {
      montar(almacenamientosConAnaInactiva()); // beto recibe 334, carla y dani 333
      await navegarA("reglas");
      completar(preguntaDeLaDesentrada, "1334");

      guardarReglas();

      expect(parrafosDelDialogo()).toEqual([
        "La desentrada pasa de $ 1.000 a $ 1.334.",
        "2 participantes tienen que pagar en efectivo para completar su garantía. 1 participante puede completarla con su saldo a favor.",
      ]);
    });

    it("cambiar las reglas cuando a todos los que deben completar la garantía les alcanza su saldo a favor dice solo cuántos pueden completarla así", async () => {
      montar(almacenamientosConAnaInactiva()); // beto recibe 334, carla y dani 333
      await navegarA("reglas");
      completar(preguntaDeLaDesentrada, "1333");

      guardarReglas();

      expect(parrafosDelDialogo()).toEqual([
        "La desentrada pasa de $ 1.000 a $ 1.333.",
        "3 participantes pueden completar su garantía con su saldo a favor.",
      ]);
    });

    it("cambiar las reglas sin que nadie tenga que completar la garantía ni quede con saldo a favor solo describe el cambio de las reglas", async () => {
      montar(almacenamientosConGarantiasIncompletas());
      await navegarA("reglas");
      completar("¿Hasta cuántas faltas seguidas sigue apareciendo alguien en la lista de asistencia?", "3");

      guardarReglas();

      expect(textoDe(dialogoAbierto().querySelector("p")!)).toBe("La tolerancia de faltas pasa de 2 a 3.");
    });

    it("cambiar las reglas por otras iguales avisa que quedan iguales", async () => {
      montar(almacenamientosConGarantiasIncompletas());
      await navegarA("reglas");

      guardarReglas();

      expect(textoDe(dialogoAbierto().querySelector("p")!)).toBe("Las reglas quedan iguales.");
    });

    it("la tolerancia se cuenta en faltas seguidas y se explica junto a su valor vigente", async () => {
      const almacenamientos = almacenamientosConAnaInactiva();
      nuevaAplicacion(almacenamientos).cambiarReglas(reglas({ rigeDesde: dia(3), toleranciaDeFaltas: 1 }));
      montar(almacenamientos);

      await navegarA("reglas");

      const valorVigente = elementoConTexto("dt", "Tolerancia de faltas").nextElementSibling!;
      expect(valorVigente.firstChild?.textContent).toBe("1 falta seguida");
      expect(textoDe(valorVigente.querySelector("small")!)).toBe(
        "Quienes falten más veces dejan de aparecer en la lista de asistencia.",
      );
      expect(filasDe(desplegable(tituloDeLasVersionesAnteriores))).toEqual([
        [fechaYHora(dia(1)), "2 faltas seguidas", "$ 1.000"],
      ]);
    });

    it("la desentrada se explica junto a su valor vigente, y no otra vez en el campo para cambiarla", async () => {
      montar(almacenamientosConAnaInactiva());

      await navegarA("reglas");

      expect(textoDe(elementoConTexto("dt", "Desentrada").nextElementSibling!)).toContain(explicacionDeLaDesentrada);
      const cambio = elementoConTexto("summary", "Cambiar reglas").parentElement!;
      expect(textoDe(etiqueta(preguntaDeLaDesentrada, cambio)!)).not.toContain(explicacionDeLaDesentrada);
    });
  });

  describe("pantalla del historial", () => {
    it("deshacer el registro de un encuentro restaura su lista de asistencia", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactiva());
      await navegarA("historial");
      expect(pantallaActual()).toBe("Historial");

      deshacer();

      expect(aplicacion.grupo().encuentros()).toEqual([]);
      expect(pantallaActual()).toBe("Encuentro");
      expect(marcadosComoPresentes(["ana", "beto", "carla", "dani"])).toEqual(["beto", "carla", "dani"]);
    });

    it("deshacer el registro de un encuentro con una lista de asistencia empezada que tiene marcas pide confirmación", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactivaYUnaPlanillaCon(["beto"]));
      await navegarA("historial");

      deshacer();

      expect(nombreDelDialogo()).toBe("¿Deshacer el encuentro?");
      expect(textoDe(dialogoAbierto())).toContain(
        "Hay un encuentro empezado. Sus marcas de asistencia se van a reemplazar por las del encuentro deshecho.",
      );
      expect(aplicacion.grupo().encuentros()).toHaveLength(1);
      expect(nombresDe(aplicacion.planillaDeAsistencia().asistentes())).toEqual(["beto"]);
    });

    it("confirmar que se deshace el encuentro reemplaza la lista de asistencia empezada por la del encuentro deshecho", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactivaYUnaPlanillaCon(["beto"]));
      await navegarA("historial");
      deshacer();

      confirmarDialogo();

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.grupo().encuentros()).toEqual([]);
      expect(pantallaActual()).toBe("Encuentro");
      expect(marcadosComoPresentes(["ana", "beto", "carla", "dani"])).toEqual(["beto", "carla", "dani"]);
    });

    it("volver de la confirmación de deshacer el encuentro conserva la lista de asistencia empezada", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactivaYUnaPlanillaCon(["beto"]));
      await navegarA("historial");
      deshacer();

      cancelarDialogo();

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.grupo().encuentros()).toHaveLength(1);
      expect(nombresDe(aplicacion.planillaDeAsistencia().asistentes())).toEqual(["beto"]);
      expect(pantallaActual()).toBe("Historial");
    });

    it("deshacer el registro de un encuentro con una lista de asistencia empezada sin marcas no pide confirmación", async () => {
      const { aplicacion } = montar(almacenamientosConAnaInactivaYUnaPlanillaCon([]));
      await navegarA("historial");

      deshacer();

      expect(hayDialogoAbierto()).toBe(false);
      expect(aplicacion.grupo().encuentros()).toEqual([]);
      expect(pantallaActual()).toBe("Encuentro");
      expect(marcadosComoPresentes(["ana", "beto", "carla", "dani"])).toEqual(["beto", "carla", "dani"]);
    });

    it("deshacer un comando que no es un registro de encuentro, con una lista de asistencia empezada, no pide confirmación y sigue en el historial", async () => {
      const almacenamientos = almacenamientosConAnaInactivaYUnaPlanillaCon(["beto"]);
      const preparacion = nuevaAplicacion(almacenamientos);
      preparacion.cobrarGarantia(participanteDe(preparacion, "ana"), dia(3));
      montar(almacenamientos);
      await navegarA("historial");

      deshacer();

      expect(hayDialogoAbierto()).toBe(false);
      expect(textoDe(document.querySelector("main")!)).not.toContain(fechaYHora(dia(3)));
      expect(pantallaActual()).toBe("Historial");
    });

    it("deshacer un comando que no es un registro de encuentro, sin lista de asistencia empezada, sigue en el historial", async () => {
      const almacenamientos = almacenamientosConAnaInactiva();
      const preparacion = nuevaAplicacion(almacenamientos);
      preparacion.cobrarGarantia(participanteDe(preparacion, "ana"), dia(3));
      montar(almacenamientos);
      await navegarA("historial");

      deshacer();

      expect(pantallaActual()).toBe("Historial");
    });

    it("un encuentro registrado dice cuántos vinieron de los posibles asistentes, y su detalle quién estuvo presente y quién ausente", async () => {
      montar(almacenamientosConAnaInactiva());
      await navegarA("historial");

      hacerClic("Ver", fila("Encuentro con 3/4 presentes"));
      expect(nombreDelDialogo()).toBe(`Encuentro del ${fechaYHora(dia(2))}`);
      expect([...dialogoAbierto().querySelectorAll("th")].map(textoDe)).toEqual(["Nombre", "Asistencia"]);
      expect(filasDe(dialogoAbierto())).toEqual([
        ["ana", "ausente"],
        ["beto", "presente"],
        ["carla", "presente"],
        ["dani", "presente"],
      ]);
      cerrarAviso();

      expect(document.querySelector("dialog")).toBeNull();
    });

    it("importar en un dispositivo nuevo lo exportado en otro, tras avisar que no se puede deshacer, reproduce los mismos participantes", async () => {
      const { aplicacion: original } = montar(almacenamientosConAnaInactiva());
      await navegarA("historial");
      const exportado = await exportar();
      const almacenamientos = nuevosAlmacenamientos();
      nuevaAplicacion(almacenamientos).crearGrupo("Otro grupo", reglas());
      const { aplicacion } = recargar(almacenamientos);
      await navegarA("historial");

      importar(exportado);
      await vi.waitFor(() => dialogoAbierto());
      expect(nombreDelDialogo()).toBe("¿Reemplazar los datos?");
      expect(textoDe(dialogoAbierto())).toContain(
        'Se va a reemplazar todo lo guardado en este dispositivo por el contenido de "bitacora.json" (no se puede deshacer).',
      );
      confirmarDialogo();

      expect(aplicacion.grupo().nombre()).toBe("Fútbol de los jueves");
      expect(nombresDeParticipantes(aplicacion)).toEqual(nombresDeParticipantes(original));
      expect(aplicacion.grupo().participante("ana")?.estado()).toBe("inactivo");
      expect(textoDe(document.querySelector("h1")!)).toBe("Fútbol de los jueves");
    });

    it("no se puede importar un archivo que no es una copia de seguridad, y se explica con su detalle técnico", async () => {
      const almacenamientos = almacenamientosConAnaInactivaYUnaPlanillaCon(["beto"]);
      const guardado = almacenamientos.bitacora.leer();
      const { aplicacion } = montar(almacenamientos);
      await navegarA("historial");
      importar("esto no es JSON");
      await vi.waitFor(() => dialogoAbierto());

      confirmarDialogo();

      const error = dialogoAbierto().querySelector("[role=alert]")!;
      expect(error.firstChild?.textContent).toBe(
        "El archivo no es una copia de seguridad de Desentradas, o está dañado.",
      );
      expect(textoDe(error.querySelector("small")!)).toBe("Formato inválido: el texto no es JSON");
      expect(almacenamientos.bitacora.leer()).toBe(guardado);
      expect(nombresDe(aplicacion.planillaDeAsistencia().asistentes())).toEqual(["beto"]);
    });

    it.each([
      {
        caso: "anterior de la app",
        version: 1,
        explicacion: "Esta copia de seguridad es de una versión anterior de la app, y no se puede importar.",
      },
      {
        caso: "más nueva de la app",
        version: 5,
        explicacion:
          "Esta copia de seguridad es de una versión más nueva de la app. Recargá la página para actualizarla e intentá de nuevo.",
      },
    ])(
      "no se puede importar una copia de seguridad de una versión $caso, y se explica por qué",
      async ({ version, explicacion }) => {
        montar(almacenamientosConGrupoSinParticipantes());
        await navegarA("historial");
        importar(JSON.stringify({ version, comandos: [] }));
        await vi.waitFor(() => dialogoAbierto());

        confirmarDialogo();

        expect(dialogoAbierto().querySelector("[role=alert]")!.firstChild?.textContent).toBe(explicacion);
      },
    );

    it("si no se puede leer el archivo elegido para importar, pide elegirlo de nuevo", async () => {
      montar(almacenamientosConGrupoSinParticipantes());
      await navegarA("historial");
      const lectura = vi.spyOn(Blob.prototype, "text").mockRejectedValueOnce(new Error("Sin permiso"));

      importar("{}");

      await vi.waitFor(() =>
        expect(hayElementoConTexto("[role=alert]", "No se pudo leer el archivo. Probá elegirlo de nuevo.")).toBe(true),
      );
      expect(hayDialogoAbierto()).toBe(false);
      lectura.mockRestore();
    });
  });
});
