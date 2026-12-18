import { Router } from 'express';
import { authenticate, optionalAuthenticate, requireAdmin } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { slugify } from '../utils/slugify.js';

const VALID_STATUSES = new Set(['ongoing', 'completed', 'hiatus']);

export function findStoryByIdentifier(db, idOrSlug) {
  if (/^\d+$/.test(String(idOrSlug))) {
    return db.prepare('SELECT * FROM stories WHERE id = ?').get(Number(idOrSlug));
  }
  return db.prepare('SELECT * FROM stories WHERE slug = ?').get(String(idOrSlug));
}

function generateUniqueSlug(db, baseTitle, excludeStoryId = null) {
  const baseSlug = slugify(baseTitle) || 'story';
  let candidate = baseSlug;
  let suffix = 1;

  while (true) {
    const existing = excludeStoryId
      ? db.prepare('SELECT id FROM stories WHERE slug = ? AND id != ?').get(candidate, excludeStoryId)
      : db.prepare('SELECT id FROM stories WHERE slug = ?').get(candidate);

    if (!existing) {
      return candidate;
    }
    suffix += 1;
    candidate = `${baseSlug}-${suffix}`;
  }
}

export function getChapterNavigation(db, storyId, chapterNumber) {
  const prevChapter = db
    .prepare(
      `SELECT id, chapter_number, title
       FROM chapters
       WHERE story_id = ? AND chapter_number < ?
       ORDER BY chapter_number DESC
       LIMIT 1`
    )
    .get(storyId, chapterNumber);

  const nextChapter = db
    .prepare(
      `SELECT id, chapter_number, title
       FROM chapters
       WHERE story_id = ? AND chapter_number > ?
       ORDER BY chapter_number ASC
       LIMIT 1`
    )
    .get(storyId, chapterNumber);

  return {
    prevChapter: prevChapter || null,
    nextChapter: nextChapter || null
  };
}

export function recordChapterRead(db, user, storyId, chapterId) {
  db.prepare('UPDATE stories SET views = views + 1 WHERE id = ?').run(storyId);

  if (user) {
    db.prepare(
      `INSERT INTO reading_history (user_id, story_id, chapter_id, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(user_id, story_id)
       DO UPDATE SET chapter_id = excluded.chapter_id, updated_at = datetime('now')`
    ).run(user.id, storyId, chapterId);
  }
}

