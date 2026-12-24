'use client';

import { useEffect } from 'react';
import { formatPriceRange, formatShowingDate } from '@/lib/format';

export type TicketModalState =
  | { status: 'closed' }
  | { status: 'loading' }
  | {
      status: 'ready';
      operator: string;
      ticketUrl: string;
      showing: {
        id: string;
        startsAt: string;
        priceMinRub: number;
        priceMaxRub: number;
        eventTitle: string;
      };
    }
  | { status: 'error'; message: string };

interface TicketModalProps {
  state: TicketModalState;
  onClose: () => void;
}

export function TicketModal({ state, onClose }: TicketModalProps) {
  useEffect(() => {
    if (state.status === 'closed') return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [state.status, onClose]);

  if (state.status === 'closed') return null;

  return (
    <div
      className="ticket-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-surface=""
        className="ticket-modal-panel w-full max-w-lg rounded-2xl border border-[#E5E5E0] bg-white p-6 sm:p-7 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#C82829]">
              КВЦ «Губернский»
            </p>
            <h2
              id="ticket-modal-title"
              className="mt-1 text-xl font-bold tracking-tight text-[#141414]"
            >
              {state.status === 'error'
                ? 'Покупка недоступна'
                : 'Переход к билетному оператору'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            data-secondary-btn=""
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -mt-2 -mr-2 rounded-full text-[#5A5A5A] hover:bg-[#F4F4F1] hover:text-[#141414] transition-colors cursor-pointer"
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {state.status === 'loading' && (
          <p className="mt-5 text-sm text-[#5A5A5A]">
            Проверяем доступность сеанса и адрес билетного оператора…
          </p>
        )}

        {state.status === 'error' && (
          <div className="mt-5 space-y-5">
            <p className="text-sm text-[#141414]">{state.message}</p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                data-secondary-btn=""
                className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full border border-[#E5E5E0] text-sm font-medium text-[#141414] hover:bg-[#F4F4F1] transition-colors cursor-pointer"
              >
                Закрыть
              </button>
            </div>
          </div>
        )}

        {state.status === 'ready' && (
          <div className="mt-5 space-y-5">
            <div className="rounded-xl bg-[#F7F7F5] p-4 border border-[#E5E5E0] space-y-1.5">
              <p className="text-base font-bold uppercase tracking-[0.01em] text-[#141414]">
                {state.showing.eventTitle}
              </p>
              <p className="text-sm text-[#5A5A5A]">
                {formatShowingDate(state.showing.startsAt)}
              </p>
              <p className="text-sm font-semibold text-[#141414] tabular-nums">
                Стоимость: {formatPriceRange(state.showing.priceMinRub, state.showing.priceMaxRub)}
              </p>
            </div>

            <p className="text-sm leading-relaxed text-[#141414]">
              Вы переходите на официальный сайт билетного оператора{' '}
              <strong>«{state.operator}»</strong> для выбора мест и оплаты.
            </p>

            <div className="rounded-xl border border-[#E5E5E0] bg-white p-3.5 text-sm text-[#5A5A5A]">
              Электронный билет не нужно распечатывать — достаточно сохранить его на телефоне и
              предъявить при входе в зал.
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end pt-1">
              <button
                type="button"
                onClick={onClose}
                data-secondary-btn=""
                className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full border border-[#E5E5E0] text-sm font-medium text-[#141414] hover:bg-[#F4F4F1] transition-colors cursor-pointer"
              >
                Отмена
              </button>
              <a
                href={state.ticketUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                data-cta=""
                className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-full bg-[#C82829] text-white text-xs font-bold uppercase tracking-[0.07em] hover:bg-[#A61E1F] transition-colors"
              >
                Перейти на «{state.operator}» ↗
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
