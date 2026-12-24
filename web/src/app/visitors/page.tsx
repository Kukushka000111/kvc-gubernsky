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
        <p className="text-xs font-semibold uppercase tracking-wider text-[#5A5A5A]">
          Информация для зрителей
        </p>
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
              className="inline-flex items-center min-h-[44px] px-4 rounded-md border border-[#E5E5E0] bg-[#F7F7F5] text-sm font-medium text-[#141414] hover:border-[#141414]/40"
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
        className="scroll-mt-24 rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-6 sm:p-8"
      >
        <h2 className="text-2xl font-bold text-[#141414]">Режим работы кассы</h2>
        <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-3 text-sm">
          <div>
            <p className="text-[#5A5A5A]">Часы работы</p>
            <p className="mt-1 text-lg font-bold text-[#141414]">10:00–19:00</p>
            <p className="mt-1 text-[#5A5A5A]">Перерыв с 14:00 до 15:00</p>
          </div>
          <div>
            <p className="text-[#5A5A5A]">Летний период (июнь–сентябрь)</p>
            <p className="mt-1 text-[#141414]">
              График работы кассы рекомендуется уточнять по телефонам перед визитом.
            </p>
          </div>
          <div>
            <p className="text-[#5A5A5A]">Телефоны для справок</p>
            <p className="mt-1">
              <a href="tel:+74942552861" className="font-semibold text-[#141414] hover:text-[#C82829]">
                +7 (4942) 55-28-61
              </a>
            </p>
            <p className="mt-1">
              <a href="tel:+74942556362" className="font-semibold text-[#141414] hover:text-[#C82829]">
                +7 (4942) 55-63-62
              </a>
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-24 space-y-4">
        <h2 className="text-2xl font-bold text-[#141414]">Часто задаваемые вопросы</h2>
        <FaqAccordion items={FAQ_ITEMS} />
      </section>

      {/* Льготы и Пушкинская карта */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          id="benefits"
          data-surface=""
          className="scroll-mt-24 rounded-lg border border-[#E5E5E0] bg-white p-6 space-y-4"
        >
          <h2 className="text-2xl font-bold text-[#141414]">Льготное посещение</h2>
          <ul className="space-y-3 text-sm text-[#141414] list-disc pl-5">
            <li>
              <strong>Участники СВО и члены их семей</strong> — право на бесплатное посещение
              мероприятий учреждения при предъявлении подтверждающих документов.
            </li>
            <li>
              <strong>Многодетные семьи</strong> — бесплатное посещение мероприятий в соответствии
              с постановлением от 31.10.2022 № 538-а.
            </li>
          </ul>
          <p className="text-sm text-[#5A5A5A]">
            Уточнить наличие льготных билетов на конкретную дату можно по телефону{' '}
            <a href="tel:+74942556362" className="font-medium text-[#141414] hover:text-[#C82829]">
              +7 (4942) 55-63-62
            </a>
            .
          </p>
        </section>

        <section
          id="pushkin"
          data-surface=""
          className="scroll-mt-24 rounded-lg border border-[#E5E5E0] bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl font-bold text-[#141414]">Пушкинская карта</h2>
            <span
              data-badge=""
              className="rounded bg-[#1B365D] px-2.5 py-1 text-xs font-semibold text-white"
            >
              14–22 года
            </span>
          </div>
          <p className="text-sm leading-relaxed text-[#5A5A5A]">
            Мероприятия, участвующие в программе «Пушкинская карта», отмечены в афише специальным
            значком. Оплата выполняется на сайте билетного оператора «Кострома-Концерт».
          </p>
          <Link
            href="/?pushkinCard=true"
            data-cta=""
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-md bg-[#1B365D] text-white text-sm font-semibold hover:opacity-90"
          >
            Показать события по Пушкинской карте
          </Link>
        </section>
      </div>

      {/* Доступная среда */}
      <section
        id="accessibility"
        data-surface=""
        className="scroll-mt-24 rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-6 sm:p-8 space-y-4"
      >
        <h2 className="text-2xl font-bold text-[#141414]">Доступная среда</h2>
        <p className="text-sm text-[#5A5A5A]">
          В здании КВЦ «Губернский» предусмотрены условия для комфортного посещения зрителями с
          ограниченными возможностями здоровья:
        </p>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 text-sm text-[#141414]">
          {[
            'Пандусы на входе в здание и при входе в зрительный зал',
            'Контрастная маркировка дверей и стеклянных полотен',
            'Навигационные указатели внутри помещений',
            'Выделенные парковочные места для инвалидов',
            'Тактильный стенд с информацией шрифтом Брайля',
            'Предоставление кресла-коляски при необходимости',
          ].map((item) => (
            <li
              key={item}
              className="rounded-md border border-[#E5E5E0] bg-white p-4"
            >
              {item}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
