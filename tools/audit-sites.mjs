#!/usr/bin/env node
/**
 * audit-sites.mjs — технический, функциональный и визуальный аудит 6 сайтов
 * для дипломного проекта КВЦ «Губернский» (г. Кострома).
 *
 * Использует playwright-core с уже установленным в системе Chrome/Edge
 * (браузер Playwright не скачивается).
 *
 * Запуск:
 *   cd tools && npm install && node audit-sites.mjs
 *   (или из корня: node tools/audit-sites.mjs)
 *
 * Результаты:
 *   research/screenshots/<slug>-desktop.png   (1440x900, первый экран)
 *   research/screenshots/<slug>-mobile.png    (390x844, первый экран)
 *   research/screenshots/kvc-kos-full.png     (полная страница, только kvc-kos)
 *   research/audit-data.json                  (все собранные метрики)
 */

import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SCREENSHOT_DIR = path.join(ROOT, 'research', 'screenshots');
const DATA_FILE = path.join(ROOT, 'research', 'audit-data.json');

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };
const NAV_TIMEOUT = 30_000;
const SETTLE_MS = 3_000;
// Обычный User-Agent свежего Chrome (не HeadlessChrome).
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const SITES = [
  {
    slug: 'kvc-kos',
    role: 'current',
    name: 'КВЦ «Губернский» — текущий сайт заказчика',
    url: 'http://www.kvc-kos.ru/',
    fullPage: true,
  },
  {
    slug: 'kozlovclub',
    role: 'reference',
    name: 'Референс заказчика №1 — Kozlov Club',
    url: 'https://kozlovclub.ru/',
  },
  {
    slug: 'luzhniki',
    role: 'reference',
    name: 'Референс заказчика №2 — Лужники',
    url: 'https://www.luzhniki.ru/',
  },
  {
    slug: 'ucclub',
    role: 'reference',
    name: 'Референс заказчика №3 — UC Club',
    url: 'https://ucclub.ru/',
  },
  {
    slug: 'zaryadyehall',
    role: 'analog',
    name: 'Аналог №4 — Концертный зал «Зарядье»',
    url: 'https://zaryadyehall.ru/',
  },
  {
    slug: 'mmdm',
    role: 'analog',
    name: 'Аналог №5 — Московский международный Дом музыки',
    url: 'https://mmdm.ru/',
  },
];

// Внутренние страницы kvc-kos.ru (п. 4 задания).
const KVC_PAGES = [
  ['index.php', 'Афиша / главная'],
  ['afisha_26_27/24.12.php', 'Карточка мероприятия'],
  ['onas.php', 'О нас / История'],
  ['nashykollektivy.php', 'Наши коллективы'],
  ['spektr70.php', 'Коллектив «Спектр-70»'],
  ['sharm.php', 'Коллектив «Шарм»'],
  ['teater.php', 'Театр-студия'],
  ['shkola.php', 'Студия танца'],
  ['planzala.php', 'План зала'],
  ['techpass.php', 'Технический паспорт'],
  ['kontacty.php', 'Контакты'],
  ['archiv.php', 'Документы'],
  ['posetitel.php', 'Посетителям'],
  ['question.php', 'Часто задаваемые вопросы'],
  ['poleznoe.php', 'Полезные ссылки'],
  ['bb3/index.php', 'Обратная связь (форум phpBB)'],
];

// ---------------------------------------------------------------------------
// Утилиты
// ---------------------------------------------------------------------------

function log(...args) {
  console.log('[audit]', ...args);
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Проверка сертификата: сначала строгая проверка, затем чтение сертификата без проверки. */
function probeSsl(hostname, timeout = 10_000) {
  return new Promise((resolve) => {
    const result = {
      host: hostname,
      port: 443,
      handshake: false,
      valid: false,
      error: null,
      cert: null,
    };
    const strict = tls.connect(
      { host: hostname, port: 443, servername: hostname, rejectUnauthorized: true, timeout },
      () => {
        result.handshake = true;
        result.valid = true;
        const c = strict.getPeerCertificate();
        result.cert = summarizeCert(c);
        strict.end();
        resolve(result);
      },
    );
    let done = false;
    const finishOnError = (err) => {
      if (done) return;
      done = true;
      result.handshake = true;
      result.valid = false;
      result.error = err.code || err.message;
      // читаем сертификат без проверки
      const lax = tls.connect(
        { host: hostname, port: 443, servername: hostname, rejectUnauthorized: false, timeout },
        () => {
          result.cert = summarizeCert(lax.getPeerCertificate());
          lax.end();
          resolve(result);
        },
      );
      lax.on('error', () => resolve(result));
      lax.on('timeout', () => {
        lax.destroy();
        resolve(result);
      });
    };
    strict.on('error', finishOnError);
    strict.on('timeout', () => {
      strict.destroy();
      if (!done) {
        done = true;
        result.error = 'TIMEOUT';
        resolve(result);
      }
    });
  });
}

function summarizeCert(c) {
  if (!c || !c.subject) return null;
  return {
    subject: c.subject.CN || null,
    issuer: c.issuer ? c.issuer.CN || c.issuer.O || null : null,
    subjectAltName: c.subjectaltname || null,
    validFrom: c.valid_from || null,
    validTo: c.valid_to || null,
    selfSigned: !!(c.subject && c.issuer && c.subject.CN === c.issuer.CN),
  };
}

/** Простой HTTP(S)-запрос без браузера (для заголовков, редиректов и fallback). */
function httpProbe(url, { timeout = 30_000, maxRedirects = 6, insecure = true } = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    const chain = [];
    let current = url;
    let redirectsLeft = maxRedirects;

    const step = (target) => {
      let u;
      try {
        u = new URL(target);
      } catch (e) {
        resolve({ ok: false, error: 'BAD_URL: ' + target, chain, timeMs: Date.now() - started });
        return;
      }
      const mod = u.protocol === 'https:' ? https : http;
      const req = mod.request(
        {
          protocol: u.protocol,
          hostname: u.hostname,
          port: u.port || (u.protocol === 'https:' ? 443 : 80),
          path: u.pathname + u.search,
          method: 'GET',
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
          },
          timeout,
          rejectUnauthorized: !insecure,
          servername: u.hostname,
        },
        (res) => {
          const headers = res.headers;
          const entry = { url: target, status: res.statusCode, location: headers.location || null };
          chain.push(entry);
          const isRedirect = res.statusCode >= 300 && res.statusCode < 400 && headers.location;
          if (isRedirect && redirectsLeft > 0) {
            redirectsLeft -= 1;
            res.resume();
            let next;
            try {
              next = new URL(headers.location, target).toString();
            } catch {
              next = headers.location;
            }
            step(next);
            return;
          }
          const chunks = [];
          let total = 0;
          res.on('data', (ch) => {
            total += ch.length;
            if (chunks.length < 400 && total < 8 * 1024 * 1024) chunks.push(ch);
          });
          res.on('end', () => {
            resolve({
              ok: true,
              finalUrl: target,
              status: res.statusCode,
              headers,
              chain,
              bytes: total,
              timeMs: Date.now() - started,
              bodyBuffer: Buffer.concat(chunks),
            });
          });
        },
      );
      req.on('timeout', () => {
        req.destroy();
        resolve({ ok: false, error: 'TIMEOUT', chain, timeMs: Date.now() - started });
      });
      req.on('error', (err) => {
        resolve({
          ok: false,
          error: err.code ? `${err.code}: ${err.message}` : err.message,
          chain,
          timeMs: Date.now() - started,
        });
      });
      req.end();
    };
    step(current);
  });
}

