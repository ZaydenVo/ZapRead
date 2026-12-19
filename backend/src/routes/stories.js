import { Router } from 'express';
import { authenticate, optionalAuthenticate, requireAdmin } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { slugify } from '../utils/slugify.js';
import { normalizeGenre, parseGenres } from '../utils/genre.js';

const VALID_STATUSES = new Set(['ongoing', 'completed', 'hiatus']);

function normalizeCoverUrl(value) {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new AppError(400, 'cover_url must be a string or null');
  }
  const trimmed = value.trim();
  return trimmed || null;
}

export async function findStoryByIdentifier(db, idOrSlug) {
  if (/^\d+$/.test(String(idOrSlug))) {
    const result = await db.execute({
      sql: 'SELECT * FROM stories WHERE id = ?',
      args: [Number(idOrSlug)]
    });
    return result.rows[0] || null;
  }
  const result = await db.execute({
    sql: 'SELECT * FROM stories WHERE slug = ?',
    args: [String(idOrSlug)]
  });
  return result.rows[0] || null;
}

async function generateUniqueSlug(db, baseTitle, excludeStoryId = null) {
  const baseSlug = slugify(baseTitle) || 'story';
  let candidate = baseSlug;
  let suffix = 1;

  while (true) {
    const existingResult = excludeStoryId
      ? await db.execute({
          sql: 'SELECT id FROM stories WHERE slug = ? AND id != ?',
          args: [candidate, excludeStoryId]
        })
      : await db.execute({
          sql: 'SELECT id FROM stories WHERE slug = ?',
          args: [candidate]
        });

    if (existingResult.rows.length === 0) {
      return candidate;
    }
    suffix += 1;
    candidate = `${baseSlug}-${suffix}`;
  }
}

export async function getChapterNavigation(db, storyId, chapterNumber) {
  const [prevResult, nextResult] = await Promise.all([
    db.execute({
      sql: `SELECT id, chapter_number, title
            FROM chapters
            WHERE story_id = ? AND chapter_number < ?
            ORDER BY chapter_number DESC
            LIMIT 1`,
      args: [storyId, chapterNumber]
    }),
    db.execute({
      sql: `SELECT id, chapter_number, title
            FROM chapters
            WHERE story_id = ? AND chapter_number > ?
            ORDER BY chapter_number ASC
            LIMIT 1`,
      args: [storyId, chapterNumber]
    })
  ]);

  return {
    prevChapter: prevResult.rows[0] || null,
    nextChapter: nextResult.rows[0] || null
  };
}

export async function recordChapterRead(db, user, storyId, chapterId) {
  await db.execute({
    sql: 'UPDATE stories SET views = views + 1 WHERE id = ?',
    args: [storyId]
  });

  if (user) {
    await db.execute({
      sql: `INSERT INTO reading_history (user_id, story_id, chapter_id, updated_at)
            VALUES (?, ?, ?, datetime('now'))
            ON CONFLICT(user_id, story_id)
            DO UPDATE SET chapter_id = excluded.chapter_id, updated_at = datetime('now')`,
      args: [user.id, storyId, chapterId]
    });
  }
}

