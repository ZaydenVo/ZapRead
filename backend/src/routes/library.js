import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

export function createLibraryRouter(db) {
  const router = Router();
  const requireAuth = authenticate(db);

  router.get('/bookmarks', requireAuth, (req, res) => {
    const bookmarks = db
      .prepare(
        `SELECT s.*, b.created_at AS bookmarked_at
         FROM bookmarks b
         JOIN stories s ON s.id = b.story_id
         WHERE b.user_id = ?
         ORDER BY b.created_at DESC`
      )
      .all(req.user.id);

    res.json({ data: bookmarks });
  });

  router.post('/bookmarks/:storyId', requireAuth, (req, res, next) => {
    try {
      const storyId = Number.parseInt(req.params.storyId, 10);
      const story = Number.isInteger(storyId)
        ? db.prepare('SELECT id FROM stories WHERE id = ?').get(storyId)
        : null;

      if (!story) {
        throw new AppError(404, 'Story not found');
      }

      db.prepare(
        `INSERT OR IGNORE INTO bookmarks (user_id, story_id)
         VALUES (?, ?)`
      ).run(req.user.id, story.id);

      return res.status(201).json({ message: 'Story bookmarked' });
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/bookmarks/:storyId', requireAuth, (req, res, next) => {
    try {
      const storyId = Number.parseInt(req.params.storyId, 10);
      const result = Number.isInteger(storyId)
        ? db
            .prepare('DELETE FROM bookmarks WHERE user_id = ? AND story_id = ?')
            .run(req.user.id, storyId)
        : { changes: 0 };

      if (result.changes === 0) {
        throw new AppError(404, 'Bookmark not found');
      }

      return res.json({ message: 'Bookmark removed' });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/reading-history', requireAuth, (req, res) => {
    const history = db
      .prepare(
        `SELECT rh.story_id, rh.chapter_id, rh.updated_at,
                s.title AS story_title, s.slug AS story_slug, s.cover_url,
                c.chapter_number, c.title AS chapter_title
         FROM reading_history rh
         JOIN stories s ON s.id = rh.story_id
         JOIN chapters c ON c.id = rh.chapter_id
         WHERE rh.user_id = ?
         ORDER BY rh.updated_at DESC`
      )
      .all(req.user.id);

    res.json({ data: history });
  });

  router.put('/reading-history', requireAuth, (req, res, next) => {
    try {
      const storyId = Number.parseInt(req.body.story_id, 10);
      const chapterId = Number.parseInt(req.body.chapter_id, 10);

      if (!Number.isInteger(storyId) || !Number.isInteger(chapterId)) {
        throw new AppError(400, 'Valid story_id and chapter_id are required');
      }

      const chapter = db
        .prepare('SELECT id, story_id FROM chapters WHERE id = ? AND story_id = ?')
        .get(chapterId, storyId);

      if (!chapter) {
        throw new AppError(404, 'Chapter not found for this story');
      }

      db.prepare(
        `INSERT INTO reading_history (user_id, story_id, chapter_id, updated_at)
         VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(user_id, story_id)
         DO UPDATE SET chapter_id = excluded.chapter_id, updated_at = datetime('now')`
      ).run(req.user.id, storyId, chapterId);

      return res.json({ message: 'Reading history updated' });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
