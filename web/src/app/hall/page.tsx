import type { Metadata } from 'next';
import Link from 'next/link';
import { getMainHall } from '@/lib/events-repo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Зал и технический паспорт',
  description:
    'Технические характеристики концертного зала КВЦ «Губернский» на 1116 мест (партер 759, балкон 357): параметры сцены, звуковое, световое и проекционное оборудование.',
};

const STAGE_SPECS = [
  ['Зеркало сцены (ширина)', '16 м'],
  ['Авансцена до пожарного занавеса', '2,5 м'],
  ['Глубина сцены до арьера', '20 м'],
  ['Глубина до экрана проекции', '15 м'],
  ['Высота порталов', '7,5 м'],
  ['Высота до колосников', '20 м'],
  ['Механические штанкеты', '36 шт. (управление с пульта)'],
  ['Одежда сцены', '2 комплекта: светлая и «чёрный кабинет» (4 плана кулис шириной 3 м, задний занавес из двух половин)'],
  ['Планшет сцены', 'Оргалит'],
] as const;

const SOUND_SPECS = [
  ['Акустическая система', 'Dynacord 5,2 кВт (Dynacord C 25,2 — 2 шт., Dynacord SUB 2,18 — 2 шт.)'],
  ['Усилители', 'Dynacord LX-2200 — 1 шт., Dynacord LX-3000 — 1 шт.'],
  ['Мониторная система', '2 линии по 2 кабинета JBL MRX 512 M, усилитель Crown XLS 2500'],
  ['Микшерный пульт', 'Yamaha TF5'],
  ['Мультикор', '24 XLR / 4 JACK'],
  ['Радиомикрофоны', 'Shure BLX 24E/SM-58 — 3 шт.'],
  ['Проводные микрофоны', 'Shure SM-58 (5 шт.), Invotone DM-300 PRO (5 шт.), Sennheiser E 945 (2 шт.), Sennheiser E 845 (1 шт.)'],
  ['Конденсаторные микрофоны', 'CM-610 PRO — 8 шт.'],
  ['Микрофонные стойки', '10 шт.'],
] as const;

const LIGHT_AND_VIDEO = [
  ['Световой пульт', 'Maxim XXXL'],
  ['Приборы PAR 64 (1 кВт)', '104 шт.'],
  ['Следящая пушка', 'Pharus 1500 W — 1 шт. (за дополнительную оплату)'],
  ['Экран обратной проекции', '6 × 9 м'],
  ['Проектор', 'Panasonic 6000 Lumen (за дополнительную оплату)'],
  ['Гримёрные комнаты', '7 шт. (стулья, стол, зеркало, вешала, мягкая мебель)'],
] as const;

