/**
 * Единая точка логики интерактивной афиши (Правило 1 из AGENTS.md).
 *
 * Здесь и только здесь находятся:
 *  - разбор и валидация query-параметров фильтрации;
 *  - расчёт быстрых периодов today / tomorrow / weekend в часовом поясе Europe/Moscow;
 *  - фильтрация мероприятий и группировка их сеансов в одну карточку;
 *  - живые счётчики для быстрых чипов и подбор «ближайших мероприятий».
 *
 * Все функции чистые: время передаётся аргументом `now`, база данных не используется.
 */

export const MOSCOW_TIME_ZONE = 'Europe/Moscow';
/** С 2014 года в Москве нет перехода на летнее время: UTC+3 круглый год. */
const MOSCOW_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const QUICK_PERIODS = ['today', 'tomorrow', 'weekend'] as const;
export type QuickPeriod = (typeof QUICK_PERIODS)[number];

export const SHOWING_STATUSES = ['on_sale', 'sold_out', 'archived'] as const;
export type ShowingStatus = (typeof SHOWING_STATUSES)[number];

export const MAX_QUERY_LENGTH = 100;

export const VALIDATION_MESSAGES = {
  dateFormat: 'Дата должна быть в формате ГГГГ-ММ-ДД',
  dateOrder: 'Дата начала периода не может быть позже даты окончания',
  maxPrice: 'Максимальная цена должна быть положительным числом',
  quick: 'Неизвестный быстрый период: допустимы today, tomorrow, weekend',
  category: 'Некорректный код жанра',
  pushkinCard: 'Параметр pushkinCard принимает значения true или false',
  query: `Поисковый запрос не может быть длиннее ${MAX_QUERY_LENGTH} символов`,
} as const;

// ---------------------------------------------------------------------------
// Типы входных данных (получаются из БД в events-repo.ts)
// ---------------------------------------------------------------------------

export interface ShowingRecord {
  id: string;
  startsAt: Date;
  priceMinRub: number;
  priceMaxRub: number;
  status: string;
  ticketUrl: string;
}

export interface CategoryRecord {
  slug: string;
  name: string;
}

export interface EventRecord {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  ageRating: string;
  pushkinCard: boolean;
  posterUrl: string;
  isFeatured: boolean;
  category: CategoryRecord;
  showings: ShowingRecord[];
}

// ---------------------------------------------------------------------------
// Разбор и валидация параметров
// ---------------------------------------------------------------------------

export type FilterField =
  | 'q'
  | 'quick'
  | 'dateFrom'
  | 'dateTo'
  | 'category'
  | 'maxPrice'
  | 'pushkinCard';

export interface EventFilters {
  q?: string;
  quick?: QuickPeriod;
  dateFrom?: string;
  dateTo?: string;
  category?: string;
  maxPrice?: number;
  pushkinCard?: boolean;
}

export type ParseFiltersResult =
  | { ok: true; filters: EventFilters }
  | { ok: false; status: 400; error: string; field: FilterField };

type ParamsInput =
  | URLSearchParams
  | Record<string, string | string[] | undefined>;

