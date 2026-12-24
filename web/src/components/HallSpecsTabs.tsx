'use client';

import { useState } from 'react';

type SpecTabId = 'stage' | 'sound' | 'light' | 'dressing';

interface SpecTab {
  id: SpecTabId;
  label: string;
  subtitle: string;
  rows: readonly (readonly [string, string])[];
}

const SPEC_TABS: readonly SpecTab[] = [
  {
    id: 'stage',
    label: 'Сцена',
    subtitle: 'Габариты, механика и одежда сцены',
    rows: [
      ['Зеркало сцены (ширина)', '16 м'],
      ['Авансцена до пожарного занавеса', '2,5 м'],
      ['Глубина сцены до арьера', '20 м'],
      ['Глубина до экрана проекции', '15 м'],
      ['Высота порталов', '7,5 м'],
      ['Высота до колосников', '20 м'],
      ['Механические штанкеты', '36 шт. (управление с пульта)'],
      [
        'Одежда сцены',
        '2 комплекта: светлая и «чёрный кабинет» (4 плана кулис шириной 3 м, задний занавес из двух половин)',
      ],
      ['Планшет сцены', 'Оргалит'],
    ],
  },
  {
    id: 'sound',
    label: 'Звук',
    subtitle: 'Акустическая система, пульт и микрофонный парк',
    rows: [
      [
        'Акустическая система',
        'Dynacord 5,2 кВт (Dynacord C 25,2 — 2 шт., Dynacord SUB 2,18 — 2 шт.)',
      ],
      ['Усилители', 'Dynacord LX-2200 — 1 шт., Dynacord LX-3000 — 1 шт.'],
      ['Мониторная система', '2 линии по 2 кабинета JBL MRX 512 M, усилитель Crown XLS 2500'],
      ['Микшерный пульт', 'Yamaha TF5'],
      ['Мультикор', '24 XLR / 4 JACK'],
      ['Радиомикрофоны', 'Shure BLX 24E/SM-58 — 3 шт.'],
      [
        'Проводные микрофоны',
        'Shure SM-58 (5 шт.), Invotone DM-300 PRO (5 шт.), Sennheiser E 945 (2 шт.), Sennheiser E 845 (1 шт.)',
      ],
      ['Конденсаторные микрофоны', 'CM-610 PRO — 8 шт.'],
      ['Микрофонные стойки', '10 шт.'],
    ],
  },
  {
    id: 'light',
    label: 'Свет и проекция',
    subtitle: 'Световое оборудование и экран обратной проекции',
    rows: [
      ['Световой пульт', 'Maxim XXXL'],
      ['Приборы PAR 64 (1 кВт)', '104 шт.'],
      ['Следящая пушка', 'Pharus 1500 W — 1 шт. (за дополнительную оплату)'],
      ['Экран обратной проекции', '6 × 9 м'],
      ['Проектор', 'Panasonic 6000 Lumen (за дополнительную оплату)'],
    ],
  },
  {
    id: 'dressing',
    label: 'Гримёрные',
    subtitle: 'Помещения для артистов и коллективов',
    rows: [
      ['Количество гримёрных комнат', '7 комнат'],
      ['Оснащение', 'Стулья, стол, зеркало, вешала для костюмов, мягкая мебель'],
      [
        'Назначение',
        'Подготовка сольных исполнителей, театральных трупп и танцевальных коллективов',
      ],
    ],
  },
];

export function HallSpecsTabs() {
  const [activeId, setActiveId] = useState<SpecTabId>('stage');
  const activeTab = SPEC_TABS.find((t) => t.id === activeId) ?? SPEC_TABS[0];

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Разделы технического паспорта"
        className="flex flex-wrap gap-2 rounded-2xl border border-[#E5E5E0] bg-[#F4F4F1] p-2"
      >
        {SPEC_TABS.map((tab) => {
          const selected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              onClick={() => setActiveId(tab.id)}
              data-secondary-btn={selected ? undefined : ''}
              data-cta={selected ? '' : undefined}
              className={`inline-flex items-center justify-center min-h-[44px] px-5 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                selected
                  ? 'bg-[#141414] text-white shadow-xs'
                  : 'bg-white text-[#141414] border border-[#E5E5E0] hover:border-[#141414]/40'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        id={`panel-${activeTab.id}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab.id}`}
        data-surface=""
        className="afisha-card overflow-hidden rounded-2xl border border-[#E5E5E0] bg-white"
      >
        <div className="flex items-center gap-2 border-b border-[#E5E5E0] bg-[#F7F7F5] px-5 py-3.5">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C82829]" />
          <p className="text-xs font-semibold uppercase tracking-[0.07em] text-[#5A5A5A]">
            {activeTab.label} · {activeTab.subtitle}
          </p>
        </div>

        <dl className="divide-y divide-[#E5E5E0]">
          {activeTab.rows.map(([label, value]) => (
            <div
              key={label}
              className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-12 sm:gap-4 transition-colors hover:bg-[#FAFAF8]"
            >
              <dt className="text-sm font-medium text-[#5A5A5A] sm:col-span-5">{label}</dt>
              <dd className="text-sm font-semibold text-[#141414] sm:col-span-7">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
