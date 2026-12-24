'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type {
  CategoryRecord,
  EventCard,
  EventsResponse,
  QuickPeriod,
} from '@/lib/event-query';
import { formatPrice, formatShowingDate, pluralShowings } from '@/lib/format';
import { EventCardItem } from './EventCardItem';
import { TicketModal, type TicketModalState } from './TicketModal';

interface AfishaClientProps {
  initialData: EventsResponse;
  categories: CategoryRecord[];
  featured: EventCard | null;
}

interface FilterState {
  q: string;
  quick: QuickPeriod | '';
  category: string;
  dateFrom: string;
  dateTo: string;
  maxPrice: string;
  pushkinCard: boolean;
}

const EMPTY_FILTERS: FilterState = {
  q: '',
  quick: '',
  category: '',
  dateFrom: '',
  dateTo: '',
  maxPrice: '',
  pushkinCard: false,
};

function buildSearchParams(filters: FilterState): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.quick) params.set('quick', filters.quick);
  if (filters.category) params.set('category', filters.category);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (filters.maxPrice.trim()) params.set('maxPrice', filters.maxPrice.trim());
  if (filters.pushkinCard) params.set('pushkinCard', 'true');
  return params;
}

export function AfishaClient({ initialData, categories, featured }: AfishaClientProps) {
  const [data, setData] = useState<EventsResponse>(initialData);
  const [filters, setFilters] = useState<FilterState>({
    q: initialData.appliedFilters.q ?? '',
    quick: initialData.appliedFilters.quick ?? '',
    category: initialData.appliedFilters.category ?? '',
    dateFrom: initialData.appliedFilters.dateFrom ?? '',
    dateTo: initialData.appliedFilters.dateTo ?? '',
    maxPrice:
      initialData.appliedFilters.maxPrice !== undefined
        ? String(initialData.appliedFilters.maxPrice)
        : '',
    pushkinCard: Boolean(initialData.appliedFilters.pushkinCard),
  });
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<{ error: string; field?: string } | null>(null);
  const [modalState, setModalState] = useState<TicketModalState>({ status: 'closed' });

  const isFirstRender = useRef(true);

  const fetchAfisha = useCallback(async (nextFilters: FilterState, signal?: AbortSignal) => {
    setLoading(true);
    setApiError(null);
    try {
      const qs = buildSearchParams(nextFilters).toString();
      const response = await fetch(`/api/events${qs ? `?${qs}` : ''}`, { signal });
      const payload = await response.json();
      if (!response.ok) {
        setApiError({
          error: payload.error ?? 'Некорректные параметры фильтрации',
          field: payload.field,
        });
        return;
      }
      setData(payload as EventsResponse);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setApiError({ error: 'Не удалось загрузить афишу. Попробуйте обновить страницу.' });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void fetchAfisha(filters, controller.signal);
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters, fetchAfisha]);

  const handleBuyClick = useCallback(async (showingId: string) => {
    setModalState({ status: 'loading' });
    try {
      const response = await fetch(`/api/showings/${encodeURIComponent(showingId)}/ticket`);
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setModalState({
          status: 'error',
          message: payload.message ?? 'Покупка билета на этот сеанс недоступна.',
        });
        return;
      }
      setModalState({
        status: 'ready',
        operator: payload.operator,
        ticketUrl: payload.ticketUrl,
        showing: payload.showing,
      });
    } catch {
      setModalState({
        status: 'error',
        message: 'Не удалось связаться с сервером. Повторите попытку позже.',
      });
    }
  }, []);

  const hasActiveFilters =
    Boolean(filters.q) ||
    Boolean(filters.quick) ||
    Boolean(filters.category) ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo) ||
    Boolean(filters.maxPrice) ||
    filters.pushkinCard;

  const quickChips: { key: QuickPeriod; label: string; count: number }[] = [
    { key: 'today', label: 'Сегодня', count: data.counters.today },
    { key: 'tomorrow', label: 'Завтра', count: data.counters.tomorrow },
    { key: 'weekend', label: 'Выходные', count: data.counters.weekend },
  ];

  return (
    <div>
      {/* Split-Hero 50/50 (ориентир: UC Club + Зарядье) */}
      {featured && (
        <section className="border-b border-[#E5E5E0] bg-[#F7F7F5]">
          <div className="mx-auto max-w-[1320px] grid grid-cols-1 lg:grid-cols-2">
            <div className="flex items-center justify-center bg-[#141414] p-6 sm:p-10 lg:p-12">
              <Link
                href={`/events/${featured.slug}`}
                className="block w-full max-w-[360px] overflow-hidden rounded-md shadow-lg"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={featured.posterUrl}
                  alt={featured.title}
                  className="aspect-[3/4] w-full object-cover"
                />
              </Link>
            </div>

            <div className="flex flex-col justify-center px-6 py-10 sm:px-10 lg:px-14 lg:py-16">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-badge=""
                  className="rounded border border-[#141414]/20 bg-white px-2.5 py-1 text-xs font-semibold text-[#141414]"
                >
                  {featured.category.name}
                </span>
                <span
                  data-badge=""
                  className="rounded border border-[#141414]/20 bg-white px-2.5 py-1 text-xs font-semibold text-[#141414]"
                >
                  {featured.ageRating}
                </span>
                {featured.pushkinCard && (
                  <span
                    data-badge=""
                    className="rounded bg-[#1B365D] px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    Пушкинская карта
                  </span>
                )}
                {featured.showingsCount > 1 && (
                  <span
                    data-badge=""
                    className="rounded bg-[#141414] px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    {pluralShowings(featured.showingsCount)}
                  </span>
                )}
              </div>

              <p className="mt-5 text-sm font-medium text-[#5A5A5A]">
                Ближайший показ: {formatShowingDate(featured.nextShowing.startsAt)} · Концертный зал
              </p>

              <h2 className="mt-2 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#141414] leading-[1.1]">
                {featured.title}
              </h2>

              {featured.subtitle && (
                <p className="mt-3 text-base sm:text-lg text-[#5A5A5A]">{featured.subtitle}</p>
              )}

              <p className="mt-5 text-xl font-bold text-[#141414]">
                от {formatPrice(featured.minPriceRub)}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href={`/events/${featured.slug}`}
                  data-secondary-btn=""
                  className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-md bg-[#141414] text-white text-sm font-semibold hover:bg-[#2c2c2c] transition-colors"
                >
                  Подробнее
                </Link>
                <button
                  type="button"
                  onClick={() => handleBuyClick(featured.nextShowing.id)}
                  data-cta=""
                  className="inline-flex items-center justify-center min-h-[48px] px-7 rounded-md bg-[#C82829] text-white text-sm font-semibold hover:bg-[#A61E1F] transition-colors cursor-pointer"
                >
                  Купить билет
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Основная секция афиши и панель подбора (ориентир: Kozlov Club) */}
      <section id="afisha" className="mx-auto max-w-[1320px] px-4 pt-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141414]">
              Афиша КВЦ «Губернский»
            </h1>
            <p className="mt-1 text-sm text-[#5A5A5A]">
              Повторяющиеся сеансы объединены в одну карточку мероприятия · всего в афише{' '}
              {data.counters.total}
            </p>
          </div>
        </div>

        {/* Единая светлая панель подбора */}
        <div
          data-surface=""
          className="mt-6 rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-4 sm:p-5 space-y-4"
        >
          {/* Верхняя строка: поиск + быстрые чипы со счётчиками + сброс */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <label htmlFor="afisha-search" className="sr-only">
                Поиск по афише
              </label>
              <input
                id="afisha-search"
                type="search"
                value={filters.q}
                onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
                placeholder="Артист, спектакль или жанр"
                className="w-full min-h-[44px] rounded-md border border-[#E5E5E0] bg-white px-4 text-sm text-[#141414] placeholder:text-[#5A5A5A]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {quickChips.map((chip) => {
                const active = filters.quick === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setFilters((f) => ({ ...f, quick: active ? '' : chip.key }))
                    }
                    className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md border text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[#C82829] bg-[#C82829] text-white'
                        : 'border-[#E5E5E0] bg-white text-[#141414] hover:border-[#141414]/40'
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs font-semibold ${
                        active ? 'bg-white/20 text-white' : 'bg-[#F7F7F5] text-[#5A5A5A]'
                      }`}
                    >
                      {chip.count}
                    </span>
                  </button>
                );
              })}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  data-secondary-btn=""
                  className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-md border border-[#E5E5E0] bg-white text-sm font-medium text-[#141414] hover:bg-[#E5E5E0]/50 cursor-pointer"
                >
                  Сбросить
                </button>
              )}
            </div>
          </div>

          {/* Нижняя строка: Жанр, Дата с, Дата по, Цена до, Пушкинская карта */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label
                htmlFor="filter-category"
                className="block text-xs font-medium text-[#5A5A5A] mb-1"
              >
                Жанр
              </label>
              <select
                id="filter-category"
                value={filters.category}
                onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                className="w-full min-h-[44px] rounded-md border border-[#E5E5E0] bg-white px-3 text-sm text-[#141414]"
              >
                <option value="">Все жанры</option>
                {categories.map((cat) => (
                  <option key={cat.slug} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-date-from"
                className="block text-xs font-medium text-[#5A5A5A] mb-1"
              >
                Дата с
              </label>
              <input
                id="filter-date-from"
                type="date"
                value={filters.dateFrom}
                onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
                aria-invalid={apiError?.field === 'dateFrom'}
                className={`w-full min-h-[44px] rounded-md border bg-white px-3 text-sm text-[#141414] ${
                  apiError?.field === 'dateFrom' ? 'border-[#C82829]' : 'border-[#E5E5E0]'
                }`}
              />
            </div>

            <div>
              <label
                htmlFor="filter-date-to"
                className="block text-xs font-medium text-[#5A5A5A] mb-1"
              >
                Дата по
              </label>
              <input
                id="filter-date-to"
                type="date"
                value={filters.dateTo}
                onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
                aria-invalid={apiError?.field === 'dateTo'}
                className={`w-full min-h-[44px] rounded-md border bg-white px-3 text-sm text-[#141414] ${
                  apiError?.field === 'dateTo' ? 'border-[#C82829]' : 'border-[#E5E5E0]'
                }`}
              />
            </div>

            <div>
              <label
                htmlFor="filter-max-price"
                className="block text-xs font-medium text-[#5A5A5A] mb-1"
              >
                Цена до, ₽
              </label>
              <input
                id="filter-max-price"
                type="text"
                inputMode="numeric"
                value={filters.maxPrice}
                onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
                placeholder="Например, 1500"
                aria-invalid={apiError?.field === 'maxPrice'}
                className={`w-full min-h-[44px] rounded-md border bg-white px-3 text-sm text-[#141414] placeholder:text-[#5A5A5A] ${
                  apiError?.field === 'maxPrice' ? 'border-[#C82829]' : 'border-[#E5E5E0]'
                }`}
              />
            </div>

            <div className="flex items-end">
              <label className="flex w-full min-h-[44px] items-center gap-2.5 rounded-md border border-[#E5E5E0] bg-white px-3 text-sm font-medium text-[#141414] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={filters.pushkinCard}
                  onChange={(e) => setFilters((f) => ({ ...f, pushkinCard: e.target.checked }))}
                  className="h-5 w-5 accent-[#1B365D]"
                />
                <span>Пушкинская карта</span>
              </label>
            </div>
          </div>
        </div>

        {/* Явное отображение серверной ошибки валидации (400) */}
        {apiError && (
          <div
            role="alert"
            className="mt-5 rounded-md border border-[#C82829] bg-[#FDF2F2] px-4 py-3.5 text-sm font-medium text-[#9B1C1C]"
          >
            {apiError.error}
          </div>
        )}

        {/* Индикатор состояния и количество найденных */}
        <div className="mt-6 flex items-center justify-between text-sm text-[#5A5A5A]">
          <p>{loading ? 'Обновляем афишу…' : `Найдено мероприятий: ${data.total}`}</p>
        </div>

        {/* Сетка карточек (3 колонки на десктопе) */}
        {!apiError && data.items.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {data.items.map((event) => (
              <EventCardItem key={event.id} event={event} onBuyClick={handleBuyClick} />
            ))}
          </div>
        )}

        {/* Пустое состояние + «Ближайшие мероприятия» из fallbackItems */}
        {!apiError && !loading && data.items.length === 0 && (
          <div className="mt-6 space-y-8">
            <div
              data-surface=""
              className="rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-8 text-center"
            >
              <h2 className="text-xl font-bold text-[#141414]">
                По выбранным параметрам мероприятий не найдено
              </h2>
              <p className="mt-2 text-sm text-[#5A5A5A]">
                Попробуйте изменить период, увеличить предельную цену или сбросить фильтры.
              </p>
              <button
                type="button"
                onClick={() => setFilters(EMPTY_FILTERS)}
                data-cta=""
                className="mt-5 inline-flex items-center justify-center min-h-[44px] px-6 rounded-md bg-[#C82829] text-white text-sm font-semibold hover:bg-[#A61E1F] cursor-pointer"
              >
                Сбросить фильтры
              </button>
            </div>

            {data.fallbackItems.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold text-[#141414]">Ближайшие мероприятия</h2>
                <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {data.fallbackItems.map((event) => (
                    <EventCardItem key={event.id} event={event} onBuyClick={handleBuyClick} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <TicketModal state={modalState} onClose={() => setModalState({ status: 'closed' })} />
    </div>
  );
}
