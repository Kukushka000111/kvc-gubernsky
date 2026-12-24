import { NextResponse } from 'next/server';
import { getEventDetails } from '@/lib/events-repo';

export const dynamic = 'force-dynamic';

/** GET /api/events/[slug] — карточка события со всеми сеансами и данными зала. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventDetails(slug);
  if (!event) {
    return NextResponse.json({ error: 'Мероприятие не найдено' }, { status: 404 });
  }
  return NextResponse.json(event);
}
