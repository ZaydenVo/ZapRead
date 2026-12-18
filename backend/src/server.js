import { config } from './config/env.js';
import { createDatabase } from './db/database.js';
import { createApp } from './app.js';

const db = createDatabase(config.dbPath);
const app = createApp(db);

app.listen(config.port, () => {
  console.log(`ZapRead API listening on port ${config.port}`);
});
