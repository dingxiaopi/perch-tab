// Both app builds default to MET Norway. Keep the existing optional gateway contract.
export function weatherConfig(value = process.env.PERCH_WEATHER) {
  const target = value?.trim() || 'met';
  if (target === 'off' || target === 'met') return target;
  if (!/^https:\/\/[^/?#@\\]+\/?$/i.test(target))
    throw new Error('PERCH_WEATHER must be met, off or a public HTTPS origin');
  const url = new URL(target);
  if (/(^|\.)open-meteo\.com\.?$/i.test(url.hostname))
    throw new Error('Configure your own licensed weather service instead of the preview API');
  return url.origin;
}
export const weatherDefine = { 'import.meta.env.PERCH_WEATHER': JSON.stringify(weatherConfig()) };
