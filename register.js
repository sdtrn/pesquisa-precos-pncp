import { register } from "node:module";
import { pathToFileURL } from "node:url";

// Custom loader to resolve "@/..." to "./src/..." and mock external export libs
// Also resolves external packages from %LOCALAPPDATA%/PesquisaPrecosPNCP_Vercel_deps when running on Google Drive
register(
  `data:text/javascript,
  import fs from 'node:fs';
  import { pathToFileURL } from 'node:url';
  import path, { resolve as pathResolve } from 'node:path';

  const localAppDataDeps = process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'PesquisaPrecosPNCP_Vercel_deps', 'node_modules')
    : null;
  const hasLocalAppDataDeps = Boolean(localAppDataDeps && fs.existsSync(localAppDataDeps));

  export async function resolve(specifier, context, nextResolve) {
    if (specifier === 'exceljs') {
      const mock = pathResolve(process.cwd(), 'tests', 'mocks', 'mock-exceljs.ts');
      return nextResolve(pathToFileURL(mock).href, context);
    }
    if (specifier === 'jspdf') {
      const mock = pathResolve(process.cwd(), 'tests', 'mocks', 'mock-jspdf.ts');
      return nextResolve(pathToFileURL(mock).href, context);
    }
    if (specifier === 'jspdf-autotable') {
      const mock = pathResolve(process.cwd(), 'tests', 'mocks', 'mock-jspdf-autotable.ts');
      return nextResolve(pathToFileURL(mock).href, context);
    }
    if (specifier === 'vitest') {
      const mock = pathResolve(process.cwd(), 'tests', 'mocks', 'mock-vitest.ts');
      return nextResolve(pathToFileURL(mock).href, context);
    }

    if (specifier.startsWith('@/')) {
      const rel = specifier.slice(2);
      let target = pathResolve(process.cwd(), 'src', rel);
      if (!target.endsWith('.ts') && !target.endsWith('.tsx') && !target.endsWith('.json') && !target.endsWith('.js')) {
        target += '.ts';
      }
      return nextResolve(pathToFileURL(target).href, context);
    }

    try {
      return await nextResolve(specifier, context);
    } catch (err) {
      if (
        hasLocalAppDataDeps &&
        !specifier.startsWith('.') &&
        !specifier.startsWith('/') &&
        !specifier.startsWith('node:') &&
        !specifier.startsWith('file:')
      ) {
        return nextResolve(specifier, {
          ...context,
          parentURL: pathToFileURL(path.join(localAppDataDeps, '_resolver.js')).href,
        });
      }
      throw err;
    }
  }

  export async function load(url, context, nextLoad) {
    if (url.endsWith('.json')) {
      return nextLoad(url, { ...context, importAttributes: { ...context.importAttributes, type: 'json' } });
    }
    return nextLoad(url, context);
  }
`,
  pathToFileURL("./")
);
