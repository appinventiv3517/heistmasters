import { createGameServer } from './app';
import { config } from './config';
import { log } from './utils/logger';

const { server, io } = createGameServer();

server.listen(config.port, config.host, () => {
  log.info(`Heist Masters server listening on http://${config.host}:${config.port}`);
});

const shutdown = () => {
  log.info('Shutting down…');
  io.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
