export const porNombre = (uno: { nombre(): string }, otro: { nombre(): string }): number =>
  uno.nombre().localeCompare(otro.nombre());
