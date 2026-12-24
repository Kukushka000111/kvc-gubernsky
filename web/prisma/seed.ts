/**
 * Заполнение БД реальными данными КВЦ «Губернский» (источник — research/audit.md).
 * Даты сеансов вычисляются относительно момента запуска по московскому времени,
 * чтобы в быстрых фильтрах «Сегодня», «Завтра» и «Выходные» всегда были события.
 *
 * Запуск: npm --prefix web run db:seed
 */
import { PrismaClient } from '@prisma/client';
import {
  addDaysToKey,
  moscowDateKey,
  moscowDateTime,
  weekendStartKey,
} from '../src/lib/event-query';

const prisma = new PrismaClient();

const ZAKLYATIE_TICKET_URL =
  'https://kostromakoncert.ru/shows/event/3702-Muzykalnaya-skazka-Zaklyatie-bolotnogo-tsarstva';
/** Для остальных мероприятий страница события у оператора неизвестна — ведём на сайт оператора. */
const OPERATOR_URL = 'https://kostromakoncert.ru/';

const now = new Date();
const today = moscowDateKey(now);
const saturday = weekendStartKey(now);
const sunday = addDaysToKey(saturday, 1);
const day = (offset: number) => addDaysToKey(today, offset);

/**
 * Время сеанса по Москве. Если оно уже прошло (например, сеанс «сегодня утром»),
 * сеанс переносится на ближайший вечерний слот сегодняшнего дня.
 */
function at(dateKey: string, hours: number, minutes = 0): Date {
  const date = moscowDateTime(dateKey, hours, minutes);
  if (date.getTime() > now.getTime() + 30 * 60 * 1000) return date;
  return todayEvening(minutes);
}

function todayEvening(extraMinutes = 0): Date {
  const evening = moscowDateTime(today, 19, 0);
  if (evening.getTime() > now.getTime() + 30 * 60 * 1000) {
    return new Date(evening.getTime() + extraMinutes * 60 * 1000);
  }
  // Ближайший полный час через час от текущего момента, но не позже 23:45.
  const hourMs = 60 * 60 * 1000;
  const slot = new Date(Math.ceil((now.getTime() + hourMs) / hourMs) * hourMs);
  const latest = moscowDateTime(today, 23, 45);
  return slot < latest ? slot : latest;
}

type SeedShowing = {
  id: string;
  startsAt: Date;
  priceMinRub: number;
  priceMaxRub: number;
  status: 'on_sale' | 'sold_out' | 'archived';
  ticketUrl?: string;
};

type SeedEvent = {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  ageRating: string;
  pushkinCard: boolean;
  isFeatured?: boolean;
  category: string;
  showings: SeedShowing[];
};

const categories = [
  { slug: 'concerts', name: 'Концерты' },
  { slug: 'performances', name: 'Спектакли' },
  { slug: 'kids', name: 'Детям' },
  { slug: 'classic', name: 'Классика' },
  { slug: 'estrada', name: 'Эстрада' },
  { slug: 'dance', name: 'Танцы' },
];

const sale = (id: string, startsAt: Date, min: number, max: number, ticketUrl?: string): SeedShowing => ({
  id,
  startsAt,
  priceMinRub: min,
  priceMaxRub: max,
  status: 'on_sale',
  ticketUrl,
});

