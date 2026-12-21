import { describe, expect, it } from 'vitest';
import { forecastHours, type Forecast } from './weather';

const data: Forecast = {
  current: {
    time: '2026-12-19T17:15',
    is_day: 1,
    temperature_2m: 6,
    apparent_temperature: 5,
    relative_humidity_2m: 60,
    weather_code: 0,
    wind_speed_10m: 2,
  },
  hourly: {
    time: [
      '2026-12-19T16:00',
      '2026-12-19T17:00',
      '2026-12-19T18:00',
      '2026-12-20T06:00',
      '2026-12-20T07:00',
    ],
    temperature_2m: [8, 6, 5, 1, 2],
    weather_code: [0, 0, 0, 0, 0],
  },
  daily: {
    time: ['2026-12-19', '2026-12-20'],
    sunrise: ['2026-12-19T06:00', '2026-12-20T06:05'],
    sunset: ['2026-12-19T18:00', '2026-12-20T18:00'],
    temperature_2m_max: [8, 6],
    temperature_2m_min: [2, 1],
    weather_code: [0, 0],
  },
};

describe('逐小时天气图标', () => {
  it('以城市当前小时为起点，跨日切换日出日落时间', () => {
    const hours = forecastHours(data, 4);
    expect(hours.map((x) => x.temp)).toEqual([6, 5, 1, 2]);
    expect(hours.map((x) => x.day)).toEqual([true, false, false, true]);
  });
  it('日落已过但还在同一整点时采用实况', () => {
    expect(forecastHours({ ...data, current: { ...data.current, is_day: 0 } }, 1)[0]?.day).toBe(
      false,
    );
  });
});
