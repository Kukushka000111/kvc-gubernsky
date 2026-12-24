'use client';

import { useState } from 'react';

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  return (
    <div className="divide-y divide-[#E5E5E0] rounded-lg border border-[#E5E5E0] bg-white">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id}>
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`faq-panel-${item.id}`}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                data-secondary-btn=""
                className="flex w-full min-h-[52px] items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-[#141414] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
              >
                <span>{item.question}</span>
                <span
                  aria-hidden="true"
                  className="shrink-0 text-xl font-normal text-[#5A5A5A]"
                >
                  {isOpen ? '−' : '+'}
                </span>
              </button>
            </h3>
            {isOpen && (
              <div
                id={`faq-panel-${item.id}`}
                className="px-5 pb-5 text-sm leading-relaxed text-[#5A5A5A]"
              >
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
