/**
 * Проверка перехода к билетному оператору (Правило 2 из AGENTS.md).
 *
 * Только этот модуль решает, можно ли отправить посетителя на страницу покупки:
 *  - сеанс должен быть в продаже (`status === 'on_sale'`) и ещё не начаться;
 *  - адрес должен вести по `https:` на домен из белого списка «Кострома-Концерт».
 */

export const TICKET_OPERATOR_NAME = 'Кострома-Концерт';
export const ALLOWED_TICKET_HOSTS = ['kostromakoncert.ru', 'www.kostromakoncert.ru'] as const;

export type ShowingAvailability = 'on_sale' | 'sold_out' | 'archived';

export interface TicketShowingInput {
  status: string;
  startsAt: Date | string;
  ticketUrl: string;
}

export type TicketDenialCode = 'SOLD_OUT' | 'ARCHIVED' | 'INVALID_OPERATOR';

export type TicketAccessResult =
  | { ok: true; operator: typeof TICKET_OPERATOR_NAME; ticketUrl: string }
  | { ok: false; code: TicketDenialCode; status: 409 | 400; message: string };

export const TICKET_MESSAGES = {
  SOLD_OUT: 'Билеты на этот сеанс раскуплены. Выберите другую дату.',
  ARCHIVED: 'Сеанс уже прошёл, продажа билетов закрыта.',
  INVALID_OPERATOR:
    'Ссылка на покупку не ведёт на сайт официального оператора «Кострома-Концерт». Переход заблокирован.',
} as const satisfies Record<TicketDenialCode, string>;

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/** Фактическое состояние сеанса с учётом текущего времени. */
export function getShowingAvailability(
  showing: Pick<TicketShowingInput, 'status' | 'startsAt'>,
  now: Date = new Date(),
): ShowingAvailability {
  const startsAt = toDate(showing.startsAt);
  if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() <= now.getTime()) return 'archived';
  if (showing.status === 'on_sale') return 'on_sale';
  if (showing.status === 'sold_out') return 'sold_out';
  return 'archived';
}

/** Проверяет, что адрес ведёт на официальный домен оператора по HTTPS. */
export function isAllowedTicketUrl(ticketUrl: string): URL | null {
  let url: URL;
  try {
    url = new URL(ticketUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (url.username || url.password || url.port) return null;
  if (!(ALLOWED_TICKET_HOSTS as readonly string[]).includes(url.hostname.toLowerCase())) {
    return null;
  }
  return url;
}

export function validateTicketAccess(
  showing: TicketShowingInput,
  now: Date = new Date(),
): TicketAccessResult {
  const availability = getShowingAvailability(showing, now);
  if (availability === 'archived') {
    return { ok: false, code: 'ARCHIVED', status: 409, message: TICKET_MESSAGES.ARCHIVED };
  }
  if (availability === 'sold_out') {
    return { ok: false, code: 'SOLD_OUT', status: 409, message: TICKET_MESSAGES.SOLD_OUT };
  }
  const url = isAllowedTicketUrl(showing.ticketUrl);
  if (!url) {
    return {
      ok: false,
      code: 'INVALID_OPERATOR',
      status: 400,
      message: TICKET_MESSAGES.INVALID_OPERATOR,
    };
  }
  return { ok: true, operator: TICKET_OPERATOR_NAME, ticketUrl: url.toString() };
}
