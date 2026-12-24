import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Контакты',
  description:
    'Адрес КВЦ «Губернский» (г. Кострома, ул. Депутатская, 49), маршруты автобусов, режим работы, телефоны руководства и справочной службы.',
};

const BUS_ROUTES = ['№ 1', '№ 2', '№ 8', '№ 27', '№ 57'] as const;

const STAFF = [
  {
    name: 'Волков Владимир Евгеньевич',
    role: 'Директор',
    phone: '+7 (4942) 55-28-61',
    tel: '+74942552861',
    phoneNote: 'Приёмная / справки',
  },
  {
    name: 'Соколова Елена Николаевна',
    role: 'Заместитель директора по финансам',
    phone: '+7 (4942) 55-89-63',
    tel: '+74942558963',
    phoneNote: 'Прямой телефон',
  },
  {
    name: 'Самуйлова Анжелика Николаевна',
    role: 'Заместитель директора по организационным вопросам',
    phone: '+7 (4942) 55-63-62',
    tel: '+74942556362',
    phoneNote: 'Организационные вопросы и льготы',
  },
  {
    name: 'Усольцева Наталья Николаевна',
    role: 'Заведующая сектором по организации и проведению мероприятий (выступления новых коллективов, заказ билетов)',
    phone: '+7 (4942) 55-24-52',
    tel: '+74942552452',
    phoneNote: 'Аренда и проведение мероприятий',
  },
] as const;

