const mode: string = import.meta.env.PERCH_WEATHER ?? 'met';
export const onlineWeather = mode !== 'off';
export const metWeather = mode === 'met';
export const weatherProvider = metWeather ? 'MET Norway' : onlineWeather ? new URL(mode).host : '';
export const weatherCachePrefix = 'lifetab:' + mode + ':';

export function weatherEndpoint(service: 'forecast' | 'air-quality') {
  if (!onlineWeather) throw new Error('Online weather disabled');
  if (metWeather) {
    if (service !== 'forecast') throw new Error('No global air quality service');
    return 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
  }
  return mode + '/v1/' + service;
}
