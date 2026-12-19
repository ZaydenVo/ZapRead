import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createDatabase, resolveClientConfig } from '../src/db/database.js';
import { initializeSchema } from '../src/db/schema.js';
import { seedDatabase } from '../src/db/seed.js';
import { createApp } from '../src/app.js';

async function setupTestContext() {
  const db = await createDatabase(':memory:');
  await seedDatabase(db);
  const app = createApp(db);
  return { db, app };
}

test('Seeded data and public story/chapter reading APIs work without login', async () => {
  const { db, app } = await setupTestContext();

  try {
    await seedDatabase(db);
    const storyCountResult = await db.execute('SELECT COUNT(*) AS count FROM stories');
    assert.equal(storyCountResult.rows[0].count, 3);

    const listRes = await request(app).get('/api/stories');
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.length, 3);
    assert.equal(listRes.body.pagination.total, 3);

    const searchRes = await request(app).get('/api/stories').query({ search: 'Phương Đông' });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.data.length, 1);
    assert.equal(searchRes.body.data[0].title, 'Hành Trình Về Phương Đông');

    const genreRes = await request(app).get('/api/stories').query({ genre: 'Ngôn Tình' });
    assert.equal(genreRes.status, 200);
    assert.equal(genreRes.body.data.length, 1);
    assert.equal(genreRes.body.data[0].status, 'completed');

    const statusRes = await request(app).get('/api/stories').query({ status: 'ongoing' });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.length, 2);

    const detailRes = await request(app).get('/api/stories/hanh-trinh-ve-phuong-dong');
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.story.chapters.length, 4);
    assert.equal(detailRes.body.story.chapters[0].content, undefined);

    const initialViews = detailRes.body.story.views;

    const ch1Res = await request(app).get('/api/stories/hanh-trinh-ve-phuong-dong/chapters/1');
    assert.equal(ch1Res.status, 200);
    assert.equal(ch1Res.body.chapter.chapter_number, 1);
    assert.ok(ch1Res.body.chapter.content.length > 200);
    assert.equal(ch1Res.body.prevChapter, null);
    assert.equal(ch1Res.body.nextChapter.chapter_number, 2);

    const ch2Res = await request(app).get('/api/stories/hanh-trinh-ve-phuong-dong/chapters/2');
    assert.equal(ch2Res.status, 200);
    assert.equal(ch2Res.body.prevChapter.chapter_number, 1);
    assert.equal(ch2Res.body.nextChapter.chapter_number, 3);

    const chByIdRes = await request(app).get(`/api/chapters/${ch2Res.body.chapter.id}`);
    assert.equal(chByIdRes.status, 200);
    assert.equal(chByIdRes.body.chapter.id, ch2Res.body.chapter.id);

    const afterDetailRes = await request(app).get('/api/stories/hanh-trinh-ve-phuong-dong');
    assert.equal(afterDetailRes.body.story.views, initialViews + 3);
  } finally {
    db.close();
  }
});

test('Authentication endpoints register, login, and verify current user', async () => {
  const { db, app } = await setupTestContext();

  try {
    const registerRes = await request(app).post('/api/auth/register').send({
      username: 'reader1',
      email: 'reader1@example.com',
      password: 'password123',
      role: 'admin'
    });

    assert.equal(registerRes.status, 201);
    assert.ok(registerRes.body.token);
    assert.equal(registerRes.body.user.role, 'user');
    assert.equal(registerRes.body.user.password_hash, undefined);

    const storedUserResult = await db.execute({
      sql: 'SELECT password_hash FROM users WHERE username = ?',
      args: ['reader1']
    });
    assert.notEqual(storedUserResult.rows[0].password_hash, 'password123');

    const duplicateRes = await request(app).post('/api/auth/register').send({
      username: 'reader1',
      email: 'other@example.com',
      password: 'password123'
    });
    assert.equal(duplicateRes.status, 409);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'reader1@example.com',
      password: 'password123'
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.body.token);
    assert.equal(loginRes.body.user.username, 'reader1');

    const badLoginRes = await request(app).post('/api/auth/login').send({
      email: 'reader1@example.com',
      password: 'wrongpassword'
    });
    assert.equal(badLoginRes.status, 401);

    const unauthMeRes = await request(app).get('/api/auth/me');
    assert.equal(unauthMeRes.status, 401);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.email, 'reader1@example.com');
    assert.equal(meRes.body.user.role, 'user');

    const adminLoginRes = await request(app).post('/api/auth/login').send({
      identifier: 'admin',
      password: 'admin123'
    });
    assert.equal(adminLoginRes.status, 200);
    assert.equal(adminLoginRes.body.user.role, 'admin');
  } finally {
    db.close();
  }
});

