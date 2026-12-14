const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { generateICS } = require('../../dist/src/utils/ics');

describe('ICS Calendar Generator', () => {
  it('generates valid RFC 5545 VCALENDAR output with start and default end (+1h)', () => {
    const start = new Date('2026-12-10T09:00:00.000Z');
    const ics = generateICS({
      title: 'AW-v2 Launch Event',
      description: 'Line 1\nLine 2',
      location: 'Ho Chi Minh City',
      start,
    });

    assert.ok(ics.includes('BEGIN:VCALENDAR'));
    assert.ok(ics.includes('VERSION:2.0'));
    assert.ok(ics.includes('BEGIN:VEVENT'));
    assert.ok(ics.includes('DTSTART:20261210T090000Z'));
    assert.ok(ics.includes('DTEND:20261210T100000Z'));
    assert.ok(ics.includes('SUMMARY:AW-v2 Launch Event'));
    assert.ok(ics.includes('DESCRIPTION:Line 1\\nLine 2'));
    assert.ok(ics.includes('LOCATION:Ho Chi Minh City'));
    assert.ok(ics.includes('END:VEVENT'));
    assert.ok(ics.includes('END:VCALENDAR'));
  });

  it('uses explicit end date and URL when provided', () => {
    const start = new Date('2026-12-10T09:00:00.000Z');
    const end = new Date('2026-12-10T12:30:00.000Z');
    const ics = generateICS({
      title: 'Workshop',
      start,
      end,
      url: 'https://aw-v2.com/events/workshop',
    });

    assert.ok(ics.includes('DTEND:20261210T123000Z'));
    assert.ok(ics.includes('URL:https://aw-v2.com/events/workshop'));
  });
});
