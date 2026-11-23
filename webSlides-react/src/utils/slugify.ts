/** Convierte un texto en un nombre de archivo seguro: "Mi Presentación" -> "mi-presentacion". */
export function slugify(value: string, fallback = 'presentacion'): string {
  const slug = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || fallback;
}