test('Role-based authorization blocks non-admins and allows admin CRUD on stories and chapters', async () => {
  const { db, app } = await setupTestContext();

  try {
    const userRes = await request(app).post('/api/auth/register').send({
      username: 'normaluser',
      email: 'user@example.com',
      password: 'password123'
    });
    const userToken = userRes.body.token;

    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@zapread.local',
      password: 'admin123'
    });
    const adminToken = adminRes.body.token;

    const unauthCreate = await request(app).post('/api/stories').send({
      title: 'Unauthorized Story',
      author: 'Nobody'
    });
    assert.equal(unauthCreate.status, 401);

    const userCreate = await request(app)
      .post('/api/stories')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'User Story',
        author: 'Normal User'
      });
    assert.equal(userCreate.status, 403);

    const userUpdateStory = await request(app)
      .put('/api/stories/1')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Hacked' });
    assert.equal(userUpdateStory.status, 403);

    const userDeleteStory = await request(app)
      .delete('/api/stories/1')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(userDeleteStory.status, 403);

    const userAddChapter = await request(app)
      .post('/api/stories/1/chapters')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ chapter_number: 99, title: 'Hack', content: 'Blocked' });
    assert.equal(userAddChapter.status, 403);

    const userUpdateChapter = await request(app)
      .put('/api/chapters/1')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Hack' });
    assert.equal(userUpdateChapter.status, 403);

    const userDeleteChapter = await request(app)
      .delete('/api/chapters/1')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(userDeleteChapter.status, 403);

    const adminCreateStory = await request(app)
      .post('/api/stories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Đảo Kho Báu Huyền Bí',
        author: 'Hải Đăng',
        genre: 'Phiêu Lưu',
        status: 'ongoing',
        description: 'Cuộc phiêu lưu trên biển lớn.'
      });
    assert.equal(adminCreateStory.status, 201);
    const createdStory = adminCreateStory.body.story;
    assert.equal(createdStory.slug, 'dao-kho-bau-huyen-bi');

    const adminUpdateStory = await request(app)
      .put(`/api/stories/${createdStory.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'completed' });
    assert.equal(adminUpdateStory.status, 200);
    assert.equal(adminUpdateStory.body.story.status, 'completed');

    const adminCreateChapter = await request(app)
      .post(`/api/stories/${createdStory.id}/chapters`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        chapter_number: 1,
        title: 'Ra Khơi',
        content: 'Con tàu nhổ neo lúc bình minh.'
      });
    assert.equal(adminCreateChapter.status, 201);
    const createdChapter = adminCreateChapter.body.chapter;

    const adminUpdateChapter = await request(app)
      .put(`/api/chapters/${createdChapter.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Ra Khơi Lúc Bình Minh',
        content: 'Con tàu gỗ nhổ neo tiến ra đại dương.'
      });
    assert.equal(adminUpdateChapter.status, 200);
    assert.equal(adminUpdateChapter.body.chapter.title, 'Ra Khơi Lúc Bình Minh');

    const adminDeleteChapter = await request(app)
      .delete(`/api/chapters/${createdChapter.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminDeleteChapter.status, 200);

    const adminDeleteStory = await request(app)
      .delete(`/api/stories/${createdStory.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminDeleteStory.status, 200);

    const deletedStoryRes = await request(app).get(`/api/stories/${createdStory.id}`);
    assert.equal(deletedStoryRes.status, 404);
  } finally {
    db.close();
  }
});

test('Authenticated user bookmarks and reading history work properly', async () => {
  const { db, app } = await setupTestContext();

  try {
    const userRes = await request(app).post('/api/auth/register').send({
      username: 'booklover',
      email: 'lover@example.com',
      password: 'password123'
    });
    const token = userRes.body.token;

    const addBookmarkRes = await request(app)
      .post('/api/bookmarks/1')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(addBookmarkRes.status, 201);

    const listBookmarksRes = await request(app)
      .get('/api/bookmarks')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(listBookmarksRes.status, 200);
    assert.equal(listBookmarksRes.body.data.length, 1);

    const readChapterRes = await request(app)
      .get('/api/stories/1/chapters/2')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(readChapterRes.status, 200);

    const historyRes = await request(app)
      .get('/api/reading-history')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.body.data.length, 1);
    assert.equal(historyRes.body.data[0].chapter_number, 2);

    const deleteBookmarkRes = await request(app)
      .delete('/api/bookmarks/1')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(deleteBookmarkRes.status, 200);
  } finally {
    db.close();
  }
});

