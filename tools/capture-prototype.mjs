/**
 * Автоматические скриншоты и E2E-проверка прототипа КВЦ «Губернский».
 *
 * - Проверяет, запущен ли http://localhost:3000; если нет — поднимает временный
 *   сервер (`npm --prefix web run start`, если есть production-сборка, иначе `dev`)
 *   и корректно завершает его в конце.
 * - Снимает 10 скриншотов в research/screenshots/proto/ (1440×900 и 390×844).
 * - Проверяет API (`/api/events`, `/api/showings/[id]/ticket`) по основному ходу
 *   и отклонениям А1–А3.
 * - Сохраняет полный отчёт в research/proto-verification.json.
 *
 * Запуск: node tools/capture-prototype.mjs
 */
import { chromium } from 'playwright-core';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const WEB_DIR = path.join(ROOT_DIR, 'web');
const RESEARCH_DIR = path.join(ROOT_DIR, 'research');
const SCREENSHOT_DIR = path.join(RESEARCH_DIR, 'screenshots', 'proto');
const REPORT_PATH = path.join(RESEARCH_DIR, 'proto-verification.json');
const BASE_URL = 'http://localhost:3000';

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (...args) => console.log('[capture-prototype]', ...args);

function findBrowserExecutable() {
  const candidates = [];
  if (process.env.BROWSER_PATH) candidates.push(process.env.BROWSER_PATH);
  if (process.platform === 'win32') {
    const pf = process.env['ProgramFiles'] || 'C:\\Program Files';
    const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const local = process.env['LOCALAPPDATA'] || '';
    candidates.push(
      path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      local ? path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe') : '',
      path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge',
    );
  }
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

async function isServerUp() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const response = await fetch(`${BASE_URL}/api/events`, { signal: controller.signal });
    clearTimeout(timer);
    return response.ok;
  } catch {
    return false;
  }
}

function startWebServer() {
  const hasBuild = fs.existsSync(path.join(WEB_DIR, '.next', 'BUILD_ID'));
  const script = hasBuild ? 'start' : 'dev';
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const args = ['--prefix', 'web', 'run', script];
  log(
    `Сервер не запущен — стартую временный: npm ${args.join(' ')} (${
      hasBuild ? 'production-сборка найдена' : 'production-сборка не найдена, используется dev'
    })`,
  );
  const child = spawn(npmCmd, args, {
    cwd: ROOT_DIR,
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
  });
  child.stdout.on('data', (chunk) => process.stdout.write(`[web:${script}] ${chunk}`));
  child.stderr.on('data', (chunk) => process.stderr.write(`[web:${script}] ${chunk}`));
  child.on('exit', (code, signal) => {
    if (code !== null && code !== 0) {
      log(`Временный сервер завершился с кодом ${code}${signal ? ` (${signal})` : ''}`);
    }
  });
  return { child, script };
}

async function waitForServer(timeoutMs = 120000, child = null) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (child && child.exitCode !== null) {
      throw new Error(`Временный сервер завершился до готовности (код ${child.exitCode})`);
    }
    if (await isServerUp()) return true;
    await delay(700);
  }
  throw new Error(`Сервер ${BASE_URL} не ответил за ${Math.round(timeoutMs / 1000)} с`);
}

async function stopServer(child) {
  if (!child || child.exitCode !== null) return;
  log('Останавливаю временный сервер…');
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
  const started = Date.now();
  while (child.exitCode === null && Date.now() - started < 8000) {
    await delay(200);
  }
  if (child.exitCode === null && process.platform !== 'win32') {
    child.kill('SIGKILL');
  }
}

function readPngSize(filePath) {
  const buffer = fs.readFileSync(filePath);
  if (buffer.length < 24 || buffer.toString('ascii', 1, 4) !== 'PNG') {
    throw new Error(`Файл ${filePath} не является PNG`);
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, i) => deepEqual(item, b[i]));
  }
  if (typeof a === 'object') {
    const keysA = Object.keys(a).sort();
    const keysB = Object.keys(b).sort();
    if (!deepEqual(keysA, keysB)) return false;
    return keysA.every((key) => deepEqual(a[key], b[key]));
  }
  return false;
}

// ---------------------------------------------------------------------------
// Отчёт и проверки
// ---------------------------------------------------------------------------

const report = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  server: { reusedExisting: true, mode: 'existing', command: null },
  browser: null,
  screenshots: [],
  api: {},
  e2e: {
    errorTracking: {
      pageErrors: [],
      consoleErrors: [],
      dialogs: [],
    },
    mobileHorizontalScroll: [],
    mobileScreenshot: null,
  },
  checks: [],
  result: 'failed',
};

function check(name, condition, details) {
  const passed = Boolean(condition);
  report.checks.push({ name, passed, details });
  log(`${passed ? 'OK  ' : 'FAIL'} ${name}${details ? ` — ${details}` : ''}`);
  return passed;
}

