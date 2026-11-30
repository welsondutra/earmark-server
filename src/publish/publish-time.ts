export const DEFAULT_TIME_ZONE = 'America/Sao_Paulo';

const RELEASE_MINUTES = 9 * 60 + 5; // 09:05, after the daily message has gone out
const QUIET_FROM_HOUR = 22; // nothing is released from 22:00 until 09:05

interface LocalTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function localTime(date: Date, timeZone: string): LocalTime {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(date);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: read('year'), month: read('month'), day: read('day'), hour: read('hour'), minute: read('minute') };
}

/** The instant at which the wall clock of `timeZone` shows the given date and time. */
function instantAt(year: number, month: number, day: number, minutesOfDay: number, timeZone: string): Date {
  const wanted = Date.UTC(year, month - 1, day, 0, minutesOfDay);
  let guess = wanted;
  // Two passes settle the offset even when it changes between the guess and the answer.
  for (let pass = 0; pass < 2; pass += 1) {
    const shown = localTime(new Date(guess), timeZone);
    const shownAsUtc = Date.UTC(shown.year, shown.month - 1, shown.day, shown.hour, shown.minute);
    guess += wanted - shownAsUtc;
  }
  return new Date(guess);
}

/**
 * When an episode that just became ready should be released: at once during the day, at 09:05 if it
 * is still early, and at 09:05 the next morning if it is already night.
 */
export function publishTime(now: Date, timeZone = DEFAULT_TIME_ZONE): Date {
  const local = localTime(now, timeZone);
  const minutes = local.hour * 60 + local.minute;
  if (minutes < RELEASE_MINUTES) return instantAt(local.year, local.month, local.day, RELEASE_MINUTES, timeZone);
  if (local.hour >= QUIET_FROM_HOUR) return instantAt(local.year, local.month, local.day + 1, RELEASE_MINUTES, timeZone);
  return now;
}
