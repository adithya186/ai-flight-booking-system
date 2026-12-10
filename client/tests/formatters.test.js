import { describe, it, expect } from 'vitest';
import {
  formatDuration,
  formatTime,
  deriveFlightKey,
} from '../src/utils/formatters';

describe('Client formatters', () => {
  it('formats minutes into hours and minutes', () => {
    expect(formatDuration(310)).toBe('5h 10m');
    expect(formatDuration(45)).toBe('0h 45m');
  });

  it('extracts HH:MM time from ISO strings', () => {
    expect(formatTime('2027-07-15T08:30:00.000Z')).toBe('08:30');
  });

  it('derives flightKey matching backend convention', () => {
    expect(
      deriveFlightKey({
        airlineCode: 'SQ',
        flightNumber: 'SQ 402',
        origin: 'DEL',
        destination: 'SIN',
        departureTime: '2027-07-15T08:30:00.000Z',
      })
    ).toBe('SQ_SQ402_DEL_SIN_2027-07-15');
  });
});
