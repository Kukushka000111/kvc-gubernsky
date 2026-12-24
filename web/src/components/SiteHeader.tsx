'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const A11Y_STORAGE_KEY = 'kvc-a11y-mode';

const NAV_ITEMS = [
  { href: '/', label: 'Афиша' },
  { href: '/hall', label: 'Зал и техпаспорт' },
  { href: '/visitors', label: 'Посетителям' },
  { href: '/contacts', label: 'Контакты' },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [highContrast, setHighContrast] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(A11Y_STORAGE_KEY) === 'high-contrast';
      setHighContrast(saved);
      if (saved) {
        document.documentElement.setAttribute('data-a11y', 'high-contrast');
      } else {
        document.documentElement.removeAttribute('data-a11y');
      }
    } catch {
      // localStorage может быть недоступен в приватном режиме
    }
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  function toggleHighContrast() {
    const next = !highContrast;
    setHighContrast(next);
    if (next) {
      document.documentElement.setAttribute('data-a11y', 'high-contrast');
      try {
        localStorage.setItem(A11Y_STORAGE_KEY, 'high-contrast');
      } catch {
        // ignore
      }
    } else {
      document.documentElement.removeAttribute('data-a11y');
      try {
        localStorage.removeItem(A11Y_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }

  return (
    <header className="sticky top-0 z-40 h-[72px] bg-white/95 backdrop-blur border-b border-[#E5E5E0]">
      <div className="mx-auto flex h-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-3 min-h-[44px] shrink-0 text-[#141414] hover:opacity-85 transition-opacity"
        >
          <span
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-md bg-[#141414] text-white font-bold text-sm tracking-tight"
          >
            КВЦ
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-base font-bold tracking-tight">КВЦ «Губернский»</span>
            <span className="text-xs text-[#5A5A5A]">г. Кострома</span>
          </span>
        </Link>

        <nav aria-label="Основная навигация" className="hidden lg:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center min-h-[44px] px-3.5 rounded-md text-sm font-medium transition-colors ${
                  active
                    ? 'text-[#C82829] bg-[#F7F7F5]'
                    : 'text-[#141414] hover:text-[#C82829] hover:bg-[#F7F7F5]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleHighContrast}
            aria-pressed={highContrast}
            data-secondary-btn=""
            title="Переключить версию для слабовидящих"
            className={`inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-3 rounded-md border text-sm font-medium transition-colors cursor-pointer ${
              highContrast
                ? 'border-[#141414] bg-[#141414] text-white'
                : 'border-[#E5E5E0] bg-white text-[#141414] hover:bg-[#F7F7F5]'
            }`}
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <span className="hidden xl:inline">
              {highContrast ? 'Обычная версия' : 'Для слабовидящих'}
            </span>
          </button>

          <Link
            href="/#afisha"
            data-cta=""
            className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-5 rounded-md bg-[#C82829] text-white text-sm font-semibold hover:bg-[#A61E1F] transition-colors"
          >
            Выбрать билет
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
            data-secondary-btn=""
            className="lg:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-md border border-[#E5E5E0] bg-white text-[#141414] hover:bg-[#F7F7F5] cursor-pointer"
          >
            {menuOpen ? (
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            ) : (
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M3 6h18M3 12h18M3 18h18" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Мобильное меню"
          className="lg:hidden border-b border-[#E5E5E0] bg-white px-4 py-4 shadow-md"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center min-h-[44px] px-3 rounded-md text-base font-medium ${
                    active ? 'bg-[#F7F7F5] text-[#C82829]' : 'text-[#141414] hover:bg-[#F7F7F5]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-3 pt-3 border-t border-[#E5E5E0] flex flex-col gap-2">
              <button
                type="button"
                onClick={toggleHighContrast}
                aria-pressed={highContrast}
                data-secondary-btn=""
                className="flex items-center justify-center min-h-[44px] px-4 rounded-md border border-[#E5E5E0] text-sm font-medium text-[#141414]"
              >
                {highContrast ? 'Выключить версию для слабовидящих' : 'Версия для слабовидящих'}
              </button>
              <Link
                href="/#afisha"
                data-cta=""
                className="flex items-center justify-center min-h-[44px] px-4 rounded-md bg-[#C82829] text-white text-sm font-semibold"
              >
                Выбрать билет
              </Link>
              <a
                href="tel:+74942552861"
                className="flex items-center min-h-[44px] px-3 text-sm text-[#5A5A5A]"
              >
                Справки: +7 (4942) 55-28-61
              </a>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
