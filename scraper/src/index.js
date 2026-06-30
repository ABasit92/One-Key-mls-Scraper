import { logger } from './utils/logger.js';
import { scraperService } from './services/scraper.service.js';
import { renameService } from './services/rename.service.js';
import { filterService } from './services/filter.service.js';
import { browserService } from './browser/browser.js';
import readline from 'readline';

async function main() {
  const askQuestion = (query) => {
      const rl = readline.createInterface({
          input: process.stdin,
          output: process.stdout,
      });

      return new Promise(resolve => rl.question(query, ans => {
          rl.close();
          resolve(ans.trim());
      }));
  };

  try {
    logger.info('--- Initialization ---');
    console.log('\nPlease select an option:');
    console.log('1. Scraper (Take URLs from input.txt)');
    console.log('2. Rename CSV files (Add unique ID to files in input_files folder and save to rename_output folder)');
    console.log('3. Filter Duplicate Leads (Remove invalid/duplicate leads from input_files and save unique CSV to filter_output)\n');
    
    const choice = await askQuestion('Enter your choice (1, 2, or 3): ');

    if (choice === '1') {
      await scraperService.run();
    } else if (choice === '2') {
      await renameService.run();
    } else if (choice === '3') {
      await filterService.run();
    } else {
      logger.warn('Invalid option selected. Exiting.');
    }
    logger.info('--- Completed Successfully ---');
  } catch (error) {
    logger.error('--- Fatal Error Encountered ---');
    logger.error(error.message);
    process.exit(1);
  } finally {
    // Ensure the browser is always closed at the end of the script
    await browserService.close();
    process.exit(0);
  }
}

main();