export default async function HallPage() {
  const hall = await getMainHall();

  const capacityTotal = hall?.capacityTotal ?? 1116;
  const capacityParterre = hall?.capacityParterre ?? 759;
  const capacityBalcony = hall?.capacityBalcony ?? 357;

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8 space-y-12">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#5A5A5A]">
          Площадка КВЦ «Губернский»
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141414]">
          Технический паспорт и характеристики зала
        </h1>
        <p className="text-base text-[#5A5A5A]">
          Сцена концертного зала приспособлена для концертов, спектаклей, балета, детских программ и
          торжественных мероприятий.
        </p>
      </header>

      {/* Ключевые цифры */}
      <section aria-label="Вместимость зала" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div
          data-surface=""
          className="rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-6"
        >
          <p className="text-sm text-[#5A5A5A]">Общая вместимость</p>
          <p className="mt-2 text-4xl font-bold text-[#141414]">{capacityTotal}</p>
          <p className="mt-1 text-sm text-[#5A5A5A]">зрительских мест</p>
        </div>
        <div
          data-surface=""
          className="rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-6"
        >
          <p className="text-sm text-[#5A5A5A]">Партер</p>
          <p className="mt-2 text-4xl font-bold text-[#141414]">{capacityParterre}</p>
          <p className="mt-1 text-sm text-[#5A5A5A]">мест в основном зале</p>
        </div>
        <div
          data-surface=""
          className="rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-6"
        >
          <p className="text-sm text-[#5A5A5A]">Балкон</p>
          <p className="mt-2 text-4xl font-bold text-[#141414]">{capacityBalcony}</p>
          <p className="mt-1 text-sm text-[#5A5A5A]">мест на балконе</p>
        </div>
      </section>

      {/* Таблицы техпаспорта */}
      <div className="space-y-10">
        <section aria-labelledby="stage-heading" className="space-y-4">
          <h2 id="stage-heading" className="text-2xl font-bold text-[#141414]">
            Параметры сцены
          </h2>
          <div className="overflow-x-auto rounded-lg border border-[#E5E5E0] bg-white">
            <table className="w-full text-left text-sm">
              <tbody className="divide-y divide-[#E5E5E0]">
                {STAGE_SPECS.map(([label, value]) => (
                  <tr key={label}>
                    <th scope="row" className="w-2/5 px-5 py-3.5 font-medium text-[#5A5A5A]">
                      {label}
                    </th>
                    <td className="px-5 py-3.5 text-[#141414]">{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="sound-heading" className="space-y-4">
          <h2 id="sound-heading" className="text-2xl font-bold text-[#141414]">
            Звуковое оборудование
          </h2>
          <div className="overflow-x-auto rounded-lg border border-[#E5E5E0] bg-white">
            <table className="w-full text-left text-sm">
              <tbody className="divide-y divide-[#E5E5E0]">
                {SOUND_SPECS.map(([label, value]) => (
                  <tr key={label}>
                    <th scope="row" className="w-2/5 px-5 py-3.5 font-medium text-[#5A5A5A]">
                      {label}
                    </th>
                    <td className="px-5 py-3.5 text-[#141414]">{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="light-heading" className="space-y-4">
          <h2 id="light-heading" className="text-2xl font-bold text-[#141414]">
            Свет, проекция и гримёрные
          </h2>
          <div className="overflow-x-auto rounded-lg border border-[#E5E5E0] bg-white">
            <table className="w-full text-left text-sm">
              <tbody className="divide-y divide-[#E5E5E0]">
                {LIGHT_AND_VIDEO.map(([label, value]) => (
                  <tr key={label}>
                    <th scope="row" className="w-2/5 px-5 py-3.5 font-medium text-[#5A5A5A]">
                      {label}
                    </th>
                    <td className="px-5 py-3.5 text-[#141414]">{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Блок аренды (2-е полугодие) */}
      <section
        aria-labelledby="rental-heading"
        data-surface=""
        className="rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-6 sm:p-8 space-y-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="rental-heading" className="text-2xl font-bold text-[#141414]">
            Аренда зала и проведение мероприятий
          </h2>
          <span
            data-badge=""
            className="rounded border border-[#141414]/20 bg-white px-2.5 py-1 text-xs font-semibold text-[#141414]"
          >
            Онлайн-заявка — 2-е полугодие
          </span>
        </div>

        <p className="max-w-3xl text-sm leading-relaxed text-[#5A5A5A]">
          Интерактивная форма онлайн-заявки на аренду зала с автоматической проверкой занятости дат
          запланирована на второй этап модернизации сайта. Сейчас согласовать дату, технические
          условия и выступление коллективов можно напрямую с заведующей сектором по организации и
          проведению мероприятий.
        </p>

        <div className="rounded-md border border-[#E5E5E0] bg-white p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-[#141414]">Усольцева Наталья Николаевна</p>
            <p className="text-sm text-[#5A5A5A]">
              Заведующая сектором по организации и проведению мероприятий (выступления коллективов,
              заказ билетов)
            </p>
          </div>
          <a
            href="tel:+74942552452"
            data-cta=""
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-md bg-[#C82829] text-white text-sm font-semibold hover:bg-[#A61E1F] shrink-0"
          >
            +7 (4942) 55-24-52
          </a>
        </div>

        <div className="pt-1">
          <Link
            href="/contacts"
            className="inline-flex items-center min-h-[44px] text-sm font-medium text-[#C82829] hover:underline"
          >
            Все контакты и режим работы учреждения →
          </Link>
        </div>
      </section>
    </div>
  );
}