test('Database config uses Turso when configured and falls back to local file:${DB_PATH}', () => {
  const tursoConfig = resolveClientConfig(undefined, {
    tursoDatabaseUrl: 'libsql://example.turso.io',
    tursoAuthToken: 'secret-token',
    dbPath: 'D:\\MyProjects\\ZapRead\\backend\\data\\zapread.db'
  });
  assert.deepEqual(tursoConfig, {
    url: 'libsql://example.turso.io',
    authToken: 'secret-token'
  });

  const localConfig = resolveClientConfig(undefined, {
    tursoDatabaseUrl: '',
    tursoAuthToken: '',
    dbPath: 'D:\\MyProjects\\ZapRead\\backend\\data\\zapread.db'
  });
  assert.deepEqual(localConfig, {
    url: 'file:D:\\MyProjects\\ZapRead\\backend\\data\\zapread.db'
  });
});

test('Constraint errors return expected 409 and 400 status codes with @libsql/client', async () => {
  const { db, app } = await setupTestContext();

  try {
    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@zapread.local',
      password: 'admin123'
    });
    const adminToken = adminRes.body.token;

    const duplicateChapterRes = await request(app)
      .post('/api/stories/1/chapters')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        chapter_number: 1,
        title: 'Duplicate Chapter',
        content: 'Should trigger unique constraint'
      });
    assert.equal(duplicateChapterRes.status, 409);

    const duplicateSlugRes = await request(app)
      .post('/api/stories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Another Title',
        author: 'Author',
        slug: 'hanh-trinh-ve-phuong-dong'
      });
    assert.equal(duplicateSlugRes.status, 409);
  } finally {
    db.close();
  }
});

test('Safe migration adds missing cover_url column without losing existing stories', async () => {
  const { createClient } = await import('@libsql/client');
  const db = createClient({ url: ':memory:' });

  try {
    await db.executeMultiple(`
      CREATE TABLE stories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        author TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'ongoing' CHECK (status IN ('ongoing', 'completed', 'hiatus')),
        genre TEXT NOT NULL DEFAULT '',
        views INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO stories (title, slug, author, genre)
      VALUES ('Legacy Story', 'legacy-story', 'Old Author', 'Fantasy');
    `);

    await initializeSchema(db);
    await initializeSchema(db);

    const tableInfo = await db.execute('PRAGMA table_info(stories)');
    assert.ok(tableInfo.rows.some((row) => row.name === 'cover_url'));

    const rowsResult = await db.execute('SELECT * FROM stories WHERE slug = ?', ['legacy-story']);
    assert.equal(rowsResult.rows.length, 1);
    assert.equal(rowsResult.rows[0].title, 'Legacy Story');
    assert.equal(rowsResult.rows[0].cover_url, null);
  } finally {
    db.close();
  }
});

