/**
 * ICS calendar file generator API
 * Creates downloadable calendar events for stargazing sessions
 */

import { NextRequest, NextResponse } from 'next/server';

function escapeICS(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

function formatICSDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const summary = searchParams.get('summary');
    const start = searchParams.get('start');
    const end = searchParams.get('end');
    const description = searchParams.get('desc');
    const location = searchParams.get('location');

    if (!summary || !start || !end) {
      return NextResponse.json(
        { ok: false, error: 'Missing required parameters' },
        { status: 400 }
      );
    }

    const startDate = new Date(start);
    const endDate = new Date(end);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return NextResponse.json(
        { ok: false, error: 'Invalid date format' },
        { status: 400 }
      );
    }

    // Build ICS content
    const icsLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Stargazing Planner//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${Date.now()}@stargazing-planner`,
      `DTSTAMP:${formatICSDate(new Date())}`,
      `DTSTART:${formatICSDate(startDate)}`,
      `DTEND:${formatICSDate(endDate)}`,
      `SUMMARY:${escapeICS(summary)}`
    ];

    if (description) {
      icsLines.push(`DESCRIPTION:${escapeICS(description)}`);
    }

    if (location) {
      icsLines.push(`LOCATION:${escapeICS(location)}`);
    }

    icsLines.push('END:VEVENT', 'END:VCALENDAR');

    const icsContent = icsLines.join('\r\n');

    // Return as calendar file
    return new NextResponse(icsContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar',
        'Content-Disposition': 'attachment; filename="stargazing.ics"'
      }
    });
  } catch (error) {
    console.error('ICS API error:', error);
    return NextResponse.json(
      { ok: false, error: 'Failed to generate calendar file' },
      { status: 500 }
    );
  }
}