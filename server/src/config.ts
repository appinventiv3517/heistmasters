import path from 'node:path';
import dotenv from 'dotenv';

// Load .env from the server folder first, then from the repository root (npm workspaces run us from server/).
dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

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
