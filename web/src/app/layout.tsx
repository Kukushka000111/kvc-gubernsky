import type { Metadata } from 'next';
import { Golos_Text } from 'next/font/google';
import './globals.css';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';

const golosText = Golos_Text({
  variable: '--font-golos',
  subsets: ['cyrillic', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'КВЦ «Губернский» — афиша мероприятий, г. Кострома',
    template: '%s — КВЦ «Губернский»',
  },
  description:
    'Официальная афиша концертно-выставочного центра «Губернский» в Костроме: концерты, спектакли, детские программы, балет, характеристики зала и информация для посетителей.',
};

const a11yInitScript = `
(function() {
  try {
    if (localStorage.getItem('kvc-a11y-mode') === 'high-contrast') {
      document.documentElement.setAttribute('data-a11y', 'high-contrast');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" className={golosText.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: a11yInitScript }} />
      </head>
      <body className="min-h-screen flex flex-col bg-white text-[#141414] antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-[#141414] focus:text-white focus:px-4 focus:py-3 focus:rounded"
        >
          Перейти к основному содержанию
        </a>
        <SiteHeader />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