async function apiGet(pathname) {
  const url = `${BASE_URL}${pathname}`;
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  const raw = await response.text();
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    body = raw;
  }
  return {
    request: `GET ${pathname}`,
    url,
    status: response.status,
    body,
  };
}

async function runApiChecks() {
  const refs = {};

  // 1. Основной ответ афиши
  const main = await apiGet('/api/events');
  refs.main = main.body;
  report.api.events = {
    request: main.request,
    status: main.status,
    total: main.body.total,
    counters: main.body.counters,
    summary: main.body.summary,
    itemsCount: main.body.items.length,
  };
  check('GET /api/events — статус 200', main.status === 200, `status=${main.status}`);
  check(
    'GET /api/events — total совпадает с числом items',
    main.body.total === main.body.items.length && main.body.total > 0,
    `total=${main.body.total}`,
  );
  check(
    'GET /api/events — counters содержит today/tomorrow/weekend/total',
    ['today', 'tomorrow', 'weekend', 'total'].every((k) => Number.isFinite(main.body.counters?.[k])),
    JSON.stringify(main.body.counters),
  );
  check(
    'GET /api/events — summary.text сформирован',
    typeof main.body.summary?.text === 'string' && main.body.summary.text.startsWith('Найдено '),
    main.body.summary?.text,
  );

  // 2. Основной ход фильтрации по Пушкинской карте
  const pushkin = await apiGet('/api/events?pushkinCard=true');
  refs.pushkin = pushkin.body;
  report.api.eventsPushkin = {
    request: pushkin.request,
    status: pushkin.status,
    total: pushkin.body.total,
    counters: pushkin.body.counters,
    summary: pushkin.body.summary,
    items: pushkin.body.items.map((item) => ({
      slug: item.slug,
      title: item.title,
      pushkinCard: item.pushkinCard,
    })),
  };
  check(
    'GET /api/events?pushkinCard=true — статус 200 и все мероприятия по Пушкинской карте',
    pushkin.status === 200 &&
      pushkin.body.items.length > 0 &&
      pushkin.body.items.every((item) => item.pushkinCard === true) &&
      pushkin.body.summary.pushkinCard === pushkin.body.total,
    `total=${pushkin.body.total}, summary="${pushkin.body.summary?.text}"`,
  );

  // 3. Отклонение А1: dateFrom > dateTo
  const dateOrder = await apiGet('/api/events?dateFrom=2027-02-10&dateTo=2027-02-01');
  const expectedDateOrder = {
    error: 'Дата начала периода не может быть позже даты окончания',
    field: 'dateFrom',
  };
  report.api.eventsDateOrderError = {
    request: dateOrder.request,
    status: dateOrder.status,
    body: dateOrder.body,
    expectedBody: expectedDateOrder,
  };
  check(
    'Отклонение А1: dateFrom > dateTo — HTTP 400 и точный JSON',
    dateOrder.status === 400 && deepEqual(dateOrder.body, expectedDateOrder),
    `status=${dateOrder.status}, body=${JSON.stringify(dateOrder.body)}`,
  );

  // 4. Отклонение: отрицательная максимальная цена
  const negativePrice = await apiGet('/api/events?maxPrice=-500');
  const expectedNegativePrice = {
    error: 'Максимальная цена должна быть положительным числом',
    field: 'maxPrice',
  };
  report.api.eventsNegativePriceError = {
    request: negativePrice.request,
    status: negativePrice.status,
    body: negativePrice.body,
    expectedBody: expectedNegativePrice,
  };
  check(
    'GET /api/events?maxPrice=-500 — HTTP 400 и точный JSON',
    negativePrice.status === 400 && deepEqual(negativePrice.body, expectedNegativePrice),
    `status=${negativePrice.status}, body=${JSON.stringify(negativePrice.body)}`,
  );

  // 5. Отклонение А2: пустой поиск с fallbackItems
  const emptySearch = await apiGet('/api/events?q=несуществующийконцерт');
  report.api.eventsEmptySearch = {
    request: emptySearch.request,
    status: emptySearch.status,
    total: emptySearch.body.total,
    summary: emptySearch.body.summary,
    fallbackItemsCount: emptySearch.body.fallbackItems.length,
    fallbackTitles: emptySearch.body.fallbackItems.map((item) => item.title),
  };
  check(
    'Отклонение А2: q=несуществующийконцерт — total 0 и 3 fallbackItems',
    emptySearch.status === 200 &&
      emptySearch.body.total === 0 &&
      emptySearch.body.items.length === 0 &&
      emptySearch.body.fallbackItems.length === 3,
    `total=${emptySearch.body.total}, fallbackItems=${emptySearch.body.fallbackItems.length}`,
  );

  // 6. Отклонение А3: раскупленный сеанс
  const soldout = await apiGet('/api/showings/showing-soldout-demo/ticket');
  const expectedSoldout = {
    ok: false,
    code: 'SOLD_OUT',
    status: 409,
    message: 'Билеты на этот сеанс раскуплены. Выберите другую дату.',
  };
  report.api.ticketSoldout = {
    request: soldout.request,
    status: soldout.status,
    body: soldout.body,
    expectedBody: expectedSoldout,
  };
  check(
    'Отклонение А3: showing-soldout-demo — HTTP 409 и точный JSON',
    soldout.status === 409 && deepEqual(soldout.body, expectedSoldout),
    `status=${soldout.status}, body=${JSON.stringify(soldout.body)}`,
  );

  // 7. Отклонение А3: завершённый сеанс
  const archived = await apiGet('/api/showings/showing-archived-demo/ticket');
  const expectedArchived = {
    ok: false,
    code: 'ARCHIVED',
    status: 409,
    message: 'Сеанс уже прошёл, продажа билетов закрыта.',
  };
  report.api.ticketArchived = {
    request: archived.request,
    status: archived.status,
    body: archived.body,
    expectedBody: expectedArchived,
  };
  check(
    'Отклонение А3: showing-archived-demo — HTTP 409 и точный JSON',
    archived.status === 409 && deepEqual(archived.body, expectedArchived),
    `status=${archived.status}, body=${JSON.stringify(archived.body)}`,
  );

  // 8. Основной ход: активный сеанс
  const zaklyatie = main.body.items.find(
    (item) => item.slug === 'zaklyatie-bolotnogo-tsarstva',
  );
  const activeItem =
    zaklyatie && zaklyatie.nextShowing?.status === 'on_sale'
      ? zaklyatie
      : main.body.items.find((item) => item.nextShowing?.status === 'on_sale');
  if (!activeItem) throw new Error('В ответе /api/events не найден активный сеанс');
  const activeId = activeItem.nextShowing.id;
  refs.activeShowingId = activeId;
  refs.activeEventSlug = activeItem.slug;

  const active = await apiGet(`/api/showings/${encodeURIComponent(activeId)}/ticket`);
  let parsedTicketUrl = null;
  try {
    parsedTicketUrl = new URL(active.body.ticketUrl);
  } catch {
    parsedTicketUrl = null;
  }
  const activeTicketPassed =
    active.status === 200 &&
    active.body.ok === true &&
    active.body.operator === 'Кострома-Концерт' &&
    parsedTicketUrl !== null &&
    parsedTicketUrl.protocol === 'https:' &&
    ['kostromakoncert.ru', 'www.kostromakoncert.ru'].includes(parsedTicketUrl.hostname) &&
    active.body.showing?.id === activeId &&
    typeof active.body.showing?.eventTitle === 'string';
  report.api.ticketActive = {
    request: active.request,
    status: active.status,
    body: active.body,
    passed: activeTicketPassed,
  };
  check(
    `Основной ход: активный сеанс ${activeId} — HTTP 200 и точный JSON с https://kostromakoncert.ru`,
    activeTicketPassed,
    `status=${active.status}, operator="${active.body.operator}", ticketUrl=${active.body.ticketUrl}`,
  );

  return refs;
}

