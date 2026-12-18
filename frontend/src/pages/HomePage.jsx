import { useEffect, useState } from 'react';
import { Search, X, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { storiesApi } from '../services/endpoints.js';
import { useToast } from '../context/ToastContext.jsx';
import { StoryCard } from '../components/StoryCard.jsx';

export function HomePage() {
  const toast = useToast();
  const [stories, setStories] = useState([]);
  const [genres, setGenres] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    storiesApi
      .list({ limit: 100 })
      .then((res) => {
        const uniqueGenres = Array.from(
          new Set((res.data || []).map((item) => item.genre).filter(Boolean))
        ).sort();
        setGenres(uniqueGenres);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    storiesApi
      .list({
        search: debouncedSearch,
        genre: selectedGenre,
        status: selectedStatus,
        page,
        limit: 12
      })
      .then((res) => {
        if (cancelled) return;
        setStories(res.data || []);
        setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err.message || 'Failed to load stories');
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
  }, [debouncedSearch, selectedGenre, selectedStatus, page, toast]);

  function handleResetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedGenre('');
    setSelectedStatus('');
    setPage(1);
  }

  const hasFilters = Boolean(debouncedSearch || selectedGenre || selectedStatus);

  return (
    <div className="container page-content">
      <section className="hero-header">
        <div className="hero-badge">
          <Sparkles size={14} />
          <span>Distraction-free web novel reading</span>
        </div>
        <h1>Discover Stories Worth Reading</h1>
        <p>Browse curated web novels, track your progress, and customize your reading view.</p>
      </section>

      <section className="filter-bar" aria-label="Search and filter stories">
        <div className="search-input-wrap">
          <Search size={17} className="search-icon" />
          <input
            type="text"
            className="input search-input"
            placeholder="Search stories by title..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search stories by title"
          />
          {searchInput && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="filter-controls">
          <select
            className="select"
            value={selectedGenre}
            onChange={(e) => {
              setSelectedGenre(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by genre"
          >
            <option value="">All Genres</option>
            {genres.map((genre) => (
              <option key={genre} value={genre}>
                {genre}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            <option value="ongoing">Ongoing</option>
            <option value="completed">Completed</option>
            <option value="hiatus">Hiatus</option>
          </select>

          {hasFilters && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleResetFilters}>
              Reset
            </button>
          )}
        </div>
      </section>

      <div className="results-summary">
        <span>
          {isLoading
            ? 'Loading catalog...'
            : `${pagination.total} ${pagination.total === 1 ? 'story' : 'stories'} found`}
        </span>
      </div>

      {isLoading ? (
        <div className="story-grid">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="story-card skeleton-card">
              <div className="skeleton-media" />
              <div className="skeleton-line wide" />
              <div className="skeleton-line narrow" />
            </div>
          ))}
        </div>
      ) : stories.length === 0 ? (
        <div className="empty-state">
          <h3>No matching stories</h3>
          <p>Try adjusting your search keywords or clearing the active filters.</p>
          {hasFilters && (
            <button type="button" className="btn btn-primary" onClick={handleResetFilters}>
              Show All Stories
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="story-grid">
            {stories.map((story) => (
              <StoryCard key={story.id} story={story} />
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={16} />
                Previous
              </button>
              <span className="pagination-info">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
