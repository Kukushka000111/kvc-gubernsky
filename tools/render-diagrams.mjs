/**
 * Рендеринг диаграмм Mermaid из research/diagrams/*.mmd в PNG высокого разрешения.
 *
 * Использует mermaid (устанавливается в tools/ при необходимости) и
 * playwright-core + системный Chrome/Edge. Параметры рендера:
 * белый фон, отступы 32px, deviceScaleFactor: 2.
 *
 * Запуск: node tools/render-diagrams.mjs
 */
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOOLS_DIR = __dirname;
const ROOT_DIR = path.resolve(TOOLS_DIR, '..');
const DIAGRAMS_DIR = path.join(ROOT_DIR, 'research', 'diagrams');
const MERMAID_PACKAGE_DIR = path.join(TOOLS_DIR, 'node_modules', 'mermaid');
const MERMAID_DIST_DIR = path.join(MERMAID_PACKAGE_DIR, 'dist');

const DIAGRAMS = [
  { name: 'diagram-components', title: 'Диаграмма компонентов' },
  { name: 'diagram-er', title: 'ER-диаграмма данных' },
  { name: 'diagram-sequence', title: 'Диаграмма последовательности' },
];

const PADDING_PX = 32;

function log(...args) {
  console.log('[render-diagrams]', ...args);
}

/** Устанавливает mermaid в tools/, если пакет ещё не установлен. */
function ensureMermaid() {
  const candidates = [
    'dist/mermaid.min.js',
    'dist/mermaid.js',
    'dist/mermaid.esm.min.mjs',
  ];
  for (const rel of candidates) {
    const full = path.join(MERMAID_PACKAGE_DIR, rel);
    if (fs.existsSync(full)) return full;
  }
  log('mermaid не найден в tools/node_modules — устанавливаю...');
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  execFileSync(npm, ['install', 'mermaid@11', '--no-audit', '--no-fund'], {
    cwd: TOOLS_DIR,
    stdio: 'inherit',
  });
  for (const rel of candidates) {
    const full = path.join(MERMAID_PACKAGE_DIR, rel);
    if (fs.existsSync(full)) return full;
  }
  throw new Error(`Не найден файл сборки mermaid в ${MERMAID_DIST_DIR}`);
}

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

const HTML_SHELL = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<style>
  html, body { margin: 0; padding: 0; background: #ffffff; }
  body { font-family: "Segoe UI", "Arial", "Helvetica Neue", sans-serif; }
  #frame {
    display: inline-block;
    padding: ${PADDING_PX}px;
    background: #ffffff;
  }
  #container { display: inline-block; }
  #container svg { display: block; max-width: none !important; height: auto; }
</style>
</head>
<body>
  <div id="frame"><div id="container"></div></div>
