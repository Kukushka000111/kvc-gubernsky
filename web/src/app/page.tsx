import { AfishaClient } from '@/components/AfishaClient';
import { getCategories, getEvents } from '@/lib/events-repo';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const [filteredResult, allResult, categories] = await Promise.all([
    getEvents(params),
    getEvents({}),
    getCategories(),
  ]);

  const initialData = filteredResult.ok
    ? filteredResult.data
    : allResult.ok
      ? allResult.data
      : {
          items: [],
          total: 0,
          summary: { total: 0, pushkinCard: 0, text: 'Найдено 0 мероприятий' },
          counters: { today: 0, tomorrow: 0, weekend: 0, total: 0 },
          appliedFilters: {},
          fallbackItems: [],
        };

  const allItems = allResult.ok ? allResult.data.items : initialData.items;
  const featuredFromDb = allItems.filter((item) => item.isFeatured);
  const preferredSlugs = [
    'shchelkunchik',
    'zaklyatie-bolotnogo-tsarstva',
    'sluzhebnyj-roman',
  ];

  const featuredEvents = [...featuredFromDb];
  for (const slug of preferredSlugs) {
    if (featuredEvents.length >= 3) break;
    const found = allItems.find((item) => item.slug === slug);
    if (found && !featuredEvents.some((item) => item.id === found.id)) {
      featuredEvents.push(found);
    }
  }

  if (featuredEvents.length < 3) {
    for (const item of allItems) {
      if (featuredEvents.length >= 3) break;
      if (!featuredEvents.some((existing) => existing.id === item.id)) {
        featuredEvents.push(item);
      }
    }
  }

  return (
    <AfishaClient
      initialData={initialData}
      categories={categories}
      featuredEvents={featuredEvents}
    />
  );
}
