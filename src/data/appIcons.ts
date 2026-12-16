// Optional local icon pack. Keep third-party artwork outside the source distribution.
const packs = import.meta.glob<Record<string, string>>('./appIcons.local.json', {
  eager: true,
  import: 'default',
});
const files = packs['./appIcons.local.json'] ?? {};
export const APP_ICONS: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([name, path]) => [name, import.meta.env.BASE_URL + path]),
);
