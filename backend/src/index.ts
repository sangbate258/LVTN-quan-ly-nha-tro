import { env } from './lib/env.js';
import { startScheduledJobs } from './lib/scheduler.js';
import { createApp } from './app.js';

const app = createApp();
startScheduledJobs();

app.listen(env.PORT, () => {
  console.log(`Server listening on port ${env.PORT}`);
});
