import type { Metadata } from 'next';
import Link from 'next/link';
import { HallSpecsTabs } from '@/components/HallSpecsTabs';
import { getMainHall } from '@/lib/events-repo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Зал и аренда',
  description:
    'Схема зрительного зала, технические характеристики и условия аренды концертного зала КВЦ «Губернский» на 1116 мест (партер 759, балкон 357).',
};

export default async function HallPage() {
  const hall = await getMainHall();

  const capacityTotal = hall?.capacityTotal ?? 1116;
  const capacityParterre = hall?.capacityParterre ?? 759;
  const capacityBalcony = hall?.capacityBalcony ?? 357;

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8 space-y-12">
      <header className="max-w-3xl space-y-3">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C82829]" />
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
            Площадка КВЦ «Губернский»
          </p>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141414]">
          Зал и аренда
        </h1>
        <p className="text-base text-[#5A5A5A]">
          Главная концертная площадка Костромской области на {capacityTotal} мест — для концертов,
          спектаклей, балета, детских программ и торжественных мероприятий.
        </p>
      </header>

      {/* Векторная схема зрительного зала + ключевые цифры */}
      <section
        aria-label="Схема и вместимость зрительного зала"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        <div
          data-surface=""
          className="lg:col-span-8 rounded-2xl border border-[#E5E5E0] bg-[#F7F7F5] p-5 sm:p-7 flex flex-col justify-between gap-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold uppercase tracking-[0.02em] text-[#141414]">
              Схема зрительного зала
            </h2>
            <span
              data-badge=""
              className="rounded-full border border-[#E5E5E0] bg-white px-3 py-1 text-xs font-semibold text-[#141414] tabular-nums"
            >
              Всего {capacityTotal} мест
            </span>
          </div>

          <div className="w-full overflow-hidden rounded-xl border border-[#E5E5E0] bg-white p-4 sm:p-6">
            <svg
              viewBox="0 0 720 330"
              role="img"
              aria-label={`Схема зрительного зала: сцена 16 м, партер ${capacityParterre} мест, балкон ${capacityBalcony} мест, общая вместимость ${capacityTotal} мест`}
              className="h-auto w-full"
            >
              {/* Сцена */}
              <rect x="140" y="16" width="440" height="58" rx="8" fill="#141414" />
              <rect x="140" y="68" width="440" height="6" rx="2" fill="#C82829" />
              <text
                x="360"
                y="43"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="14"
                fontWeight="700"
                letterSpacing="2"
              >
                СЦЕНА · ЗЕРКАЛО 16 М
              </text>
              <text
                x="360"
                y="60"
                textAnchor="middle"
                fill="#D4D4D0"
                fontSize="11"
                fontWeight="500"
              >
                Глубина до арьера 20 м · авансцена 2,5 м
              </text>

              {/* Партер */}
              <path
                d="M110 96 H610 L654 214 Q360 236 66 214 Z"
                fill="#F4F4F1"
                stroke="#D6D6D0"
                strokeWidth="1.5"
              />
              {/* Декоративные ряды партера */}
              <g stroke="#E0E0DA" strokeWidth="1.5" fill="none">
                <path d="M124 122 Q360 136 596 122" />
                <path d="M112 146 Q360 162 608 146" />
                <path d="M100 170 Q360 188 620 170" />
                <path d="M88 194 Q360 214 632 194" />
              </g>
              <text
                x="360"
                y="156"
                textAnchor="middle"
                fill="#141414"
                fontSize="16"
                fontWeight="700"
                letterSpacing="1.5"
              >
                ПАРТЕР
              </text>
              <text
                x="360"
                y="179"
                textAnchor="middle"
                fill="#5A5A5A"
                fontSize="13"
                fontWeight="600"
              >
                {capacityParterre} мест
              </text>

              {/* Балкон */}
              <path
                d="M78 242 Q360 264 642 242 L666 306 Q360 326 54 306 Z"
                fill="#E8EEF5"
                stroke="#1B365D"
                strokeOpacity="0.35"
                strokeWidth="1.5"
              />
              <text
                x="360"
                y="278"
                textAnchor="middle"
                fill="#1B365D"
                fontSize="15"
                fontWeight="700"
                letterSpacing="1.5"
              >
                БАЛКОН
              </text>
              <text
                x="360"
                y="298"
                textAnchor="middle"
                fill="#1B365D"
                fontSize="12"
                fontWeight="600"
              >
                {capacityBalcony} мест
              </text>
            </svg>
          </div>

          {/* Легенда */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#5A5A5A]">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-3 w-3 rounded-xs bg-[#141414]" />
              Сцена (16 × 20 м)
            </span>
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-3 w-3 rounded-xs border border-[#D6D6D0] bg-[#F4F4F1]"
              />
              Партер ({capacityParterre} мест)
            </span>
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-3 w-3 rounded-xs border border-[#1B365D]/40 bg-[#E8EEF5]"
              />
              Балкон ({capacityBalcony} мест)
            </span>
          </div>
        </div>

        {/* Цифры вместимости */}
        <div className="lg:col-span-4 grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-1">
          <div
            data-surface=""
            className="rounded-2xl border border-[#E5E5E0] bg-white p-6 flex flex-col justify-center"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
              Общая вместимость
            </p>
            <p className="mt-2 text-4xl font-bold tracking-tight text-[#141414] tabular-nums">
              {capacityTotal}
            </p>
            <p className="mt-1 text-sm text-[#5A5A5A]">зрительских мест в зале</p>
          </div>

          <div
            data-surface=""
            className="rounded-2xl border border-[#E5E5E0] bg-white p-6 flex flex-col justify-center"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
              Партер
            </p>
            <p className="mt-2 text-4xl font-bold tracking-tight text-[#141414] tabular-nums">
              {capacityParterre}
            </p>
            <p className="mt-1 text-sm text-[#5A5A5A]">мест на основном уровне</p>
          </div>

          <div
            data-surface=""
            className="rounded-2xl border border-[#E5E5E0] bg-white p-6 flex flex-col justify-center"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#1B365D]">
              Балкон
            </p>
            <p className="mt-2 text-4xl font-bold tracking-tight text-[#141414] tabular-nums">
              {capacityBalcony}
            </p>
            <p className="mt-1 text-sm text-[#5A5A5A]">мест на верхнем ярусе</p>
          </div>
        </div>
      </section>

      {/* Технический паспорт во вкладках */}
      <section aria-labelledby="techpass-heading" className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 id="techpass-heading" className="text-2xl font-bold tracking-tight text-[#141414]">
            Технический паспорт площадки
          </h2>
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-[#5A5A5A]">
            Данные официального паспорта КВЦ «Губернский»
          </p>
        </div>

        <HallSpecsTabs />
      </section>

      {/* Контрастная редакционная карточка аренды */}
      <section
        aria-labelledby="rental-heading"
        data-surface=""
        className="rounded-2xl border border-[#141414] bg-[#141414] p-6 sm:p-9 text-white space-y-6"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span
            data-badge=""
            className="rounded-full bg-[#C82829] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.07em] text-white"
          >
            Онлайн-заявка — 2-е полугодие
          </span>
          <span className="text-xs font-medium uppercase tracking-[0.06em] text-white/70">
            Для организаторов и коллективов
          </span>
        </div>

        <div className="max-w-3xl space-y-2.5">
          <h2 id="rental-heading" className="text-2xl sm:text-3xl font-bold tracking-tight">
            Аренда зала и проведение мероприятий
          </h2>
          <p className="text-sm sm:text-base leading-relaxed text-white/80">
            Онлайн-форма бронирования зала с автоматической проверкой занятости дат запланирована на
            2-е полугодие модернизации сайта. Сейчас согласовать дату, технические условия и
            выступления коллективов можно напрямую с заведующей сектором по организации мероприятий.
          </p>
        </div>

        <div className="rounded-xl border border-white/15 bg-white/5 p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-base font-bold text-white">Усольцева Наталья Николаевна</p>
            <p className="mt-1 text-sm text-white/75">
              Заведующая сектором по организации и проведению мероприятий (выступления коллективов,
              заказ билетов)
            </p>
          </div>
          <a
            href="tel:+74942552452"
            data-cta=""
            className="inline-flex items-center justify-center min-h-[46px] px-6 rounded-full bg-[#C82829] text-white text-sm font-bold tracking-wide hover:bg-[#A61E1F] transition-colors shrink-0 tabular-nums"
          >
            +7 (4942) 55-24-52
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-sm">
          <Link
            href="/contacts"
            className="inline-flex items-center min-h-[44px] font-semibold text-white/90 hover:text-white underline underline-offset-4"
          >
            Все контакты и режим работы учреждения →
          </Link>
        </div>
      </section>
    </div>
  );
}
