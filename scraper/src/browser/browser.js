import puppeteer from 'puppeteer';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export class BrowserService {
  constructor() {
    this.browser = null;
  }

  /**
   * Initializes and launches the Puppeteer browser instance.
   * Configures headless mode, user agent, proxy, and anti-detection prep.
   */
  async launch() {
    if (this.browser) return this.browser;

    logger.info('Initializing browser...');

    const launchArgs = [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--disable-gpu',
      '--window-size=1920,1080',
    ];

    if (env.PROXY) {
      launchArgs.push(`--proxy-server=${env.PROXY}`);
      logger.info(`Using proxy: ${env.PROXY}`);
    }

    const headlessConfig = env.HEADLESS === 'true' ? true : env.HEADLESS === 'new' ? 'new' : false;

    try {
      this.browser = await puppeteer.launch({
        headless: headlessConfig,
        args: launchArgs,
        defaultViewport: null,
      });

      logger.info('Browser launched successfully.');

      // Setup auto cleanup on disconnect/crash
      this.browser.on('disconnected', () => {
        logger.warn('Browser disconnected. Cleanup may be required.');
        this.browser = null;
      });

      this._setupProcessHooks();

      return this.browser;
    } catch (error) {
      logger.error(`Failed to launch browser: ${error.message}`);
      throw error;
    }
  }

  /**
   * Opens a new page with standard configurations (user agent, timeouts).
   * Includes basic anti-detection evasions.
   */
  async newPage() {
    if (!this.browser) {
      throw new Error('Browser is not launched. Call launch() first.');
    }

    const page = await this.browser.newPage();

    // Set default timeout from env
    page.setDefaultNavigationTimeout(env.TIMEOUT);
    page.setDefaultTimeout(env.TIMEOUT);

    if (env.USER_AGENT) {
      await page.setUserAgent(env.USER_AGENT);
    } else {
      // Optional: fallback to a default modern user agent or let Puppeteer use its own
      await page.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      );
    }

    // Basic Anti-detection preparation (e.g., hiding webdriver flag)
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', {
        get: () => undefined,
      });
    });

    return page;
  }

  /**
   * Gracefully closes the browser instance.
   */
  async close() {
    if (this.browser) {
      logger.info('Closing browser...');
      await this.browser.close();
      this.browser = null;
      logger.info('Browser closed.');
    }
  }

  /**
   * Ensures browser is closed if the Node process exits unexpectedly.
   */
  _setupProcessHooks() {
    const exitEvents = ['exit', 'SIGINT', 'SIGTERM', 'SIGUSR1', 'SIGUSR2', 'uncaughtException'];

    exitEvents.forEach((eventType) => {
      process.on(eventType, async (err) => {
        if (eventType === 'uncaughtException') {
          logger.error(`Uncaught Exception: ${err.message}`);
        }
        await this.close();
        if (eventType !== 'exit') process.exit(1);
      });
    });
  }
}

export const browserService = new BrowserService();
