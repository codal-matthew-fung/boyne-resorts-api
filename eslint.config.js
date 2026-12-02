import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['node_modules', 'coverage', 'dist', 'src/adapters/axess/schema.ts'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      // console is for the startup failure path only. Everything else uses the request logger.
      'no-console': ['error', { allow: ['error'] }],
      '@typescript-eslint/no-floating-promises': 'off',
    },
  },
  { files: ['scripts/**'], rules: { 'no-console': 'off' } },
);