// ---------------------------------------------------------------------------
// Браузерные сценарии
// ---------------------------------------------------------------------------

function createInstrumentation() {
  const tracking = report.e2e.errorTracking;
  function instrument(page, label) {
    page.on('pageerror', (error) => {
      tracking.pageErrors.push({
        scenario: label,
        url: page.url(),
        message: error?.message || String(error),
      });
    });
    page.on('console', (message) => {
      if (message.type() === 'error') {
        tracking.consoleErrors.push({
          scenario: label,
          url: page.url(),
          text: message.text(),
          location: message.location(),
        });
      }
    });
    page.on('dialog', async (dialog) => {
      tracking.dialogs.push({
        scenario: label,
        url: page.url(),
        type: dialog.type(),
        message: dialog.message(),
      });
      await dialog.dismiss().catch(() => {});
    });
  }
  return { instrument };
}

async function settlePage(page) {
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto';
    // Служебный индикатор Next.js в dev-режиме не должен попадать на скриншоты прототипа.
    if (!document.getElementById('capture-hide-dev-overlay')) {
      const style = document.createElement('style');
      style.id = 'capture-hide-dev-overlay';
      style.textContent = 'nextjs-portal { display: none !important; }';
      document.head.appendChild(style);
    }
    await document.fonts.ready;
    const pending = Array.from(document.images).filter((img) => !img.complete);
    await Promise.all(
      pending.map(
        (img) =>
          new Promise((resolve) => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', resolve, { once: true });
          }),
      ),
    );
  });
  await delay(120);
}

async function scrollToY(page, y) {
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
  await delay(120);
}

async function scrollElementNearTop(page, locator, offset = 110) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Элемент для прокрутки не виден');
  const scrollY = await page.evaluate(() => window.scrollY);
  await scrollToY(page, Math.max(0, Math.round(box.y + scrollY - offset)));
}

