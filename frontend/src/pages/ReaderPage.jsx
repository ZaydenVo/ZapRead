import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Type,
  Palette
} from 'lucide-react';
import { storiesApi } from '../services/endpoints.js';
import { useLibrary } from '../context/LibraryContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const PREFS_KEY = 'zapread_reader_prefs';
const THEMES = ['dark', 'sepia', 'light'];
const FONTS = [
  { value: 'serif', label: 'Serif' },
  { value: 'sans', label: 'Sans' }
];

function loadReaderPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { fontSize: 19, fontFamily: 'serif', theme: 'dark' };
    const parsed = JSON.parse(raw);
    return {
      fontSize: Math.min(28, Math.max(14, Number(parsed.fontSize) || 19)),
      fontFamily: parsed.fontFamily === 'sans' ? 'sans' : 'serif',
      theme: THEMES.includes(parsed.theme) ? parsed.theme : 'dark'
    };
  } catch {
    return { fontSize: 19, fontFamily: 'serif', theme: 'dark' };
  }
}

export function ReaderPage() {
  const { slug, chapterNumber } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { recordReadingProgress } = useLibrary();

  const [prefs, setPrefs] = useState(loadReaderPrefs);
  const [data, setData] = useState(null);
  const [chaptersList, setChaptersList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }, [prefs]);

  useEffect(() => {
    storiesApi
      .getDetail(slug)
      .then((res) => {
        setChaptersList(res.story?.chapters || []);
      })
      .catch(() => {});
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    storiesApi
      .getChapter(slug, chapterNumber)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        recordReadingProgress(res.story, res.chapter);
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err.message || 'Failed to load chapter');
          setData(null);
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
  }, [slug, chapterNumber, recordReadingProgress, toast]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (event.key === 'ArrowLeft' && data?.prevChapter) {
        event.preventDefault();
        navigate(`/stories/${slug}/chapters/${data.prevChapter.chapter_number}`);
      } else if (event.key === 'ArrowRight' && data?.nextChapter) {
        event.preventDefault();
        navigate(`/stories/${slug}/chapters/${data.nextChapter.chapter_number}`);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [data, navigate, slug]);

  function adjustFontSize(delta) {
    setPrefs((prev) => ({
      ...prev,
      fontSize: Math.min(28, Math.max(14, prev.fontSize + delta))
    }));
  }

  if (isLoading) {
    return (
      <div className={`reader-shell reader-theme-${prefs.theme}`}>
        <div className="reader-container">
          <div className="empty-state">
            <p>Loading chapter...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className={`reader-shell reader-theme-${prefs.theme}`}>
        <div className="reader-container">
          <div className="empty-state">
            <h3>Chapter not found</h3>
            <Link to={`/stories/${slug}`} className="btn btn-primary">
              Back to Story
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { story, chapter, prevChapter, nextChapter } = data;
  const paragraphs = String(chapter.content || '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return (
    <div className={`reader-shell reader-theme-${prefs.theme}`}>
      <div className="reader-toolbar">
        <div className="container reader-toolbar-inner">
          <div className="reader-toolbar-left">
            <Link to={`/stories/${story.slug}`} className="reader-back">
              <ArrowLeft size={16} />
              <span>{story.title}</span>
            </Link>
          </div>

          <div className="reader-controls">
            {chaptersList.length > 0 && (
              <select
                className="reader-select"
                value={chapter.chapter_number}
                onChange={(e) =>
                  navigate(`/stories/${story.slug}/chapters/${e.target.value}`)
                }
                aria-label="Jump to chapter"
              >
                {chaptersList.map((ch) => (
                  <option key={ch.id} value={ch.chapter_number}>
                    Ch. {ch.chapter_number}: {ch.title}
                  </option>
                ))}
              </select>
            )}

            <div className="control-group" aria-label="Font size">
              <button
                type="button"
                className="control-btn"
                onClick={() => adjustFontSize(-1)}
                disabled={prefs.fontSize <= 14}
                aria-label="Decrease font size"
              >
                <Minus size={14} />
              </button>
              <span className="control-value">{prefs.fontSize}px</span>
              <button
                type="button"
                className="control-btn"
                onClick={() => adjustFontSize(1)}
                disabled={prefs.fontSize >= 28}
                aria-label="Increase font size"
              >
                <Plus size={14} />
              </button>
            </div>

            <div className="control-group" aria-label="Font family">
              <Type size={14} className="control-icon" />
              {FONTS.map((font) => (
                <button
                  key={font.value}
                  type="button"
                  className={`control-pill ${prefs.fontFamily === font.value ? 'active' : ''}`}
                  onClick={() => setPrefs((prev) => ({ ...prev, fontFamily: font.value }))}
                >
                  {font.label}
                </button>
              ))}
            </div>

            <div className="control-group" aria-label="Background theme">
              <Palette size={14} className="control-icon" />
              {THEMES.map((theme) => (
                <button
                  key={theme}
                  type="button"
                  className={`control-pill theme-chip-${theme} ${
                    prefs.theme === theme ? 'active' : ''
                  }`}
                  onClick={() => setPrefs((prev) => ({ ...prev, theme }))}
                >
                  {theme.charAt(0).toUpperCase() + theme.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <article className="reader-container">
        <header className="reader-chapter-header">
          <p className="reader-chapter-eyebrow">
            Chapter {chapter.chapter_number}
          </p>
          <h1 className="reader-chapter-title">{chapter.title}</h1>
          <p className="reader-chapter-author">by {story.author}</p>
        </header>

        <div className="reader-nav-row">
          <button
            type="button"
            className="reader-nav-btn"
            disabled={!prevChapter}
            onClick={() =>
              prevChapter &&
              navigate(`/stories/${story.slug}/chapters/${prevChapter.chapter_number}`)
            }
          >
            <ChevronLeft size={16} />
            <span>Previous</span>
          </button>
          <span className="keyboard-hint">Use ← / → keys to switch chapters</span>
          <button
            type="button"
            className="reader-nav-btn"
            disabled={!nextChapter}
            onClick={() =>
              nextChapter &&
              navigate(`/stories/${story.slug}/chapters/${nextChapter.chapter_number}`)
            }
          >
            <span>Next</span>
            <ChevronRight size={16} />
          </button>
        </div>

        <div
          className={`reader-prose font-${prefs.fontFamily}`}
          style={{ fontSize: `${prefs.fontSize}px` }}
        >
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>

        <footer className="reader-nav-row reader-footer-nav">
          <button
            type="button"
            className="reader-nav-btn"
            disabled={!prevChapter}
            onClick={() =>
              prevChapter &&
              navigate(`/stories/${story.slug}/chapters/${prevChapter.chapter_number}`)
            }
          >
            <ChevronLeft size={16} />
            <span>
              {prevChapter ? `Ch. ${prevChapter.chapter_number}: ${prevChapter.title}` : 'Start of story'}
            </span>
          </button>

          <button
            type="button"
            className="reader-nav-btn"
            disabled={!nextChapter}
            onClick={() =>
              nextChapter &&
              navigate(`/stories/${story.slug}/chapters/${nextChapter.chapter_number}`)
            }
          >
            <span>
              {nextChapter ? `Ch. ${nextChapter.chapter_number}: ${nextChapter.title}` : 'End of story'}
            </span>
            <ChevronRight size={16} />
          </button>
        </footer>
      </article>
    </div>
  );
}
