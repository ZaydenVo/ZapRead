import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, ShieldAlert, BookOpen, FileText, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { storiesApi } from '../services/endpoints.js';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { StoryCover } from '../components/StoryCover.jsx';
import { ConfirmModal } from '../components/ConfirmModal.jsx';
import { parseGenres } from '../utils/genre.js';

const EMPTY_STORY_FORM = {
  title: '',
  author: '',
  genre: '',
  status: 'ongoing',
  cover_url: '',
  description: ''
};

const EMPTY_CHAPTER_FORM = {
  chapter_number: 1,
  title: '',
  content: ''
};

export function AdminPage() {
  const { isAdmin, isLoading: authLoading } = useAuth();
  const toast = useToast();

  const [stories, setStories] = useState([]);
  const [selectedStory, setSelectedStory] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [isLoadingStories, setIsLoadingStories] = useState(false);
  const [isLoadingChapters, setIsLoadingChapters] = useState(false);

  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [editingStoryId, setEditingStoryId] = useState(null);
  const [storyForm, setStoryForm] = useState(EMPTY_STORY_FORM);
  const [isSavingStory, setIsSavingStory] = useState(false);

  const [chapterModalOpen, setChapterModalOpen] = useState(false);
  const [editingChapterId, setEditingChapterId] = useState(null);
  const [chapterForm, setChapterForm] = useState(EMPTY_CHAPTER_FORM);
  const [isSavingChapter, setIsSavingChapter] = useState(false);

  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    type: null,
    target: null,
    isBusy: false
  });

  const loadStories = useCallback(async () => {
    setIsLoadingStories(true);
    try {
      const res = await storiesApi.list({ limit: 100 });
      const list = res.data || [];
      setStories(list);
      setSelectedStory((current) => {
        if (!current) return list[0] || null;
        return list.find((s) => s.id === current.id) || list[0] || null;
      });
    } catch (err) {
      toast.error(err.message || 'Failed to load stories');
    } finally {
      setIsLoadingStories(false);
    }
  }, [toast]);

  const loadChapters = useCallback(
    async (storyId) => {
      if (!storyId) {
        setChapters([]);
        return;
      }
      setIsLoadingChapters(true);
      try {
        const res = await storiesApi.getDetail(storyId);
        setChapters(res.story?.chapters || []);
      } catch (err) {
        toast.error(err.message || 'Failed to load chapters');
      } finally {
        setIsLoadingChapters(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (isAdmin) {
      loadStories();
    }
  }, [isAdmin, loadStories]);

  useEffect(() => {
    if (isAdmin && selectedStory?.id) {
      loadChapters(selectedStory.id);
    } else {
      setChapters([]);
    }
  }, [isAdmin, selectedStory?.id, loadChapters]);

  if (authLoading) {
    return (
      <div className="container page-content">
        <div className="empty-state">
          <p>Verifying permissions...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="container page-content">
        <div className="empty-state">
          <ShieldAlert size={36} className="text-danger" />
          <h3>Admin Access Required</h3>
          <p>Only administrators can access the content management dashboard.</p>
          <div className="detail-actions">
            <Link to="/" className="btn btn-ghost">
              Back to Browse
            </Link>
            <Link to="/login" className="btn btn-primary">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  function openCreateStoryModal() {
    setEditingStoryId(null);
    setStoryForm(EMPTY_STORY_FORM);
    setStoryModalOpen(true);
  }

  function openEditStoryModal(story) {
    setEditingStoryId(story.id);
    setStoryForm({
      title: story.title || '',
      author: story.author || '',
      genre: story.genre || '',
      status: story.status || 'ongoing',
      cover_url: story.cover_url || '',
      description: story.description || ''
    });
    setStoryModalOpen(true);
  }

  async function handleSaveStory(event) {
    event.preventDefault();
    if (isSavingStory) return;
    setIsSavingStory(true);

    const payload = {
      ...storyForm,
      cover_url: storyForm.cover_url.trim() || null
    };

    try {
      if (editingStoryId) {
        const res = await storiesApi.updateStory(editingStoryId, payload);
        toast.success('Story updated');
        setSelectedStory(res.story);
      } else {
        const res = await storiesApi.createStory(payload);
        toast.success('Story created');
        setSelectedStory(res.story);
      }
      setStoryModalOpen(false);
      await loadStories();
    } catch (err) {
      toast.error(err.message || 'Failed to save story');
    } finally {
      setIsSavingStory(false);
    }
  }

  function openCreateChapterModal() {
    const nextNumber =
      chapters.length > 0
        ? Math.max(...chapters.map((c) => c.chapter_number)) + 1
        : 1;
    setEditingChapterId(null);
    setChapterForm({
      chapter_number: nextNumber,
      title: '',
      content: ''
    });
    setChapterModalOpen(true);
  }

  async function openEditChapterModal(chapter) {
    try {
      const res = await storiesApi.getChapterById(chapter.id);
      setEditingChapterId(chapter.id);
      setChapterForm({
        chapter_number: res.chapter.chapter_number,
        title: res.chapter.title,
        content: res.chapter.content
      });
      setChapterModalOpen(true);
    } catch (err) {
      toast.error(err.message || 'Failed to load chapter content');
    }
  }

  async function handleSaveChapter(event) {
    event.preventDefault();
    if (!selectedStory || isSavingChapter) return;
    setIsSavingChapter(true);

    const payload = {
      chapter_number: Number(chapterForm.chapter_number),
      title: chapterForm.title,
      content: chapterForm.content
    };

    try {
      if (editingChapterId) {
        await storiesApi.updateChapter(editingChapterId, payload);
        toast.success('Chapter updated');
      } else {
        await storiesApi.createChapter(selectedStory.id, payload);
        toast.success('Chapter added');
      }
      setChapterModalOpen(false);
      await Promise.all([loadChapters(selectedStory.id), loadStories()]);
    } catch (err) {
      toast.error(err.message || 'Failed to save chapter');
    } finally {
      setIsSavingChapter(false);
    }
  }

  async function handleConfirmDelete() {
    const { type, target } = confirmState;
    if (!target) return;
    setConfirmState((prev) => ({ ...prev, isBusy: true }));

    try {
      if (type === 'story') {
        await storiesApi.deleteStory(target.id);
        toast.success(`Deleted "${target.title}"`);
        if (selectedStory?.id === target.id) {
          setSelectedStory(null);
        }
        await loadStories();
      } else if (type === 'chapter') {
        await storiesApi.deleteChapter(target.id);
        toast.success(`Deleted Chapter ${target.chapter_number}`);
        await Promise.all([loadChapters(selectedStory.id), loadStories()]);
      }
      setConfirmState({ isOpen: false, type: null, target: null, isBusy: false });
    } catch (err) {
      toast.error(err.message || 'Delete failed');
      setConfirmState((prev) => ({ ...prev, isBusy: false }));
    }
  }

  const parsedPreviewGenres = parseGenres(storyForm.genre);

  return (
    <div className="container page-content">
      <div className="page-header-row">
        <div>
          <h1>Admin Dashboard</h1>
          <p className="muted-text">Create, edit, and organize stories and chapters.</p>
        </div>

        <button type="button" className="btn btn-primary" onClick={openCreateStoryModal}>
          <Plus size={16} />
          <span>New Story</span>
        </button>
      </div>

      <div className="admin-grid">
        <section className="admin-panel">
          <div className="admin-panel-header">
            <div className="admin-panel-title">
              <BookOpen size={17} />
              <h2>Stories ({stories.length})</h2>
            </div>
          </div>

          {isLoadingStories ? (
            <p className="muted-text panel-pad">Loading stories...</p>
          ) : stories.length === 0 ? (
            <div className="empty-state compact">
              <p>No stories yet. Create your first story.</p>
            </div>
          ) : (
            <div className="admin-list">
              {stories.map((story) => (
                <div
                  key={story.id}
                  className={`admin-list-item ${selectedStory?.id === story.id ? 'selected' : ''}`}
                >
                  <button
                    type="button"
                    className="admin-item-select"
                    onClick={() => setSelectedStory(story)}
                  >
                    <div className="admin-item-main">
                      <strong>{story.title}</strong>
                      <span className="muted-text">
                        {story.author} · {story.chapter_count ?? 0} ch.
                      </span>
                    </div>
                    <StatusBadge status={story.status} />
                  </button>

                  <div className="admin-item-actions">
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => openEditStoryModal(story)}
                      title="Edit story"
                      aria-label={`Edit ${story.title}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon danger-hover"
                      onClick={() =>
                        setConfirmState({
                          isOpen: true,
                          type: 'story',
                          target: story,
                          isBusy: false
                        })
                      }
                      title="Delete story"
                      aria-label={`Delete ${story.title}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="admin-panel">
          <div className="admin-panel-header">
            <div className="admin-panel-title">
              <FileText size={17} />
              <h2>
                {selectedStory ? `Chapters — ${selectedStory.title}` : 'Select a Story'}
              </h2>
            </div>

            {selectedStory && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openCreateChapterModal}
              >
                <Plus size={15} />
                <span>Add Chapter</span>
              </button>
            )}
          </div>

          {!selectedStory ? (
            <div className="empty-state compact">
              <p>Select a story on the left to manage its chapters.</p>
            </div>
          ) : isLoadingChapters ? (
            <p className="muted-text panel-pad">Loading chapters...</p>
          ) : chapters.length === 0 ? (
            <div className="empty-state compact">
              <p>This story has no chapters yet.</p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openCreateChapterModal}
              >
                Add First Chapter
              </button>
            </div>
          ) : (
            <div className="admin-list">
              {chapters.map((chapter) => (
                <div key={chapter.id} className="admin-list-item">
                  <div className="admin-chapter-info">
                    <span className="chapter-num">Ch. {chapter.chapter_number}</span>
                    <span>{chapter.title}</span>
                  </div>

                  <div className="admin-item-actions">
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => openEditChapterModal(chapter)}
                      title="Edit chapter"
                      aria-label={`Edit Chapter ${chapter.chapter_number}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon danger-hover"
                      onClick={() =>
                        setConfirmState({
                          isOpen: true,
                          type: 'chapter',
                          target: chapter,
                          isBusy: false
                        })
                      }
                      title="Delete chapter"
                      aria-label={`Delete Chapter ${chapter.chapter_number}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {storyModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h3>{editingStoryId ? 'Edit Story' : 'Create Story'}</h3>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setStoryModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveStory} className="modal-form">
              <label className="field">
                <span>Title</span>
                <input
                  type="text"
                  className="input"
                  value={storyForm.title}
                  onChange={(e) => setStoryForm((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </label>

              <div className="form-row-2">
                <label className="field">
                  <span>Author</span>
                  <input
                    type="text"
                    className="input"
                    value={storyForm.author}
                    onChange={(e) => setStoryForm((p) => ({ ...p, author: e.target.value }))}
                    required
                  />
                </label>

                <label className="field">
                  <span>Status</span>
                  <select
                    className="select"
                    value={storyForm.status}
                    onChange={(e) => setStoryForm((p) => ({ ...p, status: e.target.value }))}
                  >
                    <option value="ongoing">Ongoing</option>
                    <option value="completed">Completed</option>
                    <option value="hiatus">Hiatus</option>
                  </select>
                </label>
              </div>

              <label className="field">
                <span>Genres</span>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. Fantasy, Romance, Action"
                  value={storyForm.genre}
                  onChange={(e) => setStoryForm((p) => ({ ...p, genre: e.target.value }))}
                />
                <span className="muted-text field-hint">
                  Separate multiple genres with commas (,). Duplicates and extra spaces are removed automatically.
                </span>
                {parsedPreviewGenres.length > 0 && (
                  <div className="genre-tag-list genre-preview-list" aria-label="Parsed genres preview">
                    {parsedPreviewGenres.map((genre) => (
                      <span key={genre} className="genre-tag">
                        {genre}
                      </span>
                    ))}
                  </div>
                )}
              </label>

              <div className="admin-cover-field">
                <StoryCover
                  coverUrl={storyForm.cover_url}
                  title={storyForm.title || 'Story Cover'}
                  genre={storyForm.genre}
                  className="admin-cover-preview"
                />
                <label className="field admin-cover-input">
                  <span>Cover Image URL</span>
                  <input
                    type="text"
                    className="input"
                    placeholder="https://example.com/cover.jpg"
                    value={storyForm.cover_url}
                    onChange={(e) => setStoryForm((p) => ({ ...p, cover_url: e.target.value }))}
                  />
                  <span className="muted-text field-hint">
                    Recommended 2:3 ratio. Leave blank to use the default gradient cover.
                  </span>
                </label>
              </div>

              <label className="field">
                <span>Description</span>
                <textarea
                  className="textarea"
                  rows={4}
                  value={storyForm.description}
                  onChange={(e) => setStoryForm((p) => ({ ...p, description: e.target.value }))}
                />
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setStoryModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSavingStory}>
                  {isSavingStory ? 'Saving...' : editingStoryId ? 'Save Changes' : 'Create Story'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {chapterModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-lg">
            <div className="modal-header">
              <h3>{editingChapterId ? 'Edit Chapter' : 'Add Chapter'}</h3>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setChapterModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveChapter} className="modal-form">
              <div className="form-row-chapter">
                <label className="field">
                  <span>Chapter #</span>
                  <input
                    type="number"
                    min={1}
                    className="input"
                    value={chapterForm.chapter_number}
                    onChange={(e) =>
                      setChapterForm((p) => ({ ...p, chapter_number: e.target.value }))
                    }
                    required
                  />
                </label>

                <label className="field">
                  <span>Chapter Title</span>
                  <input
                    type="text"
                    className="input"
                    value={chapterForm.title}
                    onChange={(e) => setChapterForm((p) => ({ ...p, title: e.target.value }))}
                    required
                  />
                </label>
              </div>

              <label className="field">
                <span>Content</span>
                <textarea
                  className="textarea"
                  rows={12}
                  placeholder="Write chapter paragraphs separated by blank lines..."
                  value={chapterForm.content}
                  onChange={(e) => setChapterForm((p) => ({ ...p, content: e.target.value }))}
                  required
                />
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setChapterModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSavingChapter}>
                  {isSavingChapter
                    ? 'Saving...'
                    : editingChapterId
                      ? 'Save Chapter'
                      : 'Publish Chapter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmState.isOpen}
        title={
          confirmState.type === 'story' ? 'Delete Story' : 'Delete Chapter'
        }
        message={
          confirmState.type === 'story'
            ? `Are you sure you want to delete "${confirmState.target?.title}" and all of its chapters?`
            : `Are you sure you want to delete Chapter ${confirmState.target?.chapter_number}: "${confirmState.target?.title}"?`
        }
        isBusy={confirmState.isBusy}
        onConfirm={handleConfirmDelete}
        onCancel={() =>
          setConfirmState({ isOpen: false, type: null, target: null, isBusy: false })
        }
      />
    </div>
  );
}
