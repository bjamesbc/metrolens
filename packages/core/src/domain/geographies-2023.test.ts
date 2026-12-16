import { describe, expect, it } from 'vitest';

import { GEOGRAPHIES } from './geographies-2023.js';
import { SUN_BELT_12 } from './metro-sets.js';

const metros = GEOGRAPHIES.filter((place) => place.kind === 'metro');
const divisions = GEOGRAPHIES.filter((place) => place.kind === 'division');
const metrosByCode = new Map(metros.map((metro) => [metro.code, metro]));

describe('the July 2023 list of places', () => {
  it('has the country once, under the code that national series use', () => {
    expect(GEOGRAPHIES.filter((place) => place.kind === 'nation')).toEqual([
      { kind: 'nation', code: 'US', name: 'United States' },
    ]);
  });

  it('has every metro: 387 in the states and DC, and 6 in Puerto Rico', () => {
    const inPuertoRico = metros.filter((metro) => metro.states.includes('PR'));
    expect(metros).toHaveLength(393);
    expect(inPuertoRico).toHaveLength(6);
  });

  it('has 37 divisions, which split 13 metros', () => {
    expect(divisions).toHaveLength(37);
    expect(new Set(divisions.map((division) => division.metroCode)).size).toBe(13);
  });

  it('never uses a code twice, so a code alone identifies a place', () => {
    expect(new Set(GEOGRAPHIES.map((place) => place.code)).size).toBe(GEOGRAPHIES.length);
  });

  it('uses 5-digit codes and postal state codes', () => {
    for (const place of [...metros, ...divisions]) {
      expect(place.code).toMatch(/^\d{5}$/);
      expect(place.states.join()).toMatch(/^[A-Z]{2}(,[A-Z]{2})*$/);
    }
  });

  it.each(divisions)('puts $name in a metro that covers its states', (division) => {
    const metro = metrosByCode.get(division.metroCode);
    expect(metro?.states).toEqual(expect.arrayContaining([...division.states]));
  });

  it('gives each split metro one principal division, named after its first city', () => {
    const firstCity = (name: string | undefined) => name?.split(/[-,]/)[0];
    const principals = divisions.filter((division) => division.isPrincipal);

    expect(new Set(principals.map((division) => division.metroCode)).size).toBe(13);
    expect(principals).toHaveLength(13);
    for (const { name, metroCode } of principals) {
      expect(firstCity(name)).toBe(firstCity(metrosByCode.get(metroCode)?.name));
    }
  });
});

describe('Sun Belt 12', () => {
  it('names the 12 metros it is meant to, whole metros and not divisions', () => {
    const names = SUN_BELT_12.metroCodes.map((code) => metrosByCode.get(code)?.name);
    expect(names).toEqual([
      'Atlanta-Sandy Springs-Roswell, GA',
      'Austin-Round Rock-San Marcos, TX',
      'Charlotte-Concord-Gastonia, NC-SC',
      'Dallas-Fort Worth-Arlington, TX',
      'Houston-Pasadena-The Woodlands, TX',
      'Jacksonville, FL',
      'Nashville-Davidson--Murfreesboro--Franklin, TN',
      'Orlando-Kissimmee-Sanford, FL',
      'Phoenix-Mesa-Chandler, AZ',
      'Raleigh-Cary, NC',
      'San Antonio-New Braunfels, TX',
      'Tampa-St. Petersburg-Clearwater, FL',
    ]);
  });
});
