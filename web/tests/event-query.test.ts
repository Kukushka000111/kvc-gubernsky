import { describe, expect, it } from 'vitest';
import {
  VALIDATION_MESSAGES,
  filterEvents,
  moscowDateTime,
  parseEventFilters,
  pluralEvents,
  queryEvents,
  summarizeEvents,
  type EventRecord,
} from '../src/lib/event-query';

// Фиксированное «сейчас»: четверг, 24 декабря 2026, 10:00 МСК.
const NOW = moscowDateTime('2026-12-24', 10, 0);

const SAMPLE_EVENTS: EventRecord[] = [
  {
    id: 'evt-zaklyatie',
    slug: 'zaklyatie-bolotnogo-tsarstva',
    title: 'Заклятие болотного царства',
    subtitle: 'Музыкальная сказка',
    description: 'Новогодняя музыкальная сказка для всей семьи.',
    ageRating: '0+',
    pushkinCard: false,
    posterUrl: '/posters/zaklyatie-bolotnogo-tsarstva.svg',
    isFeatured: true,
    category: { slug: 'kids', name: 'Детям' },
    showings: [
      {
        id: 'zak-1',
        startsAt: moscowDateTime('2026-12-25', 11, 0),
        priceMinRub: 600,
        priceMaxRub: 800,
        status: 'on_sale',
        ticketUrl: 'https://kostromakoncert.ru/shows/event/3702-Muzykalnaya-skazka-Zaklyatie-bolotnogo-tsarstva',
      },
      {
        id: 'zak-2',
        startsAt: moscowDateTime('2026-12-26', 11, 0),
        priceMinRub: 500,
        priceMaxRub: 500,
        status: 'on_sale',
        ticketUrl: 'https://kostromakoncert.ru/shows/event/3702-Muzykalnaya-skazka-Zaklyatie-bolotnogo-tsarstva',
      },
      {
        id: 'zak-3',
        startsAt: moscowDateTime('2026-12-26', 14, 0),
        priceMinRub: 550,
        priceMaxRub: 700,
        status: 'on_sale',
        ticketUrl: 'https://kostromakoncert.ru/shows/event/3702-Muzykalnaya-skazka-Zaklyatie-bolotnogo-tsarstva',
      },
      {
        id: 'zak-4',
        startsAt: moscowDateTime('2026-12-27', 11, 0),
        priceMinRub: 500,
        priceMaxRub: 500,
        status: 'on_sale',
        ticketUrl: 'https://kostromakoncert.ru/shows/event/3702-Muzykalnaya-skazka-Zaklyatie-bolotnogo-tsarstva',
      },
      {
        id: 'zak-5',
        startsAt: moscowDateTime('2027-01-02', 11, 0),
        priceMinRub: 500,
        priceMaxRub: 500,
        status: 'on_sale',
        ticketUrl: 'https://kostromakoncert.ru/shows/event/3702-Muzykalnaya-skazka-Zaklyatie-bolotnogo-tsarstva',
      },
      {
        id: 'zak-6',
        startsAt: moscowDateTime('2027-01-03', 11, 0),
        priceMinRub: 500,
        priceMaxRub: 500,
        status: 'on_sale',
        ticketUrl: 'https://kostromakoncert.ru/shows/event/3702-Muzykalnaya-skazka-Zaklyatie-bolotnogo-tsarstva',
      },
    ],
  },
  {
    id: 'evt-shchelkunchik',
    slug: 'shchelkunchik',
    title: 'Щелкунчик',
    subtitle: 'Балет П. И. Чайковского',
    description: 'Классический балет в двух действиях.',
    ageRating: '6+',
    pushkinCard: true,
    posterUrl: '/posters/shchelkunchik.svg',
    isFeatured: false,
    category: { slug: 'classic', name: 'Классика' },
    showings: [
      {
        id: 'shch-1',
        startsAt: moscowDateTime('2026-12-24', 19, 0),
        priceMinRub: 1500,
        priceMaxRub: 3500,
        status: 'on_sale',
        ticketUrl: 'https://kostromakoncert.ru/',
      },
    ],
  },
  {
    id: 'evt-sluzhebnyj',
    slug: 'sluzhebnyj-roman',
    title: 'Служебный роман',
    subtitle: 'Спектакль',
    description: 'Лирическая комедия.',
    ageRating: '12+',
    pushkinCard: true,
    posterUrl: '/posters/sluzhebnyj-roman.svg',
    isFeatured: false,
    category: { slug: 'performances', name: 'Спектакли' },
    showings: [
      {
        id: 'showing-archived-demo',
        startsAt: moscowDateTime('2026-12-23', 18, 0),
        priceMinRub: 1200,
        priceMaxRub: 2500,
        status: 'archived',
        ticketUrl: 'https://kostromakoncert.ru/',
      },
      {
        id: 'sluzh-2',
        startsAt: moscowDateTime('2027-01-03', 18, 0),
        priceMinRub: 1200,
        priceMaxRub: 2500,
        status: 'on_sale',
        ticketUrl: 'https://kostromakoncert.ru/',
      },
    ],
  },
];