function decodeHtml(buffer, contentType = '') {
  const head = buffer.subarray(0, 4096).toString('latin1');
  const ctMatch = /charset=["']?([\w-]+)/i.exec(contentType || '');
  const metaMatch = /<meta[^>]+charset=["']?\s*([\w-]+)/i.exec(head);
  const raw = (ctMatch && ctMatch[1]) || (metaMatch && metaMatch[1]) || 'utf-8';
  let enc = raw.toLowerCase();
  if (enc === 'windows-1251' || enc === 'cp1251' || enc === 'win-1251') enc = 'windows-1251';
  if (enc === 'koi8-r') enc = 'koi8-r';
  try {
    return { text: new TextDecoder(enc).decode(buffer), charset: raw, encodingUsed: enc };
  } catch {
    try {
      return { text: new TextDecoder('windows-1251').decode(buffer), charset: raw, encodingUsed: 'windows-1251' };
    } catch {
      return { text: buffer.toString('utf8'), charset: raw, encodingUsed: 'utf-8' };
    }
  }
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6]|td|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function uniq(arr) {
  return [...new Set(arr)];
}

// ---------------------------------------------------------------------------
// Функции, выполняемые внутри браузера (сериализуются Playwright)
// ---------------------------------------------------------------------------

function collectDesktopInPage() {
  const uniq = (arr) => [...new Set(arr)];
  const toHexCache = new Map();
  const toHex = (c) => {
    if (!c) return null;
    if (toHexCache.has(c)) return toHexCache.get(c);
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/.exec(c);
    let out = null;
    if (m) {
      const a = m[4] === undefined ? 1 : parseFloat(m[4]);
      if (a < 0.05) out = null;
      else
        out =
          '#' +
          [m[1], m[2], m[3]]
            .map((v) => Math.round(parseFloat(v)).toString(16).padStart(2, '0'))
            .join('');
    } else if (c !== 'transparent') {
      out = c;
    }
    toHexCache.set(c, out);
    return out;
  };
  const isVisible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const bump = (map, key, extra = 1) => {
    if (!key) return;
    if (!map.has(key)) map.set(key, { count: 0, weight: 0 });
    const v = map.get(key);
    v.count += 1;
    v.weight += extra;
  };
  const topMap = (map, n, keyName) =>
    [...map.entries()]
      .sort((a, b) => b[1].weight - a[1].weight)
      .slice(0, n)
      .map(([k, v]) => ({ [keyName]: k, count: v.count, weight: Math.round(v.weight) }));

  const all = [...document.querySelectorAll('body *')];
  const scrollY = window.scrollY;
  const vh = window.innerHeight;
  const vw = window.innerWidth;

  // --- Палитра текста, фона, шрифты ---
  const textColors = new Map();
  const fontFamilies = new Map();
  const bgColors = new Map();
  const accentBg = new Map();
  const linkColors = new Map();

  const elementsForScan = all.slice(0, 6000);
  for (const el of elementsForScan) {
    if (!isVisible(el)) continue;
    const cs = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const area = rect.width * rect.height;

    // фон: заметные по площади видимые блоки
    const bg = toHex(cs.backgroundColor);
    if (bg && area >= 2500) bump(bgColors, bg, area);

    // текст: элементы, непосредственно содержащие текст
    let ownText = '';
    for (const n of el.childNodes) {
      if (n.nodeType === 3) ownText += n.nodeValue;
    }
    ownText = norm(ownText);
    if (ownText.length >= 2) {
      bump(textColors, toHex(cs.color), ownText.length);
      bump(fontFamilies, cs.fontFamily, ownText.length);
    }

    // акценты: ссылки/кнопки/CTA
    const tag = el.tagName.toLowerCase();
    const cls = typeof el.className === 'string' ? el.className.toLowerCase() : '';
    const isBtnish =
      tag === 'button' ||
      tag === 'a' ||
      el.getAttribute('role') === 'button' ||
      /btn|button|cta|submit|ticket|buy|заказ|купить/.test(cls);
    const abg = toHex(cs.backgroundColor);
    if (isBtnish && abg && area >= 600) bump(accentBg, abg, Math.max(area, 1000));
    if (tag === 'a' && ownText.length >= 2) bump(linkColors, toHex(cs.color), ownText.length);
  }
  // body/html как база
  for (const el of [document.documentElement, document.body]) {
    if (!el) continue;
    const cs = getComputedStyle(el);
    bump(bgColors, toHex(cs.backgroundColor), 2_000_000);
  }

  // CSS custom properties с цветами
  const rootCs = getComputedStyle(document.documentElement);
  const cssVars = [];
  try {
    for (const sheet of [...document.styleSheets]) {
      let rules;
      try {
        rules = [...sheet.cssRules];
      } catch {
        continue;
      }
      const walk = (list, depth = 0) => {
        for (const rule of list) {
          if (depth > 4) break;
          if (rule.cssRules) walk([...rule.cssRules], depth + 1);
          if (rule.style) {
            for (let i = 0; i < rule.style.length; i++) {
              const prop = rule.style[i];
              if (prop.startsWith('--')) {
                const val = rule.style.getPropertyValue(prop).trim();
                if (/^#|^rgb|^hsl/i.test(val) && cssVars.length < 80) {
                  cssVars.push({ name: prop, value: val, selector: rule.selectorText || '' });
                }
              }
            }
          }
        }
      };
      walk(rules);
    }
  } catch {
    /* noop */
  }

  // загруженные шрифты
  const loadedFonts = [];
  try {
    for (const f of [...document.fonts]) {
      if (f.status === 'loaded') loadedFonts.push(`${f.family} ${f.weight} ${f.style}`);
    }
  } catch {
    /* noop */
  }

  // --- Мета и база документа ---
  const meta = {};
  for (const m of document.querySelectorAll('meta')) {
    const k = (m.getAttribute('name') || m.getAttribute('property') || m.getAttribute('http-equiv') || '').toLowerCase();
    if (k) meta[k] = m.getAttribute('content') || '';
  }
  const htmlLang = document.documentElement.getAttribute('lang');
  const doctype = document.doctype ? `<!DOCTYPE ${document.doctype.name}>` : null;

  // --- Скрипты, стили, фреймы ---
  const scriptSrcs = uniq([...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src')));
  const inlineScriptsCount = [...document.querySelectorAll('script')].filter((s) => !s.src).length;
  const styleHrefs = uniq([
    ...[...document.querySelectorAll('link[rel~="stylesheet"]')].map((l) => l.getAttribute('href')),
  ]);
  const frames = [...document.querySelectorAll('iframe, frame')].map((f) => ({
    src: f.getAttribute('src') || '',
    title: f.getAttribute('title') || '',
    w: f.getAttribute('width') || '',
    h: f.getAttribute('height') || '',
    visible: isVisible(f),
  }));

  // --- Ссылки и внешние домены ---
  const anchors = [...document.querySelectorAll('a[href]')];
  const extDomains = new Map();
  const linkStats = { total: 0, internal: 0, external: 0, hash: 0, mailto: 0, tel: 0, javascript: 0 };
  const ticketLinks = [];
  for (const a of anchors) {
    const rawHref = a.getAttribute('href') || '';
    const href = a.href || rawHref;
    linkStats.total += 1;
    if (rawHref.startsWith('#')) linkStats.hash += 1;
    else if (rawHref.startsWith('mailto:')) linkStats.mailto += 1;
    else if (rawHref.startsWith('tel:')) linkStats.tel += 1;
    else if (rawHref.startsWith('javascript:')) linkStats.javascript += 1;
    else {
      try {
        const u = new URL(href, location.href);
        if (u.protocol === 'http:' || u.protocol === 'https:') {
          const sameHost = u.hostname.replace(/^www\./, '') === location.hostname.replace(/^www\./, '');
          if (sameHost) linkStats.internal += 1;
          else {
            linkStats.external += 1;
            bump(extDomains, u.hostname);
          }
        }
      } catch {
        /* noop */
      }
    }
    const text = norm(a.innerText || a.getAttribute('aria-label') || a.getAttribute('title') || '');
    if (/билет|купить|забронир|афиш|ticket/i.test(text + ' ' + href)) {
      if (ticketLinks.length < 40 && /билет|купить|забронир|ticket/i.test(text + ' ' + href)) {
        ticketLinks.push({ text: text.slice(0, 90), href: href.slice(0, 220), visible: isVisible(a) });
      }
    }
  }
  for (const s of scriptSrcs) {
    try {
      const u = new URL(s, location.href);
      if (u.hostname.replace(/^www\./, '') !== location.hostname.replace(/^www\./, '')) bump(extDomains, u.hostname);
    } catch {
      /* noop */
    }
  }
  for (const f of frames) {
    try {
      const u = new URL(f.src, location.href);
      if (u.hostname.replace(/^www\./, '') !== location.hostname.replace(/^www\./, '')) bump(extDomains, u.hostname);
    } catch {
      /* noop */
    }
  }

  // --- Меню: видимые ссылки в верхней зоне (шапка) + nav-контейнеры ---
  const headerZone = [...anchors]
    .filter((a) => {
      if (!isVisible(a)) return false;
      const r = a.getBoundingClientRect();
      return r.top < 170 && r.bottom > 0 && r.left < vw;
    })
    .map((a) => {
      const r = a.getBoundingClientRect();
      return {
        text: norm(a.innerText || a.getAttribute('aria-label') || a.getAttribute('title') || a.querySelector('img')?.alt || '')
          .replace(/\s+/g, ' ')
          .slice(0, 60),
        href: (a.getAttribute('href') || '').slice(0, 200),
        x: Math.round(r.left),
        y: Math.round(r.top),
        w: Math.round(r.width),
        h: Math.round(r.height),
        img: !!a.querySelector('img,svg,picture'),
      };
    })
    .filter((x) => x.w > 0 && x.h > 0)
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .slice(0, 60);

  const navContainers = [];
  for (const el of document.querySelectorAll('nav, [role="navigation"], header')) {
    if (!isVisible(el)) continue;
    const r = el.getBoundingClientRect();
    const txt = norm(el.innerText).slice(0, 500);
    const items = [...el.querySelectorAll('a, button')].filter(isVisible).map((a) => norm(a.innerText).slice(0, 50)).filter(Boolean);
    navContainers.push({
      tag: el.tagName.toLowerCase(),
      cls: String(el.className || '').slice(0, 90),
      y: Math.round(r.top),
      h: Math.round(r.height),
      linkCount: items.length,
      items: uniq(items).slice(0, 40),
      text: txt.slice(0, 300),
    });
  }

  // --- Шапка и hero ---
  const candidates = [...document.querySelectorAll('header, [class*="header" i], [id*="header" i], [class*="navbar" i], [class*="topbar" i]')].filter(isVisible);
  let headerInfo = null;
  if (candidates.length) {
    const h = candidates.sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
    const r = h.getBoundingClientRect();
    const cs = getComputedStyle(h);
    headerInfo = {
      tag: h.tagName.toLowerCase(),
      cls: String(h.className || '').slice(0, 90),
      height: Math.round(r.height),
      position: cs.position,
      bg: toHex(cs.backgroundColor),
      hasLogoImg: !!h.querySelector('img,svg,picture'),
      links: [...h.querySelectorAll('a')].filter(isVisible).length,
      buttons: [...h.querySelectorAll('button')].filter(isVisible).length,
      phoneText: (norm(h.innerText).match(/\+?\d[\d\s()\-]{9,}/) || [''])[0] || null,
    };
  }
  const fixedEls = all.filter((el) => {
    if (!isVisible(el)) return false;
    const pos = getComputedStyle(el).position;
    return pos === 'fixed' || pos === 'sticky';
  }).length;

  const h1s = [...document.querySelectorAll('h1')].map((h) => norm(h.innerText).slice(0, 160));
  const h2s = [...document.querySelectorAll('h2')].map((h) => norm(h.innerText).slice(0, 120)).filter(Boolean);
  let h1Style = null;
  const firstH1 = [...document.querySelectorAll('h1')].find(isVisible);
  if (firstH1) {
    const cs = getComputedStyle(firstH1);
    h1Style = {
      text: norm(firstH1.innerText).slice(0, 160),
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      color: toHex(cs.color),
      fontFamily: cs.fontFamily,
      y: Math.round(firstH1.getBoundingClientRect().top),
    };
  }

  // hero-блок: крупнейший видимый блок, начинающийся в верхней части страницы, с фоном/медиа
  const heroCandidates = all
    .filter((el) => {
      if (!isVisible(el)) return false;
      const r = el.getBoundingClientRect();
      return r.top < 400 && r.bottom > 120 && r.width >= vw * 0.55 && r.height >= 180;
    })
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { el, area: r.width * r.height, r };
    })
    .sort((a, b) => b.area - a.area);
  let hero = null;
  for (const c of heroCandidates) {
    const el = c.el;
    const cs = getComputedStyle(el);
    const hasMedia = !!el.querySelector('video, iframe') || /url\(/.test(cs.backgroundImage);
    if (hasMedia) {
      const vid = el.querySelector('video');
      const img = el.querySelector('img');
      hero = {
        tag: el.tagName.toLowerCase(),
        cls: String(el.className || '').slice(0, 90),
        y: Math.round(c.r.top),
        height: Math.round(c.r.height),
        width: Math.round(c.r.width),
        bg: toHex(cs.backgroundColor),
        backgroundImage: cs.backgroundImage !== 'none' ? cs.backgroundImage.slice(0, 160) : null,
        hasVideo: !!vid,
        videoSrc: vid ? (vid.currentSrc || vid.getAttribute('src') || (vid.querySelector('source')?.getAttribute('src') ?? '')).slice(0, 200) : null,
        hasImg: !!img,
        text: norm(el.innerText).slice(0, 260),
      };
      break;
    }
  }

  // --- Структура первого экрана: крупные видимые блоки в пределах 0..vh (+ запас) ---
  const blocks = [];
  for (const el of all) {
    if (!isVisible(el)) continue;
    const depth = (() => {
      let d = 0, p = el;
      while (p && p !== document.body && d < 12) { d++; p = p.parentElement; }
      return d;
    })();
    if (depth > 9) continue;
    const r = el.getBoundingClientRect();
    const area = r.width * r.height;
    if (area < vw * 90) continue;
    if (r.bottom < 0 || r.top > vh * 1.6) continue;
    const cs = getComputedStyle(el);
    const text = norm(el.innerText).slice(0, 110);
    if (!text && !el.querySelector('img,video,iframe,svg,picture') && !toHex(cs.backgroundColor) && cs.backgroundImage === 'none' && el.tagName.toLowerCase() !== 'img') continue;
    blocks.push({
      tag: el.tagName.toLowerCase(),
      cls: String(el.className || '').slice(0, 70),
      y: Math.round(r.top),
      h: Math.round(r.height),
      w: Math.round(r.width),
      bg: toHex(cs.backgroundColor),
      bgImage: cs.backgroundImage !== 'none' ? 'yes' : null,
      media: /^(img|video|iframe|picture|svg)$/i.test(el.tagName) || !!el.querySelector(':scope > img, :scope > video, :scope > picture, :scope > iframe'),
      text,
    });
  }
  const firstScreenBlocks = blocks.sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 28).sort((a, b) => a.y - b.y || a.w * a.h - b.w * b.h);

  // --- Сетка карточек афиши: эвристика по группам однотипных дочерних блоков ---
  const gridGroups = [];
  for (const el of all) {
    if (!isVisible(el)) continue;
    const r = el.getBoundingClientRect();
    // рассматриваем контейнеры по всей странице, но приоритет — видимым в первых 4 экранах
    if (r.top > 6000) continue;
    const kids = [...el.children].filter(isVisible);
    if (kids.length < 4 || kids.length > 48) continue;
    const rects = kids.map((k) => k.getBoundingClientRect());
    const sized = kids
      .map((k, i) => ({ k, r: rects[i] }))
      .filter((x) => x.r.width >= 110 && x.r.height >= 110 && x.r.width <= vw * 0.98);
    if (sized.length < 4 || sized.length < kids.length * 0.6) continue;
    const widths = sized.map((x) => x.r.width).sort((a, b) => a - b);
    const heights = sized.map((x) => x.r.height).sort((a, b) => a - b);
    const medW = widths[Math.floor(widths.length / 2)];
    const medH = heights[Math.floor(heights.length / 2)];
    const similar = sized.filter((x) => Math.abs(x.r.width - medW) <= medW * 0.4 && Math.abs(x.r.height - medH) <= medH * 0.45);
    if (similar.length < 4) continue;
    const withMedia = similar.filter((x) => x.k.querySelector('img,picture,video,svg,[style*="background-image"]')).length;
    if (withMedia < similar.length * 0.6) continue;
    const tops = uniq(similar.map((x) => Math.round(x.r.top / 8))).sort((a, b) => a - b);
    const rows = tops.length;
    const colsPerRow = Math.max(1, Math.round(similar.length / rows));
    const cs = getComputedStyle(el);
    const display = cs.display;
    const gtc = cs.gridTemplateColumns && cs.gridTemplateColumns !== 'none' ? cs.gridTemplateColumns.split(' ').filter(Boolean).length : 0;
    gridGroups.push({
      parentTag: el.tagName.toLowerCase(),
      parentCls: String(el.className || '').slice(0, 90),
      display,
      gridColumns: gtc || null,
      flexWrap: cs.flexWrap,
      gap: cs.gap && cs.gap !== 'normal' ? cs.gap : cs.columnGap,
      cards: similar.length,
      rows,
      colsPerRow,
      cardW: Math.round(medW),
      cardH: Math.round(medH),
      withMedia,
      parentY: Math.round(r.top),
      sampleCards: similar.slice(0, 3).map((x) => ({
        cls: String(x.k.className || '').slice(0, 60),
        text: norm(x.k.innerText).replace(/\s+/g, ' ').slice(0, 90),
      })),
    });
  }
  // дедупликация по (parentCls, rows, cards) и выборка лучших
  const seenGrid = new Set();
  const cardGrids = gridGroups
    .sort((a, b) => {
      const score = (g) => (g.display.includes('grid') || g.display.includes('flex') ? 2 : 1) * 1000 - (g.rows > 1 && g.cards >= 6 ? 500 : 0) + g.cards * 10 - g.parentCls.length;
      return score(b) - score(a);
    })
    .filter((g) => {
      const key = `${g.parentCls}|${g.cards}|${g.rows}|${g.cardW}`;
      if (seenGrid.has(key)) return false;
      seenGrid.add(key);
      return true;
    })
    .slice(0, 6);

  // --- Интерактивные признаки ---
  const text = norm(document.body ? document.body.innerText : '').toLowerCase();
  const html = document.documentElement.outerHTML;
  const visibleEls = all.filter(isVisible);
  const controls = [...document.querySelectorAll('input, select, button, [role="button"], [role="tab"], [role="combobox"]')].filter(isVisible);
  const controlInfo = controls.slice(0, 120).map((c) => ({
    tag: c.tagName.toLowerCase(),
    type: c.getAttribute('type') || '',
    text: norm(c.innerText || c.getAttribute('aria-label') || c.getAttribute('placeholder') || '').slice(0, 60),
    cls: String(c.className || '').slice(0, 50),
  }));
  const cnt = (re) => (text.match(re) || []).length;
  const selCnt = (sel) => document.querySelectorAll(sel).length;
  const selVisCnt = (sel) => [...document.querySelectorAll(sel)].filter(isVisible).length;

  const features = {
    search: {
      inputs: selVisCnt('input[type="search"], input[placeholder*="оиск" i], input[placeholder*="earch" i], input[name*="search" i], input[name*="q"]'),
      textMentions: cnt(/поиск/g),
      evidence: controlInfo.filter((c) => /поиск|search|найти/i.test(c.text + ' ' + c.cls)).slice(0, 5),
    },
    afishaFilters: {
      textMentions: cnt(/фильтр/g),
      selectOrButtons: controlInfo.filter((c) => /жанр|направлен|категори|возраст|зал|фильтр|показать|сегодня|выходные|все события|все мероприятия/i.test(c.text)).slice(0, 15),
      classHints: selVisCnt('[class*="filter" i], [class*="tag" i], [class*="chip" i], [class*="categor" i]'),
      textHits: {
        жанр: cnt(/жанр/g),
        направление: cnt(/направлени/g),
        категория: cnt(/категори/g),
        зал: cnt(/\bзал(ы|ов|е)?\b/g),
      },
    },
    calendar: {
      dateInputs: selCnt('input[type="date"], input[type="datetime-local"]'),
      classHints: selVisCnt('[class*="calendar" i], [id*="calendar" i], [class*="datepicker" i], [class*="date-picker" i], [class*="flatpickr" i]'),
      textMentions: cnt(/календар|выбрать дату|выбор даты|datepicker/g),
      controlEvidence: controlInfo.filter((c) => /дата|date|календар|сегодня|завтра|неделя|месяц|пн|вт|ср/i.test(c.text + ' ' + c.cls)).slice(0, 10),
      monthNames: cnt(/\b(январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр)[а-я]*\b/g),
    },
    seatMap: {
      textMentions: cnt(/схема зала|схему зала|выбор мест|выбрать место|выбор места|план зала|план-схема|схема зала|выбрать места|выбор мест/g),
      classHints: selVisCnt('[class*="seat" i], [class*="hall-map" i], [class*="seating" i], [class*="zala" i]'),
    },
    ticketPurchase: {
      keywords: cnt(/купить билет|билеты|забронировать|в корзину|оформить заказ|электронный билет/g),
      links: ticketLinks.length,
      ticketLinksVisible: ticketLinks.filter((l) => l.visible).length,
    },
    rental: {
      textMentions: cnt(/аренд|снять зал|аренда зала|аренда залов|провести мероприятие|организовать мероприятие|мероприятие в центре|площадк[аи] в аренду|заявка на проведение/g),
      menuHints: [...document.querySelectorAll('a,button')].filter((a) => /аренд/i.test(norm(a.innerText))).map((a) => ({ text: norm(a.innerText).slice(0, 60), href: (a.getAttribute('href') || '').slice(0, 160) })).slice(0, 8),
    },
    account: {
      textMentions: cnt(/личный кабинет|войти|вход\b|регистрация|зарегистрироваться/g),
      evidence: controlInfo.filter((c) => /кабинет|войти|вход|регистрац|профиль/i.test(c.text + ' ' + c.cls)).slice(0, 8),
    },
    accessibility: {
      textMentions: cnt(/слабовидящ|версия для слабовидящих|версия для незрячих/g),
      classHints: selCnt('[class*="accessib" i], [id*="accessib" i], [class*="glaz" i], [class*="special" i], [id*="uhv" i]'),
      links: [...document.querySelectorAll('a,button')].filter((a) => /слабовидящ/i.test(norm(a.innerText))).map((a) => ({ text: norm(a.innerText).slice(0, 60), href: (a.getAttribute('href') || '').slice(0, 120) })).slice(0, 4),
    },
    pushkinCard: { mentions: cnt(/пушкинская карта|пушкинской карт/g) },
    giftCertificate: { mentions: cnt(/подарочн[а-я]* (сертификат|карт)|сертификат[а-я]*/g) },
    excursions: { mentions: cnt(/экскурс/g) },
    languageSwitch: {
      hreflang: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => l.getAttribute('hreflang')).slice(0, 10),
      textMentions: cnt(/\b(english|eng|en|русский|ru)\b/g),
    },
    onlineBroadcasts: { mentions: cnt(/трансляц|онлайн-показ|прямой эфир/g) },
    reviewsOrRatings: { mentions: cnt(/отзыв|рейтинг|оценк/g) },
  };

  // --- Признаки стека/CMS ---
  const lowerHtml = html.toLowerCase();
  const allScriptSrc = scriptSrcs.join(' ').toLowerCase();
  const allStyleHref = styleHrefs.join(' ').toLowerCase();
  const frameSrcs = frames.map((f) => f.src).join(' ').toLowerCase();
  const stackSignals = {
    bitrix: /\/bitrix\/|bitrix24|bx-|b24/.test(lowerHtml + allScriptSrc) || /bitrix/i.test(document.documentElement.innerHTML.slice(0, 2000)),
    wordpress: /wp-content|wp-includes|wp-json/.test(lowerHtml + allScriptSrc + allStyleHref),
    tilda: /tilda|tildacdn/.test(lowerHtml + allScriptSrc + allStyleHref),
    nextjs: /__next_data__|\/_next\//.test(lowerHtml + allScriptSrc),
    nuxt: /__nuxt__|\/_nuxt\//.test(lowerHtml + allScriptSrc),
    react: /data-reactroot|react-dom|react\.production|__react/.test(lowerHtml + allScriptSrc) || !!(window.React || window.__REACT_DEVTOOLS_GLOBAL_HOOK__),
    vue: /data-v-[0-9a-f]{6,}|__vue__|vue\.runtime|vue\.global/.test(lowerHtml + allScriptSrc) || !!window.Vue,
    angular: /ng-version|angular\.min|runtime\.[0-9a-f]+\.js/.test(lowerHtml + allScriptSrc),
    jquery: !!window.jQuery || /jquery/.test(allScriptSrc),
    bootstrap: /bootstrap/.test(allStyleHref + lowerHtml.slice(0, 200000)),
    swiper: /swiper/.test(lowerHtml + allScriptSrc + allStyleHref),
    gsap: /gsap/.test(allScriptSrc + lowerHtml),
    tailwind: /tailwind/.test(lowerHtml + allStyleHref),
    php: !!document.querySelector('link[href*=".php"], a[href*=".php"], form[action*=".php"]'),
    legacyTables: document.querySelectorAll('table').length > 0,
    legacyTags: document.querySelectorAll('center, font, marquee, blink').length,
    quirksMode: document.compatMode,
    turbo: !!window.Turbo || /turbo/.test(allScriptSrc),
    alpine: !!window.Alpine,
    htmx: !!window.htmx,
  };

  // --- Билетные операторы и внешние сервисы (по html, скриптам, фреймам, ссылкам) ---
  const haystack = (lowerHtml + ' ' + allScriptSrc + ' ' + frameSrcs + ' ' + anchors.map((a) => (a.getAttribute('href') || '')).join(' ')).toLowerCase();
  const operatorMatchers = {
    'QuickTickets (qtickets)': /quicktickets|qtickets|qt\.ru/,
    'Radario': /radario/,
    'Яндекс.Афиша': /afisha\.yandex|tickets\.yandex|yandex\.ru\/afisha/,
    'Ticketscloud': /ticketscloud/,
    'Kassir.ru': /kassir\.ru|kassir/,
    'Ponominalu': /ponominalu/,
    'MTS Live / Tickets': /mts\.live|tickets\.mts/,
    'KudaGo': /kudago/,
    'Culture.ru (pro.culture.ru / Пушкинская карта)': /culture\.ru|pro\.culture/,
    'Кострома-Концерт (kostromakoncert.ru)': /kostromakoncert/,
    'Собственная форма/корзина (buy/order/cart в разметке)': /\/cart|\/order|корзин|оформлени[ея] заказ/,
    'Билеты без явного внешнего оператора': null,
  };
  const operators = {};
  for (const [name, re] of Object.entries(operatorMatchers)) {
    if (!re) continue;
    const matches = [];
    for (const m of haystack.matchAll(new RegExp(re.source, 'gi'))) {
      const start = Math.max(0, m.index - 60);
      const snippet = haystack.slice(start, m.index + m[0].length + 80).replace(/\s+/g, ' ');
      if (!matches.some((x) => x.includes(m[0]))) matches.push(m[0] + ' :: ' + snippet);
      if (matches.length >= 3) break;
    }
    if (matches.length) operators[name] = matches;
  }

  // виджеты по фреймам
  const widgetFrames = frames.map((f) => {
    let host = '';
    try {
      host = new URL(f.src, location.href).hostname;
    } catch {
      /* noop */
    }
    return { src: f.src.slice(0, 240), host, visible: f.visible, w: f.w, h: f.h };
  });

  // --- Базовая статистика DOM ---
  const stats = {
    elements: document.querySelectorAll('*').length,
    images: document.querySelectorAll('img').length,
    imagesNoAlt: [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length,
    videos: document.querySelectorAll('video').length,
    iframes: frames.length,
    tables: document.querySelectorAll('table').length,
    forms: document.querySelectorAll('form').length,
    inputs: document.querySelectorAll('input').length,
    buttons: document.querySelectorAll('button').length,
    h1: h1s.length,
    h2: h2s.length,
    scripts: document.querySelectorAll('script').length,
    scriptsExternal: scriptSrcs.length,
    inlineScripts: inlineScriptsCount,
    stylesheets: styleHrefs.length,
    inlineStylesCount: document.querySelectorAll('[style]').length,
    fixedOrSticky: fixedEls,
    textLength: text.length,
  };

  return {
    url: location.href,
    title: document.title,
    meta: {
      description: meta.description || null,
      keywords: meta.keywords || null,
      viewport: meta.viewport || null,
      generator: meta.generator || null,
      ogTitle: meta['og:title'] || null,
      ogImage: meta['og:image'] || null,
      charsetMeta: meta['content-type'] || null,
      themeColor: meta['theme-color'] || null,
    },
    htmlLang: htmlLang || null,
    charset: document.characterSet,
    doctype,
    stats,
    h1s,
    h2s: h2s.slice(0, 20),
    h1Style,
    headerInfo,
    hero,
    headerZone,
    navContainers: navContainers.slice(0, 14),
    firstScreenBlocks,
    cardGrids,
    features,
    controlsSample: controlInfo.slice(0, 45),
    colors: {
      text: topMap(textColors, 10, 'color'),
      background: topMap(bgColors, 10, 'color'),
      accentBg: topMap(accentBg, 10, 'color'),
      linkText: topMap(linkColors, 8, 'color'),
      cssVars: cssVars.slice(0, 40),
    },
    fonts: {
      used: topMap(fontFamilies, 10, 'fontFamily'),
      loaded: uniq(loadedFonts).slice(0, 20),
    },
    frames: widgetFrames,
    extDomains: topMap(extDomains, 25, 'domain'),
    linkStats,
    ticketLinks: ticketLinks.slice(0, 25),
    stackSignals,
    operators,
    scriptSrcs: scriptSrcs.slice(0, 40),
    styleHrefs: styleHrefs.slice(0, 20),
    bodyBase: (() => {
      const cs = getComputedStyle(document.body);
      return {
        bg: toHex(cs.backgroundColor),
        color: toHex(cs.color),
        fontFamily: cs.fontFamily,
        fontSize: cs.fontSize,
        lineHeight: cs.lineHeight,
      };
    })(),
  };
}

function collectMobileInPage() {
  const de = document.documentElement;
  const iw = window.innerWidth;
  const scrollWidth = Math.max(de.scrollWidth, document.body ? document.body.scrollWidth : 0);
  const bodyScrollWidth = document.body ? document.body.scrollWidth : 0;
  const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const isVisible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const overflowing = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!isVisible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > iw + 1 && r.width > 0) {
      overflowing.push({
        tag: el.tagName.toLowerCase(),
        cls: String(el.className || '').slice(0, 70),
        right: Math.round(r.right),
        left: Math.round(r.left),
        width: Math.round(r.width),
        text: norm(el.innerText).slice(0, 70),
      });
    }
  }
  overflowing.sort((a, b) => b.right - a.right);
  // элементы с фиксированной шириной больше вьюпорта
  const wideFixed = [...document.querySelectorAll('body *')]
    .filter((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > iw + 5 && cs.display !== 'none' && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll';
    })
    .map((el) => ({
      tag: el.tagName.toLowerCase(),
      cls: String(el.className || '').slice(0, 70),
      width: Math.round(el.getBoundingClientRect().width),
      overflowX: getComputedStyle(el).overflowX,
    }))
    .slice(0, 8);
  const headerLinks = [...document.querySelectorAll('a')]
    .filter((a) => {
      if (!isVisible(a)) return false;
      const r = a.getBoundingClientRect();
      return r.top < 140 && r.bottom > 0;
    })
    .map((a) => ({ text: norm(a.innerText || a.getAttribute('aria-label') || a.querySelector('img')?.alt || '').slice(0, 50), y: Math.round(a.getBoundingClientRect().top), x: Math.round(a.getBoundingClientRect().left) }))
    .slice(0, 20);
  const burgerCandidates = [...document.querySelectorAll('button, [role="button"], [class*="burger" i], [class*="hamburger" i], [class*="menu-toggle" i], [class*="menu-btn" i], [class*="mobile-menu" i]')]
    .filter((b) => {
      if (!isVisible(b)) return false;
      const r = b.getBoundingClientRect();
      return r.top < 150 && r.width <= 90 && r.height <= 90 && r.width >= 18;
    })
    .map((b) => ({ tag: b.tagName.toLowerCase(), cls: String(b.className || '').slice(0, 60), text: norm(b.innerText || b.getAttribute('aria-label') || '').slice(0, 40) }))
    .slice(0, 8);
  const h1 = [...document.querySelectorAll('h1')].find(isVisible);
  return {
    innerWidth: iw,
    innerHeight: window.innerHeight,
    docScrollWidth: scrollWidth,
    bodyScrollWidth,
    hasHorizontalScroll: scrollWidth > iw + 1,
    overflowPx: Math.max(0, scrollWidth - iw),
    overflowingCount: overflowing.length,
    overflowingSamples: overflowing.slice(0, 10),
    wideFixed,
    headerLinks,
    burgerCandidates,
    h1: h1 ? norm(h1.innerText).slice(0, 160) : null,
    viewportMeta: (document.querySelector('meta[name="viewport"]') || {}).content || null,
    fontSizeBody: getComputedStyle(document.body).fontSize,
    tapTargetsUnder40: [...document.querySelectorAll('a, button, input, select')].filter((el) => {
      if (!isVisible(el)) return false;
      const r = el.getBoundingClientRect();
      return r.top < window.innerHeight && r.width > 0 && (r.height < 40 || r.width < 40) && norm(el.innerText).length > 0;
    }).length,
  };
}

