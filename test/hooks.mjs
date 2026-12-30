// Node module hooks so tests can load the app's own TypeScript files:
// '@/x' paths, imports without '.ts', .sql/.json files as text, and
// stand-ins for native Expo modules (test/shims).
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shims = {
  'expo-sqlite': 'test/shims/expo-sqlite.ts',
  'expo-crypto': 'test/shims/expo-crypto.ts',
  'expo-linking': 'test/shims/expo-linking.ts',
  'expo-constants': 'test/shims/expo-constants.ts',
  'expo-application': 'test/shims/expo-application.ts',
  'expo-image': 'test/shims/expo-image.ts',
  'expo-notifications': 'test/shims/expo-notifications.ts',
  'react-native': 'test/shims/react-native.ts',
  'react-native-url-polyfill/auto': 'test/shims/empty.ts',
  '@react-native-async-storage/async-storage': 'test/shims/async-storage.ts',
  'expo-secure-store': 'test/shims/expo-secure-store.ts',
};
const endings = ['', '.ts', '.js', '/index.ts'];

const isOurs = (file) => file.startsWith(root) && !file.includes(`${path.sep}node_modules${path.sep}`);
const isFile = (file) => existsSync(file) && statSync(file).isFile();

export async function resolve(specifier, context, next) {
  if (shims[specifier]) {
    return { url: pathToFileURL(path.join(root, shims[specifier])).href, shortCircuit: true };
  }

  let base;
  if (specifier.startsWith('@/')) base = path.join(root, 'src', specifier.slice(2));
  else if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
    const parent = fileURLToPath(context.parentURL);
    if (isOurs(parent)) base = path.resolve(path.dirname(parent), specifier);
  }

  if (base) {
    const file = endings.map((ending) => base + ending).find(isFile);
    if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
  }
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (!url.startsWith('file:')) return next(url, context);
  const file = fileURLToPath(url);
  if (!isOurs(file)) return next(url, context);

  const text = () => readFileSync(file, 'utf8');
  if (file.endsWith('.sql')) {
    return { format: 'module', source: `export default ${JSON.stringify(text())};`, shortCircuit: true };
  }
  if (file.endsWith('.json')) {
    return { format: 'module', source: `export default ${text()};`, shortCircuit: true };
  }
  if (file.endsWith('.ts')) return { format: 'module-typescript', source: text(), shortCircuit: true };
  // The palette is CommonJS, because Tailwind reads it too.
  if (file.endsWith('.js')) {
    const format = text().includes('module.exports') ? 'commonjs' : 'module';
    return { format, source: text(), shortCircuit: true };
  }
  return next(url, context);
}
