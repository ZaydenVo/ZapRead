import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';
import { libraryApi } from '../services/endpoints.js';
import { guestStorage } from '../services/guestLibrary.js';

const LibraryContext = createContext(null);

export function LibraryProvider({ children }) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const toast = useToast();
  const [bookmarks, setBookmarks] = useState([]);
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const refreshLibrary = useCallback(async () => {
    if (authLoading) return;

    if (!isAuthenticated) {
      setBookmarks(guestStorage.getBookmarks());
      setHistory(guestStorage.getHistory());
      return;
    }

    setIsLoading(true);
    try {
      const [bookmarksRes, historyRes] = await Promise.all([
        libraryApi.getBookmarks(),
        libraryApi.getHistory()
      ]);
      setBookmarks(bookmarksRes.data || []);
      setHistory(historyRes.data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to sync library');
    } finally {
      setIsLoading(false);
    }
  }, [authLoading, isAuthenticated, toast]);

  useEffect(() => {
    refreshLibrary();
  }, [refreshLibrary]);

  const isBookmarked = useCallback(
    (storyId) => bookmarks.some((item) => item.id === storyId),
    [bookmarks]
  );

  const toggleBookmark = useCallback(
    async (story) => {
      if (!isAuthenticated) {
        const result = guestStorage.toggleBookmark(story);
        setBookmarks(result.bookmarks);
        toast.success(
          result.bookmarked ? 'Saved to local bookmarks' : 'Removed from local bookmarks'
        );
        return result.bookmarked;
      }

      const currentlyBookmarked = bookmarks.some((item) => item.id === story.id);
      if (currentlyBookmarked) {
        await libraryApi.removeBookmark(story.id);
        setBookmarks((prev) => prev.filter((item) => item.id !== story.id));
        toast.success('Removed from bookmarks');
        return false;
      }

      await libraryApi.addBookmark(story.id);
      const refreshed = await libraryApi.getBookmarks();
      setBookmarks(refreshed.data || []);
      toast.success('Added to bookmarks');
      return true;
    },
    [bookmarks, isAuthenticated, toast]
  );

  const removeBookmark = useCallback(
    async (storyId) => {
      if (!isAuthenticated) {
        setBookmarks(guestStorage.removeBookmark(storyId));
        toast.success('Bookmark removed');
        return;
      }

      await libraryApi.removeBookmark(storyId);
      setBookmarks((prev) => prev.filter((item) => item.id !== storyId));
      toast.success('Bookmark removed');
    },
    [isAuthenticated, toast]
  );

  const recordReadingProgress = useCallback(
    (story, chapter) => {
      if (!isAuthenticated) {
        setHistory(guestStorage.recordHistory(story, chapter));
        return;
      }

      setHistory((prev) => {
        const filtered = prev.filter((item) => item.story_id !== story.id);
        return [
          {
            story_id: story.id,
            chapter_id: chapter.id,
            story_title: story.title,
            story_slug: story.slug,
            cover_url: story.cover_url || '',
            chapter_number: chapter.chapter_number,
            chapter_title: chapter.title,
            updated_at: new Date().toISOString()
          },
          ...filtered
        ];
      });
    },
    [isAuthenticated]
  );

  const clearGuestHistory = useCallback(() => {
    if (!isAuthenticated) {
      setHistory(guestStorage.clearHistory());
      toast.info('Local reading history cleared');
    }
  }, [isAuthenticated, toast]);

  const value = useMemo(
    () => ({
      bookmarks,
      history,
      isLoading,
      isBookmarked,
      toggleBookmark,
      removeBookmark,
      recordReadingProgress,
      clearGuestHistory,
      refreshLibrary
    }),
    [
      bookmarks,
      history,
      isLoading,
      isBookmarked,
      toggleBookmark,
      removeBookmark,
      recordReadingProgress,
      clearGuestHistory,
      refreshLibrary
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const context = useContext(LibraryContext);
  if (!context) {
    throw new Error('useLibrary must be used within LibraryProvider');
  }
  return context;
}
