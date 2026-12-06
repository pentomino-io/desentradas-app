import type { Almacenamiento } from "./Almacenamiento.ts";
import { Bitacora } from "./Bitacora.ts";
import { PlanillaDeAsistencia } from "./PlanillaDeAsistencia.ts";
import type { Comando } from "./Comando.ts";
import { CrearGrupo } from "./comandos/CrearGrupo.ts";
import { Ingresar } from "./comandos/Ingresar.ts";
import { CobrarGarantia } from "./comandos/CobrarGarantia.ts";
import { RegistrarEncuentro } from "./comandos/RegistrarEncuentro.ts";
import { Pagar } from "./comandos/Pagar.ts";
import { CambiarReglas } from "./comandos/CambiarReglas.ts";
import type { Desempate } from "../models/Desempate.ts";
import type { Grupo } from "../models/Grupo.ts";
import type { Participante } from "../models/Participante.ts";
import type { Reglas } from "../models/Reglas.ts";
import { json } from "./json/Campos.ts";

const numerosDe = (participantes: Iterable<Participante>): number[] =>
  [...participantes].map((participante) => participante.numero());

export class Aplicacion {
  private _almacenamiento: Almacenamiento;
  private _desempate: Desempate;
  private _almacenamientoDePlanilla: Almacenamiento;
  private _planillaDeAsistencia: PlanillaDeAsistencia | undefined;
  private _bitacora: Bitacora;
  private _porQueNoHayGrupo: Error | CrearGrupo | undefined;

  constructor(almacenamiento: Almacenamiento, desempate: Desempate, almacenamientoDePlanilla: Almacenamiento) {
    this._almacenamiento = almacenamiento;
    this._desempate = desempate;
    this._almacenamientoDePlanilla = almacenamientoDePlanilla;
    this._bitacora = new Bitacora(desempate);
    this._porQueNoHayGrupo = undefined;
    this._cargarLaBitacoraGuardada();
    this._planillaDeAsistencia = this._planillaGuardada();
  }

  tieneGrupo(): boolean {
    return this._bitacora.tieneGrupo();
  }

  grupo(): Grupo {
    return this._bitacora.grupo();
  }

  errorDeCarga(): Error | undefined {
    return this._porQueNoHayGrupo instanceof Error ? this._porQueNoHayGrupo : undefined;
  }

  tienePlanillaDeAsistencia(): boolean {
    return this._planillaDeAsistencia !== undefined;
  }

  planillaDeAsistencia(): PlanillaDeAsistencia {
    if (this._planillaDeAsistencia === undefined) throw new Error("No hay una planilla de asistencia empezada");

    return this._planillaDeAsistencia;
  }

  empezarPlanillaDeAsistencia(): PlanillaDeAsistencia {
    this._asertarQueNoHayPlanillaDeAsistencia();

    return this.restaurarPlanillaDeAsistencia([]);
  }

  restaurarPlanillaDeAsistencia(asistentes: Iterable<Participante>): PlanillaDeAsistencia {
    const planilla = PlanillaDeAsistencia.nueva(this._almacenamientoDePlanilla, () => this.grupo(), asistentes);
    this._planillaDeAsistencia = planilla;
    return planilla;
  }

  descartarPlanillaDeAsistencia(): void {
    this._planillaDeAsistencia?.descartar();
    this._planillaDeAsistencia = undefined;
  }

  crearGrupo(nombreDelGrupo: string, reglasIniciales: Reglas): void {
    this._ejecutar(new CrearGrupo(nombreDelGrupo, reglasIniciales));
  }

  // Los nombres parecidos se controlan acá y no en el grupo, para que sigan cargando las bitácoras que ya los tienen.
  ingresar(nombre: string, fecha: Date): void {
    const conElMismoNombre = this.grupo().participanteConElMismoNombreQue(nombre.trim());
    if (conElMismoNombre !== undefined) throw new Error(`${conElMismoNombre.nombre()} ya está en el grupo`);

    this._ejecutar(new Ingresar(nombre, fecha));
  }

