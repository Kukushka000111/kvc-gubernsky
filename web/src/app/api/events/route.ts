import { NextResponse, type NextRequest } from 'next/server';
import { getEvents } from '@/lib/events-repo';

export const dynamic = 'force-dynamic';

/** GET /api/events — афиша с фильтрами, группировкой сеансов и счётчиками. */
export async function GET(request: NextRequest) {
  const result = await getEvents(request.nextUrl.searchParams);
  if (!result.ok) {
    return NextResponse.json({ error: result.error, field: result.field }, { status: 400 });
  }
  return NextResponse.json(result.data);
}
