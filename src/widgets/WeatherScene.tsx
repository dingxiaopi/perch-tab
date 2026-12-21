import { useId } from 'react';
import type { Kind } from '@/lib/weather';

// 从天顶到地平线。夜间保留天气色，避免雨、雪、雾都变成同一块灰色。
const sky: Record<Kind, [string, string]> = {
  clear: ['#1664c9, #55b9fa 51%, #ffdc9c', '#0b1647, #37479a 50%, #f5a499'],
  partly: ['#166bd2, #64b9f8 50%, #ffcda1', '#172455, #5266b3 50%, #edabb8'],
  cloudy: ['#48678d, #88adcd 53%, #f3d9c3', '#202e52, #50648f 52%, #b8b7d0'],
  fog: ['#647e96, #aac1cb 52%, #ece3ce', '#293b56, #6b819d 52%, #d2d4db'],
  drizzle: ['#315883, #72aac7 50%, #e2e9eb', '#192d50, #476d99 50%, #a6d9ee'],
  rain: ['#304b70, #688eaf 50%, #c5dce8', '#101d3e, #34577d 50%, #9bbfdb'],
  snow: ['#517cab, #a2c9ec 49%, #fff', '#23365d, #5576a5 47%, #e4f0ff'],
  storm: ['#2b305c, #666c98 52%, #f5bec9', '#161836, #464978 52%, #c299ce'],
};

export function WeatherScene({
  kind,
  day,
  wide,
  panorama = false,
}: {
  kind: Kind;
  day: boolean;
  wide: boolean;
  panorama?: boolean;
}) {
  const id = useId();
  const rain = kind === 'rain' || kind === 'drizzle' || kind === 'storm';
  const stars = !day && (kind === 'clear' || kind === 'partly');
  const snow = kind === 'snow';
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{ background: `linear-gradient(to bottom, ${sky[kind][day ? 0 : 1]} 73%)` }}
    >
      <svg
        viewBox="0 0 154 154"
        preserveAspectRatio="none"
        className="h-full"
        width={wide ? '45%' : '100%'}
      >
        <defs>
          <linearGradient id={id + 'shade'} x2="0" y2="1">
            <stop stopColor="#0b2144" stopOpacity=".15" />
            <stop offset=".55" stopColor="#0b2144" stopOpacity=".09" />
            <stop offset="1" stopColor="#051833" stopOpacity=".85" />
          </linearGradient>
          <pattern
            id={id + 'sky'}
            width="47"
            height="49"
            patternUnits="userSpaceOnUse"
            patternTransform={panorama ? 'scale(.32 .64)' : undefined}
          >
            {rain ? (
              <path
                d="M11 4l-2 6m32 8-3 9M22 32l-2 6M5 41l-1 3m28-39-1 3"
                stroke="white"
                strokeWidth=".65"
              />
            ) : (
              <g fill="white">
                <circle cx="8" cy="5" r="1" />
                <circle cx="26" cy="18" r=".6" />
                <circle cx="40" cy="39" r="1.2" />
                <circle cx="13" cy="32" r=".7" />
              </g>
            )}
          </pattern>
          <path id={id + 'fir'} d="M0 0l-3 9 2-1-4 9 3-1-5 10 6-1v4h2v-4l6 1-5-10 3 1-4-9 2 1Z" />
        </defs>
        {(rain || snow || stars) && (
          <rect width="154" height="115" fill={`url(#${id}sky)`} opacity={rain ? 0.26 : 0.63} />
        )}
        {/* 远山、雾带和近景松林 */}
        <g transform={panorama ? 'translate(0 -15)' : 'translate(0 6)'}>
          <path
            fill="#284a7d"
            opacity=".34"
            d="M0 89l15-6 16 8 16-4 17 6 21-14 8 2 15-8 5 2 15-10 16 11 10-3v81H0Z"
          />
          <path
            fill="#fff"
            opacity={snow ? 0.95 : 0.47}
            d="M113 75l15-10 16 11-10-3-2 2-5-5-5 6-2-2Z"
          />
          <path
            fill="#22466c"
            opacity=".63"
            d="M0 76l17 6 14 7 12 2 20 10 12-2 25-9 20-3 17-6 17-3v76H0Z"
          />
          <path fill="white" opacity={kind === 'fog' ? 0.5 : 0.17} d="M0 94q46-2 72 5t82-9v64H0Z" />
          <path fill="#183c5d" opacity=".82" d="M0 87q26 6 40 13t39 10l38-12 37-13v69H0Z" />
          <g fill="#102f4b">
            <path d="M0 102q27 1 55 12t63-3l36-12v55H0Z" />
            <g transform={panorama ? 'translate(77 0) scale(.5 1)' : undefined}>
              <use href={`#${id}fir`} transform="translate(112 98) scale(.65)" />
              <use href={`#${id}fir`} transform="translate(123 90) scale(.9)" />
              <use href={`#${id}fir`} transform="translate(135 79) scale(1.25)" />
              <use href={`#${id}fir`} transform="translate(145 91) scale(.8)" />
              <use href={`#${id}fir`} transform="translate(153 74) scale(1.4)" />
            </g>
          </g>
        </g>
        {panorama && <rect y="128" width="154" height="26" fill="#102f4b" />}
        <rect width="154" height="154" fill={`url(#${id}shade)`} />
      </svg>
      <div className="grain absolute inset-0" />
    </div>
  );
}

export function WeatherIcon({ kind, day }: { kind: Kind; day: boolean }) {
  const id = useId();
  const clear = kind === 'clear';
  return (
    <svg
      aria-hidden
      viewBox="0 0 56 56"
      className="-translate-y-2.5 shrink-0 overflow-visible drop-shadow-[0_3px_5px_#18325233]"
      width="48"
      height="48"
    >
      <defs>
        <linearGradient id={id + 'cloud'} x2=".25" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#d9eaff" />
        </linearGradient>
        <linearGradient id={id + 'sun'} x2=".25" y2="1">
          <stop stopColor="#fff498" />
          <stop offset="1" stopColor="#ffab24" />
        </linearGradient>
      </defs>
      {(clear || kind === 'partly') && (
        <g transform={clear ? 'translate(28 28)' : 'translate(37 18) scale(.77)'}>
          {day ? (
            <circle r="19" fill={`url(#${id}sun)`} className="drop-shadow-[0_0_7px_#ffd756]" />
          ) : (
            <path fill="#fff4cc" d="M-3-20A20 20 0 1 0 20 5 17 17 0 0 1-3-20" />
          )}
        </g>
      )}
      {!clear && (
        <path
          transform={kind === 'partly' || kind === 'cloudy' ? 'translate(0 6)' : undefined}
          fill={`url(#${id}cloud)`}
          d="M14 36a10 10 0 0 1-1-20 14 14 0 0 1 27 2 9 9 0 1 1 1 18Z"
        />
      )}
      {kind === 'storm' && <path fill="#ffdc61" d="M27 28h10l-8 11h6L20 55l5-13h-6Z" />}
      {kind === 'fog' && (
        <path stroke="white" strokeWidth="3" strokeLinecap="round" d="M8 41h35M16 48h32" />
      )}
      {(kind === 'rain' || kind === 'drizzle') && (
        <path
          stroke="#9eeaff"
          strokeWidth="3.7"
          strokeLinecap="round"
          d={kind === 'rain' ? 'M17 41l-4 8m15-6-4 8m15-10-4 8' : 'M17 41l-1 3m11 2-1 3m11-8-1 3'}
        />
      )}
      {kind === 'snow' && (
        <path
          d="M15 43h.1M27 49h.1M39 43h.1"
          stroke="white"
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
