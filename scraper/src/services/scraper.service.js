import fs from 'fs-extra';
import path from 'path';
import readline from 'readline';
import { logger } from '../utils/logger.js';
import { CONSTANTS } from '../constants.js';
import { withRetry } from '../utils/helpers.js';
import { browserService } from '../browser/browser.js';

/**
 * Main scraper service skeleton.
 * Will implement the actual scraping logic later.
 */
export class ScraperService {
  /**
   * Executes the main scraping workflow.
   */
  async run() {
    logger.info(`Starting ${CONSTANTS.APP_NAME} workflow...`);

    const askQuestion = (query) => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
        });

        return new Promise(resolve => rl.question(query, ans => {
            rl.close();
            resolve(ans);
        }));
    };

    let loopCount = 1;
    const loopInput = await askQuestion("How many times do you want to run the scraper? (Enter a number, default 1): ");
    const parsedCount = parseInt(loopInput, 10);
    if (!isNaN(parsedCount) && parsedCount > 0) {
        loopCount = parsedCount;
    }
    
    logger.info(`Scraper will run ${loopCount} time(s).`);

    const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    try {
      // 1. Read URLs from input.txt
      const inputFilePath = path.resolve('input.txt');
      if (!(await fs.pathExists(inputFilePath))) {
        throw new Error(`Input file not found at ${inputFilePath}`);
      }
      
      const inputContent = await fs.readFile(inputFilePath, 'utf-8');
      const targetUrls = inputContent.split('\n').map(l => l.trim()).filter(l => l.length > 0);
      
      if (targetUrls.length === 0) {
        throw new Error('input.txt is empty or has no valid URLs.');
      }

      // 2. Launch browser
      await browserService.launch();

      for (let currentLoop = 1; currentLoop <= loopCount; currentLoop++) {
        logger.info(`--- Starting Loop ${currentLoop} of ${loopCount} ---`);

        for (const targetUrl of targetUrls) {
          let page = null;
          try {
            logger.info(`Processing Target URL: ${targetUrl} (Loop ${currentLoop}/${loopCount})`);
          page = await browserService.newPage();

          // 3. Navigate to target URL
          logger.info('Navigating to target URL...');
          await withRetry(async () => {
            await page.goto(targetUrl, { waitUntil: CONSTANTS.WAIT_NETWORK_IDLE });
          }, 3, 2000);

          logger.info('Successfully loaded target page.');

          // Close welcome popup if any
          try {
             await wait(3000); // Wait 3s for popup
             const popupSelectors = [
                'button[aria-label="Close"]',
                '.close',
                '.modal-close',
                '[data-dismiss="modal"]',
                '.bx-close-xsvg',
                'button[class*="close"]',
                'div[class*="close"]'
             ];
             const closed = await page.evaluate((selectors) => {
                 for (const selector of selectors) {
                     const elements = document.querySelectorAll(selector);
                     for (const el of elements) {
                         // Very basic check if element is visible and clickable
                         const style = window.getComputedStyle(el);
                         if (style.display !== 'none' && style.visibility !== 'hidden' && el.offsetWidth > 0) {
                             el.click();
                             return true;
                         }
                     }
                 }
                 return false;
             }, popupSelectors);
             
             if (closed) {
                 logger.info('Closed a welcome popup.');
                 await wait(1000);
             }
          } catch (e) {
             logger.warn(`Popup close check failed: ${e.message}`);
          }

          // Auto-scroll to load all records
          logger.info('Auto-scrolling to load all records...');
          await page.evaluate(async () => {
              await new Promise((resolve) => {
                  let totalHeight = 0;
                  const distance = 500;
                  const timer = setInterval(() => {
                      const scrollHeight = document.body.scrollHeight;
                      window.scrollBy(0, distance);
                      totalHeight += distance;

                      if (totalHeight >= scrollHeight - window.innerHeight) {
                          clearInterval(timer);
                          resolve();
                      }
                  }, 200);
              });
          });
          
          // Wait a bit more for the last batch to load
          await wait(3000);

          // 5. Scrape data
          const cardSelector = '.flex.flex-col.gap-3.p-4.flex-1.min-w-0';
          logger.info('Extracting data for all currently loaded agents...');
          const data = await page.evaluate((selector) => {
            const cards = Array.from(document.querySelectorAll(selector));
            
            return cards.map(card => {
              const nameEl = card.querySelector('span.text-xl.font-semibold');
              const name = nameEl ? nameEl.textContent.trim() : null;
              
              const designationEl = card.querySelector('p.text-sm');
              const designation = designationEl ? designationEl.textContent.trim() : null;
              
              const companyEl = card.querySelector('div.flex.items-center.gap-1\\.5 span.text-sm.text-primary');
              const company = companyEl ? companyEl.textContent.trim() : null;
              
              const phoneEl = card.querySelector('a[href^="tel:"]');
              let phone = null;
              if (phoneEl) {
                const phoneTextEls = Array.from(card.querySelectorAll('a[href^="tel:"]'));
                const textEl = phoneTextEls.find(el => el.textContent.trim().length > 0);
                if (textEl) {
                  phone = textEl.textContent.trim();
                } else {
                  phone = phoneEl.getAttribute('href').replace('tel:', '').trim();
                }
              }
              
              return { name, designation, company, phone };
            });
          }, cardSelector);

          logger.info(`Successfully extracted ${data.length} records from ${targetUrl}`);

          // Save to CSV
          if (data.length > 0) {
              const csvLines = [
                ['Name', 'Designation', 'Company', 'Phone'].join(','),
                ...data.map(agent => [
                  `"${(agent.name || '').replace(/"/g, '""')}"`,
                  `"${(agent.designation || '').replace(/"/g, '""')}"`,
                  `"${(agent.company || '').replace(/"/g, '""')}"`,
                  `"${(agent.phone || '').replace(/"/g, '""')}"`
                ].join(','))
              ];
              
              const outputDir = path.resolve('output');
              await fs.ensureDir(outputDir);
              
              // Extract base name from URL
              let baseName = 'scraped_data';
              try {
                const urlObj = new URL(targetUrl);
                const parts = urlObj.pathname.split('/').filter(p => p.length > 0);
                if (parts.length > 0) {
                  baseName = parts[parts.length - 1];
                }
              } catch (e) {
                // Fallback if URL parsing fails
              }

              // Generate unique filename
              let outputPath = path.join(outputDir, `${baseName}.csv`);
              let version = 2;
              while (await fs.pathExists(outputPath)) {
                outputPath = path.join(outputDir, `${baseName} v${version}.csv`);
                version++;
              }
              
              await fs.writeFile(outputPath, csvLines.join('\n'));
              logger.info(`Successfully saved results to ${outputPath}`);
          } else {
              logger.warn(`No data found for ${targetUrl}`);
          }
        } catch (err) {
            logger.error(`Error processing ${targetUrl}: ${err.message}`);
        } finally {
            if (page) {
                logger.info(`Closing page for ${targetUrl}...`);
                await page.close().catch(e => logger.error(`Failed to close page: ${e.message}`));
            }
          }
        }
        logger.info(`--- Finished Loop ${currentLoop} of ${loopCount} ---`);
      }
    } catch (error) {
      logger.error(`Scraping workflow failed: ${error.message}`);
      throw error;
    }
  }
}

export const scraperService = new ScraperService();
