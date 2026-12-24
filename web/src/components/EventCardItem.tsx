'use client';

import Link from 'next/link';
import type { EventCard } from '@/lib/event-query';
import { formatPrice, formatShowingDate, pluralShowings } from '@/lib/format';

interface EventCardItemProps {
  event: EventCard;
  onBuyClick: (showingId: string) => void;
}

export function EventCardItem({ event, onBuyClick }: EventCardItemProps) {
  return (
    <article
      data-surface=""
      className="group flex flex-col overflow-hidden rounded-lg border border-[#E5E5E0] bg-white transition-colors hover:border-[#141414]/30"
    >
      <Link
        href={`/events/${event.slug}`}
        className="relative block aspect-[3/4] w-full overflow-hidden bg-[#F7F7F5]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={event.posterUrl}
          alt={event.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span
            data-badge=""
            className="rounded bg-white/95 px-2.5 py-1 text-xs font-semibold text-[#141414] shadow-xs"
          >
            {event.ageRating}
          </span>
          {event.pushkinCard && (
            <span
              data-badge=""
              className="rounded bg-[#1B365D] px-2.5 py-1 text-xs font-semibold text-white shadow-xs"
            >
              Пушкинская карта
            </span>
          )}
        </div>
        {event.showingsCount > 1 && (
          <span
            data-badge=""
            className="absolute bottom-3 left-3 rounded bg-[#141414]/90 px-2.5 py-1 text-xs font-semibold text-white"
          >
            {pluralShowings(event.showingsCount)}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#5A5A5A]">
          <span className="font-medium uppercase tracking-wide">{event.category.name}</span>
          <span>{formatShowingDate(event.nextShowing.startsAt)}</span>
        </div>

        <h3 className="mt-2 text-lg font-bold leading-snug text-[#141414]">
          <Link href={`/events/${event.slug}`} className="hover:text-[#C82829] transition-colors">
            {event.title}
          </Link>
        </h3>

        {event.subtitle && (
          <p className="mt-1 text-sm text-[#5A5A5A] line-clamp-2">{event.subtitle}</p>
        )}

        <div className="mt-auto pt-5 flex items-center justify-between gap-3 border-t border-[#E5E5E0]/70">
          <div>
            <p className="text-xs text-[#5A5A5A]">Билеты</p>
            <p className="text-base font-bold text-[#141414]">
              от {formatPrice(event.minPriceRub)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/events/${event.slug}`}
              data-secondary-btn=""
              className="inline-flex items-center justify-center min-h-[44px] px-3.5 rounded-md border border-[#E5E5E0] text-sm font-medium text-[#141414] hover:bg-[#F7F7F5] transition-colors"
            >
              Подробнее
            </Link>
            {event.hasAvailableShowings ? (
              <button
                type="button"
                onClick={() => onBuyClick(event.nextShowing.id)}
                data-cta=""
                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-md bg-[#C82829] text-white text-sm font-semibold hover:bg-[#A61E1F] transition-colors cursor-pointer"
              >
                Билет
              </button>
            ) : (
              <span className="inline-flex items-center min-h-[44px] px-3 text-xs font-medium text-[#5A5A5A]">
                Нет мест
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
