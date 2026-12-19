export function parseGenres(value) {
  if (typeof value !== 'string') {
    return [];
  }

  const seen = new Set();
  const genres = [];

  for (const part of value.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    genres.push(trimmed);
  }

  return genres;
}

export function normalizeGenre(value) {
  return parseGenres(value).join(', ');
}
