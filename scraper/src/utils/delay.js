/**
 * Returns a promise that resolves after a specified number of milliseconds.
 * Useful for throttling requests to avoid rate limits or blocks.
 *
 * @param {number} ms - Milliseconds to delay
 * @returns {Promise<void>}
 */
export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Returns a promise that resolves after a random number of milliseconds between min and max.
 * Helpful for simulating human behavior.
 *
 * @param {number} min - Minimum milliseconds
 * @param {number} max - Maximum milliseconds
 * @returns {Promise<void>}
 */
export const randomDelay = (min, max) => {
  const ms = Math.floor(Math.random() * (max - min + 1)) + min;
  return delay(ms);
};