async function rectInViewport(locator) {
  const box = await locator.boundingBox();
  if (!box) return null;
  return {
    top: Math.round(box.y),
    bottom: Math.round(box.y + box.height),
    left: Math.round(box.x),
    right: Math.round(box.x + box.width),
    fullyVisible:
      box.y >= 72 && box.y + box.height <= DESKTOP.height + 1 && box.x >= 0 && box.x + box.width <= DESKTOP.width + 1,
  };
}

async function takeScreenshot(page, fileName, checks = {}) {
  await settlePage(page);
  const filePath = path.join(SCREENSHOT_DIR, fileName);
  await page.screenshot({ path: filePath, fullPage: false, type: 'png' });
  const bytes = fs.statSync(filePath).size;
  const { width, height } = readPngSize(filePath);
  const entry = {
    file: `research/screenshots/proto/${fileName}`,
    width,
    height,
    bytes,
    ...(Object.keys(checks).length > 0 ? { checks } : {}),
  };
  report.screenshots.push(entry);
  log(`Скриншот ${entry.file} — ${width}×${height}, ${bytes} байт`);
  return entry;
}

async function waitForHydration(page, selector) {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      return Object.keys(el).some((key) => key.startsWith('__reactProps') || key.startsWith('__reactFiber'));
    },
    selector,
    { timeout: 15000 },
  );
}

async function openHome(page, expectedSummary) {
  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { level: 1, name: 'Афиша КВЦ «Губернский»' }).waitFor();
  await waitForHydration(page, '#afisha-search');
  await settlePage(page);
  if (expectedSummary) {
    await page.getByText(expectedSummary, { exact: true }).waitFor({ timeout: 15000 });
  }
}

