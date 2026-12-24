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
  const featured = allItems.find((item) => item.isFeatured) ?? allItems[0] ?? null;

  return <AfishaClient initialData={initialData} categories={categories} featured={featured} />;
}
