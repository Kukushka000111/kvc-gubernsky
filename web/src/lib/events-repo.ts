import 'server-only';
import { prisma } from './prisma';
import {
  parseEventFilters,
  queryEvents,
  type EventRecord,
  type EventsResponse,
  type FilterField,
} from './event-query';
import { getShowingAvailability, type ShowingAvailability } from './ticket-guard';

/**
 * Слой доступа к данным. Здесь нет правил фильтрации — только загрузка записей из БД
 * и передача их в чистые функции event-query.ts / ticket-guard.ts.
 */

export async function loadEventRecords(): Promise<EventRecord[]> {
  const events = await prisma.event.findMany({
    include: {
      category: { select: { slug: true, name: true } },
      showings: { orderBy: { startsAt: 'asc' } },
    },
    orderBy: { title: 'asc' },
  });
  return events.map((event) => ({
    id: event.id,
    slug: event.slug,
    title: event.title,
    subtitle: event.subtitle,
    description: event.description,
    ageRating: event.ageRating,
    pushkinCard: event.pushkinCard,
    posterUrl: event.posterUrl,
    isFeatured: event.isFeatured,
    category: event.category,
    showings: event.showings.map((s) => ({
      id: s.id,
      startsAt: s.startsAt,
      priceMinRub: s.priceMinRub,
      priceMaxRub: s.priceMaxRub,
      status: s.status,
      ticketUrl: s.ticketUrl,
    })),
  }));
}

export type EventsResult =
  | { ok: true; data: EventsResponse }
  | { ok: false; status: 400; error: string; field: FilterField };

/** Общая точка для GET /api/events и серверного рендера главной страницы. */
export async function getEvents(
  params: URLSearchParams | Record<string, string | string[] | undefined>,
  now: Date = new Date(),
): Promise<EventsResult> {
  const parsed = parseEventFilters(params);
  if (!parsed.ok) return parsed;
  const records = await loadEventRecords();
  return { ok: true, data: queryEvents(records, parsed.filters, now) };
}

export async function getCategories() {
  return prisma.category.findMany({ select: { slug: true, name: true }, orderBy: { name: 'asc' } });
}

export interface EventShowingDto {
  id: string;
  startsAt: string;
  priceMinRub: number;
  priceMaxRub: number;
  status: string;
  availability: ShowingAvailability;
}

export interface EventDetailsDto {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  ageRating: string;
  pushkinCard: boolean;
  posterUrl: string;
  category: { slug: string; name: string };
  hall: {
    id: string;
    name: string;
    capacityTotal: number;
    capacityParterre: number;
    capacityBalcony: number;
    stageWidthM: number;
    stageDepthM: number;
    description: string;
  };
  showings: EventShowingDto[];
}

/** Карточка события со всеми сеансами (включая завершённые) и данными зала. */
export async function getEventDetails(
  slug: string,
  now: Date = new Date(),
): Promise<EventDetailsDto | null> {
  const event = await prisma.event.findUnique({
    where: { slug },
    include: {
      category: { select: { slug: true, name: true } },
      hall: true,
      showings: { orderBy: { startsAt: 'asc' } },
    },
  });
  if (!event) return null;
  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    subtitle: event.subtitle,
    description: event.description,
    ageRating: event.ageRating,
    pushkinCard: event.pushkinCard,
    posterUrl: event.posterUrl,
    category: event.category,
    hall: {
      id: event.hall.id,
      name: event.hall.name,
      capacityTotal: event.hall.capacityTotal,
      capacityParterre: event.hall.capacityParterre,
      capacityBalcony: event.hall.capacityBalcony,
      stageWidthM: event.hall.stageWidthM,
      stageDepthM: event.hall.stageDepthM,
      description: event.hall.description,
    },
    // ticketUrl намеренно не отдаётся: адрес перехода выдаёт только /api/showings/[id]/ticket.
    showings: event.showings.map((s) => ({
      id: s.id,
      startsAt: s.startsAt.toISOString(),
      priceMinRub: s.priceMinRub,
      priceMaxRub: s.priceMaxRub,
      status: s.status,
      availability: getShowingAvailability(s, now),
    })),
  };
}

export async function getShowingWithEvent(id: string) {
  return prisma.showing.findUnique({
    where: { id },
    include: { event: { select: { title: true, slug: true } } },
  });
}

export async function getMainHall() {
  return prisma.hall.findFirst({ orderBy: { capacityTotal: 'desc' } });
}