export function createStoriesRouter(db) {
  const router = Router();
  const requireAuth = authenticate(db);
  const optionalAuth = optionalAuthenticate(db);

  router.get('/', async (req, res, next) => {
    try {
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
      if (status) {
        conditions.push('s.status = ?');
        params.push(status);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      if (genre) {
        const targetGenre = genre.toLowerCase();
        const storiesResult = await db.execute({
          sql: `SELECT s.*, COUNT(c.id) AS chapter_count
                FROM stories s
                LEFT JOIN chapters c ON c.story_id = s.id
                ${whereClause}
                GROUP BY s.id
                ORDER BY s.updated_at DESC, s.id DESC`,
          args: params
        });

        const matchedStories = storiesResult.rows.filter((story) =>
          parseGenres(story.genre).some((item) => item.toLowerCase() === targetGenre)
        );
        const total = matchedStories.length;

        return res.json({
          data: matchedStories.slice(offset, offset + limit),
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit) || 1
          }
        });
      }

      const [totalResult, storiesResult] = await Promise.all([
        db.execute({
          sql: `SELECT COUNT(*) AS total FROM stories s ${whereClause}`,
          args: params
        }),
        db.execute({
          sql: `SELECT s.*, COUNT(c.id) AS chapter_count
                FROM stories s
                LEFT JOIN chapters c ON c.story_id = s.id
                ${whereClause}
                GROUP BY s.id
                ORDER BY s.updated_at DESC, s.id DESC
                LIMIT ? OFFSET ?`,
          args: [...params, limit, offset]
        })
      ]);

      const total = Number(totalResult.rows[0].total);

      return res.json({
        data: storiesResult.rows,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1
        }
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/:idOrSlug', async (req, res, next) => {
    try {
      const story = await findStoryByIdentifier(db, req.params.idOrSlug);
      if (!story) {
        throw new AppError(404, 'Story not found');
      }

      const chaptersResult = await db.execute({
        sql: `SELECT id, story_id, chapter_number, title, created_at
              FROM chapters
              WHERE story_id = ?
              ORDER BY chapter_number ASC`,
        args: [story.id]
      });

      return res.json({
        story: {
          ...story,
          chapters: chaptersResult.rows
        }
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/:idOrSlug/chapters/:chapterNumber', optionalAuth, async (req, res, next) => {
    try {
      const story = await findStoryByIdentifier(db, req.params.idOrSlug);
      if (!story) {
        throw new AppError(404, 'Story not found');
      }

      const chapterNumber = Number.parseInt(req.params.chapterNumber, 10);
      if (!Number.isInteger(chapterNumber) || chapterNumber < 1) {
        throw new AppError(400, 'Invalid chapter number');
      }

      const chapterResult = await db.execute({
        sql: 'SELECT * FROM chapters WHERE story_id = ? AND chapter_number = ?',
        args: [story.id, chapterNumber]
      });
      const chapter = chapterResult.rows[0];
      if (!chapter) {
        throw new AppError(404, 'Chapter not found');
      }

      await recordChapterRead(db, req.user, story.id, chapter.id);
      const { prevChapter, nextChapter } = await getChapterNavigation(
        db,
        story.id,
        chapter.chapter_number
      );

      return res.json({
        story: {
          id: story.id,
          title: story.title,
          slug: story.slug,
          author: story.author,
          cover_url: story.cover_url ?? null
        },
        chapter,
        prevChapter,
        nextChapter
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
      const author = typeof req.body.author === 'string' ? req.body.author.trim() : '';
      const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
      const coverUrl = normalizeCoverUrl(req.body.cover_url);
      const genre = normalizeGenre(req.body.genre);
      const status = typeof req.body.status === 'string' ? req.body.status.trim() : 'ongoing';
      const customSlug = typeof req.body.slug === 'string' ? req.body.slug.trim() : '';

      if (!title || !author) {
        throw new AppError(400, 'Title and author are required');
      }
      if (!VALID_STATUSES.has(status)) {
        throw new AppError(400, 'Status must be ongoing, completed, or hiatus');
      }

      const slug = customSlug ? slugify(customSlug) : await generateUniqueSlug(db, title);
      if (!slug) {
        throw new AppError(400, 'Valid slug could not be generated');
      }

      const result = await db.execute({
        sql: `INSERT INTO stories (title, slug, author, description, cover_url, status, genre)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [title, slug, author, description, coverUrl, status, genre]
      });

      const storyResult = await db.execute({
        sql: 'SELECT * FROM stories WHERE id = ?',
        args: [Number(result.lastInsertRowid)]
      });
      return res.status(201).json({ story: storyResult.rows[0] });
    } catch (error) {
      return next(error);
    }
  });

  const updateStoryHandler = async (req, res, next) => {
    try {
      const storyId = Number.parseInt(req.params.id, 10);
      const existingResult = Number.isInteger(storyId)
        ? await db.execute({ sql: 'SELECT * FROM stories WHERE id = ?', args: [storyId] })
        : null;
      const existing = existingResult?.rows[0] || null;

      if (!existing) {
        throw new AppError(404, 'Story not found');
      }

      const title = req.body.title !== undefined ? String(req.body.title).trim() : existing.title;
      const author = req.body.author !== undefined ? String(req.body.author).trim() : existing.author;
      const description = req.body.description !== undefined
        ? String(req.body.description).trim()
        : existing.description;
      const coverUrl = req.body.cover_url !== undefined
        ? normalizeCoverUrl(req.body.cover_url)
        : existing.cover_url;
      const genre = req.body.genre !== undefined ? normalizeGenre(req.body.genre) : existing.genre;
      const status = req.body.status !== undefined ? String(req.body.status).trim() : existing.status;

      let slug = existing.slug;
      if (req.body.slug !== undefined) {
        slug = slugify(req.body.slug);
      } else if (req.body.title !== undefined && title !== existing.title) {
        slug = await generateUniqueSlug(db, title, existing.id);
      }

      if (!title || !author || !slug) {
        throw new AppError(400, 'Title, author, and slug are required');
      }
      if (!VALID_STATUSES.has(status)) {
        throw new AppError(400, 'Status must be ongoing, completed, or hiatus');
      }

      await db.execute({
        sql: `UPDATE stories
              SET title = ?, slug = ?, author = ?, description = ?, cover_url = ?,
                  status = ?, genre = ?, updated_at = datetime('now')
              WHERE id = ?`,
        args: [title, slug, author, description, coverUrl, status, genre, existing.id]
      });

      const updatedResult = await db.execute({
        sql: 'SELECT * FROM stories WHERE id = ?',
        args: [existing.id]
      });
      return res.json({ story: updatedResult.rows[0] });
    } catch (error) {
      return next(error);
    }
  };

  router.put('/:id', requireAuth, requireAdmin, updateStoryHandler);
  router.patch('/:id', requireAuth, requireAdmin, updateStoryHandler);

  router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const storyId = Number.parseInt(req.params.id, 10);
      const result = Number.isInteger(storyId)
        ? await db.execute({ sql: 'DELETE FROM stories WHERE id = ?', args: [storyId] })
        : { rowsAffected: 0 };

      if (result.rowsAffected === 0) {
        throw new AppError(404, 'Story not found');
      }

      return res.json({ message: 'Story deleted successfully' });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/:storyId/chapters', requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const story = await findStoryByIdentifier(db, req.params.storyId);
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

      const tx = await db.transaction('write');
      let chapter;
      try {
        const result = await tx.execute({
          sql: `INSERT INTO chapters (story_id, chapter_number, title, content)
                VALUES (?, ?, ?, ?)`,
          args: [story.id, chapterNumber, title, content]
        });

        await tx.execute({
          sql: "UPDATE stories SET updated_at = datetime('now') WHERE id = ?",
          args: [story.id]
        });

        const chapterResult = await tx.execute({
          sql: 'SELECT * FROM chapters WHERE id = ?',
          args: [Number(result.lastInsertRowid)]
        });
        chapter = chapterResult.rows[0];
        await tx.commit();
      } finally {
        tx.close();
      }

      return res.status(201).json({ chapter });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
