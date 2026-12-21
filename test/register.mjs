// Loaded with `node --import`, see the "test" script in package.json.
import { register } from 'node:module';

register('./hooks.mjs', import.meta.url);
