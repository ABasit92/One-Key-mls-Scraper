import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.goto('https://www.onekeymls.com/real-estate-agents/new-york-ny', { waitUntil: 'networkidle2' });
  
  // Find search inputs
  const inputs = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('input')).map(i => ({
      id: i.id,
      name: i.name,
      placeholder: i.placeholder,
      type: i.type,
      class: i.className
    }));
  });
  
  console.log('Inputs found:', inputs);
  await browser.close();
})();
