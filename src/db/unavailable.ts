/** Web has no database (see client.web.ts). Its twins of the queries throw this instead of writing. */
export function unavailable(): never {
  throw new Error('The database is unavailable on web. Run on iOS or Android.');
}
