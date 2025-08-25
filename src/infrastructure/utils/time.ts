/**
 * Obtiene el timestamp Unix actual en segundos.
 * @returns Timestamp Unix actual (floor de Date.now() / 1000)
 * @example nowUnix() → 1640995200
 */
export function nowUnix(): number {
  return Math.floor(Date.now() / 1000);
}

/**
 * Convierte una fecha a timestamp Unix en segundos.
 * @param d - Fecha a convertir
 * @returns Timestamp Unix en segundos
 * @example toUnix(new Date('2022-01-01')) → 1640995200
 */
export function toUnix(d: Date): number {
  return Math.floor(d.getTime() / 1000);
}

/**
 * Convierte un timestamp Unix a objeto Date.
 * @param sec - Timestamp Unix en segundos
 * @returns Objeto Date correspondiente
 * @throws Error con 'invalid_number' si sec es NaN
 * @example fromUnix(1640995200) → Date('2022-01-01T00:00:00.000Z')
 */
export function fromUnix(sec: number): Date {
  if (isNaN(sec)) {
    throw new Error('invalid_number');
  }
  return new Date(sec * 1000);
}

/**
 * Añade segundos a una fecha.
 * @param d - Fecha base
 * @param sec - Segundos a añadir (puede ser negativo)
 * @returns Nueva fecha con los segundos añadidos
 * @example addSeconds(new Date(), 3600) → fecha + 1 hora
 */
export function addSeconds(d: Date, sec: number): Date {
  return new Date(d.getTime() + sec * 1000);
}

/**
 * Verifica si una fecha está en el futuro.
 * @param d - Fecha a verificar
 * @param toleranceSec - Tolerancia en segundos (por defecto 0)
 * @returns true si la fecha está en el futuro considerando la tolerancia
 * @example isFuture(new Date(Date.now() + 1000)) → true
 */
export function isFuture(d: Date, toleranceSec: number = 0): boolean {
  return d.getTime() > Date.now() + toleranceSec * 1000;
}

/**
 * Restringe un número entre un mínimo y máximo.
 * @param v - Valor a restringir
 * @param min - Valor mínimo
 * @param max - Valor máximo
 * @returns Valor restringido entre min y max
 * @throws Error con 'invalid_number' si algún parámetro es NaN
 * @example clampInt(15, 10, 20) → 15, clampInt(5, 10, 20) → 10
 */
export function clampInt(v: number, min: number, max: number): number {
  if (isNaN(v) || isNaN(min) || isNaN(max)) {
    throw new Error('invalid_number');
  }
  return Math.max(min, Math.min(max, v));
}

/**
 * Pausa la ejecución por el tiempo especificado.
 * @param ms - Milisegundos a esperar
 * @returns Promise que se resuelve tras el tiempo especificado
 * @example await sleep(1000) // espera 1 segundo
 */
export async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Obtiene la fecha/hora actual en formato ISO.
 * @returns String ISO de la fecha actual
 * @example isoNow() → '2022-01-01T12:00:00.000Z'
 */
export function isoNow(): string {
  return new Date().toISOString();
}