import type { Metadata } from 'next';
import Link from 'next/link';
import { FaqAccordion, type FaqItem } from '@/components/FaqAccordion';

export const metadata: Metadata = {
  title: 'Посетителям',
  description:
    'Информация для посетителей КВЦ «Губернский»: режим работы кассы, ответы на частые вопросы, льготы, Пушкинская карта и доступная среда.',
};

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'kassa',
    question: 'Как работает касса учреждения?',
    answer:
      'Касса работает с 10:00 до 19:00, перерыв с 14:00 до 15:00. В период с июня по сентябрь график работы уточняйте по телефонам +7 (4942) 55-28-61 или +7 (4942) 55-63-62.',
  },
  {
    id: 'online',
    question: 'Возможно ли купить билеты онлайн?',
    answer:
      'Да, покупка электронных билетов выполняется через официального билетного оператора «Кострома-Концерт» (kostromakoncert.ru) — перейти к выбранному сеансу можно прямо из карточки мероприятия на этом сайте.',
  },
  {
    id: 'refund',
    question: 'Как вернуть или обменять билет?',
    answer:
      'Возврат и обмен билетов осуществляются в соответствии с правилами учреждения. По вопросам возврата билетов, купленных онлайн, обращайтесь в поддержку билетного оператора «Кострома-Концерт» или по справочному телефону +7 (4942) 55-28-61.',
  },
  {
    id: 'print',
    question: 'Нужно ли распечатывать электронные билеты?',
    answer:
      'Нет, распечатывать билет не требуется: достаточно сохранить его на телефоне и предъявить при входе в зал.',
  },
  {
    id: 'benefits',
    question: 'Где и как можно узнать информацию о льготах?',
    answer:
      'Основные категории льготного посещения указаны на этой странице ниже. Уточнить порядок оформления льготных билетов на конкретное мероприятие можно по телефону +7 (4942) 55-63-62.',
  },
];