function readParam(params: ParamsInput, key: FilterField): string | undefined {
  let raw: string | string[] | undefined | null;
  if (params instanceof URLSearchParams) {
    raw = params.get(key);
  } else {
    raw = params[key];
  }
  if (Array.isArray(raw)) raw = raw[0];
  if (raw === undefined || raw === null) return undefined;
  const trimmed = raw.trim();
  return trimmed === '' ? undefined : trimmed;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Проверяет строку `YYYY-MM-DD`, включая существование даты (2026-02-30 — ошибка). */
export function isValidDateKey(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function fail(field: FilterField, error: string): ParseFiltersResult {
  return { ok: false, status: 400, error, field };
}

/** Разбирает и строго валидирует параметры фильтрации афиши. */
export function parseEventFilters(params: ParamsInput): ParseFiltersResult {
  const filters: EventFilters = {};

  const q = readParam(params, 'q');
  if (q !== undefined) {
    if (q.length > MAX_QUERY_LENGTH) return fail('q', VALIDATION_MESSAGES.query);
    filters.q = q;
  }

  const quick = readParam(params, 'quick');
  if (quick !== undefined) {
    if (!(QUICK_PERIODS as readonly string[]).includes(quick)) {
      return fail('quick', VALIDATION_MESSAGES.quick);
    }
    filters.quick = quick as QuickPeriod;
  }

  const dateFrom = readParam(params, 'dateFrom');
  if (dateFrom !== undefined) {
    if (!isValidDateKey(dateFrom)) return fail('dateFrom', VALIDATION_MESSAGES.dateFormat);
    filters.dateFrom = dateFrom;
  }

  const dateTo = readParam(params, 'dateTo');
  if (dateTo !== undefined) {
    if (!isValidDateKey(dateTo)) return fail('dateTo', VALIDATION_MESSAGES.dateFormat);
    filters.dateTo = dateTo;
  }

  // Строки YYYY-MM-DD сравниваются лексикографически так же, как даты.
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
    return fail('dateFrom', VALIDATION_MESSAGES.dateOrder);
  }

  const category = readParam(params, 'category');
  if (category !== undefined) {
    if (!/^[a-z0-9-]{1,40}$/.test(category)) {
      return fail('category', VALIDATION_MESSAGES.category);
    }
    filters.category = category;
  }

  const maxPrice = readParam(params, 'maxPrice');
  if (maxPrice !== undefined) {
    // Number('') и Number(' ') дают 0, поэтому сначала проверяем формат строки.
    if (!/^-?\d+(\.\d+)?$/.test(maxPrice)) {
      return fail('maxPrice', VALIDATION_MESSAGES.maxPrice);
    }
    const value = Number(maxPrice);
    if (!Number.isFinite(value) || value < 0) {
      return fail('maxPrice', VALIDATION_MESSAGES.maxPrice);
    }
    filters.maxPrice = value;
  }

  const pushkinCard = readParam(params, 'pushkinCard');
  if (pushkinCard !== undefined) {
    if (pushkinCard === 'true' || pushkinCard === '1') filters.pushkinCard = true;
    else if (pushkinCard !== 'false' && pushkinCard !== '0') {
      return fail('pushkinCard', VALIDATION_MESSAGES.pushkinCard);
    }
  }

  return { ok: true, filters };
}

// ---------------------------------------------------------------------------
// Даты в часовом поясе Europe/Moscow
// ---------------------------------------------------------------------------

export interface DateRange {
  /** Включительно */
  from: Date;
  /** Не включительно */
  to: Date;
}

/** Календарная дата `YYYY-MM-DD` момента `date` по московскому времени. */
export function moscowDateKey(date: Date): string {
  const shifted = new Date(date.getTime() + MOSCOW_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

/** Момент начала суток (00:00 МСК) для даты `YYYY-MM-DD`. */
export function moscowDayStart(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) - MOSCOW_OFFSET_MS);
}

/** Момент времени для даты `YYYY-MM-DD` и часов/минут по Москве. */
export function moscowDateTime(dateKey: string, hours: number, minutes = 0): Date {
  return new Date(moscowDayStart(dateKey).getTime() + (hours * 60 + minutes) * 60 * 1000);
}

export function addDaysToKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * DAY_MS).toISOString().slice(0, 10);
}

