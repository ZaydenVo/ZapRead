import { useEffect, useState } from 'react';
import { BookMarked } from 'lucide-react';

const PALETTES = [
  'linear-gradient(145deg, #1e293b 0%, #0f172a 100%)',
  'linear-gradient(145deg, #312e81 0%, #1e1b4b 100%)',
  'linear-gradient(145deg, #134e4a 0%, #042f2e 100%)',
  'linear-gradient(145deg, #4c1d95 0%, #2e1065 100%)',
  'linear-gradient(145deg, #3f2b22 0%, #1c120d 100%)'
];

function pickPalette(title = '') {
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) % PALETTES.length;
  }
  return PALETTES[Math.abs(hash) % PALETTES.length];
}

export function StoryCover({ coverUrl, title, genre, className = '' }) {
  const [imageFailed, setImageFailed] = useState(false);
  const trimmedUrl = typeof coverUrl === 'string' ? coverUrl.trim() : '';

  useEffect(() => {
    setImageFailed(false);
  }, [trimmedUrl]);

  if (trimmedUrl && !imageFailed) {
    return (
      <div className={`story-cover ${className}`}>
        <img
          src={trimmedUrl}
          alt={title}
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`story-cover story-cover-fallback ${className}`}
      style={{ background: pickPalette(title) }}
    >
      <BookMarked size={24} className="cover-fallback-icon" />
      <span className="cover-fallback-title">{title}</span>
      {genre && <span className="cover-fallback-genre">{genre}</span>}
    </div>
  );
}
