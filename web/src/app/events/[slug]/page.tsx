import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EventShowingsClient } from '@/components/EventShowingsClient';
import { getEventDetails } from '@/lib/events-repo';

export const dynamic = 'force-dynamic';

interface EventPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventDetails(slug);
  if (!event) {
    return { title: 'Мероприятие не найдено' };
  }
  return {
    title: event.title,
    description: event.subtitle
      ? `${event.title} — ${event.subtitle}. КВЦ «Губернский», г. Кострома.`
      : `${event.title} — афиша КВЦ «Губернский», г. Кострома.`,
  };
}

export default async function EventPage({ params }: EventPageProps) {
  const { slug } = await params;
  const event = await getEventDetails(slug);
  if (!event) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6 lg:px-8">
      <nav aria-label="Хлебные крошки" className="mb-6">
        <ol className="flex flex-wrap items-center gap-2 text-sm text-[#5A5A5A]">
          <li>
            <Link
              href="/"
              className="inline-flex items-center min-h-[44px] hover:text-[#C82829]"
            >
              Афиша
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-[#141414] font-medium">{event.title}</li>
        </ol>
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Постер */}
        <div className="lg:col-span-4">
          <div className="overflow-hidden rounded-lg border border-[#E5E5E0] bg-[#F7F7F5]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={event.posterUrl}
              alt={event.title}
              className="aspect-[3/4] w-full object-cover"
            />
          </div>

          <div
            data-surface=""
            className="mt-5 rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-5 space-y-2 text-sm"
          >
            <p className="font-semibold text-[#141414]">{event.hall.name}</p>
            <p className="text-[#5A5A5A]">
              Вместимость: {event.hall.capacityTotal} мест (партер — {event.hall.capacityParterre},
              балкон — {event.hall.capacityBalcony})
            </p>
            <p className="text-[#5A5A5A]">г. Кострома, ул. Депутатская, 49</p>
            <Link
              href="/hall"
              className="inline-flex items-center min-h-[44px] font-medium text-[#C82829] hover:underline"
            >
              Характеристики и техпаспорт зала →
            </Link>
          </div>
        </div>

        {/* Описание и список сеансов */}
        <div className="lg:col-span-8 space-y-8">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-badge=""
                className="rounded border border-[#E5E5E0] bg-[#F7F7F5] px-2.5 py-1 text-xs font-semibold text-[#141414]"
              >
                {event.category.name}
              </span>
              <span
                data-badge=""
                className="rounded border border-[#E5E5E0] bg-[#F7F7F5] px-2.5 py-1 text-xs font-semibold text-[#141414]"
              >
                {event.ageRating}
              </span>
              {event.pushkinCard && (
                <span
                  data-badge=""
                  className="rounded bg-[#1B365D] px-2.5 py-1 text-xs font-semibold text-white"
                >
                  Пушкинская карта
                </span>
              )}
            </div>

            <h1 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#141414]">
              {event.title}
            </h1>
            {event.subtitle && (
              <p className="mt-2 text-lg text-[#5A5A5A]">{event.subtitle}</p>
            )}
            <p className="mt-5 text-base leading-relaxed text-[#141414]">{event.description}</p>
          </div>

          <section aria-labelledby="showings-heading" className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="showings-heading" className="text-2xl font-bold text-[#141414]">
                Расписание сеансов
              </h2>
              <p className="text-sm text-[#5A5A5A]">
                Продажа билетов через оператора «Кострома-Концерт»
              </p>
            </div>

            <EventShowingsClient showings={event.showings} />
          </section>

          <section
            data-surface=""
            className="rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-5 text-sm text-[#5A5A5A] space-y-2"
          >
            <p className="font-semibold text-[#141414]">Памятка зрителю</p>
            <p>
              Электронный билет не нужно распечатывать — достаточно сохранить его на телефоне и
              предъявить при входе в зал. Касса работает с 10:00 до 19:00 (перерыв 14:00–15:00).
            </p>
            <Link
              href="/visitors"
              className="inline-flex items-center min-h-[44px] font-medium text-[#C82829] hover:underline"
            >
              Правила возврата, льготы и ответы на вопросы →
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
