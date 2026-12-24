'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const A11Y_STORAGE_KEY = 'kvc-a11y-mode';

const NAV_ITEMS = [
  { href: '/', label: 'Афиша' },
  { href: '/hall', label: 'Зал и аренда' },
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
    <header className="sticky top-0 z-40 h-[68px] bg-white/95 backdrop-blur-sm border-b border-[#E5E5E0]">
      <div className="mx-auto flex h-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-3 min-h-[44px] shrink-0 text-[#141414] hover:opacity-85 transition-opacity"
        >
          <span
            aria-hidden="true"
            data-logo-mark=""
            className="flex h-9 w-9 items-center justify-center rounded-md bg-[#141414] text-white font-bold text-xs tracking-wider"
          >
            КВЦ
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-sm font-bold uppercase tracking-[0.03em]">
              КВЦ «Губернский»
            </span>
            <span className="text-[11px] text-[#5A5A5A]">г. Кострома</span>
          </span>
        </Link>

        <nav aria-label="Основная навигация" className="hidden lg:flex h-full items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`relative inline-flex items-center h-full px-3.5 text-sm font-medium transition-colors ${
                  active
                    ? 'text-[#C82829]'
                    : 'text-[#141414] hover:text-[#C82829]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3.5 bottom-0 h-[2px] bg-[#C82829]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <a
            href="tel:+74942552861"
            className="hidden xl:inline-flex items-center min-h-[44px] px-1 text-sm font-medium text-[#141414] hover:text-[#C82829] transition-colors tabular-nums whitespace-nowrap"
          >
            +7 (4942) 55-28-61
          </a>

          <button
            type="button"
            onClick={toggleHighContrast}
            aria-pressed={highContrast}
            data-secondary-btn=""
            title="Переключить версию для слабовидящих"
            className={`inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-3 rounded-full text-sm font-medium transition-colors cursor-pointer ${
              highContrast
                ? 'bg-[#141414] text-white border border-[#141414]'
                : 'text-[#141414] hover:bg-[#F4F4F1] border border-transparent hover:border-[#E5E5E0]'
            }`}
          >
            <svg
              aria-hidden="true"
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <span className="hidden md:inline text-[13px]">
              {highContrast ? 'Обычная версия' : 'Для слабовидящих'}
            </span>
          </button>

          <Link
            href="/#afisha"
            data-cta=""
            className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-[#C82829] text-white text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#A61E1F] transition-colors shadow-xs"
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
            className="lg:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full border border-[#E5E5E0] bg-white text-[#141414] hover:bg-[#F4F4F1] cursor-pointer"
          >
            {menuOpen ? (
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
            ) : (
              <svg
                aria-hidden="true"
                width="20"
                height="20"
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
                  className={`flex items-center min-h-[44px] px-3 rounded-lg text-base font-medium ${
                    active ? 'bg-[#F4F4F1] text-[#C82829]' : 'text-[#141414] hover:bg-[#F4F4F1]'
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
                className="flex items-center justify-center min-h-[44px] px-4 rounded-full border border-[#E5E5E0] text-sm font-medium text-[#141414]"
              >
                {highContrast ? 'Выключить версию для слабовидящих' : 'Версия для слабовидящих'}
              </button>
              <Link
                href="/#afisha"
                data-cta=""
                className="flex items-center justify-center min-h-[44px] px-4 rounded-full bg-[#C82829] text-white text-xs font-bold uppercase tracking-[0.08em]"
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
