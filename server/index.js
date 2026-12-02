import { createApp } from './app.js';

const port = Number(process.env.PORT || 8080);
const server = createApp().listen(port, '0.0.0.0', () => {
  console.log(`Portfolio available at http://localhost:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 30_000).unref();
  });
}