// ---------------------------------------------------------------------------
// Сбор данных по внутренним страницам kvc-kos.ru (без браузера, по сырому HTML)
// ---------------------------------------------------------------------------

function analyzeRawPage(html, contentType) {
  const lower = html.toLowerCase();
  const titles = [...html.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => m[1].trim());
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const links = [...html.matchAll(/<a\b[^>]*href\s*=\s*["']?([^"'\s>]+)[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => ({
    href: m[1],
    text: stripTags(m[2]).replace(/\s+/g, ' ').slice(0, 80),
  }));
  const extHrefs = uniq(links.filter((l) => /^https?:\/\//i.test(l.href) && !/kvc-kos\.ru/i.test(l.href)).map((l) => l.href));
  const iframes = [...html.matchAll(/<iframe\b[^>]*src\s*=\s*["']?([^"'\s>]+)/gi)].map((m) => m[1]);
  const scripts = [...html.matchAll(/<script\b[^>]*src\s*=\s*["']?([^"'\s>]+)/gi)].map((m) => m[1]);
  const centerMatch = /<div class="colom_center">([\s\S]*?)(?:<div class="colomb_rihgt">|<div class="footer|<!--конец colom|АНКЕТА)/i.exec(html);
  const centerHtml = centerMatch ? centerMatch[1] : '';
  const contentImgs = [...centerHtml.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0].slice(0, 200));
  const centerText = stripTags(centerHtml).slice(0, 900);
  return {
    titles,
    title: titles[0] || null,
    hasViewport: /name\s*=\s*["']?viewport/i.test(html),
    hasMetaDescription: /name\s*=\s*["']?description/i.test(html),
    hasMetaKeywords: /name\s*=\s*["']?keywords/i.test(html),
    hasLangAttr: /<html[^>]+\blang\s*=/i.test(html),
    hasOgTags: /property\s*=\s*["']og:/i.test(html),
    hasFavicon: /rel\s*=\s*["']?(shortcut icon|icon)/i.test(html),
    doctypeCount: (lower.match(/<!doctype\s+html/gi) || []).length,
    htmlTagCount: (lower.match(/<html\b/gi) || []).length,
    headTagCount: (lower.match(/<head\b/gi) || []).length,
    bodyTagCount: (lower.match(/<body\b/gi) || []).length,
    charsetMeta: /charset\s*=\s*["']?([\w-]+)/i.exec(html)?.[1] || null,
    contentTypeCharset: /charset=([\w-]+)/i.exec(contentType || '')?.[1] || null,
    tables: (lower.match(/<table\b/gi) || []).length,
    deprecatedTags: (lower.match(/<(center|font|marquee|blink)\b/gi) || []).length,
    alignAttrs: (lower.match(/\balign\s*=/gi) || []).length,
    inlineStyles: (lower.match(/\bstyle\s*=\s*["']/gi) || []).length,
    inlineScripts: [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].length,
    externalScripts: scripts,
    stylesheets: [...html.matchAll(/<link\b[^>]*rel\s*=\s*["']?stylesheet[^>]*href\s*=\s*["']?([^"'\s>]+)/gi)].map((m) => m[1]),
    iframes,
    images: imgs.length,
    imagesWithoutAlt: imgs.filter((i) => !/\balt\s*=/i.test(i)).length,
    imagesWithoutDimensions: imgs.filter((i) => !/\b(width|height)\s*=/i.test(i)).length,
    linksCount: links.length,
    externalUniqueHrefs: extHrefs,
    contentImages: contentImgs,
    contentText: centerText,
    hasH1: /<h1\b/i.test(html),
    hasForm: /<form\b/i.test(html),
    hasKostromakoncert: /kostromakoncert/i.test(html),
    hasCultureRu: /culture\.ru/i.test(html),
    hasAs2Redirect: /function\s+as2\s*\(/i.test(html),
    scriptRedirectTargets: [...html.matchAll(/window\.location\s*=\s*['"]([^'"]+)['"]/gi)].map((m) => m[1]),
  };
}

async function auditKvcInternal() {
  const base = 'http://www.kvc-kos.ru/';
  const results = [];
  for (const [rel, label] of KVC_PAGES) {
    const url = new URL(rel, base).toString();
    const res = await httpProbe(url, { timeout: 30_000 });
    if (!res.ok) {
      results.push({ rel, label, url, ok: false, error: res.error, chain: res.chain });
      log(`  internal ${rel}: ERROR ${res.error}`);
      continue;
    }
    const ct = res.headers['content-type'] || '';
    const { text, charset, encodingUsed } = decodeHtml(res.bodyBuffer, ct);
    const analysis = analyzeRawPage(text, ct);
    results.push({
      rel,
      label,
      url,
      ok: true,
      finalUrl: res.finalUrl,
      status: res.status,
      bytes: res.bytes,
      timeMs: res.timeMs,
      charsetDeclared: charset,
      encodingUsed,
      ...analysis,
    });
    log(`  internal ${rel}: ${res.status} ${res.bytes}b "${(analysis.title || '').slice(0, 60)}" viewport=${analysis.hasViewport} tables=${analysis.tables} doctypes=${analysis.doctypeCount}`);
  }

  // Проверка HTTPS для kvc-kos.ru
  const ssl = await probeSsl('www.kvc-kos.ru');
  let httpsProbe = null;
  if (!ssl.valid) {
    // что отдаёт https, если игнорировать сертификат
    const p = await httpProbe('https://www.kvc-kos.ru/', { timeout: 20_000 });
    httpsProbe = { ok: p.ok, status: p.status || null, error: p.error || null, finalUrl: p.finalUrl || null, bytes: p.bytes || null };
  }

  // Сводка по билетным операторам и виджетам в сыром HTML
  const allHtml = (await Promise.all(KVC_PAGES.map(async ([rel]) => {
    const r = await httpProbe(new URL(rel, base).toString(), { timeout: 30_000 });
    return r.ok ? decodeHtml(r.bodyBuffer, r.headers['content-type'] || '').text : '';
  }))).join('\n');
  const operatorPatterns = {
    'pro.culture.ru (виджет Пушкинской карты / Culture.ru)': /pro\.culture\.ru[^\s"'<>]*/i,
    'kostromakoncert.ru (билетный оператор «Кострома-Концерт»)': /kostromakoncert\.ru[^\s"'<>]*/gi,
    'QuickTickets': /quicktickets|qtickets/gi,
    'Radario': /radario/gi,
    'Ticketscloud': /ticketscloud/gi,
    'Яндекс.Афиша': /afisha\.yandex|tickets\.yandex/gi,
    'Kassir.ru': /kassir\.ru/gi,
    'Google Forms': /docs\.google\.com\/forms[^\s"'<>]*/gi,
    'phpBB': /phpbb/gi,
    'LiveInternet': /liveinternet/gi,
    'Mail.ru top': /top\.mail\.ru|rating@mail\.ru/gi,
    'Яндекс.Метрика': /metrika|mc\.yandex/gi,
    'Google Analytics': /gtag\(|googletagmanager|google-analytics/gi,
    'culturaltracking.ru (пиксель)': /culturaltracking\.ru/gi,
  };
  const rawOperators = {};
  for (const [name, re] of Object.entries(operatorPatterns)) {
    const found = uniq(allHtml.match(re) || []).slice(0, 5);
    if (found.length) rawOperators[name] = found;
  }

  return { ssl, httpsProbe, pages: results, rawOperators };
}

// ---------------------------------------------------------------------------
// Основной аудит одного сайта в браузере
// ---------------------------------------------------------------------------

async function auditSite(browser, site) {
  const slug = site.slug;
  const out = {
    slug,
    role: site.role,
    name: site.name,
    inputUrl: site.url,
    startedAt: new Date().toISOString(),
    browser: { desktop: {}, mobile: {} },
  };

  // 1. HTTP-проба без браузера: цепочка редиректов, заголовки
  const probe = await httpProbe(site.url);
  out.http = {
    ok: probe.ok,
    error: probe.error || null,
    finalUrl: probe.finalUrl || null,
    status: probe.status || null,
    chain: probe.chain || [],
    timeMs: probe.timeMs || null,
    bytes: probe.bytes || null,
    headers: probe.headers || null,
  };
  log(`${slug}: HTTP ${probe.ok ? probe.status : probe.error} chain=${(probe.chain || []).map((c) => c.status).join('>')}`);

  // 2. SSL-проба
  let host = '';
  try {
    host = new URL(probe.finalUrl || site.url).hostname;
  } catch {
    host = '';
  }
  out.ssl = host ? await probeSsl(host) : null;
  if (out.http.finalUrl && out.http.finalUrl.startsWith('http://')) {
    // сайт остался на HTTP — отдельно проверяем, доступен ли HTTPS
    out.sslForHttpHost = host ? await probeSsl(host) : null;
    const httpsRes = await httpProbe(out.http.finalUrl.replace(/^http:/, 'https:'), { timeout: 20_000 });
    out.httpsAvailable = { ok: httpsRes.ok, status: httpsRes.status || null, error: httpsRes.error || null };
  }

  // 3. Десктоп
  const desktopCtx = await browser.newContext({
    viewport: DESKTOP,
    userAgent: USER_AGENT,
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
    ignoreHTTPSErrors: true,
    deviceScaleFactor: 1,
    javaScriptEnabled: true,
    acceptDownloads: false,
  });
  const dPage = await desktopCtx.newPage();
  dPage.setDefaultTimeout(NAV_TIMEOUT);
  dPage.setDefaultNavigationTimeout(NAV_TIMEOUT);
  const dConsole = { errors: [], warnings: [] };
  const dFailed = [];
  const dDocResponses = [];
  const dAllResponses = { count: 0, byType: {} };
  dPage.on('console', (m) => {
    if (m.type() === 'error' && dConsole.errors.length < 25) dConsole.errors.push(m.text().slice(0, 240));
    if (m.type() === 'warning' && dConsole.warnings.length < 10) dConsole.warnings.push(m.text().slice(0, 200));
  });
  dPage.on('pageerror', (e) => {
    if (dConsole.errors.length < 25) dConsole.errors.push('pageerror: ' + String(e.message || e).slice(0, 240));
  });
  dPage.on('requestfailed', (r) => {
    if (dFailed.length < 25) dFailed.push({ url: r.url().slice(0, 200), error: r.failure()?.errorText || 'failed', type: r.resourceType() });
  });
  dPage.on('response', (res) => {
    dAllResponses.count += 1;
    const t = res.request().resourceType();
    dAllResponses.byType[t] = (dAllResponses.byType[t] || 0) + 1;
    if (res.request().resourceType() === 'document' && res.frame() === dPage.mainFrame()) {
      dDocResponses.push({ url: res.url(), status: res.status(), location: res.headers()['location'] || null });
    }
  });
  dPage.on('dialog', (d) => d.dismiss().catch(() => {}));

  const dStart = Date.now();
  let dGotoOk = false;
  let dError = null;
  let dNavResponse = null;
  try {
    dNavResponse = await dPage.goto(site.url, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
    dGotoOk = true;
    const tDom = Date.now() - dStart;
    try {
      await dPage.waitForLoadState('load', { timeout: 20_000 });
    } catch {
      /* load не наступил — фиксируем ниже */
    }
    const tLoad = Date.now() - dStart;
    await dPage.waitForTimeout(SETTLE_MS);
    out.browser.desktop.tAbs = { domContentLoadedMs: tDom, loadMs: tLoad, settledAtMs: Date.now() - dStart };
  } catch (e) {
    dError = String(e.message || e).slice(0, 400);
    out.browser.desktop.tAbs = { error: dError, elapsedMs: Date.now() - dStart };
  }

  out.browser.desktop.gotoOk = dGotoOk;
  out.browser.desktop.error = dError;
  out.browser.desktop.docResponses = dDocResponses;
  out.browser.desktop.navResponse = dNavResponse
    ? {
        status: dNavResponse.status(),
        url: dNavResponse.url(),
        serverAddr: dNavResponse.serverAddr ? await dNavResponse.serverAddr().catch(() => null) : null,
        headers: await dNavResponse.allHeaders().catch(() => ({})),
      }
    : null;
  out.browser.desktop.resourceStats = dAllResponses;

  if (dGotoOk) {
    try {
      out.browser.desktop.screenshot = path.relative(ROOT, path.join(SCREENSHOT_DIR, `${slug}-desktop.png`)).replace(/\\/g, '/');
      await dPage.screenshot({ path: path.join(SCREENSHOT_DIR, `${slug}-desktop.png`), animations: 'disabled', caret: 'hide' });
      if (site.fullPage) {
        out.browser.desktop.fullPageScreenshot = path.relative(ROOT, path.join(SCREENSHOT_DIR, `${slug}-full.png`)).replace(/\\/g, '/');
        await dPage.screenshot({ path: path.join(SCREENSHOT_DIR, `${slug}-full.png`), fullPage: true, animations: 'disabled', caret: 'hide' });
      }
    } catch (e) {
      out.browser.desktop.screenshotError = String(e.message || e).slice(0, 300);
    }
    try {
      const data = await dPage.evaluate(collectDesktopInPage);
      out.browser.desktop.data = data;
    } catch (e) {
      out.browser.desktop.collectError = String(e.message || e).slice(0, 400);
    }
    out.browser.desktop.finalUrl = dPage.url();
    out.browser.desktop.pageSize = await dPage
      .evaluate(() => ({
        scrollHeight: Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0),
        scrollWidth: Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0),
      }))
      .catch(() => null);
  }
  out.browser.desktop.console = dConsole;
  out.browser.desktop.failedRequests = dFailed;
  await desktopCtx.close();

  // 4. Мобильный проход (viewport 390x844)
  const mobileCtx = await browser.newContext({
    viewport: MOBILE,
    userAgent: USER_AGENT,
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
    ignoreHTTPSErrors: true,
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const mPage = await mobileCtx.newPage();
  mPage.setDefaultTimeout(NAV_TIMEOUT);
  mPage.setDefaultNavigationTimeout(NAV_TIMEOUT);
  const mConsoleErrors = [];
  const mFailed = [];
  mPage.on('console', (m) => {
    if (m.type() === 'error' && mConsoleErrors.length < 15) mConsoleErrors.push(m.text().slice(0, 220));
  });
  mPage.on('requestfailed', (r) => {
    if (mFailed.length < 15) mFailed.push({ url: r.url().slice(0, 180), error: r.failure()?.errorText || 'failed' });
  });
  mPage.on('dialog', (d) => d.dismiss().catch(() => {}));

  const mStart = Date.now();
  let mGotoOk = false;
  let mError = null;
  try {
    await mPage.goto(site.url, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
    mGotoOk = true;
    try {
      await mPage.waitForLoadState('load', { timeout: 20_000 });
    } catch {
      /* noop */
    }
    const tLoad = Date.now() - mStart;
    await mPage.waitForTimeout(SETTLE_MS);
    out.browser.mobile.tAbs = { loadMs: tLoad, settledAtMs: Date.now() - mStart };
  } catch (e) {
    mError = String(e.message || e).slice(0, 400);
    out.browser.mobile.tAbs = { error: mError, elapsedMs: Date.now() - mStart };
  }
  out.browser.mobile.gotoOk = mGotoOk;
  out.browser.mobile.error = mError;

  if (mGotoOk) {
    try {
      await mPage.screenshot({ path: path.join(SCREENSHOT_DIR, `${slug}-mobile.png`), animations: 'disabled', caret: 'hide' });
      out.browser.mobile.screenshot = path.relative(ROOT, path.join(SCREENSHOT_DIR, `${slug}-mobile.png`)).replace(/\\/g, '/');
    } catch (e) {
      out.browser.mobile.screenshotError = String(e.message || e).slice(0, 300);
    }
    try {
      out.browser.mobile.data = await mPage.evaluate(collectMobileInPage);
    } catch (e) {
      out.browser.mobile.collectError = String(e.message || e).slice(0, 400);
    }
    out.browser.mobile.finalUrl = mPage.url();
  }
  out.browser.mobile.consoleErrors = mConsoleErrors;
  out.browser.mobile.failedRequests = mFailed;
  await mobileCtx.close();

  out.finishedAt = new Date().toISOString();
  return out;
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const executablePath = findBrowserExecutable();
  if (!executablePath) {
    console.error('Не найден установленный Chrome/Edge. Укажите путь через переменную окружения BROWSER_PATH.');
    process.exit(1);
  }
  const browserVersion = (() => {
    try {
      const m = /(\d+\.\d+\.\d+\.\d+)/.exec(executablePath) || null;
      return m ? m[1] : null;
    } catch {
      return null;
    }
  })();
  log('Браузер:', executablePath, browserVersion || '');

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--disable-blink-features=AutomationControlled', '--ignore-certificate-errors', '--hide-scrollbars'],
    ignoreDefaultArgs: ['--enable-automation'],
  });

  const report = {
    meta: {
      generatedAt: new Date().toISOString(),
      node: process.version,
      playwrightCore: (() => {
        try {
          return JSON.parse(fs.readFileSync(path.join(__dirname, 'node_modules', 'playwright-core', 'package.json'), 'utf8')).version;
        } catch {
          return null;
        }
      })(),
      browserExecutable: executablePath,
      browserVersion: await Promise.resolve(browser.version()).catch(() => null) || browserVersion,
      userAgent: USER_AGENT,
      viewports: { desktop: DESKTOP, mobile: MOBILE },
      navigationTimeoutMs: NAV_TIMEOUT,
      settleMs: SETTLE_MS,
    },
    sites: [],
  };

  for (const site of SITES) {
    log(`\n=== ${site.slug} :: ${site.url}`);
    try {
      const r = await auditSite(browser, site);
      report.sites.push(r);
      const d = r.browser.desktop;
      const m = r.browser.mobile;
      log(
        `  desktop goto=${d.gotoOk} final=${d.finalUrl || '-'} title="${(d.data?.title || '').slice(0, 60)}" load=${d.tAbs?.loadMs ?? '-'}ms status=${d.navResponse?.status ?? '-'}`,
      );
      log(
        `  mobile goto=${m.gotoOk} hscroll=${m.data?.hasHorizontalScroll} overflow=${m.data?.overflowPx ?? '-'}px load=${m.tAbs?.loadMs ?? '-'}ms`,
      );
      if (d.data) {
        const apps = Object.keys(d.data.operators);
        const feats = Object.entries(d.data.features).filter(([, v]) => (v.textMentions || v.mentions || (v.links && v.links.length) || (v.inputs || 0) > 0 || (v.classHints || 0) > 0 || (v.selectOrButtons && v.selectOrButtons.length) || (v.evidence && v.evidence.length))).map(([k]) => k);
        log(`  stack: ${Object.entries(d.data.stackSignals).filter(([, v]) => v === true).map(([k]) => k).join(', ')}`);
        log(`  operators: ${apps.join(' | ') || '-'}`);
        log(`  features: ${feats.join(', ')}`);
      }
    } catch (e) {
      log(`  FAILED: ${e.stack || e}`);
      report.sites.push({ ...site, fatalError: String(e.stack || e) });
    }
  }

  log('\n=== Внутренние страницы kvc-kos.ru');
  try {
    report.kvc = await auditKvcInternal();
  } catch (e) {
    log('  kvc internal failed: ' + (e.stack || e));
    report.kvc = { error: String(e.stack || e) };
  }

  await browser.close();
  fs.writeFileSync(DATA_FILE, JSON.stringify(report, null, 2), 'utf8');
  log(`\nГотово. Данные: ${DATA_FILE}`);
  log(`Скриншоты: ${SCREENSHOT_DIR}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
