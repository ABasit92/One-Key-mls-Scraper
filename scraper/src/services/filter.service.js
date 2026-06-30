import fs from 'fs-extra';
import path from 'path';
import readline from 'readline';
import { logger } from '../utils/logger.js';

export class FilterService {
  async run() {
    logger.info('Starting Filter Duplicate Leads workflow...');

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
      const inputDir = path.resolve('input_files');
      const outputDir = path.resolve('filter_output');

      if (!(await fs.pathExists(inputDir))) {
        logger.info(`Creating input directory: ${inputDir}`);
        await fs.ensureDir(inputDir);
        logger.info('Please put your CSV files in the "input_files" folder and run the script again.');
        return;
      }

      await fs.ensureDir(outputDir);

      const files = await fs.readdir(inputDir);
      const csvFiles = files.filter(file => file.toLowerCase().endsWith('.csv'));

      if (csvFiles.length === 0) {
        logger.info('No CSV files found in "input_files" directory.');
        return;
      }

      // Prompt for output filename
      let fileName = await askQuestion('Enter the output file name (e.g. unique_leads): ');
      if (!fileName) {
          fileName = 'unique_leads';
      }
      if (!fileName.toLowerCase().endsWith('.csv')) {
          fileName += '.csv';
      }

      let outputPath = path.join(outputDir, fileName);
      let version = 1;
      const baseName = path.basename(fileName, '.csv');
      
      while (await fs.pathExists(outputPath)) {
          outputPath = path.join(outputDir, `${baseName}_${version}.csv`);
          version++;
      }

      const allLeads = [];
      const seenNumbers = new Set();
      let totalParsed = 0;
      let totalInvalid = 0;
      let totalDuplicates = 0;

      // Simple CSV parser function
      const parseCSVLine = (line) => {
        const result = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"' && line[i+1] === '"') {
            current += '"';
            i++;
          } else if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            result.push(current);
            current = '';
          } else {
            current += char;
          }
        }
        result.push(current);
        return result;
      };

      let headers = ['Name', 'Designation', 'Company', 'Phone'];

      for (const file of csvFiles) {
        const filePath = path.join(inputDir, file);
        const content = await fs.readFile(filePath, 'utf-8');
        const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
        
        if (lines.length > 0) {
          // check if first line is header
          const firstLineParsed = parseCSVLine(lines[0]);
          let startIndex = 0;
          if (firstLineParsed.some(h => h.toLowerCase().includes('name') || h.toLowerCase().includes('phone'))) {
             // we assume it's a header
             if (file === csvFiles[0]) {
                 headers = firstLineParsed;
             }
             startIndex = 1;
          }

          for (let i = startIndex; i < lines.length; i++) {
              totalParsed++;
              const parsedLine = parseCSVLine(lines[i]);
              
              // We assume Phone is the 4th column based on scraper (index 3). 
              // If not, we try to find the index from header, or fallback to index 3.
              let phoneIndex = 3;
              const phoneHeaderIndex = headers.findIndex(h => h.toLowerCase().includes('phone') || h.toLowerCase().includes('number'));
              if (phoneHeaderIndex !== -1) {
                  phoneIndex = phoneHeaderIndex;
              }

              const phone = parsedLine[phoneIndex] ? parsedLine[phoneIndex].trim() : '';

              // Filter out invalid
              if (!phone || phone.length < 5) {
                  totalInvalid++;
                  continue;
              }

              // Normalize phone for duplicate check (remove non-digits if needed)
              const normalizedPhone = phone.replace(/\D/g, '');

              if (seenNumbers.has(normalizedPhone)) {
                  totalDuplicates++;
                  continue;
              }

              seenNumbers.add(normalizedPhone);
              allLeads.push(parsedLine);
          }
        }
      }

      logger.info(`Total records parsed: ${totalParsed}`);
      logger.info(`Total invalid (no phone): ${totalInvalid}`);
      logger.info(`Total duplicates removed: ${totalDuplicates}`);
      logger.info(`Total unique leads to save: ${allLeads.length}`);

      if (allLeads.length > 0) {
          const csvLines = [
              headers.map(h => `"${(h || '').replace(/"/g, '""')}"`).join(','),
              ...allLeads.map(lead => lead.map(val => `"${(val || '').replace(/"/g, '""')}"`).join(','))
          ];

          await fs.writeFile(outputPath, csvLines.join('\n'));
          logger.info(`Successfully saved unique leads to ${outputPath}`);
      } else {
          logger.warn('No valid unique leads found to save.');
      }

    } catch (error) {
      logger.error(`Filter workflow failed: ${error.message}`);
      throw error;
    }
  }
}

export const filterService = new FilterService();
