import { CambioDeGarantia } from "./CambioDeGarantia.ts";
import { Caja } from "./Caja.ts";
import { Cobro } from "./Cobro.ts";
import { Credito } from "./Credito.ts";
import type { Desempate } from "./Desempate.ts";
import type { Encuentro } from "./Encuentro.ts";
import type { Reglas } from "./Reglas.ts";
import type { Pago } from "./Pago.ts";
import { Participante } from "./Participante.ts";
import { Saldo } from "./Saldo.ts";
import type { Situacion } from "./estados/Estado.ts";

const precedidoDeA = (frase: string): string => (frase.startsWith("el ") ? `al ${frase.slice(3)}` : `a ${frase}`);

export class Grupo {
  private _nombre: string;
  private _historialDeReglas: Reglas[];
  private _encuentros: Encuentro[];
  private _participantes: Participante[];
  private _caja: Caja;

  constructor(nombre: string, reglasIniciales: Reglas, desempate: Desempate) {
    const nombreLimpio = nombre.trim();
    if (nombreLimpio === "") throw new Error("El nombre del grupo no puede estar vacío");

    this._nombre = nombreLimpio;
    this._historialDeReglas = [reglasIniciales];
    this._encuentros = [];
    this._participantes = [];
    this._caja = new Caja(desempate);
  }

  nombre(): string {
    return this._nombre;
  }

  cambiarReglas(reglas: Reglas): void {
    this._asertarQueNoEsAnteriorAlUltimoMovimiento("El cambio de reglas", reglas.rigeDesde());

    this._historialDeReglas.push(reglas);
    this._devolverLosExcedentesDeGarantia(reglas);
  }

  reglas(): Reglas {
    return this._historialDeReglas.at(-1)!;
  }

  historialDeReglas(): readonly Reglas[] {
    return this._historialDeReglas;
  }

  reglasAnteriores(): readonly Reglas[] {
    return this._historialDeReglas.slice(0, -1);
  }

  ingresar(nombre: string, fecha: Date): Participante {
    const nombreLimpio = nombre.trim();
    if (nombreLimpio === "") throw new Error("El nombre no puede estar vacío");
    if (this.participante(nombreLimpio) !== undefined) throw new Error(`${nombreLimpio} ya está en el grupo`);
    this._asertarQueNoEsAnteriorAlUltimoMovimiento("El ingreso", fecha);

    const participante = new Participante(this._participantes.length + 1, nombreLimpio, fecha);
    this._participantes.push(participante);
    return participante;
  }

  cobrarGarantia(participante: Participante, fecha: Date): void {
    this._asertarQueEsParticipante(participante);
    this._asertarQueNoEsAnteriorAlUltimoMovimiento("El cobro de la garantía", fecha);

    const monto = this.garantiaPorCobrarA(participante);
    const deSaldoAFavor = this.saldoAFavorParaLaGarantiaDe(participante);
    participante.cobrarGarantia(fecha, this._desentradaVigente());
    this._caja.cobrar(Cobro.deGarantia(participante, monto, fecha, deSaldoAFavor));
  }

  pagar(participante: Participante, fecha: Date): Pago {
    this._asertarQueEsParticipante(participante);
    this._asertarQueNoEsAnteriorAlUltimoMovimiento("El pago", fecha);

    return this._caja.pagar(participante, fecha);
  }

  registrarEncuentro(encuentro: Encuentro): void {
    this._asertarQueEsPosteriorAlUltimoEncuentro(encuentro);
    this._asertarQueNoEsAnteriorAlUltimoMovimiento("El encuentro", encuentro.fecha());
    this._asertarQuePuedenAsistir(encuentro);
    this._asertarQuePuedenFaltar(encuentro);

    encuentro.asistentes().forEach((participante) => participante.voy(encuentro));
    encuentro.ausentes().forEach((participante) => this._caja.repartir(participante.falto(encuentro)));
    this._encuentros.push(encuentro);
  }

  encuentros(): readonly Encuentro[] {
    return this._encuentros;
  }

  caja(): Caja {
    return this._caja;
  }

  participantes(): readonly Participante[] {
    return this._participantes;
  }

  posiblesAsistentes(): readonly Participante[] {
    return this._participantes.filter((participante) => this._esPosibleAsistente(participante));
  }

  quienesYaNoParticipan(): readonly Participante[] {
    return this._participantes.filter((participante) => !this._esPosibleAsistente(participante));
  }

  puedeAsistir(participante: Participante): boolean {
    return participante.puedeAsistir(this._desentradaVigente());
  }

  situacionDe(participante: Participante): Situacion {
    return participante.situacion(this._desentradaVigente());
  }

  garantiaPorCobrarA(participante: Participante): number {
    return participante.garantiaPorCobrar(this._desentradaVigente());
  }

  saldoAFavorParaLaGarantiaDe(participante: Participante): number {
    return Math.min(this.garantiaPorCobrarA(participante), this._caja.saldoAFavorDe(participante));
  }

  suSaldoAFavorCubreLaGarantiaDe(participante: Participante): boolean {
    const porCobrar = this.garantiaPorCobrarA(participante);
    return porCobrar > 0 && this.saldoAFavorParaLaGarantiaDe(participante) === porCobrar;
  }

