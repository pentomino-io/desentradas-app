import type { Participante } from "./Participante.ts";

// Plata que entra a la caja o sale de ella, con la persona que la dio o la recibió.
export interface Movimiento {
  fecha(): Date;
  persona(): Participante;
  monto(): number;
  efectoEnCaja(): number;
  describir(): string;
}