</body>
</html>`;

async function renderOne(context, mermaidSource, diagram) {
  const mmdPath = path.join(DIAGRAMS_DIR, `${diagram.name}.mmd`);
  const pngPath = path.join(DIAGRAMS_DIR, `${diagram.name}.png`);
  if (!fs.existsSync(mmdPath)) {
    throw new Error(`Не найден исходный файл ${mmdPath}`);
  }
  const source = fs.readFileSync(mmdPath, 'utf8').trim();
  if (!source) throw new Error(`Пустой файл ${mmdPath}`);

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  await page.setContent(HTML_SHELL);
  await page.addScriptTag({ path: mermaidSource });

  const result = await page.evaluate(async (definition) => {
    if (!window.mermaid) return { ok: false, error: 'window.mermaid не загружен' };
    try {
      window.mermaid.initialize({
        startOnLoad: false,
        theme: 'base',
        securityLevel: 'loose',
        fontFamily: 'Arial, "Segoe UI", sans-serif',
        flowchart: {
          useMaxWidth: false,
          htmlLabels: true,
          curve: 'linear',
          nodeSpacing: 28,
          rankSpacing: 46,
          padding: 12,
        },
        sequence: {
          useMaxWidth: false,
          wrap: true,
          wrapPadding: 10,
          actorMargin: 28,
          width: 120,
          height: 44,
          boxMargin: 6,
          messageMargin: 22,
          noteMargin: 8,
          diagramMarginX: 12,
          diagramMarginY: 10,
          mirrorActors: false,
        },
        er: {
          useMaxWidth: false,
          layoutDirection: 'TB',
          entityPadding: 14,
          fontSize: 15,
        },
        themeVariables: {
          darkMode: false,
          background: '#ffffff',
          fontFamily: 'Arial, "Segoe UI", sans-serif',
          fontSize: '16px',
          textColor: '#111111',
          primaryColor: '#ffffff',
          primaryTextColor: '#111111',
          primaryBorderColor: '#111111',
          secondaryColor: '#f3f3f3',
          secondaryTextColor: '#111111',
          secondaryBorderColor: '#111111',
          tertiaryColor: '#ffffff',
          tertiaryTextColor: '#111111',
          tertiaryBorderColor: '#111111',
          lineColor: '#111111',
          mainBkg: '#ffffff',
          nodeBorder: '#111111',
          nodeTextColor: '#111111',
          clusterBkg: '#ffffff',
          clusterBorder: '#111111',
          titleColor: '#111111',
          edgeLabelBackground: '#ffffff',
          // sequence diagram
          actorBkg: '#ffffff',
          actorBorder: '#111111',
          actorTextColor: '#111111',
          actorLineColor: '#111111',
          signalColor: '#111111',
          signalTextColor: '#111111',
          labelBoxBkgColor: '#ffffff',
          labelBoxBorderColor: '#111111',
          labelTextColor: '#111111',
          loopTextColor: '#111111',
          noteBkgColor: '#ffffff',
          noteBorderColor: '#111111',
          noteTextColor: '#111111',
          activationBkgColor: '#f3f3f3',
          activationBorderColor: '#111111',
          sequenceNumberColor: '#111111',
          // ER diagram
          attributeBackgroundColorOdd: '#ffffff',
          attributeBackgroundColorEven: '#ffffff',
        },
      });
      const { svg } = await window.mermaid.render('diagram', definition);
      const container = document.getElementById('container');
      container.innerHTML = svg;
      await document.fonts.ready;
      const svgEl = container.querySelector('svg');
      if (!svgEl) return { ok: false, error: 'SVG не создан' };
      svgEl.removeAttribute('style');
      svgEl.style.maxWidth = 'none';

      // Проверка текста на обрезание: все подписи должны помещаться внутри SVG.
      const svgRect = svgEl.getBoundingClientRect();
      const tolerance = 2;
      const clipped = [];
      for (const el of svgEl.querySelectorAll('text, .nodeLabel, .edgeLabel, .labelText')) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (
          rect.left < svgRect.left - tolerance ||
          rect.top < svgRect.top - tolerance ||
          rect.right > svgRect.right + tolerance ||
          rect.bottom > svgRect.bottom + tolerance
        ) {
          clipped.push({
            text: (el.textContent || '').trim().slice(0, 80),
            rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height },
          });
        }
      }
      const frame = document.getElementById('frame');
      const frameRect = frame.getBoundingClientRect();
      return {
        ok: true,
        svg: {
          width: Math.ceil(svgRect.width),
          height: Math.ceil(svgRect.height),
        },
        frame: {
          width: Math.ceil(frameRect.width),
          height: Math.ceil(frameRect.height),
        },
        textCount: svgEl.querySelectorAll('text').length,
        clipped,
      };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    }
  }, source);

  if (!result.ok) {
    await page.close();
    throw new Error(`Ошибка рендера ${diagram.name}: ${result.error}`);
  }
  if (result.clipped.length > 0) {
    log(
      `Внимание: у ${diagram.name} есть подписи, выходящие за границы SVG (${result.clipped.length}), расширяю canvas`,
    );
  }

  // Подгоняем viewport под итоговый размер, чтобы снимок был полным и без скролла.
  const viewportWidth = Math.max(800, result.frame.width);
  const viewportHeight = Math.max(600, result.frame.height);
  await page.setViewportSize({ width: viewportWidth, height: viewportHeight });
  await page.evaluate(() => document.fonts.ready);

  const frame = page.locator('#frame');
  await frame.screenshot({ path: pngPath, type: 'png', omitBackground: false });

  const stat = fs.statSync(pngPath);
  await page.close();

  if (errors.length > 0) {
    log(`Предупреждения консоли при рендере ${diagram.name}:`, errors.join('; '));
  }
  if (!stat.size || stat.size < 1000) {
    throw new Error(`Файл ${pngPath} пустой или слишком маленький`);
  }
  log(
    `${path.relative(ROOT_DIR, pngPath)} — ${stat.size} байт, SVG ${result.svg.width}×${result.svg.height}px, frame ${result.frame.width}×${result.frame.height}px, PNG ${result.frame.width * 2}×${result.frame.height * 2}px (x2), подписей: ${result.textCount}, обрезано: ${result.clipped.length}`,
  );
  return { diagram: diagram.name, pngPath, size: stat.size, ...result };
}

async function main() {
  fs.mkdirSync(DIAGRAMS_DIR, { recursive: true });
  const mermaidSource = ensureMermaid();
  log('mermaid:', path.relative(ROOT_DIR, mermaidSource));

  const executablePath = findBrowserExecutable();
  if (!executablePath) {
    throw new Error('Не найден Google Chrome / Edge / Chromium. Укажите путь через BROWSER_PATH.');
  }
  log('браузер:', executablePath);

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--hide-scrollbars',
      '--force-color-profile=srgb',
      '--disable-lcd-text',
      '--disable-font-subpixel-positioning',
    ],
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 1600, height: 1000 },
      deviceScaleFactor: 2,
      colorScheme: 'light',
    });
    const results = [];
    for (const diagram of DIAGRAMS) {
      results.push(await renderOne(context, mermaidSource, diagram));
    }
    log(`Готово: ${results.length} PNG созданы в ${path.relative(ROOT_DIR, DIAGRAMS_DIR)}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('[render-diagrams] Ошибка:', err && err.stack ? err.stack : err);
  process.exit(1);
});
