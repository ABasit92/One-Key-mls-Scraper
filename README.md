# Realty Scraper

A production-ready Node.js application for real estate data scraping and CSV processing.

## Scope
This project provides a complete suite of tools to extract real estate agent details (Name, Designation, Company, Phone) from OneKey MLS, handle data formatting, and manage duplicate leads. It utilizes Puppeteer for headless browser automation and native Node.js libraries for efficient file management.

## Features

1. **Web Scraper (Option 1)**
   - Extracts agent data from a list of URLs provided in `input.txt`.
   - Bypasses welcome popups and automatically scrolls down pages to load all records dynamically.
   - Extracts the agent's Name, Designation, Company, and Phone number.
   - You can loop the scraper multiple times to keep data fresh. Output is saved to the `output/` directory as CSV files.

2. **Rename CSV Files (Option 2)**
   - Scans the `input_files/` directory for CSV files.
   - Automatically appends a unique ID to each file to prevent naming conflicts.
   - Copies the newly named files into the `rename_output/` directory.

3. **Filter Duplicate Leads (Option 3)**
   - Processes all CSV files placed in the `input_files/` directory.
   - Removes any invalid leads (entries missing a valid phone number).
   - De-duplicates leads based on their phone numbers to ensure a clean, unique list of contacts.
   - Asks for a custom filename and saves the combined, unique leads into the `filter_output/` directory (with auto-incrementing suffixes to prevent overwrites).

## Architecture & Tooling
- **Modular architecture** using ES Modules.
- **Puppeteer** for robust web scraping and DOM parsing.
- **Centralized logging** via Pino.
- **Interactive Command-Line Menu** for easy operation.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment:
   Copy `.env.example` to `.env` and adjust the variables.
   ```bash
   cp .env.example .env
   ```

3. Configure your URLs:
   Place the OneKey MLS target URLs in `input.txt` (one per line).

4. Run the project:
   ```bash
   npm start
   ```

   Once running, select the desired tool from the interactive menu:
   - `1` for Scraper
   - `2` for File Renamer
   - `3` for Duplicate Lead Filter
