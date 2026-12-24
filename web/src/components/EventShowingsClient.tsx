'use client';

import { useCallback, useState } from 'react';
import type { EventShowingDto } from '@/lib/events-repo';
import { formatPriceRange, formatShowingDate } from '@/lib/format';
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
    badgeClass: 'bg-[#F7F7F5] text-[#5A5A5A] border-[#E5E5E0]',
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
      <ul className="divide-y divide-[#E5E5E0] rounded-lg border border-[#E5E5E0] bg-white">
        {showings.map((showing) => {
          const meta = STATUS_META[showing.availability];
          const canBuy = showing.availability === 'on_sale';
          return (
            <li
              key={showing.id}
              className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <p className="text-base font-semibold text-[#141414]">
                    {formatShowingDate(showing.startsAt)}
                  </p>
                  <span
                    data-badge=""
                    className={`rounded border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                </div>
                <p className="text-sm text-[#5A5A5A]">
                  Стоимость: {formatPriceRange(showing.priceMinRub, showing.priceMaxRub)}
                </p>
                {meta.hint && <p className="text-xs text-[#5A5A5A]">{meta.hint}</p>}
              </div>

              <div className="shrink-0">
                {canBuy ? (
                  <button
                    type="button"
                    onClick={() => handleBuy(showing.id)}
                    data-cta=""
                    className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-6 rounded-md bg-[#C82829] text-white text-sm font-semibold hover:bg-[#A61E1F] transition-colors cursor-pointer"
                  >
                    Купить билет
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-6 rounded-md border border-[#E5E5E0] bg-[#F7F7F5] text-sm font-medium text-[#5A5A5A] cursor-not-allowed"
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