async function runDesktopScenarios(browser, refs) {
  const { instrument } = createInstrumentation();
  const context = await browser.newContext({
    viewport: DESKTOP,
    deviceScaleFactor: 1,
    colorScheme: 'light',
    locale: 'ru-RU',
  });
  const page = await context.newPage();
  instrument(page, 'desktop');

  const initialSummary = refs.main.summary.text;
  const pushkinSummary = refs.pushkin.summary.text;
  const pushkinTotal = refs.pushkin.total;

  // 1. Главная страница: первый экран (split-hero + панель подбора)
  await openHome(page, initialSummary);
  await page.getByRole('heading', { name: 'Заклятие болотного царства' }).first().waitFor();
  const homeHero = {
    h1Count: await page.locator('h1').count(),
    summaryText: initialSummary,
  };
  check('Главная: ровно один h1', homeHero.h1Count === 1, `h1=${homeHero.h1Count}`);
  await takeScreenshot(page, 'proto-home-desktop.png');

  // 2. Сгруппированная афиша: сводка и карточка «Заклятие болотного царства» с «6 сеансов»
  const summaryLocator = page.locator('#afisha p').filter({ hasText: /^Найдено / }).first();
  const zakCard = page
    .locator('#afisha article')
    .filter({ has: page.getByRole('heading', { name: 'Заклятие болотного царства' }) })
    .first();
  await zakCard.waitFor();
  const badge = zakCard.locator('[data-badge]').filter({ hasText: '6 сеансов' }).first();
  await badge.waitFor();
  await scrollElementNearTop(page, summaryLocator, 110);
  const summaryRectGrouped = await rectInViewport(summaryLocator);
  const badgeRectGrouped = await rectInViewport(badge);
  const titleRectGrouped = await rectInViewport(
    zakCard.getByRole('heading', { name: 'Заклятие болотного царства' }),
  );
  check(
    'Афиша: видны сводка и бейдж «6 сеансов» у «Заклятия болотного царства»',
    Boolean(summaryRectGrouped?.fullyVisible) &&
      Boolean(badgeRectGrouped?.fullyVisible) &&
      Boolean(titleRectGrouped?.fullyVisible),
    `summary=${JSON.stringify(summaryRectGrouped)}, badge=${JSON.stringify(badgeRectGrouped)}, title=${JSON.stringify(titleRectGrouped)}`,
  );
  await takeScreenshot(page, 'proto-afisha-grouped.png', {
    summary: summaryRectGrouped,
    badge: badgeRectGrouped,
    title: titleRectGrouped,
  });

  // 3. Основной ход UC1: фильтр «Пушкинская карта»
  const pushkinResponsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      response.url().includes('/api/events?') &&
      response.url().includes('pushkinCard=true') &&
      response.status() === 200,
  );
  await page.getByLabel('Пушкинская карта').check();
  const pushkinResponse = await pushkinResponsePromise;
  await page.getByText(pushkinSummary, { exact: true }).waitFor({ timeout: 15000 });
  await page
    .locator('#afisha article')
    .first()
    .waitFor();
  await delay(200);
  const pushkinCards = await page.locator('#afisha article').count();
  const pushkinCheckboxChecked = await page.getByLabel('Пушкинская карта').isChecked();
  check(
    'UC1: фильтр «Пушкинская карта» обновил сводку и карточки',
    pushkinResponse.status() === 200 &&
      pushkinCheckboxChecked &&
      pushkinCards === pushkinTotal &&
      pushkinSummary.includes('по Пушкинской карте'),
    `status=${pushkinResponse.status()}, cards=${pushkinCards}, summary="${pushkinSummary}"`,
  );
  await scrollElementNearTop(page, summaryLocator, 110);
  const summaryRectPushkin = await rectInViewport(summaryLocator);
  const firstCardRectPushkin = await rectInViewport(page.locator('#afisha article').first());
  await takeScreenshot(page, 'proto-filter-pushkin.png', {
    summary: summaryRectPushkin,
    firstCard: firstCardRectPushkin,
    cardsCount: pushkinCards,
  });

  // 4. Страница события со всеми 6 сеансами
  const detailSlug = 'zaklyatie-bolotnogo-tsarstva';
  await page.goto(`${BASE_URL}/events/${detailSlug}`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { level: 1, name: 'Заклятие болотного царства' }).waitFor();
  const showingsLocator = page.locator('section[aria-labelledby="showings-heading"] li');
  await showingsLocator.first().waitFor();
  await waitForHydration(page, 'section[aria-labelledby="showings-heading"] button');
  await settlePage(page);
  const showingsCount = await showingsLocator.count();
  check(
    'Карточка события /events/zaklyatie-bolotnogo-tsarstva — 6 сеансов',
    showingsCount === 6,
    `showings=${showingsCount}`,
  );
  const detailMetrics = await page.evaluate(() => {
    const h1 = document.querySelector('h1').getBoundingClientRect();
    const items = Array.from(
      document.querySelectorAll('section[aria-labelledby="showings-heading"] li'),
    ).map((li) => li.getBoundingClientRect());
    return {
      h1Top: h1.top + window.scrollY,
      lastBottom: items[items.length - 1].bottom + window.scrollY,
    };
  });
  const detailScroll = Math.max(0, Math.round(detailMetrics.lastBottom + 16 - DESKTOP.height));
  await scrollToY(page, detailScroll);
  const detailH1Rect = await rectInViewport(
    page.getByRole('heading', { level: 1, name: 'Заклятие болотного царства' }),
  );
  const lastShowingRect = await rectInViewport(showingsLocator.last());
  const allShowingsVisible =
    (await page.evaluate(() => {
      const items = Array.from(
        document.querySelectorAll('section[aria-labelledby="showings-heading"] li'),
      );
      return items.every((li) => {
        const rect = li.getBoundingClientRect();
        return rect.top >= 72 && rect.bottom <= window.innerHeight;
      });
    })) === true;
  check(
    'Карточка события: все 6 сеансов видны на скриншоте 1440×900',
    allShowingsVisible,
    `scrollY=${detailScroll}, h1=${JSON.stringify(detailH1Rect)}, last=${JSON.stringify(lastShowingRect)}`,
  );
  await takeScreenshot(page, 'proto-event-detail.png', {
    showingsCount,
    allShowingsVisible,
    h1: detailH1Rect,
    lastShowing: lastShowingRect,
  });

  // 5. Модальное окно перехода к билетному оператору
  const ticketResponsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      /\/api\/showings\/[^/]+\/ticket$/.test(new URL(response.url()).pathname) &&
      response.status() === 200,
  );
  await page
    .locator('section[aria-labelledby="showings-heading"] button')
    .filter({ hasText: 'Купить билет' })
    .first()
    .click();
  const ticketResponse = await ticketResponsePromise;
  const ticketPayload = await ticketResponse.json();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  await dialog.getByRole('heading', { name: 'Переход к билетному оператору' }).waitFor();
  const goLink = dialog.getByRole('link', { name: /Перейти на «Кострома-Концерт»/ });
  await goLink.waitFor();
  const goHref = await goLink.getAttribute('href');
  const modalText = await dialog.innerText();
  const modalValid =
    modalText.includes('Кострома-Концерт') &&
    !modalText.includes('Покупка недоступна') &&
    typeof goHref === 'string' &&
    goHref.startsWith('https://kostromakoncert.ru/') &&
    ticketPayload.ok === true;
  check(
    'Модальное окно TicketModal: переход на «Кострома-Концерт» через HTTPS',
    modalValid,
    `href=${goHref}, ticketShowingId=${ticketPayload.showing?.id}`,
  );
  await takeScreenshot(page, 'proto-ticket-modal.png', {
    modalTitle: await dialog
      .getByRole('heading', { name: 'Переход к билетному оператору' })
      .innerText(),
    linkHref: goHref,
    ticketShowingId: ticketPayload.showing?.id ?? null,
  });
  await dialog.getByRole('button', { name: 'Отмена' }).click();
  await dialog.waitFor({ state: 'detached' });

  // 6. Отклонение А1: dateFrom > dateTo — серверное сообщение без сброса полей
  await openHome(page, initialSummary);
  const invalidDatesResponsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      response.url().includes('/api/events?') &&
      response.url().includes('dateFrom=2027-02-10') &&
      response.url().includes('dateTo=2027-02-01'),
  );
  const dateFromInput = page.locator('#filter-date-from');
  const dateToInput = page.locator('#filter-date-to');
  await dateFromInput.fill('2027-02-10');
  await dateToInput.fill('2027-02-01');
  const invalidDatesResponse = await invalidDatesResponsePromise;
  const alert = page.locator('#afisha [role="alert"]');
  await alert.waitFor({ timeout: 15000 });
  const alertText = (await alert.innerText()).trim();
  const dateOrderMessage = 'Дата начала периода не может быть позже даты окончания';
  const dateFromPreserved = await dateFromInput.inputValue();
  const dateToPreserved = await dateToInput.inputValue();
  const filterPanel = page.locator('#afisha [data-surface]').first();
  await scrollElementNearTop(page, filterPanel, 88);
  const alertRect = await rectInViewport(alert);
  const panelRectDateError = await rectInViewport(filterPanel);
  const dateErrorValid =
    invalidDatesResponse.status() === 400 &&
    alertText === dateOrderMessage &&
    dateFromPreserved === '2027-02-10' &&
    dateToPreserved === '2027-02-01' &&
    Boolean(alertRect?.fullyVisible);
  check(
    'Отклонение А1 в UI: показано сообщение «Дата начала периода не может быть позже даты окончания», поля сохранены',
    dateErrorValid,
    `status=${invalidDatesResponse.status()}, alert="${alertText}", dateFrom=${dateFromPreserved}, dateTo=${dateToPreserved}`,
  );
  await takeScreenshot(page, 'proto-alt-date-error.png', {
    alertText,
    dateFrom: dateFromPreserved,
    dateTo: dateToPreserved,
    alert: alertRect,
    panel: panelRectDateError,
  });

  // 7. Отклонение А2: пустой поиск и блок «Ближайшие мероприятия»
  await openHome(page, initialSummary);
  const emptyResponsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      response.url().includes('/api/events?') &&
      decodeURIComponent(response.url()).includes('q=несуществующийконцерт'),
  );
  await page.locator('#afisha-search').fill('несуществующийконцерт');
  const emptyResponse = await emptyResponsePromise;
  const emptyHeading = page.getByRole('heading', {
    name: 'По выбранным параметрам мероприятий не найдено',
  });
  const fallbackHeading = page.getByRole('heading', { name: 'Ближайшие мероприятия' });
  await emptyHeading.waitFor({ timeout: 15000 });
  await fallbackHeading.waitFor();
  const fallbackCards = await page.locator('#afisha article').count();
  await scrollElementNearTop(page, filterPanel, 88);
  const emptyRect = await rectInViewport(emptyHeading);
  const fallbackRect = await rectInViewport(fallbackHeading);
  const emptyValid =
    emptyResponse.status() === 200 &&
    fallbackCards === 3 &&
    Boolean(emptyRect?.fullyVisible) &&
    Boolean(fallbackRect?.fullyVisible);
  check(
    'Отклонение А2 в UI: пустое состояние и 3 ближайших мероприятия из fallbackItems',
    emptyValid,
    `status=${emptyResponse.status()}, fallbackCards=${fallbackCards}, empty=${JSON.stringify(emptyRect)}, fallbackHeading=${JSON.stringify(fallbackRect)}`,
  );
  await takeScreenshot(page, 'proto-alt-empty.png', {
    query: 'несуществующийконцерт',
    emptyHeading: emptyRect,
    fallbackHeading: fallbackRect,
    fallbackCards,
  });

  // 8. Отклонение А3: сеанс со статусом «Билеты раскуплены» и заблокированной кнопкой
  await page.goto(`${BASE_URL}/events/sinij-traktor-spasyot-novyj-god`, {
    waitUntil: 'domcontentloaded',
  });
  await page.getByRole('heading', { level: 1, name: 'Синий трактор спасёт Новый год' }).waitFor();
  const soldoutBadge = page.getByText('Билеты раскуплены', { exact: true });
  await soldoutBadge.waitFor();
  const disabledButton = page
    .locator('section[aria-labelledby="showings-heading"] button')
    .filter({ hasText: 'Мест нет' })
    .first();
  await disabledButton.waitFor();
  await settlePage(page);
  const disabledButtonIsDisabled = await disabledButton.isDisabled();
  const soldoutBadgeRect = await rectInViewport(soldoutBadge);
  const disabledButtonRect = await rectInViewport(disabledButton);
  const soldoutValid =
    disabledButtonIsDisabled &&
    Boolean(soldoutBadgeRect?.fullyVisible) &&
    Boolean(disabledButtonRect?.fullyVisible);
  check(
    'Отклонение А3 в UI: статус «Билеты раскуплены» и заблокированная кнопка «Мест нет»',
    soldoutValid,
    `disabled=${disabledButtonIsDisabled}, badge=${JSON.stringify(soldoutBadgeRect)}, button=${JSON.stringify(disabledButtonRect)}`,
  );
  await takeScreenshot(page, 'proto-alt-soldout.png', {
    statusLabel: 'Билеты раскуплены',
    buttonLabel: 'Мест нет',
    buttonDisabled: disabledButtonIsDisabled,
    badge: soldoutBadgeRect,
    button: disabledButtonRect,
  });

  await context.close();
}

