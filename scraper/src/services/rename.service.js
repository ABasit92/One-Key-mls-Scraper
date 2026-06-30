import fs from 'fs-extra';
import path from 'path';
import crypto from 'crypto';
import { logger } from '../utils/logger.js';

export class RenameService {
  async run() {
    logger.info('Starting CSV Rename workflow...');

    try {
      const inputDir = path.resolve('input_files');
      const outputDir = path.resolve('rename_output');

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

      logger.info(`Found ${csvFiles.length} CSV files to rename.`);

      for (const file of csvFiles) {
        const ext = path.extname(file);
        const baseName = path.basename(file, ext);
        
        // Generate a unique ID (short hash or random hex)
        const uniqueId = crypto.randomBytes(4).toString('hex');
        const newFileName = `${baseName}_${uniqueId}${ext}`;
        
        const oldPath = path.join(inputDir, file);
        const newPath = path.join(outputDir, newFileName);

        await fs.copy(oldPath, newPath);
        logger.info(`Renamed: ${file} -> ${newFileName}`);
      }

      logger.info('All files renamed successfully and saved to "rename_output" folder.');
    } catch (error) {
      logger.error(`Rename workflow failed: ${error.message}`);
      throw error;
    }
  }
}

export const renameService = new RenameService();
