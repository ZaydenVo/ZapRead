import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, BookOpen, Eye, Layers, User } from 'lucide-react';
import { storiesApi } from '../services/endpoints.js';
import { useLibrary } from '../context/LibraryContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { StoryCover } from '../components/StoryCover.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function StoryDetailPage() {
  const { slug } = useParams();
  const toast = useToast();
  const { isBookmarked, toggleBookmark, history } = useLibrary();
  const [story, setStory] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBookmarking, setIsBookmarking] = useState(false);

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

  const bookmarked = isBookmarked(story.id);
  const chapters = story.chapters || [];
  const lastRead = history.find((item) => item.story_id === story.id);
  const startChapterNumber = lastRead?.chapter_number || chapters[0]?.chapter_number;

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
            {story.genre && <span className="genre-tag">{story.genre}</span>}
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
            {startChapterNumber ? (
              <Link
                to={`/stories/${story.slug}/chapters/${startChapterNumber}`}
                className="btn btn-primary"
              >
                <BookOpen size={16} />
                <span>
                  {lastRead
                    ? `Continue Chapter ${lastRead.chapter_number}`
                    : 'Start Reading'}
                </span>
              </Link>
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
          <span className="muted-text">{chapters.length} chapters</span>
        </div>

        {chapters.length === 0 ? (
          <div className="empty-state compact">
            <p>No chapters have been published yet.</p>
          </div>
        ) : (
          <div className="chapter-list">
            {chapters.map((chapter) => {
              const isCurrent = lastRead?.chapter_number === chapter.chapter_number;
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