  saldos(): readonly Saldo[] {
    return this._participantes
      .map(
        (participante) =>
          new Saldo(participante, this._faltanteDeGarantiaDe(participante), this._caja.saldoAFavorDe(participante)),
      )
      .filter((saldo) => saldo.debe() || saldo.tieneAFavor());
  }

  totalPorCobrar(): number {
    return this._participantes.reduce((total, participante) => total + this._faltanteDeGarantiaDe(participante), 0);
  }

  efectosDeCambiarLasReglas(reglas: Reglas): readonly CambioDeGarantia[] {
    return this._participantes.flatMap((participante) => {
      const nuevoSaldo = participante.saldoDeGarantia(reglas.desentrada());
      const cambia = nuevoSaldo !== 0 && nuevoSaldo !== participante.saldoDeGarantia(this._desentradaVigente());
      const saldoAFavor = this._caja.saldoAFavorDe(participante);
      return cambia ? [new CambioDeGarantia(participante, nuevoSaldo, saldoAFavor)] : [];
    });
  }

  participante(nombre: string): Participante | undefined {
    return this._participantes.find((participante) => participante.nombre() === nombre);
  }

  participanteNumero(numero: number): Participante {
    const participante = this._participantes.find((participante) => participante.numero() === numero);
    if (participante === undefined) throw new Error(`No hay un participante número ${numero}`);

    return participante;
  }

  participanteLlamado(nombre: string): Participante {
    const participante = this.participante(nombre);
    if (participante === undefined) throw new Error(`${nombre} no es participante del grupo`);

    return participante;
  }

  // Ignora las mayúsculas y los acentos. En español la ñ es otra letra, no una n con acento.
  participanteConElMismoNombreQue(nombre: string): Participante | undefined {
    return this._participantes.find(
      (participante) => participante.nombre().localeCompare(nombre, "es", { sensitivity: "base" }) === 0,
    );
  }

  private _desentradaVigente(): number {
    return this.reglas().desentrada();
  }

  private _faltanteDeGarantiaDe(participante: Participante): number {
    return Math.max(0, -participante.saldoDeGarantia(this._desentradaVigente()));
  }

  private _devolverLosExcedentesDeGarantia(reglas: Reglas): void {
    for (const participante of this._participantes) {
      const excedente = participante.bajarGarantia(reglas.rigeDesde(), reglas.desentrada());
      if (excedente > 0) this._caja.acreditar(new Credito(participante, excedente));
    }
  }

  private _esPosibleAsistente(participante: Participante): boolean {
    return !this.reglas().superaLaTolerancia(participante.faltas());
  }

  private _asertarQueEsParticipante(participante: Participante): void {
    if (!this._participantes.includes(participante)) {
      throw new Error(`${participante.nombre()} no es participante del grupo`);
    }
  }

  private _asertarQuePuedenAsistir(encuentro: Encuentro): void {
    for (const participante of encuentro.asistentes()) {
      this._asertarQueEsParticipante(participante);
      if (!this.puedeAsistir(participante)) throw new Error(`${participante.nombre()} no puede asistir`);
    }
  }

  // Quien superó la tolerancia no queda ausente, así sus faltas seguidas no pasan de la tolerancia más una.
  private _asertarQuePuedenFaltar(encuentro: Encuentro): void {
    for (const participante of encuentro.ausentes()) {
      this._asertarQueEsParticipante(participante);
      if (!this._esPosibleAsistente(participante)) throw new Error(`${participante.nombre()} no puede faltar`);
    }
  }

  private _asertarQueEsPosteriorAlUltimoEncuentro(encuentro: Encuentro): void {
    if (!this._esPosteriorAlUltimoEncuentro(encuentro.fecha())) {
      throw new Error("El encuentro debe ser posterior al último registrado");
    }
  }

  private _asertarQueNoEsAnteriorAlUltimoMovimiento(movimiento: string, fecha: Date): void {
    if (this._huboEncuentrosDespuesDe(fecha)) {
      throw new Error(`${movimiento} no puede ser anterior al último encuentro`);
    }
    const posterior = this._caja.movimientoPosteriorA(fecha);
    if (posterior !== undefined) {
      throw new Error(`${movimiento} no puede ser anterior ${precedidoDeA(posterior.describir())}`);
    }
    const ingresoPosterior = this._participantes.findLast((participante) => participante.fechaDeIngreso() > fecha);
    if (ingresoPosterior !== undefined) {
      throw new Error(`${movimiento} no puede ser anterior al ingreso de ${ingresoPosterior.nombre()}`);
    }
    if (fecha < this.reglas().rigeDesde()) {
      throw new Error(`${movimiento} no puede ser anterior ${this._origenDeLasReglas()}`);
    }
  }

  private _origenDeLasReglas(): string {
    return this.reglasAnteriores().length === 0 ? "a la creación del grupo" : "al último cambio de reglas";
  }

  private _esPosteriorAlUltimoEncuentro(fecha: Date): boolean {
    return this._encuentros.every((encuentro) => encuentro.fecha() < fecha);
  }

  private _huboEncuentrosDespuesDe(fecha: Date): boolean {
    return this._encuentros.some((encuentro) => encuentro.fecha() > fecha);
  }
}