test('Story APIs accept, persist, clear, and return cover_url via POST, PUT, PATCH, and GET', async () => {
  const { db, app } = await setupTestContext();

  try {
    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@zapread.local',
      password: 'admin123'
    });
    const adminToken = adminRes.body.token;

    const createWithCover = await request(app)
      .post('/api/stories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Truyện Có Bìa',
        author: 'Tác Giả A',
        cover_url: '  https://cdn.example.com/cover-a.jpg  '
      });
    assert.equal(createWithCover.status, 201);
    assert.equal(createWithCover.body.story.cover_url, 'https://cdn.example.com/cover-a.jpg');

    const storyId = createWithCover.body.story.id;
    const storySlug = createWithCover.body.story.slug;

    const createEmptyCover = await request(app)
      .post('/api/stories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Truyện Không Bìa',
        author: 'Tác Giả B',
        cover_url: '   '
      });
    assert.equal(createEmptyCover.status, 201);
    assert.equal(createEmptyCover.body.story.cover_url, null);

    const patchPreserve = await request(app)
      .patch(`/api/stories/${storyId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ genre: 'Kỳ Ảo' });
    assert.equal(patchPreserve.status, 200);
    assert.equal(patchPreserve.body.story.cover_url, 'https://cdn.example.com/cover-a.jpg');

    const patchUpdate = await request(app)
      .patch(`/api/stories/${storyId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ cover_url: 'https://cdn.example.com/cover-b.jpg' });
    assert.equal(patchUpdate.status, 200);
    assert.equal(patchUpdate.body.story.cover_url, 'https://cdn.example.com/cover-b.jpg');

    const listRes = await request(app).get('/api/stories');
    assert.equal(listRes.status, 200);
    const listed = listRes.body.data.find((s) => s.id === storyId);
    assert.equal(listed.cover_url, 'https://cdn.example.com/cover-b.jpg');

    const detailRes = await request(app).get(`/api/stories/${storySlug}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.story.cover_url, 'https://cdn.example.com/cover-b.jpg');

    const putNull = await request(app)
      .put(`/api/stories/${storyId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ cover_url: null });
    assert.equal(putNull.status, 200);
    assert.equal(putNull.body.story.cover_url, null);

    const chapterCreate = await request(app)
      .post(`/api/stories/${storyId}/chapters`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ chapter_number: 1, title: 'Mở Đầu', content: 'Nội dung chương 1.' });
    assert.equal(chapterCreate.status, 201);

    const chapterRes = await request(app).get(`/api/stories/${storySlug}/chapters/1`);
    assert.equal(chapterRes.status, 200);
    assert.equal(chapterRes.body.story.cover_url, null);

    const invalidCover = await request(app)
      .patch(`/api/stories/${storyId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ cover_url: 12345 });
    assert.equal(invalidCover.status, 400);
  } finally {
    db.close();
  }
});

test('Multi-genre normalization and case-insensitive filtering work on POST, PUT, PATCH, and GET', async () => {
  const { db, app } = await setupTestContext();

  try {
    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@zapread.local',
      password: 'admin123'
    });
    const adminToken = adminRes.body.token;

    const createdRes = await request(app)
      .post('/api/stories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Truyện Đa Thể Loại',
        author: 'Tác Giả C',
        genre: '  Huyền Huyễn , Tiên Hiệp, , huyền huyễn , Đam Mỹ,  '
      });
    assert.equal(createdRes.status, 201);
    assert.equal(createdRes.body.story.genre, 'Huyền Huyễn, Tiên Hiệp, Đam Mỹ');

    const storyId = createdRes.body.story.id;

    const filterUpperRes = await request(app)
      .get('/api/stories')
      .query({ genre: 'TIÊN HIỆP' });
    assert.equal(filterUpperRes.status, 200);
    assert.ok(filterUpperRes.body.data.some((s) => s.id === storyId));
    assert.ok(filterUpperRes.body.data.some((s) => s.slug === 'hanh-trinh-ve-phuong-dong'));
    assert.equal(filterUpperRes.body.pagination.total, 2);

    const filterUnicodeRes = await request(app)
      .get('/api/stories')
      .query({ genre: 'đam mỹ' });
    assert.equal(filterUnicodeRes.status, 200);
    assert.equal(filterUnicodeRes.body.data.length, 1);
    assert.equal(filterUnicodeRes.body.data[0].id, storyId);

    const partialRes = await request(app)
      .get('/api/stories')
      .query({ genre: 'Huyền' });
    assert.equal(partialRes.status, 200);
    assert.equal(partialRes.body.data.length, 0);

    const pagedRes = await request(app)
      .get('/api/stories')
      .query({ genre: 'tiên hiệp', page: 2, limit: 1 });
    assert.equal(pagedRes.status, 200);
    assert.equal(pagedRes.body.data.length, 1);
    assert.equal(pagedRes.body.pagination.total, 2);
    assert.equal(pagedRes.body.pagination.totalPages, 2);

    const putRes = await request(app)
      .put(`/api/stories/${storyId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ genre: ' Sci-Fi, , Fantasy , sci-fi ' });
    assert.equal(putRes.status, 200);
    assert.equal(putRes.body.story.genre, 'Sci-Fi, Fantasy');

    const legacyUpdateRes = await request(app)
      .put(`/api/stories/${storyId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ genre: null });
    assert.equal(legacyUpdateRes.status, 200);
    assert.equal(legacyUpdateRes.body.story.genre, '');
  } finally {
    db.close();
  }
});
