/** 待机时钟下方的天气。单独成块，天气和时区数据不进首屏包。 */
import { classify, iconFor, useForecast } from '@/lib/weather';
import { useData } from '@/store/data';

export default function StandbyWeather() {
  const city = useData((s) => s.city);
  const { data } = useForecast(city);
  if (!data) return null;
  const { kind, text } = classify(data.current.weather_code);
  const Icon = iconFor(kind, data.current.is_day === 1);
  return (
    <span className="flex items-center gap-2 text-white/70">
      <Icon className="size-[1.1em]" strokeWidth={1.5} />
      {Math.round(data.current.temperature_2m)}° {text}
    </span>
  );
}
