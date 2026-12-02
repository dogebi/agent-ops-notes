// E2E: 렌더·필터·검색·라이트박스·반응형 확인. 실행: NODE_PATH=$(npm root -g) node tests/e2e.mjs [baseURL]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://127.0.0.1:8231/';
const results = [];
const ok = (name, cond, extra = '') => {
  results.push({ name, pass: !!cond, extra });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  [' + extra + ']' : ''}`);
};

const browser = await chromium.launch();
const errors = [];
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('requestfailed', r => errors.push('requestfailed: ' + r.url()));

await page.goto(BASE, { waitUntil: 'networkidle' });
// lazy 이미지까지 모두 디코딩시킨다
await page.evaluate(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 600) window.scrollTo(0, y);
  window.scrollTo(0, document.body.scrollHeight);
});
await page.waitForFunction(() => [...document.images].every(i => i.complete), null, { timeout: 20000 });
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(300);

ok('title', (await page.title()).includes('에이전트 운영 노트'));
ok('h1 text', (await page.locator('h1').innerText()).includes('여러 에이전트'));

// 인라인 figure 이미지 전부 디코딩
const inline = await page.$$eval('.shot img', imgs => imgs.map(i => ({ src: i.currentSrc, w: i.naturalWidth })));
ok('inline figures loaded', inline.length >= 15 && inline.every(i => i.w > 0), `${inline.length} images`);

// 갤러리 153장
const cards = await page.locator('.card').count();
ok('gallery renders 153', cards === 153, `cards=${cards}`);
const thumbs = await page.$$eval('.card img', imgs => imgs.map(i => i.naturalWidth));
ok('thumbs decoded', thumbs.every(w => w > 0), `${thumbs.filter(w => w === 0).length} broken`);

// 필터
await page.click('.chip[data-filter="rust"]');
await page.waitForTimeout(150);
const rustCards = await page.locator('.card').count();
ok('filter rust narrows', rustCards > 0 && rustCards < 153, `rust=${rustCards}`);
ok('count text updates', (await page.locator('#count').innerText()).includes(`중 ${rustCards}장`));

// 검색
await page.click('.chip[data-filter="all"]');
await page.fill('#q', 'cargo');
await page.waitForTimeout(250);
const cargoCards = await page.locator('.card').count();
ok('search cargo', cargoCards > 0 && cargoCards < 153, `cargo=${cargoCards}`);
await page.fill('#q', 'zzzz-no-hit');
await page.waitForTimeout(250);
ok('empty state', await page.locator('#empty').isVisible());
await page.fill('#q', '');
await page.waitForTimeout(250);

// 라이트박스
await page.locator('.card button').first().click();
await page.waitForSelector('#lightbox:not([hidden])');
const lbW = await page.$eval('#lb-img', i => i.naturalWidth);
ok('lightbox opens with image', lbW > 0, `w=${lbW}`);
ok('lightbox caption', (await page.locator('#lb-cap').innerText()).length > 3);
await page.keyboard.press('ArrowRight');
ok('lightbox next', (await page.locator('#lb-idx').innerText()).includes('2/153'));
await page.keyboard.press('Escape');
ok('lightbox closes', await page.locator('#lightbox').isHidden());

// 가로 넘침 없음
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
ok('no horizontal overflow (desktop)', overflow <= 1, `overflow=${overflow}`);
await page.screenshot({ path: 'tests/shot-desktop.png', fullPage: false });

// 모바일
const m = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
m.on('pageerror', e => errors.push('mobile pageerror: ' + e.message));
await m.goto(BASE, { waitUntil: 'networkidle' });
const mOverflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
ok('no horizontal overflow (390px)', mOverflow <= 1, `overflow=${mOverflow}`);
const cols = await m.evaluate(() => getComputedStyle(document.getElementById('gallery-grid')).gridTemplateColumns.split(' ').length);
ok('mobile gallery 2 columns', cols === 2, `cols=${cols}`);
await m.locator('.card button').first().click();
await m.waitForSelector('#lightbox:not([hidden])');
ok('mobile lightbox', await m.$eval('#lb-img', i => i.naturalWidth > 0));
await m.click('.lb-close');
await m.screenshot({ path: 'tests/shot-mobile.png', fullPage: false });

// 접근성 기본: 이미지 alt, 링크 이름
const noAlt = await page.$$eval('.shot img, .card img', imgs => imgs.filter(i => i.getAttribute('alt') === null).length);
ok('images have alt attributes', noAlt === 0, `missing=${noAlt}`);

ok('no console/network errors', errors.length === 0, errors.slice(0, 3).join(' | '));

await browser.close();
const failed = results.filter(r => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log('FAILED:', failed.map(f => f.name).join(', '));
  process.exit(1);
}
