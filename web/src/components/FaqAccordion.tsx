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
    <div
      data-surface=""
      className="divide-y divide-[#E5E5E0] overflow-hidden rounded-2xl border border-[#E5E5E0] bg-white"
    >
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
                className="flex w-full min-h-[56px] items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-[#141414] hover:bg-[#FAFAF8] transition-colors cursor-pointer"
              >
                <span>{item.question}</span>
                <span
                  aria-hidden="true"
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E5E5E0] text-lg font-normal text-[#141414] transition-transform duration-200 ${
                    isOpen ? 'rotate-45 border-[#C82829] text-[#C82829]' : ''
                  }`}
                >
                  +
                </span>
              </button>
            </h3>
            <div
              id={`faq-panel-${item.id}`}
              className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
              }`}
            >
              <div className="overflow-hidden">
                <p className="px-5 pb-5 text-sm leading-relaxed text-[#5A5A5A]">{item.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
