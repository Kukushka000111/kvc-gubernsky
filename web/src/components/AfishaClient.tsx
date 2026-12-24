'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type {
  CategoryRecord,
  EventCard,
  EventsResponse,
  QuickPeriod,
} from '@/lib/event-query';
import { formatEventDateParts, formatPrice, pluralShowings } from '@/lib/format';
import { EventCardItem } from './EventCardItem';
import { TicketModal, type TicketModalState } from './TicketModal';

interface AfishaClientProps {
  initialData: EventsResponse;
  categories: CategoryRecord[];
  featuredEvents: EventCard[];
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

const HERO_AUTOPLAY_MS = 6500;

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

export function AfishaClient({
  initialData,
  categories,
  featuredEvents,
}: AfishaClientProps) {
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

  // Hero slider state
  const slides = featuredEvents.slice(0, 3);
  const [activeSlide, setActiveSlide] = useState(0);
  const [heroHovered, setHeroHovered] = useState(false);
  const [heroPaused, setHeroPaused] = useState(false);

  const isFirstRender = useRef(true);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const goPrevSlide = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const goNextSlide = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveSlide((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1 || heroHovered || heroPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, HERO_AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [slides.length, heroHovered, heroPaused]);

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
    abortControllerRef.current = controller;
    const timer = setTimeout(() => {
      void fetchAfisha(filters, controller.signal);
    }, 180);
    debounceTimerRef.current = timer;
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters, fetchAfisha]);

