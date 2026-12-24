import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Контакты',
  description:
    'Адрес КВЦ «Губернский» (г. Кострома, ул. Депутатская, 49), маршруты автобусов, режим работы, телефоны руководства и справочной службы.',
};

const STAFF = [
  {
    name: 'Волков Владимир Евгеньевич',
    role: 'Директор',
    phone: null,
  },
  {
    name: 'Соколова Елена Николаевна',
    role: 'Заместитель директора по финансам',
    phone: '+7 (4942) 55-89-63',
    tel: '+74942558963',
  },
  {
    name: 'Самуйлова Анжелика Николаевна',
    role: 'Заместитель директора по организационным вопросам',
    phone: '+7 (4942) 55-63-62',
    tel: '+74942556362',
  },
  {
    name: 'Усольцева Наталья Николаевна',
    role: 'Заведующая сектором по организации и проведению мероприятий (выступления новых коллективов, заказ билетов)',
    phone: '+7 (4942) 55-24-52',
    tel: '+74942552452',
  },
] as const;

export default function ContactsPage() {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8 space-y-12">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#5A5A5A]">
          ОГБУК «КВЦ «Губернский»»
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141414]">
          Контакты и проезд
        </h1>
        <p className="text-base text-[#5A5A5A]">
          Адрес концертно-выставочного центра, маршруты общественного транспорта, график работы и
          телефоны служб.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section
          data-surface=""
          className="rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-6 space-y-3"
        >
          <h2 className="text-lg font-bold text-[#141414]">Адрес и проезд</h2>
          <address className="not-italic text-sm space-y-2 text-[#141414]">
            <p className="font-medium">156002, г. Кострома, ул. Депутатская, 49</p>
            <p className="text-[#5A5A5A]">
              Проезд городскими автобусами: <strong>№ 1, 2, 8, 27, 57</strong>.
            </p>
          </address>
        </section>

        <section
          data-surface=""
          className="rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-6 space-y-3"
        >
          <h2 className="text-lg font-bold text-[#141414]">Справки и почта</h2>
          <div className="text-sm space-y-2">
            <p>
              Справочная служба:{' '}
              <a
                href="tel:+74942552861"
                className="font-semibold text-[#141414] hover:text-[#C82829]"
              >
                +7 (4942) 55-28-61
              </a>
            </p>
            <p>
              Электронная почта:{' '}
              <a
                href="mailto:kvc-kos@dkko.kostroma.gov.ru"
                className="font-medium text-[#141414] hover:text-[#C82829] break-all"
              >
                kvc-kos@dkko.kostroma.gov.ru
              </a>
            </p>
          </div>
        </section>

        <section
          data-surface=""
          className="rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-6 space-y-3"
        >
          <h2 className="text-lg font-bold text-[#141414]">Режим работы</h2>
          <ul className="text-sm space-y-1.5 text-[#5A5A5A]">
            <li>
              <strong className="text-[#141414]">Касса:</strong> 10:00–19:00 (перерыв 14:00–15:00)
            </li>
            <li>
              <strong className="text-[#141414]">Массовые мероприятия:</strong> 10:00–22:00
            </li>
            <li>
              <strong className="text-[#141414]">Администрация:</strong> пн–пт, 9:00–18:00
            </li>
          </ul>
        </section>
      </div>

      {/* Руководство и отделы */}
      <section aria-labelledby="staff-heading" className="space-y-4">
        <h2 id="staff-heading" className="text-2xl font-bold text-[#141414]">
          Руководство и организационные вопросы
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {STAFF.map((person) => (
            <article
              key={person.name}
              data-surface=""
              className="rounded-lg border border-[#E5E5E0] bg-white p-5 flex flex-col justify-between gap-3"
            >
              <div>
                <h3 className="text-base font-bold text-[#141414]">{person.name}</h3>
                <p className="mt-1 text-sm text-[#5A5A5A]">{person.role}</p>
              </div>
              {person.phone && (
                <div>
                  <a
                    href={`tel:${person.tel}`}
                    className="inline-flex items-center min-h-[44px] text-sm font-semibold text-[#C82829] hover:underline"
                  >
                    {person.phone}
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
