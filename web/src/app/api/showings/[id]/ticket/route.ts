import { NextResponse } from 'next/server';
import { getShowingWithEvent } from '@/lib/events-repo';
import { validateTicketAccess } from '@/lib/ticket-guard';

export const dynamic = 'force-dynamic';

/**
 * GET /api/showings/[id]/ticket — серверная проверка перехода к билетному оператору.
 * 200 — переход разрешён; 409 — билеты раскуплены или сеанс завершён;
 * 400 — ссылка ведёт не на домен оператора; 404 — сеанс не найден.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const showing = await getShowingWithEvent(id);
  if (!showing) {
    return NextResponse.json({ ok: false, code: 'NOT_FOUND', message: 'Сеанс не найден' }, { status: 404 });
  }

  const result = validateTicketAccess(showing, new Date());
  if (!result.ok) {
    return NextResponse.json(result, { status: result.status });
  }
  return NextResponse.json({
    ...result,
    showing: {
      id: showing.id,
      startsAt: showing.startsAt.toISOString(),
      priceMinRub: showing.priceMinRub,
      priceMaxRub: showing.priceMaxRub,
      eventTitle: showing.event.title,
    },
  });
}
