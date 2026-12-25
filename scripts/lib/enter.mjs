// Gets a fresh browser past the opening and the name dialog, onto the home screen.
export async function enter(page, name) {
  await page.waitForSelector('#name-input');
  await page.fill('#name-input', name);
  await page.click('.name-dialog .btn.block');
  await page.waitForSelector('.name-dialog', { state: 'detached' });
}
