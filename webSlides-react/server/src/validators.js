const SLIDE_TYPES = new Set(['title', 'content']);
const LAYOUTS = new Set(['text-only', 'image-only', 'text-and-image']);
const MAX_SLIDES = 200;

const isText = (v) => typeof v === 'string';
const isNonEmpty = (v) => isText(v) && v.trim().length > 0;
const isIsoDate = (v) => isText(v) && !Number.isNaN(Date.parse(v));

export function validateCredentials(email, password) {
  if (!isText(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Correo inválido';
  if (!isText(password) || password.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (password.length > 72) return 'La contraseña no puede superar 72 caracteres';
  return null;
}

/** Devuelve un mensaje de error, o null si el proyecto es válido. */
export function validateProject(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return 'El cuerpo debe ser un objeto proyecto';
  if (!isNonEmpty(p.id)) return 'id es obligatorio';
  if (!isNonEmpty(p.name)) return 'name es obligatorio';
  if (!isText(p.author) || !isText(p.topic)) return 'author y topic deben ser texto';
  if (!isIsoDate(p.createdAt) || !isIsoDate(p.updatedAt)) {
    return 'createdAt y updatedAt deben ser fechas ISO 8601';
  }
  if (!Array.isArray(p.slides)) return 'slides debe ser un arreglo';
  if (p.slides.length > MAX_SLIDES) return `Un proyecto admite como máximo ${MAX_SLIDES} slides`;

  const ids = new Set();
  for (const [i, s] of p.slides.entries()) {
    const where = `slides[${i}]`;
    if (!s || typeof s !== 'object') return `${where} debe ser un objeto`;
    if (!isNonEmpty(s.id)) return `${where}.id es obligatorio`;
    if (ids.has(s.id)) return `${where}.id está repetido`;
    ids.add(s.id);
    if (!SLIDE_TYPES.has(s.type)) return `${where}.type debe ser 'title' o 'content'`;
    if (s.layout !== undefined && !LAYOUTS.has(s.layout)) return `${where}.layout no es válido`;
    if (!isText(s.title) || !isText(s.text)) return `${where}.title y ${where}.text deben ser texto`;
    if (s.imageUrl !== undefined && !isText(s.imageUrl)) return `${where}.imageUrl debe ser texto`;
    if (s.imageTransform !== undefined) {
      const t = s.imageTransform;
      if (
        !t ||
        typeof t !== 'object' ||
        !['x', 'y', 'width', 'height'].every((k) => typeof t[k] === 'number' && Number.isFinite(t[k]))
      ) {
        return `${where}.imageTransform debe contener x, y, width y height numéricos`;
      }
    }
    if (!Number.isInteger(s.order) || s.order < 0) return `${where}.order debe ser un entero >= 0`;
  }
  return null;
}
