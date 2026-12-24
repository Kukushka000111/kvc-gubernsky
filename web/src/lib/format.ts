/** Форматирование дат и цен для интерфейса (только отображение, без бизнес-правил). */

const TZ = 'Europe/Moscow';

const dayMonth = new Intl.DateTimeFormat('ru-RU', { timeZone: TZ, day: 'numeric', month: 'long' });
const dayNumber = new Intl.DateTimeFormat('ru-RU', { timeZone: TZ, day: 'numeric' });
const monthShort = new Intl.DateTimeFormat('ru-RU', { timeZone: TZ, month: 'short' });
const weekdayShort = new Intl.DateTimeFormat('ru-RU', { timeZone: TZ, weekday: 'short' });
const weekdayLong = new Intl.DateTimeFormat('ru-RU', { timeZone: TZ, weekday: 'long' });
const time = new Intl.DateTimeFormat('ru-RU', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });

export function formatEventDateParts(iso: string | Date): {
  day: string;
  monthShort: string;
  time: string;
  weekdayShort: string;
} {
  const date = new Date(iso);
  return {
    day: dayNumber.format(date),
    monthShort: monthShort.format(date).replace(/\.$/, '').toUpperCase(),
    time: time.format(date),
    weekdayShort: weekdayShort.format(date).replace(/\.$/, '').toUpperCase(),
  };
}

export function formatDayMonth(iso: string | Date): string {
  return dayMonth.format(new Date(iso));
}

export function formatWeekday(iso: string | Date, long = false): string {
  return (long ? weekdayLong : weekdayShort).format(new Date(iso));
}

export function formatTime(iso: string | Date): string {
  return time.format(new Date(iso));
}

/** «сб, 26 декабря · 11:00» */
export function formatShowingDate(iso: string | Date): string {
  return `${formatWeekday(iso)}, ${formatDayMonth(iso)} · ${formatTime(iso)}`;
}

const rub = new Intl.NumberFormat('ru-RU');

export function formatPrice(value: number): string {
  return `${rub.format(value)} ₽`;
}

export function formatPriceRange(min: number, max: number): string {
  return min === max ? formatPrice(min) : `${rub.format(min)}–${formatPrice(max)}`;
}

/** «1 сеанс», «3 сеанса», «6 сеансов» */
export function pluralShowings(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  let word = 'сеансов';
  if (mod10 === 1 && mod100 !== 11) word = 'сеанс';
  else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) word = 'сеанса';
  return `${count} ${word}`;
}