export function createStoriesRouter(db) {
  const router = Router();
  const requireAuth = authenticate(db);
  const optionalAuth = optionalAuthenticate(db);

  router.get('/', (req, res) => {
    const search = typeof req.query.search === 'string'
      ? req.query.search.trim()
      : typeof req.query.q === 'string'
        ? req.query.q.trim()
        : '';
    const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('LOWER(s.title) LIKE LOWER(?)');
      params.push(`%${search}%`);
    }
    if (genre) {
      conditions.push('LOWER(s.genre) = LOWER(?)');
      params.push(genre);
    }
    if (status) {
      conditions.push('s.status = ?');
      params.push(status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const totalRow = db
      .prepare(`SELECT COUNT(*) AS total FROM stories s ${whereClause}`)
      .get(...params);

    const stories = db
      .prepare(
        `SELECT s.*, COUNT(c.id) AS chapter_count
         FROM stories s
         LEFT JOIN chapters c ON c.story_id = s.id
         ${whereClause}
         GROUP BY s.id
         ORDER BY s.updated_at DESC, s.id DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);

    res.json({
      data: stories,
      pagination: {
        page,
        limit,
        total: totalRow.total,
        totalPages: Math.ceil(totalRow.total / limit) || 1
      }
    });
  });

  router.get('/:idOrSlug', (req, res, next) => {
    try {
      const story = findStoryByIdentifier(db, req.params.idOrSlug);
      if (!story) {
        throw new AppError(404, 'Story not found');
      }

      const chapters = db
        .prepare(
          `SELECT id, story_id, chapter_number, title, created_at
           FROM chapters
           WHERE story_id = ?
           ORDER BY chapter_number ASC`
        )
        .all(story.id);

      return res.json({
        story: {
          ...story,
          chapters
        }
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/:idOrSlug/chapters/:chapterNumber', optionalAuth, (req, res, next) => {
    try {
      const story = findStoryByIdentifier(db, req.params.idOrSlug);
      if (!story) {
        throw new AppError(404, 'Story not found');
      }

      const chapterNumber = Number.parseInt(req.params.chapterNumber, 10);
      if (!Number.isInteger(chapterNumber) || chapterNumber < 1) {
        throw new AppError(400, 'Invalid chapter number');
      }

      const chapter = db
        .prepare('SELECT * FROM chapters WHERE story_id = ? AND chapter_number = ?')
        .get(story.id, chapterNumber);
      if (!chapter) {
        throw new AppError(404, 'Chapter not found');
      }

      recordChapterRead(db, req.user, story.id, chapter.id);
      const { prevChapter, nextChapter } = getChapterNavigation(db, story.id, chapter.chapter_number);

      return res.json({
        story: {
          id: story.id,
          title: story.title,
          slug: story.slug,
          author: story.author
        },
        chapter,
        prevChapter,
        nextChapter
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/', requireAuth, requireAdmin, (req, res, next) => {
    try {
      const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
      const author = typeof req.body.author === 'string' ? req.body.author.trim() : '';
      const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
      const coverUrl = typeof req.body.cover_url === 'string' ? req.body.cover_url.trim() : '';
      const genre = typeof req.body.genre === 'string' ? req.body.genre.trim() : '';
      const status = typeof req.body.status === 'string' ? req.body.status.trim() : 'ongoing';
      const customSlug = typeof req.body.slug === 'string' ? req.body.slug.trim() : '';

      if (!title || !author) {
        throw new AppError(400, 'Title and author are required');
      }
      if (!VALID_STATUSES.has(status)) {
        throw new AppError(400, 'Status must be ongoing, completed, or hiatus');
      }

      const slug = customSlug ? slugify(customSlug) : generateUniqueSlug(db, title);
      if (!slug) {
        throw new AppError(400, 'Valid slug could not be generated');
      }

      const result = db
        .prepare(
          `INSERT INTO stories (title, slug, author, description, cover_url, status, genre)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(title, slug, author, description, coverUrl, status, genre);

      const story = db.prepare('SELECT * FROM stories WHERE id = ?').get(result.lastInsertRowid);
      return res.status(201).json({ story });
    } catch (error) {
      return next(error);
    }
  });

  router.put('/:id', requireAuth, requireAdmin, (req, res, next) => {
    try {
      const storyId = Number.parseInt(req.params.id, 10);
      const existing = Number.isInteger(storyId)
        ? db.prepare('SELECT * FROM stories WHERE id = ?').get(storyId)
        : null;

      if (!existing) {
        throw new AppError(404, 'Story not found');
      }

      const title = req.body.title !== undefined ? String(req.body.title).trim() : existing.title;
      const author = req.body.author !== undefined ? String(req.body.author).trim() : existing.author;
      const description = req.body.description !== undefined
        ? String(req.body.description).trim()
        : existing.description;
      const coverUrl = req.body.cover_url !== undefined
        ? String(req.body.cover_url).trim()
        : existing.cover_url;
      const genre = req.body.genre !== undefined ? String(req.body.genre).trim() : existing.genre;
      const status = req.body.status !== undefined ? String(req.body.status).trim() : existing.status;

      let slug = existing.slug;
      if (req.body.slug !== undefined) {
        slug = slugify(req.body.slug);
      } else if (req.body.title !== undefined && title !== existing.title) {
        slug = generateUniqueSlug(db, title, existing.id);
      }

      if (!title || !author || !slug) {
        throw new AppError(400, 'Title, author, and slug are required');
      }
      if (!VALID_STATUSES.has(status)) {
        throw new AppError(400, 'Status must be ongoing, completed, or hiatus');
      }

      db.prepare(
        `UPDATE stories
         SET title = ?, slug = ?, author = ?, description = ?, cover_url = ?,
             status = ?, genre = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(title, slug, author, description, coverUrl, status, genre, existing.id);

      const updated = db.prepare('SELECT * FROM stories WHERE id = ?').get(existing.id);
      return res.json({ story: updated });
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/:id', requireAuth, requireAdmin, (req, res, next) => {
    try {
      const storyId = Number.parseInt(req.params.id, 10);
      const result = Number.isInteger(storyId)
        ? db.prepare('DELETE FROM stories WHERE id = ?').run(storyId)
        : { changes: 0 };

      if (result.changes === 0) {
        throw new AppError(404, 'Story not found');
      }

      return res.json({ message: 'Story deleted successfully' });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/:storyId/chapters', requireAuth, requireAdmin, (req, res, next) => {
    try {
      const story = findStoryByIdentifier(db, req.params.storyId);
      if (!story) {
        throw new AppError(404, 'Story not found');
      }

      const chapterNumber = Number.parseInt(req.body.chapter_number, 10);
      const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
      const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';

      if (!Number.isInteger(chapterNumber) || chapterNumber < 1) {
        throw new AppError(400, 'Chapter number must be a positive integer');
      }
      if (!title || !content) {
        throw new AppError(400, 'Chapter title and content are required');
      }

      const insertChapter = db.transaction(() => {
        const result = db
          .prepare(
            `INSERT INTO chapters (story_id, chapter_number, title, content)
             VALUES (?, ?, ?, ?)`
          )
          .run(story.id, chapterNumber, title, content);

        db.prepare("UPDATE stories SET updated_at = datetime('now') WHERE id = ?").run(story.id);
        return db.prepare('SELECT * FROM chapters WHERE id = ?').get(result.lastInsertRowid);
      });

      const chapter = insertChapter();
      return res.status(201).json({ chapter });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