/** День недели по Москве: 0 — воскресенье, 6 — суббота. */
export function moscowWeekday(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Суббота ближайших (или текущих) выходных. */
export function weekendStartKey(now: Date): string {
  const today = moscowDateKey(now);
  const weekday = moscowWeekday(today);
  if (weekday === 6) return today;
  if (weekday === 0) return addDaysToKey(today, -1);
  return addDaysToKey(today, 6 - weekday);
}

/** Интервал быстрого периода. Прошедшая часть текущих суток отсекается. */
export function quickPeriodRange(period: QuickPeriod, now: Date): DateRange {
  const today = moscowDateKey(now);
  let range: DateRange;
  switch (period) {
    case 'today':
      range = { from: moscowDayStart(today), to: moscowDayStart(addDaysToKey(today, 1)) };
      break;
    case 'tomorrow':
      range = {
        from: moscowDayStart(addDaysToKey(today, 1)),
        to: moscowDayStart(addDaysToKey(today, 2)),
      };
      break;
    case 'weekend': {
      const saturday = weekendStartKey(now);
      range = { from: moscowDayStart(saturday), to: moscowDayStart(addDaysToKey(saturday, 2)) };
      break;
    }
  }
  if (range.from < now) range.from = now;
  return range;
}

/** Итоговый интервал по фильтрам: пересечение быстрого периода и dateFrom/dateTo. */
export function resolveDateRange(filters: EventFilters, now: Date): DateRange | null {
  let from: Date = now;
  let to: Date | null = null;

  if (filters.quick) {
    const quick = quickPeriodRange(filters.quick, now);
    from = quick.from;
    to = quick.to;
  }
  if (filters.dateFrom) {
    const start = moscowDayStart(filters.dateFrom);
    if (start > from) from = start;
  }
  if (filters.dateTo) {
    const end = moscowDayStart(addDaysToKey(filters.dateTo, 1));
    if (to === null || end < to) to = end;
  }
  if (to === null) return { from, to: new Date(8.64e15) };
  return { from, to };
}

// ---------------------------------------------------------------------------
// Группировка сеансов
// ---------------------------------------------------------------------------

export interface ShowingSummary {
  id: string;
  startsAt: string;
  priceMinRub: number;
  priceMaxRub: number;
  status: ShowingStatus;
}

export interface EventCard {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  ageRating: string;
  pushkinCard: boolean;
  posterUrl: string;
  isFeatured: boolean;
  category: CategoryRecord;
  nextShowing: ShowingSummary;
  showingsCount: number;
  minPriceRub: number;
  hasAvailableShowings: boolean;
}

function normalizeStatus(status: string): ShowingStatus {
  return (SHOWING_STATUSES as readonly string[]).includes(status)
    ? (status as ShowingStatus)
    : 'archived';
}

/** Предстоящий сеанс: ещё не начался и не перенесён в архив. */
export function isUpcomingShowing(showing: ShowingRecord, now: Date): boolean {
  return showing.startsAt.getTime() > now.getTime() && normalizeStatus(showing.status) !== 'archived';
}

export function sortByStart<T extends { startsAt: Date }>(showings: readonly T[]): T[] {
  return [...showings].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/** Ближайший сеанс из переданных (в продаже приоритетнее, если они есть). */
export function nextShowing(showings: readonly ShowingRecord[]): ShowingRecord | null {
  const sorted = sortByStart(showings);
  return sorted.find((s) => s.status === 'on_sale') ?? sorted[0] ?? null;
}

export function showingsCount(showings: readonly ShowingRecord[]): number {
  return showings.length;
}

export function minPriceRub(showings: readonly ShowingRecord[]): number | null {
  if (showings.length === 0) return null;
  return Math.min(...showings.map((s) => s.priceMinRub));
}

export function hasAvailableShowings(showings: readonly ShowingRecord[]): boolean {
  return showings.some((s) => s.status === 'on_sale');
}

function toSummary(showing: ShowingRecord): ShowingSummary {
  return {
    id: showing.id,
    startsAt: showing.startsAt.toISOString(),
    priceMinRub: showing.priceMinRub,
    priceMaxRub: showing.priceMaxRub,
    status: normalizeStatus(showing.status),
  };
}

/** Собирает одну карточку афиши из мероприятия и подходящих под фильтр сеансов. */
export function groupEventShowings(
  event: EventRecord,
  showings: readonly ShowingRecord[],
): EventCard | null {
  const next = nextShowing(showings);
  const minPrice = minPriceRub(showings);
  if (!next || minPrice === null) return null;
  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    subtitle: event.subtitle,
    ageRating: event.ageRating,
    pushkinCard: event.pushkinCard,
    posterUrl: event.posterUrl,
    isFeatured: event.isFeatured,
    category: event.category,
    nextShowing: toSummary(next),
    showingsCount: showingsCount(showings),
    minPriceRub: minPrice,
    hasAvailableShowings: hasAvailableShowings(showings),
  };
}

// ---------------------------------------------------------------------------
// Фильтрация, счётчики, ближайшие мероприятия
// ---------------------------------------------------------------------------

function normalizeText(value: string): string {
  return value.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
}

function matchesEventLevel(event: EventRecord, filters: EventFilters): boolean {
  if (filters.category && event.category.slug !== filters.category) return false;
  if (filters.pushkinCard && !event.pushkinCard) return false;
  if (filters.q) {
    const needle = normalizeText(filters.q);
    const haystack = normalizeText(
      [event.title, event.subtitle ?? '', event.description, event.category.name].join(' '),
    );
    if (!haystack.includes(needle)) return false;
  }
  return true;
}

function matchingShowings(
  event: EventRecord,
  filters: EventFilters,
  range: DateRange | null,
  now: Date,
): ShowingRecord[] {
  return event.showings.filter((showing) => {
    if (!isUpcomingShowing(showing, now)) return false;
    if (range && (showing.startsAt < range.from || showing.startsAt >= range.to)) return false;
    if (filters.maxPrice !== undefined && showing.priceMinRub > filters.maxPrice) return false;
    return true;
  });
}

/** Применяет фильтры и возвращает сгруппированные карточки, отсортированные по ближайшему сеансу. */
export function filterEvents(
  events: readonly EventRecord[],
  filters: EventFilters,
  now: Date,
): EventCard[] {
  const range = resolveDateRange(filters, now);
  const cards: EventCard[] = [];
  for (const event of events) {
    if (!matchesEventLevel(event, filters)) continue;
    const card = groupEventShowings(event, matchingShowings(event, filters, range, now));
    if (card) cards.push(card);
  }
  return cards.sort(
    (a, b) => Date.parse(a.nextShowing.startsAt) - Date.parse(b.nextShowing.startsAt),
  );
}

export interface EventCounters {
  today: number;
  tomorrow: number;
  weekend: number;
  total: number;
}

/** Живые счётчики для чипов: число мероприятий (не сеансов) в каждом периоде. */
export function computeCounters(events: readonly EventRecord[], now: Date): EventCounters {
  return {
    today: filterEvents(events, { quick: 'today' }, now).length,
    tomorrow: filterEvents(events, { quick: 'tomorrow' }, now).length,
    weekend: filterEvents(events, { quick: 'weekend' }, now).length,
    total: filterEvents(events, {}, now).length,
  };
}

/** Ближайшие мероприятия с билетами в продаже — для пустого результата поиска. */
export function nearestAvailableEvents(
  events: readonly EventRecord[],
  now: Date,
  limit = 3,
): EventCard[] {
  return filterEvents(events, {}, now)
    .filter((card) => card.hasAvailableShowings)
    .slice(0, limit);
}

/** «1 мероприятие», «2 мероприятия», «5 мероприятий». */
export function pluralEvents(count: number): string {
  const mod10 = Math.abs(count) % 10;
  const mod100 = Math.abs(count) % 100;
  let word = 'мероприятий';
  if (mod10 === 1 && mod100 !== 11) word = 'мероприятие';
  else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) word = 'мероприятия';
  return `${count} ${word}`;
}

