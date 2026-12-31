import { describe, expect, it } from 'vitest';
import { defaultsForRegion, firstLaunchSettings, parseSettings, SETTINGS_SCHEMA_VERSION } from './settings';
import { CURRENCIES, CURRENCY_BY_COUNTRY, findCurrency } from './currencies';
import settingsV1 from '../../tests/fixtures/settings/settings-v1.json';
import settingsV2 from '../../tests/fixtures/settings/settings-v2.json';
import settingsV3 from '../../tests/fixtures/settings/settings-v3.json';

describe('APP-05.4 first-launch defaults from the computer region', () => {
  it('APP-05.4 India gives metric and Indian rupees', () => {
    expect(defaultsForRegion('IN')).toEqual({ unitSystem: 'metric', currency: 'INR' });
  });
  it('APP-05.4 United States gives imperial and US dollars', () => {
    expect(defaultsForRegion('US')).toEqual({ unitSystem: 'imperial', currency: 'USD' });
  });
  it('APP-05.4 United Kingdom gives metric and pounds', () => {
    expect(defaultsForRegion('GB')).toEqual({ unitSystem: 'metric', currency: 'GBP' });
  });
  it('APP-05.4 euro countries give euros', () => {
    expect(defaultsForRegion('DE').currency).toBe('EUR');
    expect(defaultsForRegion('ie').currency).toBe('EUR');
  });
  it('APP-05.4 unknown, empty or missing regions give metric and a listed currency', () => {
    for (const region of ['', 'ZZ', null, undefined, '  ']) {
      const d = defaultsForRegion(region);
      expect(d.unitSystem).toBe('metric');
      expect(findCurrency(d.currency)).toBeDefined();
    }
  });
  it('APP-05.4 every region maps to a currency we offer', () => {
    for (const code of Object.values(CURRENCY_BY_COUNTRY)) expect(findCurrency(code)).toBeDefined();
  });
  it('APP-05.4 first launch has not yet finished the Welcome screen', () => {
    expect(firstLaunchSettings('IN').welcomeDone).toBe(false);
  });
});

describe('APP-05.2 settings read back from disk', () => {
  const good = { schemaVersion: SETTINGS_SCHEMA_VERSION, welcomeDone: true, unitSystem: 'imperial', currency: 'GBP', sounds: false, projectsFolder: null, walkwayMm: 900, wallThicknessMm: 100, renderQuality: 'good', harmonyHints: true, harmonyFrom: 'vastu' };
  it('APP-05.2 valid saved settings are kept exactly', () => {
    expect(parseSettings(good, 'IN')).toEqual(good);
  });
  it('APP-05.2 damaged or unknown settings fall back to first launch instead of crashing', () => {
    for (const bad of [null, 'nonsense', {}, { ...good, currency: 'XXX' }, { ...good, unitSystem: 'cubits' }, { ...good, schemaVersion: 99 }]) {
      expect(parseSettings(bad, 'IN')).toEqual(firstLaunchSettings('IN'));
    }
  });
  it('currency codes are unique', () => {
    expect(new Set(CURRENCIES.map((c) => c.code)).size).toBe(CURRENCIES.length);
  });
});

describe('APP-10.2 sounds setting', () => {
  it('APP-10.2 sounds are on by default on first launch', () => {
    expect(firstLaunchSettings('IN').sounds).toBe(true);
  });
  it('APP-10.2 version 1 settings upgrade with sounds on, keeping every choice', () => {
    expect(parseSettings(settingsV1, 'IN')).toMatchObject({ welcomeDone: true, unitSystem: 'imperial', currency: 'GBP', sounds: true });
  });
  it('APP-05.2 version 2 settings upgrade to the newest version with the new defaults, keeping every choice', () => {
    expect(parseSettings(settingsV2, 'IN')).toEqual({
      schemaVersion: 4, welcomeDone: true, unitSystem: 'metric', currency: 'INR', sounds: false,
      projectsFolder: null, walkwayMm: 900, wallThicknessMm: 100, renderQuality: 'good', harmonyHints: false, harmonyFrom: 'both',
    });
  });
});

describe('HARM-01.2 feng shui and vastu setting', () => {
  it('HARM-01.2 the hints are off on first launch', () => {
    expect(firstLaunchSettings('IN')).toMatchObject({ harmonyHints: false, harmonyFrom: 'both' });
  });
  it('HARM-01.2 version 3 settings upgrade with the hints off, keeping every choice', () => {
    expect(parseSettings(settingsV3, 'IN')).toEqual({ ...settingsV3, schemaVersion: 4, harmonyHints: false, harmonyFrom: 'both' });
  });
});
