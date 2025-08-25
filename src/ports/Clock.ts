/**
 * Injectable clock interface for time operations.
 * 
 * @remarks
 * Allows for deterministic testing by injecting mock implementations.
 * Production implementations should use system time.
 */
export interface Clock {
  /**
   * Gets the current date and time.
   * 
   * @returns Current Date object
   */
  now(): Date;

  /**
   * Gets the current Unix timestamp in seconds.
   * 
   * @returns Current time as Unix timestamp
   */
  nowUnix(): number;
}