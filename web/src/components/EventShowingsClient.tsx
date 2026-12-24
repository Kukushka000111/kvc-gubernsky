'use client';

import { useCallback, useState } from 'react';
import type { EventShowingDto } from '@/lib/events-repo';
import { formatEventDateParts, formatPriceRange, formatShowingDate } from '@/lib/format';
import { TicketModal, type TicketModalState } from './TicketModal';

interface EventShowingsClientProps {
  showings: EventShowingDto[];
}

const STATUS_META = {
  on_sale: {
    label: 'Билеты в продаже',
    badgeClass: 'bg-[#E9F5EE] text-[#175B32] border-[#B7DFC5]',
    hint: null,
  },
  sold_out: {
    label: 'Билеты раскуплены',
    badgeClass: 'bg-[#FDF2F2] text-[#9B1C1C] border-[#F5C2C2]',
    hint: 'На этот сеанс свободных мест нет — выберите другую дату.',
  },
  archived: {
    label: 'Завершён',
    badgeClass: 'bg-[#F4F4F1] text-[#5A5A5A] border-[#E5E5E0]',
    hint: 'Сеанс уже прошёл, продажа закрыта.',
  },
} as const;

export function EventShowingsClient({ showings }: EventShowingsClientProps) {
  const [modalState, setModalState] = useState<TicketModalState>({ status: 'closed' });

  const handleBuy = useCallback(async (showingId: string) => {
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

  return (
    <div>
      <ul className="divide-y divide-[#E5E5E0] overflow-hidden rounded-xl border border-[#E5E5E0] bg-white">
        {showings.map((showing) => {
          const meta = STATUS_META[showing.availability];
          const canBuy = showing.availability === 'on_sale';
          const parts = formatEventDateParts(showing.startsAt);
          return (
            <li
              key={showing.id}
              className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4 transition-colors hover:bg-[#FAFAF8]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="hidden sm:flex flex-col items-center justify-center w-12 shrink-0 border-r border-[#E5E5E0] pr-3">
                  <span className="text-2xl font-bold leading-none text-[#141414] tabular-nums">
                    {parts.day}
                  </span>
                  <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
                    {parts.monthShort}
                  </span>
                </div>

                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm sm:text-[15px] font-semibold text-[#141414]">
                      {formatShowingDate(showing.startsAt)}
                    </p>
                    <span
                      data-badge=""
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <p className="text-sm text-[#5A5A5A] tabular-nums">
                    Стоимость:{' '}
                    <span className="font-semibold text-[#141414]">
                      {formatPriceRange(showing.priceMinRub, showing.priceMaxRub)}
                    </span>
                  </p>
                  {meta.hint && <p className="text-xs text-[#5A5A5A]">{meta.hint}</p>}
                </div>
              </div>

              <div className="shrink-0">
                {canBuy ? (
                  <button
                    type="button"
                    onClick={() => handleBuy(showing.id)}
                    data-cta=""
                    className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-6 rounded-lg bg-[#C82829] text-white text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#A61E1F] transition-colors cursor-pointer"
                  >
                    Купить билет
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-6 rounded-lg border border-[#E5E5E0] bg-[#F4F4F1] text-xs font-bold uppercase tracking-[0.08em] text-[#5A5A5A] cursor-not-allowed"
                  >
                    {showing.availability === 'sold_out' ? 'Мест нет' : 'Сеанс завершён'}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <TicketModal state={modalState} onClose={() => setModalState({ status: 'closed' })} />
    </div>
  );
}
