const quiet = process.env.NODE_ENV === 'test' || process.env.VITEST;
export const log = {
  info: (...a: unknown[]) => !quiet && console.log(new Date().toISOString(), '[info]', ...a),
  warn: (...a: unknown[]) => !quiet && console.warn(new Date().toISOString(), '[warn]', ...a),
  error: (...a: unknown[]) => console.error(new Date().toISOString(), '[error]', ...a),
};
