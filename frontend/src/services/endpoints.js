import { apiRequest } from './api.js';

export const storiesApi = {
  list(params = {}) {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.genre) query.set('genre', params.genre);
    if (params.status) query.set('status', params.status);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return apiRequest(`/stories${qs ? `?${qs}` : ''}`);
  },
  getDetail(idOrSlug) {
    return apiRequest(`/stories/${encodeURIComponent(idOrSlug)}`);
  },
  getChapter(idOrSlug, chapterNumber) {
    return apiRequest(`/stories/${encodeURIComponent(idOrSlug)}/chapters/${chapterNumber}`);
  },
  getChapterById(chapterId) {
    return apiRequest(`/chapters/${chapterId}`);
  },
  createStory(payload) {
    return apiRequest('/stories', { method: 'POST', body: payload });
  },
  updateStory(storyId, payload) {
    return apiRequest(`/stories/${storyId}`, { method: 'PUT', body: payload });
  },
  deleteStory(storyId) {
    return apiRequest(`/stories/${storyId}`, { method: 'DELETE' });
  },
  createChapter(storyId, payload) {
    return apiRequest(`/stories/${storyId}/chapters`, { method: 'POST', body: payload });
  },
  updateChapter(chapterId, payload) {
    return apiRequest(`/chapters/${chapterId}`, { method: 'PUT', body: payload });
  },
  deleteChapter(chapterId) {
    return apiRequest(`/chapters/${chapterId}`, { method: 'DELETE' });
  }
};

export const authApi = {
  login(payload) {
    return apiRequest('/auth/login', { method: 'POST', body: payload });
  },
  register(payload) {
    return apiRequest('/auth/register', { method: 'POST', body: payload });
  },
  me() {
    return apiRequest('/auth/me');
  }
};

export const libraryApi = {
  getBookmarks() {
    return apiRequest('/bookmarks');
  },
  addBookmark(storyId) {
    return apiRequest(`/bookmarks/${storyId}`, { method: 'POST' });
  },
  removeBookmark(storyId) {
    return apiRequest(`/bookmarks/${storyId}`, { method: 'DELETE' });
  },
  getHistory() {
    return apiRequest('/reading-history');
  },
  saveHistory(payload) {
    return apiRequest('/reading-history', { method: 'PUT', body: payload });
  }
};
