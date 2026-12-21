import { expect, it } from 'vitest';
import { nearbyStation, observations } from './observations';

const city = { name: '上海', lat: 31.2304, lon: 121.4737 };
it('uses the nearest listed station within 50 km', () => {
  expect(nearbyStation(city)?.icao).toBe('ZSSS');
  expect(nearbyStation({ name: 'ocean', lat: 0, lon: 0 })).toBeUndefined();
});
it('uses local calendar days, ignores model gap fills, missing values and today', () => {
  const fixture = `year,month,day,hour,temp,temp_source
2026,12,12,15,-2,metar
2026,12,12,16,2,metar
2026,12,12,17,1,metar
2026,12,12,18,-20,dwd_mosmix
2026,12,19,13,,metar
2026,12,19,14,0,metar
2026,12,19,15,-5,metar
2026,12,19,16,15,metar`;
  expect(observations(fixture, city, '2026-12-20')).toEqual({
    '2026-12-13': { min: 1, max: 2, hours: 2 },
    '2026-12-19': { min: -5, max: 0, hours: 2 },
  });
});
