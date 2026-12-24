import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-[#E5E5E0] bg-[#F7F7F5] text-[#141414]">
      <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-base font-bold">КВЦ «Губернский»</p>
            <p className="mt-2 text-sm text-[#5A5A5A]">
              ОГБУК «Концертно-выставочный центр «Губернский»». Главная концертная площадка
              г. Костромы и Костромской области на 1116 мест.
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#5A5A5A]">
              Разделы
            </p>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link
                  href="/"
                  className="inline-flex items-center min-h-[44px] py-1 hover:text-[#C82829]"
                >
                  Афиша мероприятий
                </Link>
              </li>
              <li>
                <Link
                  href="/hall"
                  className="inline-flex items-center min-h-[44px] py-1 hover:text-[#C82829]"
                >
                  Зал и аренда
                </Link>
              </li>
              <li>
                <Link
                  href="/visitors"
                  className="inline-flex items-center min-h-[44px] py-1 hover:text-[#C82829]"
                >
                  Посетителям, льготы и FAQ
                </Link>
              </li>
              <li>
                <Link
                  href="/contacts"
                  className="inline-flex items-center min-h-[44px] py-1 hover:text-[#C82829]"
                >
                  Контакты и проезд
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#5A5A5A]">
              Адрес и касса
            </p>
            <address className="mt-3 not-italic space-y-2 text-sm text-[#141414]">
              <p>156002, г. Кострома, ул. Депутатская, 49</p>
              <p className="text-[#5A5A5A]">Автобусы: 1, 2, 8, 27, 57</p>
              <p>
                Справки:{' '}
                <a
                  href="tel:+74942552861"
                  className="inline-flex items-center min-h-[44px] font-medium hover:text-[#C82829]"
                >
                  +7 (4942) 55-28-61
                </a>
              </p>
              <p className="text-[#5A5A5A]">Касса: 10:00–19:00, перерыв 14:00–15:00</p>
            </address>
          </div>

          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#5A5A5A]">
              Официальные сведения
            </p>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <a
                  href="http://www.kvc-kos.ru/archiv.php"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center min-h-[44px] py-1 hover:text-[#C82829]"
                >
                  Официальные документы учреждения ↗
                </a>
              </li>
              <li>
                <a
                  href="https://bus.gov.ru/agency/41074"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center min-h-[44px] py-1 hover:text-[#C82829]"
                >
                  Сведения на bus.gov.ru ↗
                </a>
              </li>
              <li>
                <a
                  href="https://kostromakoncert.ru/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center min-h-[44px] py-1 hover:text-[#C82829]"
                >
                  Билетный оператор «Кострома-Концерт» ↗
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-[#E5E5E0] pt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-[#5A5A5A]">
          <p>© ОГБУК «КВЦ «Губернский»», г. Кострома</p>
          <p>Возрастная маркировка информационной продукции: 0+</p>
        </div>
      </div>
    </footer>
  );
}
