import { describe, expect, it } from 'vitest';
import {
  TICKET_OPERATOR_NAME,
  validateTicketAccess,
} from '../src/lib/ticket-guard';

const NOW = new Date('2026-12-24T12:00:00.000Z');
const FUTURE = new Date('2026-12-26T08:00:00.000Z');
const PAST = new Date('2026-12-20T15:00:00.000Z');

describe('ticket-guard: проверка перехода к билетному оператору', () => {
  it('разрешает переход для актуального сеанса on_sale на kostromakoncert.ru', () => {
    const url =
      'https://kostromakoncert.ru/shows/event/3702-Muzykalnaya-skazka-Zaklyatie-bolotnogo-tsarstva';
    const result = validateTicketAccess(
      { status: 'on_sale', startsAt: FUTURE, ticketUrl: url },
      NOW,
    );

    expect(result).toEqual({
      ok: true,
      operator: TICKET_OPERATOR_NAME,
      ticketUrl: url,
    });
  });

  it('разрешает переход на www.kostromakoncert.ru по HTTPS', () => {
    const url = 'https://www.kostromakoncert.ru/shows/event/3702';
    const result = validateTicketAccess(
      { status: 'on_sale', startsAt: FUTURE, ticketUrl: url },
      NOW,
    );

    expect(result.ok).toBe(true);
  });

  it('возвращает отказ 409 для сеанса со статусом sold_out', () => {
    const result = validateTicketAccess(
      {
        status: 'sold_out',
        startsAt: FUTURE,
        ticketUrl: 'https://kostromakoncert.ru/',
      },
      NOW,
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(409);
      expect(result.code).toBe('SOLD_OUT');
    }
  });

  it('возвращает отказ 409 для архивного или уже прошедшего сеанса', () => {
    const archivedByStatus = validateTicketAccess(
      {
        status: 'archived',
        startsAt: FUTURE,
        ticketUrl: 'https://kostromakoncert.ru/',
      },
      NOW,
    );
    expect(archivedByStatus.ok).toBe(false);
    if (!archivedByStatus.ok) {
      expect(archivedByStatus.status).toBe(409);
      expect(archivedByStatus.code).toBe('ARCHIVED');
    }

    const archivedByDate = validateTicketAccess(
      {
        status: 'on_sale',
        startsAt: PAST,
        ticketUrl: 'https://kostromakoncert.ru/',
      },
      NOW,
    );
    expect(archivedByDate.ok).toBe(false);
    if (!archivedByDate.ok) {
      expect(archivedByDate.status).toBe(409);
      expect(archivedByDate.code).toBe('ARCHIVED');
    }
  });

  it('возвращает отказ 400 при подмене домена на сторонний или использовании HTTP', () => {
    const foreignDomain = validateTicketAccess(
      {
        status: 'on_sale',
        startsAt: FUTURE,
        ticketUrl: 'https://evil-tickets.example/pay',
      },
      NOW,
    );
    expect(foreignDomain.ok).toBe(false);
    if (!foreignDomain.ok) {
      expect(foreignDomain.status).toBe(400);
      expect(foreignDomain.code).toBe('INVALID_OPERATOR');
    }

    const insecureHttp = validateTicketAccess(
      {
        status: 'on_sale',
        startsAt: FUTURE,
        ticketUrl: 'http://kostromakoncert.ru/shows/event/3702',
      },
      NOW,
    );
    expect(insecureHttp.ok).toBe(false);
    if (!insecureHttp.ok) {
      expect(insecureHttp.status).toBe(400);
      expect(insecureHttp.code).toBe('INVALID_OPERATOR');
    }
  });
});
