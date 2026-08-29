/**
 * Two test projects, because they need different worlds:
 *
 *  - `logic` — the pure layers, the content tables and the whole data layer, driven through real
 *              SQLite (sql.js) on plain Node with ts-jest. No React Native transform, so it is fast
 *              and it fails for reasons that are actually about the code.
 *  - `ui`    — the render smoke test. Needs the full Expo/RN transform stack, so it uses the
 *              `jest-expo` preset and is deliberately kept to a single file.
 */
module.exports = {
  projects: [
    {
      displayName: 'logic',
      preset: 'ts-jest',
      testEnvironment: 'node',
      roots: ['<rootDir>/src'],
      testMatch: ['**/__tests__/**/*.test.ts'],
      transform: {
        '^.+\.tsx?$': [
          'ts-jest',
          {
            tsconfig: {
              module: 'commonjs',
              target: 'es2020',
              strict: true,
              esModuleInterop: true,
              skipLibCheck: true,
              resolveJsonModule: true,
              jsx: 'react-jsx',
            },
          },
        ],
      },
    },
    {
      displayName: 'ui',
      preset: 'jest-expo',
      roots: ['<rootDir>/src'],
      testMatch: ['**/__tests__/**/*.test.tsx'],
      setupFiles: ['<rootDir>/jest.setup.ui.js'],
    },
  ],
};