  cobrarGarantia(participante: Participante, fecha: Date): void {
    this._ejecutar(new CobrarGarantia(participante.numero(), fecha));
  }

  registrarEncuentro(fecha: Date, asistentes: Iterable<Participante>, ausentes: Iterable<Participante>): void {
    this._ejecutar(new RegistrarEncuentro(fecha, numerosDe(asistentes), numerosDe(ausentes)));
  }

  cobrarGarantiaAAsistente(participante: Participante, fecha: Date): void {
    const planilla = this.planillaDeAsistencia();
    this.cobrarGarantia(participante, fecha);
    planilla.marcarComoPresente(participante);
  }

  ausentesEnPlanillaDeAsistencia(): Participante[] {
    const planilla = this.planillaDeAsistencia();
    return this.grupo()
      .posiblesAsistentes()
      .filter((participante) => !planilla.asiste(participante));
  }

  registrarEncuentroSegunPlanillaDeAsistencia(fecha: Date): void {
    const planilla = this.planillaDeAsistencia();
    this.registrarEncuentro(fecha, planilla.asistentes(), this.ausentesEnPlanillaDeAsistencia());
    this.descartarPlanillaDeAsistencia();
  }

  pagar(participante: Participante, fecha: Date): void {
    this._ejecutar(new Pagar(participante.numero(), fecha));
  }

  cambiarReglas(reglas: Reglas): void {
    this._ejecutar(new CambiarReglas(reglas));
    this._desmarcarAQuienesNoPuedenAsistir();
  }

  deshacer(): Comando {
    const deshecho = this._bitacora.deshacer();
    this._guardar();
    deshecho.alDeshacerse(this);
    this._desmarcarAQuienesNoPuedenAsistir();
    return deshecho;
  }

  recordarCreacionDeshecha(creacion: CrearGrupo): void {
    this._porQueNoHayGrupo = creacion;
  }

  creacionDeshecha(): CrearGrupo | undefined {
    return this._porQueNoHayGrupo instanceof CrearGrupo ? this._porQueNoHayGrupo : undefined;
  }

  puedeDeshacer(): boolean {
    return this._bitacora.puedeDeshacer();
  }

  comandos(): readonly Comando[] {
    return this._bitacora.comandos();
  }

  exportar(): string {
    return JSON.stringify(this._bitacora.aJson(), null, 2);
  }

  importar(texto: string): void {
    this._bitacora = this._bitacoraDesde(texto);
    this._porQueNoHayGrupo = undefined;
    this._guardar();
    this.descartarPlanillaDeAsistencia();
  }

  private _ejecutar(comando: Comando): void {
    this._bitacora.ejecutar(comando);
    this._porQueNoHayGrupo = undefined;
    this._guardar();
  }

  private _desmarcarAQuienesNoPuedenAsistir(): void {
    this._planillaDeAsistencia?.conservarSoloA((participante) => this.grupo().puedeAsistir(participante));
  }

  private _asertarQueNoHayPlanillaDeAsistencia(): void {
    if (this.tienePlanillaDeAsistencia()) throw new Error("Ya hay una planilla de asistencia empezada");
  }

  private _guardar(): void {
    this._almacenamiento.guardar(this.exportar());
  }

  private _cargarLaBitacoraGuardada(): void {
    const texto = this._almacenamiento.leer();
    if (texto === undefined) return;

    try {
      this._bitacora = this._bitacoraDesde(texto);
    } catch (error) {
      this._porQueNoHayGrupo = error instanceof Error ? error : new Error(String(error));
    }
  }

  private _planillaGuardada(): PlanillaDeAsistencia | undefined {
    if (this.tieneGrupo()) return PlanillaDeAsistencia.guardadaEn(this._almacenamientoDePlanilla, () => this.grupo());

    this._almacenamientoDePlanilla.borrar();
    return undefined;
  }

  private _bitacoraDesde(texto: string): Bitacora {
    return Bitacora.desdeJson(json(texto), this._desempate);
  }
}
