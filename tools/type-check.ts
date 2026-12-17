/**
 * Type-check a snippet of TypeScript as if it were a file inside a session folder,
 * and return the errors the compiler reports for that snippet.
 *
 * Lab tests use this to prove that wrong code is *rejected*: for example that a
 * missing `case` is a compile error, or that a readonly field can't be assigned.
 *
 *   const errors = typeErrors(import.meta.dirname, `
 *     import { openIncident } from './src/incidents.js';
 *     openIncident({ service: 'search-api' });
 *   `);
 *   expect(errors.map((e) => e.code)).toContain(2322);
 *
 * Settings come from the repo's tsconfig.json, so the snippet is checked exactly
 * like `npm run typecheck` would check a real file in that folder.
 */
import path from 'node:path';
import ts from 'typescript';

export interface TypeError {
  /** 1-based line number inside the snippet. */
  line: number;
  /** The TypeScript error number, for example 2322. */
  code: number;
  message: string;
}

const repoRoot = path.resolve(import.meta.dirname, '..');
let cachedOptions: ts.CompilerOptions | undefined;

function compilerOptions(): ts.CompilerOptions {
  if (cachedOptions === undefined) {
    const configPath = path.join(repoRoot, 'tsconfig.json');
    const { config } = ts.readConfigFile(configPath, ts.sys.readFile);
    cachedOptions = ts.parseJsonConfigFileContent(
      config,
      ts.sys,
      repoRoot,
    ).options;
  }
  return cachedOptions;
}

export function typeErrors(dir: string, code: string): TypeError[] {
  const fileName = path.resolve(dir, '__type_check__.ts');
  const isSnippet = (name: string) => path.resolve(name) === fileName;
  const options = compilerOptions();
  const host = ts.createCompilerHost(options);

  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (name, languageVersion, onError, shouldCreate) =>
    isSnippet(name)
      ? ts.createSourceFile(name, code, languageVersion, true)
      : getSourceFile(name, languageVersion, onError, shouldCreate);
  const fileExists = host.fileExists.bind(host);
  host.fileExists = (name) => isSnippet(name) || fileExists(name);
  const readFile = host.readFile.bind(host);
  host.readFile = (name) => (isSnippet(name) ? code : readFile(name));

  const program = ts.createProgram([fileName], options, host);
  const source = program.getSourceFile(fileName);
  if (source === undefined) throw new Error('snippet was not loaded');
  const diagnostics = [
    ...program.getSyntacticDiagnostics(source),
    ...program.getSemanticDiagnostics(source),
  ];
  return diagnostics.map((diagnostic) => ({
    line:
      diagnostic.start === undefined
        ? 0
        : source.getLineAndCharacterOfPosition(diagnostic.start).line + 1,
    code: diagnostic.code,
    message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
  }));
}