  const handleApplyAndScroll = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    void fetchAfisha(filters, controller.signal);
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [fetchAfisha, filters]);

  const handleResetFilters = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setApiError(null);
    setFilters(EMPTY_FILTERS);
  }, []);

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

  const currentHero = slides[activeSlide] ?? slides[0] ?? null;
  const heroDateParts = currentHero
    ? formatEventDateParts(currentHero.nextShowing.startsAt)
    : null;

  return (
    <div>
      {/* Интерактивный Hero-слайдер в редакционном стиле */}
      {currentHero && heroDateParts && (
        <section
          aria-roledescription="carousel"
          aria-label="Избранные события афиши"
          onMouseEnter={() => setHeroHovered(true)}
          onMouseLeave={() => setHeroHovered(false)}
          className="relative overflow-hidden border-b border-[#E5E5E0] bg-[#F7F7F5]"
        >
          {/* Декоративный светло-серый графический силуэт на фоне */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 480"
            fill="none"
            className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover opacity-[0.45]"
            preserveAspectRatio="xMidYMid slice"
          >
            <circle cx="1180" cy="240" r="340" stroke="#E6E6E1" strokeWidth="56" />
            <circle cx="1180" cy="240" r="210" stroke="#EBEBE7" strokeWidth="2" />
            <path d="M980 0 V480 M1080 0 V480" stroke="#EAEAE5" strokeWidth="1.5" />
          </svg>

          <div className="relative mx-auto max-w-[1320px] px-4 py-7 sm:px-6 sm:py-9 lg:px-8 lg:py-10">
            <div
              key={currentHero.id}
              className="hero-slide-enter grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10"
            >
              {/* Постер события (целиком без обрезки на сценической подложке) */}
              <div className="lg:col-span-6">
                <Link
                  href={`/events/${currentHero.slug}`}
                  className="group relative flex h-[320px] sm:h-[380px] lg:h-[410px] w-full items-center justify-center overflow-hidden rounded-xl border border-[#141414]/10 bg-gradient-to-br from-[#1C1C20] via-[#141416] to-[#24242A] p-4 sm:p-5 shadow-[0_20px_48px_-24px_rgba(20,20,20,0.35)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentHero.posterUrl}
                    alt={currentHero.title}
                    className="h-full w-full object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.45)] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                  {currentHero.showingsCount > 1 && (
                    <span
                      data-badge=""
                      className="absolute bottom-3 left-3 rounded-md bg-white/95 px-3 py-1 text-xs font-semibold tracking-wide text-[#141414] shadow-xs"
                    >
                      {pluralShowings(currentHero.showingsCount)}
                    </span>
                  )}
                </Link>
              </div>

              {/* Редакционный блок справа */}
              <div className="lg:col-span-6 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
                    <span className="tabular-nums">
                      {heroDateParts.day} {heroDateParts.monthShort} | {heroDateParts.time} |{' '}
                      Концертный зал
                    </span>
                    {currentHero.pushkinCard && (
                      <span
                        data-badge=""
                        className="rounded bg-[#1B365D] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-white"
                      >
                        Пушкинская карта
                      </span>
                    )}
                    <span
                      data-badge=""
                      className="rounded border border-[#141414]/15 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#141414]"
                    >
                      {currentHero.ageRating}
                    </span>
                  </div>

                  <h2 className="mt-4 text-3xl sm:text-4xl lg:text-[44px] font-bold uppercase tracking-[-0.02em] leading-[1.06] text-[#141414]">
                    {currentHero.title}
                  </h2>

                  {currentHero.subtitle && (
                    <p className="mt-2.5 text-base sm:text-lg text-[#5A5A5A]">
                      {currentHero.subtitle}
                    </p>
                  )}

                  <p className="mt-4 text-xl font-bold text-[#141414] tabular-nums">
                    от {formatPrice(currentHero.minPriceRub)}
                  </p>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {currentHero.hasAvailableShowings ? (
                      <button
                        type="button"
                        onClick={() => handleBuyClick(currentHero.nextShowing.id)}
                        data-cta=""
                        className="inline-flex items-center justify-center min-h-[46px] px-7 rounded-lg bg-[#C82829] text-white text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#A61E1F] transition-colors cursor-pointer"
                      >
                        Купить билет
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="inline-flex items-center justify-center min-h-[46px] px-7 rounded-lg border border-[#E5E5E0] bg-[#EAEAE6] text-xs font-bold uppercase tracking-[0.08em] text-[#5A5A5A] cursor-not-allowed"
                      >
                        Мест нет
                      </button>
                    )}
                    <Link
                      href={`/events/${currentHero.slug}`}
                      data-secondary-btn=""
                      className="inline-flex items-center justify-center min-h-[46px] px-7 rounded-lg bg-[#141414] text-white text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#2c2c2c] transition-colors"
                    >
                      Подробнее
                    </Link>
                  </div>
                </div>

                {/* Навигация слайдера: стрелки + пауза + табы 01 / 02 / 03 */}
                {slides.length > 1 && (
                  <div className="mt-7 pt-4">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={goPrevSlide}
                        aria-label="Предыдущий слайд"
                        data-secondary-btn=""
                        className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full text-[#141414] hover:bg-black/5 transition-colors cursor-pointer"
                      >
                        <svg
                          aria-hidden="true"
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="m15 18-6-6 6-6" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={goNextSlide}
                        aria-label="Следующий слайд"
                        data-secondary-btn=""
                        className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full text-[#141414] hover:bg-black/5 transition-colors cursor-pointer"
                      >
                        <svg
                          aria-hidden="true"
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="m9 18 6-6-6-6" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeroPaused((p) => !p)}
                        aria-label={
                          heroPaused
                            ? 'Возобновить автопрокрутку слайдера'
                            : 'Приостановить автопрокрутку слайдера'
                        }
                        data-secondary-btn=""
                        className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full text-[#5A5A5A] hover:text-[#141414] hover:bg-black/5 transition-colors cursor-pointer"
                      >
                        {heroPaused ? (
                          <svg
                            aria-hidden="true"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                          >
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        ) : (
                          <svg
                            aria-hidden="true"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                          >
                            <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
                          </svg>
                        )}
                      </button>
                    </div>

                    <div
                      role="tablist"
                      aria-label="Выбор избранного события"
                      className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-4"
                    >
                      {slides.map((slide, idx) => {
                        const isActive = idx === activeSlide;
                        const num = String(idx + 1).padStart(2, '0');
                        return (
                          <button
                            key={slide.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => setActiveSlide(idx)}
                            data-secondary-btn=""
                            className={`group relative flex items-center gap-2 min-h-[44px] pb-2.5 text-left transition-colors cursor-pointer border-b-2 ${
                              isActive
                                ? 'border-[#C82829] text-[#141414]'
                                : 'border-[#E5E5E0] text-[#5A5A5A] hover:text-[#141414]'
                            }`}
                          >
                            <span
                              className={`text-[11px] font-bold tabular-nums ${
                                isActive ? 'text-[#C82829]' : 'text-[#8C8C87]'
                              }`}
                            >
                              {num}
                            </span>
                            <span className="truncate text-[11px] font-bold uppercase tracking-[0.06em]">
                              {slide.title}
                            </span>
                            {isActive && !heroHovered && !heroPaused && (
                              <span
                                key={`progress-${activeSlide}`}
                                aria-hidden="true"
                                className="hero-progress-bar absolute bottom-[-2px] left-0 h-[2px] bg-[#C82829]"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Основная секция афиши */}
      <section id="afisha" className="mx-auto max-w-[1320px] px-4 pt-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141414]">
            Афиша КВЦ «Губернский»
          </h1>
          <span className="text-xs font-medium uppercase tracking-[0.06em] text-[#5A5A5A]">
            Всего в афише: {data.counters.total}
          </span>
        </div>

        {/* Sticky-контейнер панели подбора + строка серверной сводки */}
        <div className="mt-5 lg:sticky lg:top-[68px] z-30 bg-white/95 backdrop-blur-sm pt-2 pb-2 -mx-2 px-2">
          <div
            data-surface=""
            className="rounded-2xl border border-[#E5E5E0] bg-[#F4F4F1] p-2.5 sm:p-3 space-y-2.5"
          >
            {/* Верхний ряд пиллов */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[210px]">
                <label htmlFor="afisha-search" className="sr-only">
                  Поиск по афише
                </label>
                <svg
                  aria-hidden="true"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A5A5A]"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  id="afisha-search"
                  type="search"
                  value={filters.q}
                  onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
                  placeholder="Артист, спектакль или жанр"
                  className="w-full min-h-[44px] rounded-full border border-[#E5E5E0] bg-white pl-10 pr-4 text-sm text-[#141414] placeholder:text-[#767672] transition-colors focus:border-[#141414]/40"
                />
              </div>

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
                    className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full border text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[#C82829] bg-[#C82829] text-white'
                        : 'border-[#E5E5E0] bg-white text-[#141414] hover:border-[#141414]/35'
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        active ? 'text-white/90' : 'text-[#5A5A5A]'
                      }`}
                    >
                      {chip.count}
                    </span>
                  </button>
                );
              })}

              <div className="relative">
                <label htmlFor="filter-category" className="sr-only">
                  Жанр
                </label>
                <select
                  id="filter-category"
                  value={filters.category}
                  onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                  className="min-h-[44px] rounded-full border border-[#E5E5E0] bg-white px-4 pr-8 text-sm font-medium text-[#141414] cursor-pointer hover:border-[#141414]/35"
                >
                  <option value="">Жанр</option>
                  {categories.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <label
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-medium cursor-pointer select-none transition-colors ${
                  filters.pushkinCard
                    ? 'border-[#1B365D] bg-[#1B365D] text-white'
                    : 'border-[#E5E5E0] bg-white text-[#141414] hover:border-[#141414]/35'
                }`}
              >
                <input
                  type="checkbox"
                  checked={filters.pushkinCard}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, pushkinCard: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#1B365D]"
                />
                <span>Пушкинская карта</span>
              </label>

              <button
                type="button"
                onClick={handleApplyAndScroll}
                data-cta=""
                className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-[#C82829] text-white text-sm font-semibold hover:bg-[#A61E1F] transition-colors cursor-pointer tabular-nums"
              >
                {loading
                  ? 'Обновляем…'
                  : apiError
                    ? 'Проверить'
                    : `Показать ${data.total}`}
              </button>
            </div>

            {/* Компактная строка дат и цены */}
            <div className="flex flex-wrap items-center gap-2 border-t border-[#E5E5E0]/80 pt-2.5">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="filter-date-from"
                  className="text-xs font-medium text-[#5A5A5A] whitespace-nowrap"
                >
                  Дата с
                </label>
                <input
                  id="filter-date-from"
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
                  aria-invalid={apiError?.field === 'dateFrom'}
                  className={`min-h-[44px] rounded-full border bg-white px-3.5 text-sm text-[#141414] ${
                    apiError?.field === 'dateFrom' ? 'border-[#C82829]' : 'border-[#E5E5E0]'
                  }`}
                />
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="filter-date-to"
                  className="text-xs font-medium text-[#5A5A5A] whitespace-nowrap"
                >
                  по
                </label>
                <input
                  id="filter-date-to"
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
                  aria-invalid={apiError?.field === 'dateTo'}
                  className={`min-h-[44px] rounded-full border bg-white px-3.5 text-sm text-[#141414] ${
                    apiError?.field === 'dateTo' ? 'border-[#C82829]' : 'border-[#E5E5E0]'
                  }`}
                />
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="filter-max-price"
                  className="text-xs font-medium text-[#5A5A5A] whitespace-nowrap"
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
                  className={`w-36 min-h-[44px] rounded-full border bg-white px-3.5 text-sm text-[#141414] placeholder:text-[#767672] ${
                    apiError?.field === 'maxPrice' ? 'border-[#C82829]' : 'border-[#E5E5E0]'
                  }`}
                />
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  data-secondary-btn=""
                  className="ml-auto inline-flex items-center justify-center min-h-[44px] px-4 rounded-full border border-[#E5E5E0] bg-white text-xs font-semibold uppercase tracking-[0.06em] text-[#141414] hover:bg-[#E5E5E0]/50 transition-colors cursor-pointer"
                >
                  Сбросить
                </button>
              )}
            </div>
          </div>

          {/* Серверная сводка */}
          <div className="mt-3 flex items-center justify-between text-sm text-[#5A5A5A]">
            <p>{loading ? 'Обновляем афишу…' : data.summary.text}</p>
          </div>
        </div>

        {/* Якорь начала сетки результатов для плавного скролла по кнопке «Показать N» */}
        <div ref={resultsRef} className="scroll-mt-[190px]" />

        {/* Явное отображение серверной ошибки валидации (400) */}
        {apiError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[#C82829] bg-[#FDF2F2] px-4 py-3.5 text-sm font-medium text-[#9B1C1C]"
          >
            {apiError.error}
          </div>
        )}

        {/* Сетка карточек: 4 колонки на десктопе, 1 на мобилке */}
        {!apiError && data.items.length > 0 && (
          <div
            key={`${data.summary.text}-${data.items.length}`}
            className={`mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 transition-opacity duration-200 ${
              loading ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {data.items.map((event) => (
              <EventCardItem key={event.id} event={event} onBuyClick={handleBuyClick} />
            ))}
          </div>
        )}

        {/* Пустое состояние + «Ближайшие мероприятия» из fallbackItems */}
        {!apiError && !loading && data.items.length === 0 && (
          <div className="mt-5 space-y-8">
            <div
              data-surface=""
              className="rounded-2xl border border-[#E5E5E0] bg-[#F7F7F5] p-8 text-center"
            >
              <h2 className="text-xl font-bold text-[#141414]">
                По выбранным параметрам мероприятий не найдено
              </h2>
              <p className="mt-2 text-sm text-[#5A5A5A]">
                Попробуйте изменить период, увеличить предельную цену или сбросить фильтры.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                data-cta=""
                className="mt-5 inline-flex items-center justify-center min-h-[44px] px-6 rounded-full bg-[#C82829] text-white text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#A61E1F] transition-colors cursor-pointer"
              >
                Сбросить фильтры
              </button>
            </div>

            {data.fallbackItems.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-[#141414]">
                  Ближайшие мероприятия
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