export interface EventsSummary {
  total: number;
  pushkinCard: number;
  text: string;
}

/** Сводка по текущей выборке: общее число мероприятий и сколько из них по Пушкинской карте. */
export function summarizeEvents(
  items: readonly Pick<EventCard, 'pushkinCard'>[],
): EventsSummary {
  const total = items.length;
  const pushkinCard = items.filter((item) => item.pushkinCard).length;
  const base = `Найдено ${pluralEvents(total)}`;
  return {
    total,
    pushkinCard,
    text: pushkinCard > 0 ? `${base} · по Пушкинской карте: ${pushkinCard}` : base,
  };
}

export interface EventsResponse {
  items: EventCard[];
  total: number;
  summary: EventsSummary;
  counters: EventCounters;
  appliedFilters: EventFilters;
  fallbackItems: EventCard[];
}

/** Полный ответ для GET /api/events. */
export function queryEvents(
  events: readonly EventRecord[],
  filters: EventFilters,
  now: Date,
): EventsResponse {
  const items = filterEvents(events, filters, now);
  return {
    items,
    total: items.length,
    summary: summarizeEvents(items),
    counters: computeCounters(events, now),
    appliedFilters: filters,
    fallbackItems: items.length === 0 ? nearestAvailableEvents(events, now, 3) : [],
  };
}
