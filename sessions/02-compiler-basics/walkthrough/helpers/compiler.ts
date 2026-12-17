// Small wrappers around the TypeScript compiler API for code-alongs 1 and 4.
// You don't edit this file. It lets us compile a snippet with different settings
// and print the result, without creating a project for each setting.
import ts from 'typescript';

/** Compiler options written exactly as in tsconfig.json, for example { target: 'es5' }. */
export interface TsconfigOptions {
  target?: 'es5' | 'es2017' | 'es2022';
  module?: 'commonjs' | 'nodenext';
  strict?: boolean;
  noImplicitAny?: boolean;
  strictNullChecks?: boolean;
  useUnknownInCatchVariables?: boolean;
}

function toCompilerOptions(options: TsconfigOptions): ts.CompilerOptions {
  return ts.convertCompilerOptionsFromJson(options, '.').options;
}

/**
 * Print the JavaScript that tsc would emit for `source` with these settings.
 * transpileModule can't see package.json, so for NodeNext we name the file `.mts`:
 * that is how tsc treats a `.ts` file in a package with "type": "module", like this repo.
 */
export function showEmit(
  label: string,
  source: string,
  options: TsconfigOptions,
): void {
  const fileName = options.module === 'nodenext' ? 'probe.mts' : 'probe.ts';
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: toCompilerOptions(options),
    fileName,
  });
  console.log(`--- ${label}: ${JSON.stringify(options)}`);
  console.log(outputText.trimEnd());
  console.log();
}

/** Type-check `source` as a single file with these settings and print each error. */
export function showErrors(
  label: string,
  source: string,
  options: TsconfigOptions,
): void {
  const fileName = 'legacy.ts';
  const compilerOptions: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    types: [],
    noEmit: true,
    ...toCompilerOptions(options),
  };
  const host = ts.createCompilerHost(compilerOptions);
  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (name, version, onError, create) =>
    name === fileName
      ? ts.createSourceFile(name, source, version, true)
      : getSourceFile(name, version, onError, create);
  const program = ts.createProgram([fileName], compilerOptions, host);
  const file = program.getSourceFile(fileName);
  const errors = file === undefined ? [] : program.getSemanticDiagnostics(file);
  const count = `${errors.length} error${errors.length === 1 ? '' : 's'}`;
  console.log(`${label} ${JSON.stringify(options)}: ${count}`);
  for (const error of errors) {
    const line =
      error.start === undefined || file === undefined
        ? 0
        : file.getLineAndCharacterOfPosition(error.start).line + 1;
    const message = ts.flattenDiagnosticMessageText(error.messageText, ' ');
    console.log(`    line ${line}  TS${error.code}  ${message}`);
  }
}
