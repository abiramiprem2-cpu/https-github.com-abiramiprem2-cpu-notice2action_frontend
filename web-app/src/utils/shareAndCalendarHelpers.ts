import type { ActionTask, NoticeDocument } from '@/types';

function formatIcsDateUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function parseDeadlineDate(deadlineText?: string): Date {
  if (deadlineText) {
    const cleanPart = deadlineText.split('•')[0]?.trim() || deadlineText.trim();
    const parsed = new Date(cleanPart);
    if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 2020) {
      parsed.setHours(9, 0, 0, 0);
      return parsed;
    }
  }
  const fallback = new Date(Date.now() + 24 * 60 * 60 * 1000);
  fallback.setHours(9, 0, 0, 0);
  return fallback;
}

export function openGoogleCalendarEvent(params: {
  title: string;
  description: string;
  deadlineText?: string;
  location?: string;
}): void {
  const start = parseDeadlineDate(params.deadlineText);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const dates = `${formatIcsDateUtc(start)}/${formatIcsDateUtc(end)}`;

  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: params.title,
    details: params.description,
    location: params.location || 'Campus / Online',
    dates,
  });

  window.open(`https://calendar.google.com/calendar/render?${query.toString()}`, '_blank', 'noopener,noreferrer');
}

export function downloadIcsCalendarFile(params: {
  title: string;
  description: string;
  deadlineText?: string;
  location?: string;
}): void {
  const start = parseDeadlineDate(params.deadlineText);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const escapedTitle = params.title.replace(/[\r\n]/g, ' ').replace(/,/g, '\\,');
  const escapedDesc = params.description.replace(/\r?\n/g, '\\n').replace(/,/g, '\\,');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Notice2Action//Schedule//EN',
    'BEGIN:VEVENT',
    `UID:${crypto.randomUUID()}@notice2action`,
    `DTSTAMP:${formatIcsDateUtc(new Date())}`,
    `DTSTART:${formatIcsDateUtc(start)}`,
    `DTEND:${formatIcsDateUtc(end)}`,
    `SUMMARY:${escapedTitle}`,
    `DESCRIPTION:${escapedDesc}`,
    `LOCATION:${params.location || 'Campus / Online'}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${params.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'notice'}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function formatNoticeShareSummary(doc: NoticeDocument): string {
  const actionsFormatted = (doc.actions || [])
    .map((a) => `• ${a.title} (${a.dateTime})`)
    .join('\n');

  return [
    `Notice2Action: ${doc.document_title}`,
    `Issued By: ${doc.issuing_authority || 'Administrative Office'}`,
    `Primary Deadline: ${doc.primary_deadline || 'Refer notice'} (${doc.days_remaining || 'Upcoming'})`,
    '',
    'Summary:',
    doc.simple_explanation || doc.key_summary || 'Review notice directives carefully.',
    '',
    'Action Items:',
    actionsFormatted || 'No extracted action items',
    '',
    'Shared via Notice2Action Web',
  ].join('\n');
}

export function formatTaskShareSummary(task: ActionTask): string {
  return [
    `Notice2Action Task: ${task.title}`,
    `Due Date: ${task.dateTime}`,
    `Priority: ${task.priority}`,
    `Status: ${task.status}`,
    `Description: ${task.description || 'N/A'}`,
    task.documentTitle ? `Document: ${task.documentTitle}` : '',
    '',
    'Shared via Notice2Action Web',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function shareViaBrowserOrClipboard(params: {
  title: string;
  text: string;
  url?: string;
}): Promise<'shared' | 'clipboard'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: params.title,
        text: params.text,
        ...(params.url ? { url: params.url } : {}),
      });
      return 'shared';
    } catch {
      // User dismissed or Web Share disallowed -> fall back cleanly to clipboard
    }
  }

  const copyPayload = params.url ? `${params.text}\n\n${params.url}` : params.text;
  await navigator.clipboard.writeText(copyPayload);
  return 'clipboard';
}
