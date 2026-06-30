import { logger } from './logger.js';
import { delay } from './delay.js';

/**
 * Wrapper to retry an asynchronous function upon failure.
 *
 * @param {Function} fn - Async function to execute
 * @param {number} retries - Number of total attempts
 * @param {number} delayMs - Delay between attempts in ms
 * @returns {Promise<any>}
 */
export const withRetry = async (fn, retries = 3, delayMs = 2000) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === retries) {
        logger.error(`Action failed after ${retries} attempts: ${error.message}`);
        throw error;
      }
      logger.warn(`Attempt ${attempt} failed. Retrying in ${delayMs}ms... Error: ${error.message}`);
      await delay(delayMs);
    }
  }
};
