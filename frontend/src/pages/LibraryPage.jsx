import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Clock, Cloud, HardDrive, Trash2, BookOpen } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLibrary } from '../context/LibraryContext.jsx';
import { StoryCover } from '../components/StoryCover.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { parseGenres } from '../utils/genre.js';

export function LibraryPage() {
  const { isAuthenticated } = useAuth();
  const { bookmarks, history, isLoading, removeBookmark, clearGuestHistory } = useLibrary();
  const [activeTab, setActiveTab] = useState('bookmarks');

  return (
    <div className="container page-content">
      <div className="page-header-row">
        <div>
          <h1>Personal Library</h1>
          <p className="muted-text">
            Manage your bookmarked novels and pick up right where you left off.
          </p>
        </div>

        <div className={`sync-pill ${isAuthenticated ? 'synced' : 'local'}`}>
          {isAuthenticated ? (
            <>
              <Cloud size={15} />
              <span>Synced with account</span>
            </>
          ) : (
            <>
              <HardDrive size={15} />
              <span>Saved locally</span>
              <Link to="/login" className="sync-link">
                Sign in to sync
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="library-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bookmarks'}
          className={`library-tab ${activeTab === 'bookmarks' ? 'active' : ''}`}
          onClick={() => setActiveTab('bookmarks')}
        >
          <Bookmark size={16} />
          <span>Bookmarks ({bookmarks.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          className={`library-tab ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <Clock size={16} />
          <span>Reading History ({history.length})</span>
        </button>
      </div>

      {isLoading ? (
        <div className="empty-state">
          <p>Syncing your library...</p>
        </div>
      ) : activeTab === 'bookmarks' ? (
        bookmarks.length === 0 ? (
          <div className="empty-state">
            <h3>No bookmarks yet</h3>
            <p>Open any story and click Bookmark to save it here.</p>
            <Link to="/" className="btn btn-primary">
              Browse Stories
            </Link>
          </div>
        ) : (
          <div className="library-grid">
            {bookmarks.map((story) => (
              <div key={story.id} className="library-bookmark-card">
                <Link to={`/stories/${story.slug || story.id}`} className="library-bookmark-link">
                  <StoryCover
                    coverUrl={story.cover_url}
                    title={story.title}
                    genre={story.genre}
                    className="library-cover"
                  />
                  <div className="library-bookmark-info">
                    <div className="detail-badges">
                      <StatusBadge status={story.status} />
                      {parseGenres(story.genre).map((genre) => (
                        <span key={genre} className="genre-tag">
                          {genre}
                        </span>
                      ))}
                    </div>
                    <h3>{story.title}</h3>
                    <p className="story-card-author">{story.author}</p>
                  </div>
                </Link>
                <button
                  type="button"
                  className="btn-icon danger-hover"
                  onClick={() => removeBookmark(story.id)}
                  title="Remove bookmark"
                  aria-label={`Remove ${story.title} from bookmarks`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )
      ) : history.length === 0 ? (
        <div className="empty-state">
          <h3>No reading history yet</h3>
          <p>Start reading any chapter and your progress will appear here automatically.</p>
          <Link to="/" className="btn btn-primary">
            Explore Stories
          </Link>
        </div>
      ) : (
        <div className="history-section">
          {!isAuthenticated && (
            <div className="history-toolbar">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={clearGuestHistory}
              >
                <Trash2 size={14} />
                <span>Clear Local History</span>
              </button>
            </div>
          )}

          <div className="history-list">
            {history.map((entry) => (
              <div key={entry.story_id} className="history-row">
                <Link
                  to={`/stories/${entry.story_slug || entry.story_id}`}
                  className="history-story-link"
                >
                  <StoryCover
                    coverUrl={entry.cover_url}
                    title={entry.story_title}
                    className="history-cover"
                  />
                  <div>
                    <h3>{entry.story_title}</h3>
                    <p className="history-chapter">
                      Chapter {entry.chapter_number}: {entry.chapter_title}
                    </p>
                    <span className="history-date">
                      Updated {new Date(entry.updated_at).toLocaleString()}
                    </span>
                  </div>
                </Link>

                <Link
                  to={`/stories/${entry.story_slug || entry.story_id}/chapters/${entry.chapter_number}`}
                  className="btn btn-primary btn-sm"
                >
                  <BookOpen size={15} />
                  <span>Continue</span>
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
