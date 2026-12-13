// Lets `node --test` run the app's TypeScript sources directly.
// Node strips TS types natively, but its ESM resolver needs file extensions,
// while app code (bundled by Metro) imports '../types/deals' without one.
// This hook retries such relative imports with .ts / .tsx / index.ts.
// No dependencies, nothing to compile.
import { registerHooks } from 'node:module';

const HAS_EXTENSION = /\.[cm]?[jt]sx?$/;
const CANDIDATES = ['.ts', '.tsx', '/index.ts'];

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      const [path, query = ''] = specifier.split('?');
      if (!path.startsWith('.') || HAS_EXTENSION.test(path)) throw error;
      for (const suffix of CANDIDATES) {
        try {
          return nextResolve(`${path}${suffix}${query ? `?${query}` : ''}`, context);
        } catch {
          // Try the next candidate.
        }
      }
      throw error;
    }
  },
});
