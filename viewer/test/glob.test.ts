import { describe, expect, it } from 'vitest';
import { globMatch } from '../src/core/groups.ts';

describe('globMatch', () => {
  it('matches the whole text', () => {
    expect(globMatch('heater', 'heater')).toBe(true);
    expect(globMatch('heater', 'heaters')).toBe(false);
    expect(globMatch('heater', 'theater')).toBe(false);
    expect(globMatch('', '')).toBe(true);
    expect(globMatch('', 'a')).toBe(false);
  });

  it('takes * as any run of characters, including none', () => {
    expect(globMatch('heater*', 'heater')).toBe(true);
    expect(globMatch('heater*', 'heaterBatteryGpio')).toBe(true);
    expect(globMatch('*Gpio', 'heaterBatteryGpio')).toBe(true);
    expect(globMatch('heater*Gpio', 'heaterBatteryGpio')).toBe(true);
    expect(globMatch('heater*Gpio', 'heaterBattery')).toBe(false);
    expect(globMatch('Thermal.*', 'Thermal.Controller')).toBe(true);
    expect(globMatch('Thermal.*', 'ThermalController')).toBe(false);
    expect(globMatch('*', '')).toBe(true);
    expect(globMatch('**', 'anything')).toBe(true);
    expect(globMatch('a*b*c', 'axxbyyc')).toBe(true);
    expect(globMatch('a*b*c', 'axxcyyb')).toBe(false);
  });

  it('takes ? as one character', () => {
    expect(globMatch('rw?', 'rw1')).toBe(true);
    expect(globMatch('rw?', 'rw')).toBe(false);
    expect(globMatch('rw?', 'rw12')).toBe(false);
    expect(globMatch('?*', '')).toBe(false);
  });

  it('takes regular expression characters literally', () => {
    expect(globMatch('a.b', 'a.b')).toBe(true);
    expect(globMatch('a.b', 'axb')).toBe(false);
    expect(globMatch('(x)+[y]$', '(x)+[y]$')).toBe(true);
    expect(globMatch('^a', 'a')).toBe(false);
  });

  it('stays quick on a glob made to backtrack', () => {
    // As a regular expression, ^.*a.*a…b$ against 40 a's took seconds at ten stars
    const glob = `${'*a'.repeat(30)}b`;
    const start = performance.now();
    expect(globMatch(glob, 'a'.repeat(5000))).toBe(false);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
