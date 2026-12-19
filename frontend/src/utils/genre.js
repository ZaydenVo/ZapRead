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

export function extractUniqueGenres(stories = []) {
  const seen = new Set();
  const genres = [];

  for (const story of stories) {
    for (const genre of parseGenres(story?.genre)) {
      const key = genre.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      genres.push(genre);
    }
  }

  return genres.sort((a, b) => a.localeCompare(b, 'vi', { sensitivity: 'base' }));
}
