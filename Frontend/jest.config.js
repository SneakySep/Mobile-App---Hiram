/**
 * Jest configuration for the Expo app.
 *
 * `jest-expo` supplies the Babel, React Native, and Expo-module mocks, and it
 * reads `tsconfig.json` so the `@/*` path alias works in tests too.
 *
 * Two deliberate tweaks on top of the preset:
 *  - `lucide-react-native` exposes its `react-native` entry as ESM, which the
 *    CommonJS test runtime cannot load, so it is mapped to the package's
 *    compiled CJS build.
 *  - The platform-split reminder modules default to the native variant under
 *    Jest, but the Node test environment can only exercise the web one, so the
 *    `@/lib/reminders` specifier is pinned to `reminders.ts`.
 *
 * Coverage comes from app source only; generated platform variants
 * (`.native.ts`) are exercised on-device rather than in Node.
 */

const expoPreset = require('jest-expo/jest-preset');

// Mirror jest-expo's allowlist and append `lucide-react-native`, keeping the
// non-allowlist patterns (reanimated plugin, RN babel preset) untouched.
const [, ...ignoreAfterAllowlist] = expoPreset.transformIgnorePatterns;

/** @type {import('jest').Config} */
module.exports = {
  ...expoPreset,
  testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'],
  clearMocks: true,
  restoreMocks: true,
  transformIgnorePatterns: [
    '/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|lucide-react-native|react-navigation|@react-navigation|@sentry/react-native|native-base|standard-navigation))',
    ...ignoreAfterAllowlist,
  ],
  moduleNameMapper: {
    // These must precede the preset's broad `^@/(.*)$` mapping, which
    // otherwise resolves the platform-split module to its native variant first.
    '^@/lib/reminders$': '<rootDir>/src/lib/reminders.ts',
    '^@/lib/fileExport$': '<rootDir>/src/lib/fileExport.ts',
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
    '^lucide-react-native/(.*)$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/$1.js',
    ...expoPreset.moduleNameMapper,
  },
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.native.ts',
    '!src/**/*.d.ts',
    '!src/**/*.test.{ts,tsx}',
    '!src/**/__tests__/**',
  ],
  coverageReporters: ['text-summary', 'lcov'],
  coverageDirectory: '<rootDir>/coverage',
  coverageThreshold: {
    // Core regression floors. The rest of the app is reported in the coverage
    // summary but is not gated until its screens gain tests.
    './src/lib/errors.ts': {
      statements: 100,
      branches: 100,
      functions: 100,
      lines: 100,
    },
    './src/lib/format.ts': {
      statements: 95,
      branches: 90,
      functions: 100,
      lines: 95,
    },
    './src/lib/validation.ts': {
      statements: 100,
      branches: 100,
      functions: 100,
      lines: 100,
    },
    './src/lib/ledgerExport.ts': {
      statements: 95,
      branches: 60,
      functions: 90,
      lines: 95,
    },
    './src/lib/reminders.ts': {
      statements: 90,
      branches: 80,
      functions: 100,
      lines: 90,
    },
    './src/lib/fileExport.ts': {
      statements: 90,
      branches: 85,
      functions: 85,
      lines: 90,
    },
    './src/lib/preferences.ts': {
      statements: 90,
      branches: 75,
      functions: 100,
      lines: 95,
    },
  },
};
