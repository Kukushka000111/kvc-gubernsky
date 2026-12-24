'use client';

import Link from 'next/link';
import type { EventCard } from '@/lib/event-query';
import { formatEventDateParts, formatPrice, pluralShowings } from '@/lib/format';

interface EventCardItemProps {
  event: EventCard;
  onBuyClick: (showingId: string) => void;
}

export function EventCardItem({ event, onBuyClick }: EventCardItemProps) {
  const dateParts = formatEventDateParts(event.nextShowing.startsAt);
  const categoryMeta = event.subtitle
    ? `${event.category.name} | ${event.subtitle}`
    : `${event.category.name} | Концертный зал`;

  return (
    <article
      data-surface=""
      className="afisha-card group flex flex-col overflow-hidden rounded-xl border border-[#E5E5E0] bg-white transition-all duration-300 hover:border-[#141414]/25 hover:shadow-[0_12px_32px_-12px_rgba(20,20,20,0.12)]"
    >
      {/* Верхняя редакционная микро-строка с красной точкой */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[#E5E5E0]/70">
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C82829]"
        />
        <span className="truncate text-[11px] font-semibold uppercase tracking-[0.07em] text-[#5A5A5A]">
          {categoryMeta}
        </span>
      </div>

      {/* Прямоугольный постер с плавным зумом при наведении */}
      <Link
        href={`/events/${event.slug}`}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-[#141414]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={event.posterUrl}
          alt={event.title}
          className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
        />
        {event.showingsCount > 1 && (
          <span
            data-badge=""
            className="absolute bottom-2.5 left-2.5 rounded-md bg-[#141414]/90 backdrop-blur-xs px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white"
          >
            {pluralShowings(event.showingsCount)}
          </span>
        )}
      </Link>

      {/* Контент карточки */}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-[15px] font-bold uppercase tracking-[0.01em] leading-snug text-[#141414]">
          <Link
            href={`/events/${event.slug}`}
            className="hover:text-[#C82829] transition-colors"
          >
            {event.title}
          </Link>
        </h3>

        {event.subtitle && (
          <p className="mt-1 text-xs text-[#5A5A5A] line-clamp-1">{event.subtitle}</p>
        )}

        {/* Блок даты с крупным числом, ценой и бейджами */}
        <div className="mt-auto pt-4 flex items-end justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[34px] font-bold leading-none tracking-tight text-[#141414] tabular-nums">
              {dateParts.day}
            </span>
            <div className="flex flex-col leading-tight min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#5A5A5A] tabular-nums">
                {dateParts.monthShort} | {dateParts.time} | {dateParts.weekdayShort}
              </span>
              <span className="mt-1 text-xs font-bold uppercase tracking-[0.02em] text-[#141414] tabular-nums">
                от {formatPrice(event.minPriceRub)}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            <span
              data-badge=""
              className="text-[11px] font-semibold text-[#5A5A5A] leading-none"
            >
              {event.ageRating}
            </span>
            {event.pushkinCard && (
              <span
                data-badge=""
                className="rounded bg-[#1B365D] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.05em] text-white leading-tight whitespace-nowrap"
              >
                Пушкинская карта
              </span>
            )}
          </div>
        </div>

        {/* Полноширинная красная кнопка */}
        <div className="mt-4">
          {!event.hasAvailableShowings ? (
            <button
              type="button"
              disabled
              className="w-full inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg border border-[#E5E5E0] bg-[#F4F4F1] text-xs font-bold uppercase tracking-[0.08em] text-[#5A5A5A] cursor-not-allowed"
            >
              Мест нет
            </button>
          ) : event.showingsCount > 1 ? (
            <Link
              href={`/events/${event.slug}`}
              data-cta=""
              className="w-full inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg bg-[#C82829] text-white text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#A61E1F] transition-colors"
            >
              Выбрать сеанс
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => onBuyClick(event.nextShowing.id)}
              data-cta=""
              className="w-full inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg bg-[#C82829] text-white text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#A61E1F] transition-colors cursor-pointer"
            >
              Купить билет
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
