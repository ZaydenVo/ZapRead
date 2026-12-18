const BOOKMARKS_KEY = 'zapread_guest_bookmarks';
const HISTORY_KEY = 'zapread_guest_history';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export const guestStorage = {
  getBookmarks() {
    return readJson(BOOKMARKS_KEY, []);
  },
  toggleBookmark(story) {
    const current = this.getBookmarks();
    const exists = current.some((item) => item.id === story.id);
    const next = exists
      ? current.filter((item) => item.id !== story.id)
      : [
          {
            id: story.id,
            title: story.title,
            slug: story.slug,
            author: story.author,
            genre: story.genre,
            status: story.status,
            cover_url: story.cover_url,
            bookmarked_at: new Date().toISOString()
          },
          ...current
        ];
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
    return { bookmarked: !exists, bookmarks: next };
  },
  removeBookmark(storyId) {
    const next = this.getBookmarks().filter((item) => item.id !== storyId);
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
    return next;
  },
  getHistory() {
    return readJson(HISTORY_KEY, []);
  },
  recordHistory(story, chapter) {
    const entry = {
      story_id: story.id,
      chapter_id: chapter.id,
      story_title: story.title,
      story_slug: story.slug,
      cover_url: story.cover_url || '',
      chapter_number: chapter.chapter_number,
      chapter_title: chapter.title,
      updated_at: new Date().toISOString()
    };
    const filtered = this.getHistory().filter((item) => item.story_id !== story.id);
    const next = [entry, ...filtered].slice(0, 50);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    return next;
  },
  clearHistory() {
    localStorage.removeItem(HISTORY_KEY);
    return [];
  }
};
