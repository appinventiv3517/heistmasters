import 'dotenv/config';
import path from 'node:path';

export const config = {
  port: Number(process.env.PORT ?? 3001),
  host: process.env.HOST ?? '0.0.0.0',
  /** Comma separated list of allowed browser origins, or * */
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  dataDir: process.env.DATA_DIR ?? path.resolve(process.cwd(), 'data'),
  clientDist: process.env.CLIENT_DIST ?? path.resolve(process.cwd(), '../client/dist'),
  prepSeconds: process.env.PREP_SECONDS ? Number(process.env.PREP_SECONDS) : undefined,
  persistStats: process.env.PERSIST_STATS !== 'false',
};