export default function VisitorsPage() {
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8 space-y-12">
      <header className="max-w-3xl space-y-4">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C82829]" />
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
            Информация для зрителей
          </p>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141414]">
          Посетителям
        </h1>
        <p className="text-base text-[#5A5A5A]">
          Режим работы кассы, ответы на частые вопросы, сведения о льготах, Пушкинской карте и
          доступной среде в КВЦ «Губернский».
        </p>

        <nav aria-label="Разделы страницы" className="flex flex-wrap gap-2 pt-2">
          {[
            ['#kassa', 'Режим кассы'],
            ['#faq', 'Частые вопросы'],
            ['#benefits', 'Льготы'],
            ['#pushkin', 'Пушкинская карта'],
            ['#accessibility', 'Доступная среда'],
          ].map(([href, label]) => (
            <a
              key={href}
              href={href}
              data-secondary-btn=""
              className="inline-flex items-center min-h-[44px] px-4 rounded-full border border-[#E5E5E0] bg-[#F4F4F1] text-sm font-medium text-[#141414] hover:border-[#141414]/40 hover:bg-white transition-colors"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      {/* Касса */}
      <section
        id="kassa"
        data-surface=""
        className="scroll-mt-24 rounded-2xl border border-[#E5E5E0] bg-[#F7F7F5] p-6 sm:p-8"
      >
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C82829]" />
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
            Билетная касса
          </p>
        </div>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#141414]">
          Режим работы кассы
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3 text-sm">
          <div className="rounded-xl border border-[#E5E5E0] bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5A5A5A]">
              Часы работы
            </p>
            <p className="mt-2 text-2xl font-bold text-[#141414] tabular-nums">10:00–19:00</p>
            <p className="mt-1 text-[#5A5A5A]">Перерыв с 14:00 до 15:00</p>
          </div>
          <div className="rounded-xl border border-[#E5E5E0] bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5A5A5A]">
              Летний период (июнь–сентябрь)
            </p>
            <p className="mt-2 leading-relaxed text-[#141414]">
              График работы кассы рекомендуется уточнять по телефонам перед визитом.
            </p>
          </div>
          <div className="rounded-xl border border-[#E5E5E0] bg-white p-5 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5A5A5A]">
              Телефоны для справок
            </p>
            <div>
              <a
                href="tel:+74942552861"
                className="inline-flex items-center min-h-[44px] font-bold text-[#141414] hover:text-[#C82829] transition-colors tabular-nums"
              >
                +7 (4942) 55-28-61
              </a>
            </div>
            <div>
              <a
                href="tel:+74942556362"
                className="inline-flex items-center min-h-[44px] font-bold text-[#141414] hover:text-[#C82829] transition-colors tabular-nums"
              >
                +7 (4942) 55-63-62
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-24 space-y-4">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C82829]" />
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
            Ответы на вопросы
          </p>
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-[#141414]">
          Часто задаваемые вопросы
        </h2>
        <FaqAccordion items={FAQ_ITEMS} />
      </section>

      {/* Льготы и Пушкинская карта */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          id="benefits"
          data-surface=""
          className="scroll-mt-24 rounded-2xl border border-[#E5E5E0] bg-white p-6 sm:p-7 flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C82829]" />
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
                Социальные гарантии
              </p>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#141414]">
              Льготное посещение
            </h2>
            <ul className="space-y-3 text-sm leading-relaxed text-[#141414]">
              <li className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C82829]"
                />
                <span>
                  <strong>Участники СВО и члены их семей</strong> — право на бесплатное посещение
                  мероприятий учреждения при предъявлении подтверждающих документов.
                </span>
              </li>
              <li className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C82829]"
                />
                <span>
                  <strong>Многодетные семьи</strong> — бесплатное посещение мероприятий в
                  соответствии с постановлением от 31.10.2022 № 538-а.
                </span>
              </li>
            </ul>
          </div>
          <p className="text-sm text-[#5A5A5A] border-t border-[#E5E5E0] pt-4">
            Уточнить наличие льготных билетов на конкретную дату:{' '}
            <a
              href="tel:+74942556362"
              className="font-semibold text-[#141414] hover:text-[#C82829] tabular-nums"
            >
              +7 (4942) 55-63-62
            </a>
            .
          </p>
        </section>

        <section
          id="pushkin"
          data-surface=""
          className="scroll-mt-24 rounded-2xl border border-[#1B365D]/20 bg-[#F4F7FB] p-6 sm:p-7 flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                data-badge=""
                className="rounded-full bg-[#1B365D] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-white"
              >
                Молодёжь 14–22 года
              </span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#141414]">Пушкинская карта</h2>
            <p className="text-sm leading-relaxed text-[#5A5A5A]">
              Мероприятия, участвующие в программе «Пушкинская карта», отмечены в афише специальным
              значком. Оплата выполняется на сайте официального билетного оператора
              «Кострома-Концерт».
            </p>
          </div>
          <div>
            <Link
              href="/?pushkinCard=true"
              data-cta=""
              className="inline-flex items-center justify-center min-h-[46px] px-6 rounded-full bg-[#1B365D] text-white text-xs font-bold uppercase tracking-[0.07em] hover:opacity-90 transition-opacity"
            >
              Показать события по Пушкинской карте →
            </Link>
          </div>
        </section>
      </div>

      {/* Доступная среда */}
      <section
        id="accessibility"
        data-surface=""
        className="scroll-mt-24 rounded-2xl border border-[#E5E5E0] bg-[#F7F7F5] p-6 sm:p-8 space-y-5"
      >
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C82829]" />
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5A5A5A]">
              Безбарьерное пространство
            </p>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[#141414]">Доступная среда</h2>
          <p className="text-sm text-[#5A5A5A]">
            В здании КВЦ «Губернский» предусмотрены условия для комфортного посещения зрителями с
            ограниченными возможностями здоровья:
          </p>
        </div>

        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 text-sm text-[#141414]">
          {[
            'Пандусы на входе в здание и при входе в зрительный зал',
            'Контрастная маркировка дверей и стеклянных полотен',
            'Навигационные указатели внутри помещений',
            'Выделенные парковочные места для инвалидов',
            'Тактильный стенд с информацией шрифтом Брайля',
            'Предоставление кресла-коляски при необходимости',
          ].map((item, idx) => (
            <li
              key={item}
              className="rounded-xl border border-[#E5E5E0] bg-white p-4 flex items-start gap-3"
            >
              <span className="text-xs font-bold text-[#C82829] tabular-nums pt-0.5">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span className="leading-snug">{item}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