async function runA11yScenario(browser, refs) {
  const { instrument } = createInstrumentation();
  const context = await browser.newContext({
    viewport: DESKTOP,
    deviceScaleFactor: 1,
    colorScheme: 'light',
    locale: 'ru-RU',
  });
  const page = await context.newPage();
  instrument(page, 'a11y');
  await openHome(page, refs.main.summary.text);
  const fontSizeBefore = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  await page.getByTitle('Переключить версию для слабовидящих').click();
  await page.locator('html[data-a11y="high-contrast"]').waitFor();
  await page.getByTitle('Переключить версию для слабовидящих').waitFor();
  await settlePage(page);
  const a11yState = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute('data-a11y'),
    stored: localStorage.getItem('kvc-a11y-mode'),
    fontSize: getComputedStyle(document.documentElement).fontSize,
    scrollY: window.scrollY,
  }));
  const a11yValid =
    a11yState.attr === 'high-contrast' &&
    a11yState.stored === 'high-contrast' &&
    parseFloat(a11yState.fontSize) > parseFloat(fontSizeBefore);
  check(
    'Режим для слабовидящих: data-a11y="high-contrast", localStorage и увеличенный шрифт',
    a11yValid,
    `fontSize ${fontSizeBefore} → ${a11yState.fontSize}, localStorage=${a11yState.stored}`,
  );
  await takeScreenshot(page, 'proto-a11y.png', {
    dataA11y: a11yState.attr,
    localStorage: a11yState.stored,
    fontSizeBefore,
    fontSizeAfter: a11yState.fontSize,
  });
  await context.close();
}

