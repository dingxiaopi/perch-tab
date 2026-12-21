import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it('routes every weather service to the configured origin and separates its cache', async () => {
  vi.stubEnv('PERCH_WEATHER', 'https://weather.example');
  const api = await import('./weatherApi');
  for (const service of ['forecast', 'air-quality'] as const)
    expect(api.weatherEndpoint(service)).toBe('https://weather.example/v1/' + service);
  expect(api.weatherCachePrefix).toContain('weather.example');
  expect(api.metWeather).toBe(false);
});
it('never returns an endpoint when online weather is off', async () => {
  vi.stubEnv('PERCH_WEATHER', 'off');
  const api = await import('./weatherApi');
  expect(api.onlineWeather).toBe(false);
  for (const service of ['forecast', 'air-quality'] as const)
    expect(() => api.weatherEndpoint(service)).toThrow('disabled');
});

it('uses MET by default without requesting an air-quality endpoint', async () => {
  const api = await import('./weatherApi');
  expect(api.metWeather).toBe(true);
  expect(api.weatherEndpoint('forecast')).toBe(
    'https://api.met.no/weatherapi/locationforecast/2.0/compact',
  );
  expect(() => api.weatherEndpoint('air-quality')).toThrow();
});
