const mongoose = require('mongoose');
const { port } = require('./src/config/env');
const connectDB = require('./src/config/db');
const app = require('./src/app');

(async () => {
  await connectDB();
  const server = app.listen(port, () => console.log(`API running on http://localhost:${port}/api/v1`));

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  ['SIGINT', 'SIGTERM'].forEach((s) => process.on(s, () => shutdown(s)));
  process.on('unhandledRejection', (err) => { console.error('Unhandled rejection:', err); shutdown('unhandledRejection'); });
})().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