export default function ContactsPage() {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8 space-y-12">
      <header className="max-w-3xl space-y-3">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C82829]" />
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
            ОГБУК «КВЦ «Губернский»»
          </p>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141414]">
          Контакты и проезд
        </h1>
        <p className="text-base text-[#5A5A5A]">
          Адрес концертно-выставочного центра, маршруты общественного транспорта, график работы и
          телефоны служб.
        </p>
      </header>

      {/* Основные карточки контактов */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          data-surface=""
          className="lg:col-span-5 rounded-2xl border border-[#E5E5E0] bg-[#F7F7F5] p-6 space-y-4"
        >
          <h2 className="text-base font-bold uppercase tracking-[0.04em] text-[#141414]">
            Справки и электронная почта
          </h2>
          <div className="space-y-3 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5A5A5A]">
                Справочная служба
              </p>
              <a
                href="tel:+74942552861"
                className="inline-flex items-center min-h-[44px] text-lg font-bold text-[#141414] hover:text-[#C82829] transition-colors tabular-nums"
              >
                +7 (4942) 55-28-61
              </a>
            </div>

            <div className="border-t border-[#E5E5E0] pt-3">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5A5A5A]">
                Электронная почта
              </p>
              <a
                href="mailto:kvc-kos@dkko.kostroma.gov.ru"
                className="inline-flex items-center min-h-[44px] text-sm font-semibold text-[#141414] hover:text-[#C82829] transition-colors break-words"
              >
                kvc-kos@dkko.kostroma.gov.ru
              </a>
            </div>
          </div>
        </section>

        <section
          data-surface=""
          className="lg:col-span-7 rounded-2xl border border-[#E5E5E0] bg-[#F7F7F5] p-6 space-y-4"
        >
          <h2 className="text-base font-bold uppercase tracking-[0.04em] text-[#141414]">
            Режим работы
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-sm">
            <div className="rounded-xl border border-[#E5E5E0] bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5A5A5A]">
                Касса
              </p>
              <p className="mt-1.5 text-base font-bold text-[#141414] tabular-nums">10:00–19:00</p>
              <p className="mt-1 text-xs text-[#5A5A5A]">Перерыв 14:00–15:00</p>
            </div>
            <div className="rounded-xl border border-[#E5E5E0] bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5A5A5A]">
                Мероприятия
              </p>
              <p className="mt-1.5 text-base font-bold text-[#141414] tabular-nums">10:00–22:00</p>
              <p className="mt-1 text-xs text-[#5A5A5A]">В дни концертов</p>
            </div>
            <div className="rounded-xl border border-[#E5E5E0] bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5A5A5A]">
                Администрация
              </p>
              <p className="mt-1.5 text-base font-bold text-[#141414] tabular-nums">9:00–18:00</p>
              <p className="mt-1 text-xs text-[#5A5A5A]">Понедельник – пятница</p>
            </div>
          </div>
        </section>
      </div>

      {/* Блок «Как добраться» */}
      <section
        aria-labelledby="directions-heading"
        data-surface=""
        className="rounded-2xl border border-[#E5E5E0] bg-white p-6 sm:p-8 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="space-y-3 max-w-2xl">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C82829]" />
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
              Маршрут до концертного зала
            </p>
          </div>
          <h2 id="directions-heading" className="text-2xl font-bold tracking-tight text-[#141414]">
            Как добраться
          </h2>
          <address className="not-italic text-base font-semibold text-[#141414]">
            156002, г. Кострома, ул. Депутатская, 49
          </address>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-sm text-[#5A5A5A]">Городские автобусы:</span>
            {BUS_ROUTES.map((route) => (
              <span
                key={route}
                data-badge=""
                className="rounded-full border border-[#E5E5E0] bg-[#F4F4F1] px-3 py-1 text-xs font-semibold text-[#141414]"
              >
                {route}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <a
            href="https://yandex.ru/maps/?text=%D0%9A%D0%BE%D1%81%D1%82%D1%80%D0%BE%D0%BC%D0%B0%2C%20%D1%83%D0%BB%D0%B8%D1%86%D0%B0%20%D0%94%D0%B5%D0%BF%D1%83%D1%82%D0%B0%D1%82%D1%81%D0%BA%D0%B0%D1%8F%2C%2049"
            target="_blank"
            rel="noopener noreferrer"
            data-cta=""
            className="inline-flex items-center justify-center min-h-[46px] px-5 rounded-full bg-[#C82829] text-white text-xs font-bold uppercase tracking-[0.07em] hover:bg-[#A61E1F] transition-colors"
          >
            Открыть в Яндекс Картах ↗
          </a>
          <a
            href="https://2gis.ru/kostroma/search/%D1%83%D0%BB%D0%B8%D1%86%D0%B0%20%D0%94%D0%B5%D0%BF%D1%83%D1%82%D0%B0%D1%82%D1%81%D0%BA%D0%B0%D1%8F%2C%2049"
            target="_blank"
            rel="noopener noreferrer"
            data-secondary-btn=""
            className="inline-flex items-center justify-center min-h-[46px] px-5 rounded-full border border-[#E5E5E0] bg-[#F4F4F1] text-[#141414] text-xs font-bold uppercase tracking-[0.07em] hover:border-[#141414]/40 hover:bg-white transition-colors"
          >
            Открыть в 2ГИС ↗
          </a>
        </div>
      </section>

      {/* Руководство и отделы */}
      <section aria-labelledby="staff-heading" className="space-y-4">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C82829]" />
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
            Администрация
          </p>
        </div>
        <h2 id="staff-heading" className="text-2xl font-bold tracking-tight text-[#141414]">
          Руководство и организационные вопросы
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {STAFF.map((person) => (
            <article
              key={person.name}
              data-surface=""
              className="rounded-2xl border border-[#E5E5E0] bg-white p-6 flex flex-col justify-between gap-4 transition-colors hover:border-[#141414]/25"
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#5A5A5A]">
                  {person.phoneNote}
                </p>
                <h3 className="mt-1.5 text-base font-bold text-[#141414]">{person.name}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#5A5A5A]">{person.role}</p>
              </div>
              <div className="border-t border-[#E5E5E0]/80 pt-3">
                <a
                  href={`tel:${person.tel}`}
                  className="inline-flex items-center min-h-[44px] text-sm font-bold text-[#C82829] hover:underline tabular-nums"
                >
                  {person.phone}
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
