import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpDown,
  Bookmark,
  BookOpen,
  Eye,
  Layers,
  Play,
  Search,
  User,
  X
} from 'lucide-react';
import { storiesApi } from '../services/endpoints.js';
import { useLibrary } from '../context/LibraryContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { StoryCover } from '../components/StoryCover.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { parseGenres } from '../utils/genre.js';

export function StoryDetailPage() {
  const { slug } = useParams();
  const toast = useToast();
  const { isBookmarked, toggleBookmark, history } = useLibrary();
  const [story, setStory] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBookmarking, setIsBookmarking] = useState(false);
  const [chapterQuery, setChapterQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('asc');

  useEffect(() => {
    setChapterQuery('');
    setSortOrder('asc');
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    storiesApi
      .getDetail(slug)
      .then((res) => {
        if (!cancelled) {
          setStory(res.story);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err.message || 'Story not found');
          setStory(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug, toast]);

  async function handleToggleBookmark() {
    if (!story || isBookmarking) return;
    setIsBookmarking(true);
    try {
      await toggleBookmark(story);
    } catch (err) {
      toast.error(err.message || 'Unable to update bookmark');
    } finally {
      setIsBookmarking(false);
    }
  }

  const bookmarked = isBookmarked(story?.id);
  const chapters = story?.chapters || [];
  const lastRead = story ? history.find((item) => item.story_id === story.id) : null;
  const firstChapter = useMemo(() => {
    if (chapters.length === 0) return null;
    return chapters.reduce((min, ch) => (ch.chapter_number < min.chapter_number ? ch : min), chapters[0]);
  }, [chapters]);
  const validLastRead =
    lastRead && chapters.some((ch) => ch.chapter_number === lastRead.chapter_number)
      ? lastRead
      : null;

  const filteredChapters = useMemo(() => {
    const query = chapterQuery.trim().toLowerCase();
    const list = query
      ? chapters.filter((chapter) => {
          const numText = String(chapter.chapter_number);
          const titleText = String(chapter.title || '').toLowerCase();
          return (
            numText.includes(query) ||
            titleText.includes(query) ||
            `ch. ${numText}`.includes(query) ||
            `chapter ${numText}`.includes(query)
          );
        })
      : [...chapters];

    list.sort((a, b) =>
      sortOrder === 'asc'
        ? a.chapter_number - b.chapter_number
        : b.chapter_number - a.chapter_number
    );
    return list;
  }, [chapters, chapterQuery, sortOrder]);

  if (isLoading) {
    return (
      <div className="container page-content">
        <div className="empty-state">
          <p>Loading story details...</p>
        </div>
      </div>
    );
  }

  if (!story) {
    return (
      <div className="container page-content">
        <div className="empty-state">
          <h3>Story not found</h3>
          <p>The story you requested does not exist or has been removed.</p>
          <Link to="/" className="btn btn-primary">
            Back to Browse
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-content">
      <Link to="/" className="back-link">
        <ArrowLeft size={16} />
        <span>Back to Browse</span>
      </Link>

      <section className="detail-hero">
        <div className="detail-cover-wrap">
          <StoryCover
            coverUrl={story.cover_url}
            title={story.title}
            genre={story.genre}
            className="detail-cover"
          />
        </div>

        <div className="detail-info">
          <div className="detail-badges">
            <StatusBadge status={story.status} />
            {parseGenres(story.genre).map((genre) => (
              <span key={genre} className="genre-tag">
                {genre}
              </span>
            ))}
          </div>

          <h1 className="detail-title">{story.title}</h1>

          <div className="detail-meta">
            <span>
              <User size={15} />
              {story.author}
            </span>
            <span>
              <Layers size={15} />
              {chapters.length} {chapters.length === 1 ? 'Chapter' : 'Chapters'}
            </span>
            <span>
              <Eye size={15} />
              {story.views.toLocaleString()} Views
            </span>
          </div>

          <p className="detail-description">
            {story.description || 'No synopsis available for this story yet.'}
          </p>

          <div className="detail-actions">
            {firstChapter ? (
              <>
                {validLastRead && (
                  <Link
                    to={`/stories/${story.slug}/chapters/${validLastRead.chapter_number}`}
                    className="btn btn-primary"
                  >
                    <BookOpen size={16} />
                    <span>Continue Reading (Ch. {validLastRead.chapter_number})</span>
                  </Link>
                )}

                <Link
                  to={`/stories/${story.slug}/chapters/${firstChapter.chapter_number}`}
                  className={`btn ${validLastRead ? 'btn-ghost' : 'btn-primary'}`}
                >
                  <Play size={16} />
                  <span>Start Reading</span>
                </Link>
              </>
            ) : (
              <button type="button" className="btn btn-primary" disabled>
                No Chapters Yet
              </button>
            )}

            <button
              type="button"
              className={`btn ${bookmarked ? 'btn-accent-outline' : 'btn-ghost'}`}
              onClick={handleToggleBookmark}
              disabled={isBookmarking}
            >
              <Bookmark size={16} fill={bookmarked ? 'currentColor' : 'none'} />
              <span>{bookmarked ? 'Bookmarked' : 'Bookmark'}</span>
            </button>
          </div>
        </div>
      </section>

      <section className="chapters-section">
        <div className="section-heading">
          <h2>Table of Contents</h2>
          <span className="muted-text">
            {chapterQuery.trim()
              ? `${filteredChapters.length} of ${chapters.length} chapters`
              : `${chapters.length} ${chapters.length === 1 ? 'chapter' : 'chapters'}`}
          </span>
        </div>

        {chapters.length > 0 && (
          <div className="chapters-toolbar">
            <div className="search-input-wrap chapter-search-wrap">
              <Search size={16} className="search-icon" />
              <input
                type="text"
                className="input search-input"
                placeholder="Search chapter by number or title..."
                value={chapterQuery}
                onChange={(e) => setChapterQuery(e.target.value)}
                aria-label="Search chapters"
              />
              {chapterQuery && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setChapterQuery('')}
                  aria-label="Clear chapter search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <button
              type="button"
              className="btn btn-ghost btn-sm chapter-sort-btn"
              onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            >
              <ArrowUpDown size={15} />
              <span>{sortOrder === 'asc' ? 'Oldest first' : 'Newest first'}</span>
            </button>
          </div>
        )}

        {chapters.length === 0 ? (
          <div className="empty-state compact">
            <p>No chapters have been published yet.</p>
          </div>
        ) : filteredChapters.length === 0 ? (
          <div className="empty-state compact">
            <p>No chapters match "{chapterQuery.trim()}".</p>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setChapterQuery('')}
            >
              Clear Search
            </button>
          </div>
        ) : (
          <div className="chapter-list">
            {filteredChapters.map((chapter) => {
              const isCurrent = validLastRead?.chapter_number === chapter.chapter_number;
              return (
                <Link
                  key={chapter.id}
                  to={`/stories/${story.slug}/chapters/${chapter.chapter_number}`}
                  className={`chapter-row ${isCurrent ? 'is-last-read' : ''}`}
                >
                  <div className="chapter-row-main">
                    <span className="chapter-num">Ch. {chapter.chapter_number}</span>
                    <span className="chapter-title">{chapter.title}</span>
                  </div>
                  <div className="chapter-row-side">
                    {isCurrent && <span className="last-read-pill">Last read</span>}
                    <span className="chapter-date">
                      {new Date(chapter.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
