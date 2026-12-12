import {test} from '@playwright/test';
import {startGame,startScenario} from './helpers';
test('inspect taps',async({page})=>{
  page.on('console',m=>{if(m.text().startsWith('DBG')) console.log(m.text())});
  for(const series of [true,false]){
    if(series) await startGame(page);
    else {await page.evaluate(()=>localStorage.clear()); await startScenario(page,'Things are getting serious','Mobile Controls Tester','classic');}
    await page.evaluate(()=>{for(const type of ['pointerdown','pointerup','click','pointercancel']) document.addEventListener(type,e=>console.log('DBG',type,(e.target as Element).closest('.square')?.getAttribute('data-square'),(e.target as Element).outerHTML.slice(0,100)),true)});
    const cell=page.locator(series?'.square:has(.piece--carrier)':'.square[data-square="7G"]').first();
    console.log('DBG',await cell.getAttribute('aria-label'),await cell.boundingBox());
    if(series) await cell.tap(); else await cell.click();
    await page.waitForTimeout(450);
    console.log('DBG',await page.locator('.piece-menu').count(),await page.locator('body').innerText().then(t=>t.slice(-350)));
    if(!series && await page.locator('.piece-menu').count()){
      await page.locator('.piece-menu__item',{hasText:'Block'}).click();
      await page.locator('.piece-menu__confirm').click({timeout:2000});
      await page.locator('.square[data-square="6G"]').click();
      await page.waitForTimeout(450);
      console.log('DBG',await page.locator('body').innerText().then(t=>t.slice(-450)),await page.locator('.block-die-icon__face').count());
    }
  }
});