const events: SeedEvent[] = [
  {
    slug: 'zaklyatie-bolotnogo-tsarstva',
    title: 'Заклятие болотного царства',
    subtitle: 'Музыкальная сказка',
    description:
      'Новогодняя музыкальная сказка для всей семьи. Герои отправляются в болотное царство, ' +
      'чтобы расколдовать его жителей и успеть вернуться домой к празднику. Песни, танцы ' +
      'и интерактив со зрителями в зале. Продолжительность — около часа без антракта.',
    ageRating: '0+',
    pushkinCard: false,
    isFeatured: true,
    category: 'kids',
    showings: [
      sale('zaklyatie-1', at(day(1), 11), 500, 500, ZAKLYATIE_TICKET_URL),
      sale('zaklyatie-2', at(saturday, 11), 500, 500, ZAKLYATIE_TICKET_URL),
      sale('zaklyatie-3', at(saturday, 14), 500, 500, ZAKLYATIE_TICKET_URL),
      sale('zaklyatie-4', at(sunday, 11), 500, 500, ZAKLYATIE_TICKET_URL),
      sale('zaklyatie-5', at(day(9), 11), 500, 500, ZAKLYATIE_TICKET_URL),
      sale('zaklyatie-6', at(day(10), 11), 500, 500, ZAKLYATIE_TICKET_URL),
    ],
  },
  {
    slug: 'shchelkunchik',
    title: 'Щелкунчик',
    subtitle: 'Балет П. И. Чайковского',
    description:
      'Классический балет в двух действиях на музыку П. И. Чайковского. История Мари и ' +
      'Щелкунчика, сражение с Мышиным королём и путешествие в волшебное королевство сладостей.',
    ageRating: '6+',
    pushkinCard: true,
    category: 'classic',
    showings: [
      sale('shchelkunchik-1', todayEvening(), 1500, 3500),
      sale('shchelkunchik-2', at(day(16), 19), 1500, 3500),
    ],
  },
  {
    slug: 'tantsuem-v-novyj-god',
    title: 'Танцуем в Новый год!',
    subtitle: 'Концертная программа студии танца КВЦ «Губернский»',
    description:
      'Праздничный отчётный концерт воспитанников студии танца КВЦ «Губернский» ' +
      '(руководитель — Е. В. Орлова). В программе — детские, эстрадные и народные постановки.',
    ageRating: '0+',
    pushkinCard: false,
    category: 'dance',
    showings: [
      sale('tantsuem-1', at(saturday, 18), 300, 600),
      sale('tantsuem-2', at(day(5), 18, 30), 300, 600),
    ],
  },
  {
    slug: 'sinij-traktor-spasyot-novyj-god',
    title: 'Синий трактор спасёт Новый год',
    subtitle: 'Спектакль для детей',
    description:
      'Музыкальный спектакль по мотивам популярного мультсериала. Синий трактор и его друзья ' +
      'помогают Деду Морозу вовремя доставить подарки. Зрители поют вместе с героями.',
    ageRating: '0+',
    pushkinCard: false,
    category: 'kids',
    showings: [
      {
        id: 'showing-soldout-demo',
        startsAt: at(day(9), 12),
        priceMinRub: 600,
        priceMaxRub: 1200,
        status: 'sold_out',
      },
      sale('sinij-traktor-2', at(day(9), 15), 600, 1200),
    ],
  },
  {
    slug: 'sluzhebnyj-roman',
    title: 'Служебный роман',
    subtitle: 'Спектакль по пьесе Э. Брагинского и Э. Рязанова',
    description:
      'Лирическая комедия о сотрудниках статистического учреждения: застенчивый Новосельцев, ' +
      'строгая Калугина и история, которая меняет обоих. Спектакль в двух действиях с антрактом.',
    ageRating: '12+',
    pushkinCard: true,
    category: 'performances',
    showings: [
      {
        id: 'showing-archived-demo',
        startsAt: moscowDateTime(day(-1), 18),
        priceMinRub: 1200,
        priceMaxRub: 2500,
        status: 'archived',
      },
      sale('sluzhebnyj-roman-2', at(day(10), 18), 1200, 2500),
      sale('sluzhebnyj-roman-3', at(day(24), 18), 1200, 2500),
    ],
  },
  {
    slug: 'pesnyary',
    title: 'Песняры',
    subtitle: 'Концерт легендарного ансамбля',
    description:
      'Белорусский ансамбль исполняет известные песни разных лет: «Беловежская пуща», ' +
      '«Вологда», «Косил Ясь конюшину» и новые композиции. Живой звук, два отделения.',
    ageRating: '6+',
    pushkinCard: false,
    category: 'concerts',
    showings: [sale('pesnyary-1', at(day(1), 19), 1500, 3500)],
  },
  {
    slug: 'slava',
    title: 'Слава',
    subtitle: 'Сольный концерт',
    description:
      'Певица Слава представляет программу из известных песен и новых композиций. ' +
      'Концерт проходит в сопровождении живого бэнда.',
    ageRating: '12+',
    pushkinCard: false,
    category: 'estrada',
    showings: [sale('slava-1', at(sunday, 19), 2000, 5500)],
  },
  {
    slug: 'rozhdestvenskij-kontsert',
    title: 'Рождественский концерт',
    subtitle: 'Губернаторский симфонический оркестр',
    description:
      'Симфонический оркестр исполняет произведения Чайковского, Штрауса и Свиридова. ' +
      'В программе — вальсы, польки и музыка из кинофильмов.',
    ageRating: '6+',
    pushkinCard: true,
    category: 'classic',
    showings: [sale('rozhdestvenskij-1', at(day(14), 18), 500, 1500)],
  },
  {
    slug: 'spektr-70',
    title: 'Спектр-70',
    subtitle: 'Концерт ансамбля бального танца',
    description:
      'Ансамбль бального танца «Спектр-70» — коллектив КВЦ «Губернский», лауреат ' +
      'всероссийских и международных конкурсов. Программа европейских и латиноамериканских танцев.',
    ageRating: '0+',
    pushkinCard: true,
    category: 'dance',
    showings: [sale('spektr-70-1', at(day(21), 17), 400, 800)],
  },
  {
    slug: 'sharm',
    title: 'Шарм',
    subtitle: 'Концерт ансамбля эстрадного танца',
    description:
      'Ансамбль эстрадного танца «Шарм» создан в 2015 году, руководитель — Анатолий Журавлёв. ' +
      'В концерте — постановки разных лет и новые номера сезона.',
    ageRating: '6+',
    pushkinCard: false,
    category: 'dance',
    showings: [sale('sharm-1', at(day(30), 17), 300, 700)],
  },
  {
    slug: 'samotsvety',
    title: 'Самоцветы',
    subtitle: 'Песни ВИА 70–80-х годов',
    description:
      'Вокально-инструментальный ансамбль исполняет песни, которые знают несколько поколений: ' +
      '«Мой адрес — Советский Союз», «Всё, что в жизни есть у меня», «Не повторяется такое никогда».',
    ageRating: '12+',
    pushkinCard: false,
    category: 'estrada',
    showings: [
      sale('samotsvety-1', at(day(35), 19), 1200, 3000),
      sale('samotsvety-2', at(day(36), 19), 1200, 3000),
    ],
  },
];

