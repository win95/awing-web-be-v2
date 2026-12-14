/**
 * RFC 5545 iCalendar (.ics) generator
 */

interface CalendarEventParams {
  title: string;
  description?: string;
  location?: string;
  start: Date;
  end?: Date;
  url?: string;
}

function formatDateToICS(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

export function generateICS(event: CalendarEventParams): string {
  const dtStamp = formatDateToICS(new Date());
  const dtStart = formatDateToICS(event.start);
  const dtEnd = event.end ? formatDateToICS(event.end) : formatDateToICS(new Date(event.start.getTime() + 60 * 60 * 1000));
  const uid = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}@strapi.app`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AW-v2//Event Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${event.title.replace(/\n/g, ' ')}`,
    event.description ? `DESCRIPTION:${event.description.replace(/\n/g, '\\n')}` : '',
    event.location ? `LOCATION:${event.location.replace(/\n/g, ' ')}` : '',
    event.url ? `URL:${event.url}` : '',
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);

  return lines.join('\r\n');
}
