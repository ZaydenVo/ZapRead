import { config } from './config/env.js';
import { createDatabase } from './db/database.js';
import { createApp } from './app.js';

const db = await createDatabase();
const app = createApp(db);

if (!process.env.VERCEL) {
  app.listen(config.port, () => {
    console.log(`ZapRead API listening on port ${config.port}`);
  });
}

export default app;