async function main() {
  await prisma.showing.deleteMany();
  await prisma.event.deleteMany();
  await prisma.rentalRequest.deleteMany();
  await prisma.category.deleteMany();
  await prisma.hall.deleteMany();

  const hall = await prisma.hall.create({
    data: {
      id: 'hall-main',
      name: 'Концертный зал КВЦ «Губернский»',
      capacityTotal: 1116,
      capacityParterre: 759,
      capacityBalcony: 357,
      stageWidthM: 16,
      stageDepthM: 20,
      description:
        'Зеркало сцены 16 м, глубина до арьера 20 м, высота порталов 7,5 м, 36 механических ' +
        'штанкетов, звук Dynacord 5,2 кВт, пульт Yamaha TF5, 7 гримёрных.',
    },
  });

  const categoryIds = new Map<string, string>();
  for (const category of categories) {
    const created = await prisma.category.create({ data: category });
    categoryIds.set(category.slug, created.id);
  }

  for (const event of events) {
    const categoryId = categoryIds.get(event.category);
    if (!categoryId) throw new Error(`Неизвестная категория ${event.category}`);
    await prisma.event.create({
      data: {
        slug: event.slug,
        title: event.title,
        subtitle: event.subtitle,
        description: event.description,
        ageRating: event.ageRating,
        pushkinCard: event.pushkinCard,
        isFeatured: event.isFeatured ?? false,
        posterUrl: `/posters/${event.slug}.svg`,
        categoryId,
        hallId: hall.id,
        showings: {
          create: event.showings.map((s) => ({
            id: s.id,
            startsAt: s.startsAt,
            priceMinRub: s.priceMinRub,
            priceMaxRub: s.priceMaxRub,
            status: s.status,
            ticketUrl: s.ticketUrl ?? OPERATOR_URL,
          })),
        },
      },
    });
  }

  const showingsTotal = await prisma.showing.count();
  console.log(`Сегодня по Москве: ${today}, выходные: ${saturday} — ${sunday}`);
  console.log(`Создано: 1 зал, ${categories.length} жанров, ${events.length} мероприятий, ${showingsTotal} сеансов`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
