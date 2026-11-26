import { config } from 'dotenv';
import path from 'node:path';
import express from 'express';

const envPath = path.basename(path.dirname(import.meta.dirname)) === 'dist'
  ? '../../../.env'
  : '../../.env';
config({ path: path.resolve(import.meta.dirname, envPath) });

const app = express();
const port = Number(process.env.PORT) || 3000;

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