describe('event-query: группировка сеансов и фильтрация', () => {
  it('группирует 6 сеансов «Заклятие болотного царства» в одну карточку с минимальной ценой и ближайшим сеансом', () => {
    const cards = filterEvents(SAMPLE_EVENTS, { q: 'Заклятие' }, NOW);

    expect(cards).toHaveLength(1);
    expect(cards[0].slug).toBe('zaklyatie-bolotnogo-tsarstva');
    expect(cards[0].showingsCount).toBe(6);
    expect(cards[0].minPriceRub).toBe(500);
    expect(cards[0].nextShowing.id).toBe('zak-1');
    expect(cards[0].hasAvailableShowings).toBe(true);
  });

  it('фильтрует по жанру, максимальной цене и Пушкинской карте', () => {
    const byCategory = filterEvents(SAMPLE_EVENTS, { category: 'classic' }, NOW);
    expect(byCategory.map((e) => e.slug)).toEqual(['shchelkunchik']);

    const byPrice = filterEvents(SAMPLE_EVENTS, { maxPrice: 1200 }, NOW);
    expect(byPrice.map((e) => e.slug)).toEqual(['zaklyatie-bolotnogo-tsarstva', 'sluzhebnyj-roman']);

    const byPushkin = filterEvents(SAMPLE_EVENTS, { pushkinCard: true }, NOW);
    expect(byPushkin.map((e) => e.slug)).toEqual(['shchelkunchik', 'sluzhebnyj-roman']);

    const combined = filterEvents(
      SAMPLE_EVENTS,
      { pushkinCard: true, maxPrice: 1300 },
      NOW,
    );
    expect(combined.map((e) => e.slug)).toEqual(['sluzhebnyj-roman']);
  });

  it('рассчитывает быстрые периоды today/tomorrow/weekend и возвращает fallbackItems при пустой выборке', () => {
    const response = queryEvents(SAMPLE_EVENTS, { q: 'Несуществующее событие' }, NOW);

    expect(response.items).toHaveLength(0);
    expect(response.total).toBe(0);
    expect(response.counters).toEqual({
      today: 1, // Щелкунчик 24.12 19:00
      tomorrow: 1, // Заклятие 25.12 11:00
      weekend: 1, // Заклятие 26–27.12
      total: 3,
    });
    expect(response.fallbackItems).toHaveLength(3);
    expect(response.summary).toEqual({
      total: 0,
      pushkinCard: 0,
      text: 'Найдено 0 мероприятий',
    });
  });

  it('склоняет «мероприятие» и считает мероприятия по Пушкинской карте в сводке', () => {
    expect(pluralEvents(1)).toBe('1 мероприятие');
    expect(pluralEvents(4)).toBe('4 мероприятия');
    expect(pluralEvents(5)).toBe('5 мероприятий');
    expect(pluralEvents(11)).toBe('11 мероприятий');
    expect(pluralEvents(21)).toBe('21 мероприятие');
    expect(pluralEvents(22)).toBe('22 мероприятия');

    expect(summarizeEvents([{ pushkinCard: false }, { pushkinCard: true }])).toEqual({
      total: 2,
      pushkinCard: 1,
      text: 'Найдено 2 мероприятия · по Пушкинской карте: 1',
    });

    const all = queryEvents(SAMPLE_EVENTS, {}, NOW);
    expect(all.summary).toEqual({
      total: 3,
      pushkinCard: 2,
      text: 'Найдено 3 мероприятия · по Пушкинской карте: 2',
    });

    const withoutPushkin = queryEvents(SAMPLE_EVENTS, { category: 'kids' }, NOW);
    expect(withoutPushkin.summary).toEqual({
      total: 1,
      pushkinCard: 0,
      text: 'Найдено 1 мероприятие',
    });

    const onlyPushkin = queryEvents(SAMPLE_EVENTS, { pushkinCard: true }, NOW);
    expect(onlyPushkin.summary).toEqual({
      total: 2,
      pushkinCard: 2,
      text: 'Найдено 2 мероприятия · по Пушкинской карте: 2',
    });
  });
});

describe('event-query: валидация параметров фильтрации', () => {
  it('возвращает ошибку 400, если dateFrom позже dateTo', () => {
    const result = parseEventFilters({
      dateFrom: '2026-12-30',
      dateTo: '2026-12-25',
    });

    expect(result).toEqual({
      ok: false,
      status: 400,
      field: 'dateFrom',
      error: VALIDATION_MESSAGES.dateOrder,
    });
  });

  it('возвращает ошибку 400 при отрицательной или нечисловой цене', () => {
    const negative = parseEventFilters({ maxPrice: '-500' });
    expect(negative).toEqual({
      ok: false,
      status: 400,
      field: 'maxPrice',
      error: VALIDATION_MESSAGES.maxPrice,
    });

    const notNumber = parseEventFilters({ maxPrice: 'abc' });
    expect(notNumber).toEqual({
      ok: false,
      status: 400,
      field: 'maxPrice',
      error: VALIDATION_MESSAGES.maxPrice,
    });
  });

  it('возвращает ошибку 400 при неверном формате даты', () => {
    const result = parseEventFilters({ dateFrom: '24.12.2026' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
      expect(result.field).toBe('dateFrom');
    }
  });
});
