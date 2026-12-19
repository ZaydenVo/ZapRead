import { Link } from 'react-router-dom';
import { Eye, Layers } from 'lucide-react';
import { StoryCover } from './StoryCover.jsx';
import { StatusBadge } from './StatusBadge.jsx';
import { parseGenres } from '../utils/genre.js';

export function StoryCard({ story }) {
  const slugOrId = story.slug || story.id;
  const genres = parseGenres(story.genre);

  return (
    <Link to={`/stories/${slugOrId}`} className="story-card">
      <div className="story-card-media">
        <StoryCover coverUrl={story.cover_url} title={story.title} genre={story.genre} />
        <div className="story-card-status">
          <StatusBadge status={story.status} />
        </div>
      </div>

      <div className="story-card-body">
        <h3 className="story-card-title">{story.title}</h3>
        <p className="story-card-author">{story.author}</p>

        <div className="story-card-meta">
          {genres.length > 0 && (
            <div className="genre-tag-list">
              {genres.map((genre) => (
                <span key={genre} className="genre-tag">
                  {genre}
                </span>
              ))}
            </div>
          )}
          <div className="story-card-stats">
            {story.chapter_count !== undefined && (
              <span title="Chapters">
                <Layers size={13} />
                {story.chapter_count}
              </span>
            )}
            {story.views !== undefined && (
              <span title="Views">
                <Eye size={13} />
                {story.views.toLocaleString()}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
