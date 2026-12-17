import tseslint from 'typescript-eslint';

export default [
  { ignores: ['dist/**', '**/dist/**'] },
  ...tseslint.configs.recommended,
];
