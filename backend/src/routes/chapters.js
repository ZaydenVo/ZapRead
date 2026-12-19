import { Router } from 'express';
import { authenticate, optionalAuthenticate, requireAdmin } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { getChapterNavigation, recordChapterRead } from './stories.js';

export function createChaptersRouter(db) {
  const router = Router();
  const requireAuth = authenticate(db);
  const optionalAuth = optionalAuthenticate(db);

  router.get('/:id', optionalAuth, async (req, res, next) => {
    try {
      const chapterId = Number.parseInt(req.params.id, 10);
      const chapterResult = Number.isInteger(chapterId)
        ? await db.execute({ sql: 'SELECT * FROM chapters WHERE id = ?', args: [chapterId] })
        : null;
      const chapter = chapterResult?.rows[0] || null;

      if (!chapter) {
        throw new AppError(404, 'Chapter not found');
      }

      const storyResult = await db.execute({
        sql: 'SELECT id, title, slug, author, cover_url FROM stories WHERE id = ?',
        args: [chapter.story_id]
      });
      const story = storyResult.rows[0];

      await recordChapterRead(db, req.user, story.id, chapter.id);
      const { prevChapter, nextChapter } = await getChapterNavigation(
        db,
        story.id,
        chapter.chapter_number
      );

      return res.json({
        story,
        chapter,
        prevChapter,
        nextChapter
      });
    } catch (error) {
      return next(error);
    }
  });

  router.put('/:id', requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const chapterId = Number.parseInt(req.params.id, 10);
      const existingResult = Number.isInteger(chapterId)
        ? await db.execute({ sql: 'SELECT * FROM chapters WHERE id = ?', args: [chapterId] })
        : null;
      const existing = existingResult?.rows[0] || null;

      if (!existing) {
        throw new AppError(404, 'Chapter not found');
      }

      const chapterNumber = req.body.chapter_number !== undefined
        ? Number.parseInt(req.body.chapter_number, 10)
        : existing.chapter_number;
      const title = req.body.title !== undefined ? String(req.body.title).trim() : existing.title;
      const content = req.body.content !== undefined ? String(req.body.content).trim() : existing.content;

      if (!Number.isInteger(chapterNumber) || chapterNumber < 1) {
        throw new AppError(400, 'Chapter number must be a positive integer');
      }
      if (!title || !content) {
        throw new AppError(400, 'Chapter title and content are required');
      }

      const tx = await db.transaction('write');
      let chapter;
      try {
        await tx.execute({
          sql: `UPDATE chapters
                SET chapter_number = ?, title = ?, content = ?
                WHERE id = ?`,
          args: [chapterNumber, title, content, existing.id]
        });

        await tx.execute({
          sql: "UPDATE stories SET updated_at = datetime('now') WHERE id = ?",
          args: [existing.story_id]
        });

        const chapterResult = await tx.execute({
          sql: 'SELECT * FROM chapters WHERE id = ?',
          args: [existing.id]
        });
        chapter = chapterResult.rows[0];
        await tx.commit();
      } finally {
        tx.close();
      }

      return res.json({ chapter });
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const chapterId = Number.parseInt(req.params.id, 10);
      const existingResult = Number.isInteger(chapterId)
        ? await db.execute({ sql: 'SELECT id, story_id FROM chapters WHERE id = ?', args: [chapterId] })
        : null;
      const existing = existingResult?.rows[0] || null;

      if (!existing) {
        throw new AppError(404, 'Chapter not found');
      }

      const tx = await db.transaction('write');
      try {
        await tx.execute({
          sql: 'DELETE FROM chapters WHERE id = ?',
          args: [existing.id]
        });
        await tx.execute({
          sql: "UPDATE stories SET updated_at = datetime('now') WHERE id = ?",
          args: [existing.story_id]
        });
        await tx.commit();
      } finally {
        tx.close();
      }

      return res.json({ message: 'Chapter deleted successfully' });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