async function measureHorizontalScroll(page) {
  return page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    documentScrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    hasHorizontalScroll: document.documentElement.scrollWidth > window.innerWidth,
  }));
}

async function runMobileScenario(browser, refs) {
  const { instrument } = createInstrumentation();
  const context = await browser.newContext({
    viewport: MOBILE,
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    colorScheme: 'light',
    locale: 'ru-RU',
  });
  const page = await context.newPage();
  instrument(page, 'mobile');

  await openHome(page, refs.main.summary.text);
  await settlePage(page);
  const homeScroll = await measureHorizontalScroll(page);
  report.e2e.mobileHorizontalScroll.push({ route: '/', ...homeScroll });
  check(
    'Мобильная версия 390×844: главная без горизонтального скролла',
    homeScroll.documentScrollWidth <= MOBILE.width && !homeScroll.hasHorizontalScroll,
    `scrollWidth=${homeScroll.documentScrollWidth}, innerWidth=${homeScroll.viewportWidth}`,
  );
  const mobileH1Visible = await page.getByRole('heading', { level: 1 }).first().isVisible();
  check('Мобильная версия: h1 главной страницы виден', mobileH1Visible);
  await takeScreenshot(page, 'proto-mobile.png');
  report.e2e.mobileScreenshot = report.screenshots.find((s) => s.file.endsWith('proto-mobile.png'));

  const mobileRoutes = [
    '/events/zaklyatie-bolotnogo-tsarstva',
    '/events/sinij-traktor-spasyot-novyj-god',
    '/hall',
    '/visitors',
    '/contacts',
  ];
  for (const route of mobileRoutes) {
    await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded' });
    await page.locator('h1').first().waitFor();
    await settlePage(page);
    const metrics = await measureHorizontalScroll(page);
    report.e2e.mobileHorizontalScroll.push({ route, ...metrics });
    check(
      `Мобильная версия 390×844: ${route} без горизонтального скролла`,
      metrics.documentScrollWidth <= MOBILE.width && !metrics.hasHorizontalScroll,
      `scrollWidth=${metrics.documentScrollWidth}, innerWidth=${metrics.viewportWidth}`,
    );
  }

  await context.close();
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  let serverProcess = null;
  let serverChild = null;
  let browser = null;
  let refs = null;

  try {
    const alreadyUp = await isServerUp();
    report.server.reusedExisting = alreadyUp;
    if (alreadyUp) {
      report.server.mode = 'existing';
      report.server.command = null;
      log(`Сервер ${BASE_URL} уже запущен — использую его`);
    } else {
      const started = startWebServer();
      serverProcess = started;
      serverChild = started.child;
      report.server.mode = started.script;
      report.server.command = `npm --prefix web run ${started.script}`;
      check('Временный сервер Next.js поднят на http://localhost:3000', true, report.server.command);
    }
    await waitForServer(alreadyUp ? 15000 : 120000, serverChild);

    refs = await runApiChecks();

    const executablePath = findBrowserExecutable();
    if (!executablePath) {
      throw new Error('Не найден Google Chrome / Edge / Chromium. Укажите путь через BROWSER_PATH.');
    }
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--hide-scrollbars', '--force-color-profile=srgb'],
    });
    report.browser = {
      executablePath,
      version: await Promise.resolve(browser.version()).catch(() => null),
    };
    log('Браузер:', executablePath, report.browser.version || '');

    await runDesktopScenarios(browser, refs);
    await runA11yScenario(browser, refs);
    await runMobileScenario(browser, refs);

    // Проверки размеров и состава скриншотов
    const expectedShots = [
      ['proto-home-desktop.png', DESKTOP.width, DESKTOP.height],
      ['proto-afisha-grouped.png', DESKTOP.width, DESKTOP.height],
      ['proto-filter-pushkin.png', DESKTOP.width, DESKTOP.height],
      ['proto-event-detail.png', DESKTOP.width, DESKTOP.height],
      ['proto-ticket-modal.png', DESKTOP.width, DESKTOP.height],
      ['proto-alt-date-error.png', DESKTOP.width, DESKTOP.height],
      ['proto-alt-empty.png', DESKTOP.width, DESKTOP.height],
      ['proto-alt-soldout.png', DESKTOP.width, DESKTOP.height],
      ['proto-a11y.png', DESKTOP.width, DESKTOP.height],
      ['proto-mobile.png', MOBILE.width, MOBILE.height],
    ];
    const shotsOk = expectedShots.every(([name, w, h]) => {
      const shot = report.screenshots.find((s) => s.file.endsWith(`/${name}`));
      return shot && shot.width === w && shot.height === h && shot.bytes > 0;
    });
    check(
      'Все 10 скриншотов созданы с ожидаемыми размерами и ненулевым размером файла',
      shotsOk && report.screenshots.length === 10,
      `screenshots=${report.screenshots.length}`,
    );
  } catch (error) {
    report.fatalError = error?.stack || String(error);
    check('Скрипт выполнен без фатальных ошибок', false, String(error?.message || error));
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (serverProcess) {
      await stopServer(serverChild);
    }

    const tracking = report.e2e.errorTracking;
    // Браузер сам пишет в console.error «Failed to load resource: 400» для
    // намеренно невалидного запроса при проверке отклонения А1. Это ожидаемое
    // сетевое сообщение самого Chrome, а не ошибка приложения, поэтому учитываем
    // его отдельно, чтобы проверка «0 ошибок console.error» отражала реальные ошибки.
    const rawConsoleErrors = tracking.consoleErrors;
    const expectedValidation400 = rawConsoleErrors.filter((entry) => {
      const locationUrl = entry.location?.url || '';
      return (
        entry.text.includes('Failed to load resource') &&
        entry.text.includes('400') &&
        locationUrl.includes('/api/events') &&
        locationUrl.includes('dateFrom=2027-02-10') &&
        locationUrl.includes('dateTo=2027-02-01')
      );
    });
    tracking.expectedNetworkConsoleMessages = expectedValidation400;
    tracking.consoleErrors = rawConsoleErrors.filter((entry) => !expectedValidation400.includes(entry));

    check(
      '0 ошибок pageerror на всех проходах',
      tracking.pageErrors.length === 0,
      `pageErrors=${tracking.pageErrors.length}`,
    );
    check(
      '0 ошибок console.error на всех проходах',
      tracking.consoleErrors.length === 0,
      `consoleErrors=${tracking.consoleErrors.length}, expectedNetwork400=${tracking.expectedNetworkConsoleMessages.length}`,
    );
    check(
      'window.alert / confirm / prompt не вызывались (только модальное окно)',
      tracking.dialogs.length === 0,
      `dialogs=${tracking.dialogs.length}`,
    );
    const mobile = report.e2e.mobileHorizontalScroll;
    check(
      'Проверка отсутствия горизонтального скролла на 390px (все проверенные маршруты)',
      mobile.length > 0 && mobile.every((entry) => !entry.hasHorizontalScroll),
      mobile.map((m) => `${m.route}: ${m.documentScrollWidth}/${m.viewportWidth}`).join(', '),
    );

    const failed = report.checks.filter((c) => !c.passed);
    report.result = failed.length === 0 ? 'passed' : 'failed';
    report.generatedAt = new Date().toISOString();
    fs.writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    log(
      `Отчёт сохранён: ${path.relative(ROOT_DIR, REPORT_PATH)} — проверок: ${report.checks.length}, пройдено: ${report.checks.length - failed.length}, провалено: ${failed.length}`,
    );
    if (failed.length > 0) {
      for (const item of failed) log(`ПРОВАЛ: ${item.name} — ${item.details || ''}`);
    }
  }

  process.exitCode = report.result === 'passed' ? 0 : 1;
}

main().catch((error) => {
  console.error('[capture-prototype] Необработанная ошибка:', error?.stack || error);
  process.exit(1);
});
