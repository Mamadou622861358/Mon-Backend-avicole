/**
 * Configuration Jest pour les tests
 */

module.exports = {
  // Environnement de test
  testEnvironment: "node",
  
  // Configurer les mocks automatiques
  moduleNameMapper: {
    '^@app/(.*)$': '<rootDir>/src/app/$1',
    '^@models/(.*)$': '<rootDir>/src/models/$1',
    '^@models$': '<rootDir>/src/models/index.js',
    '^@controllers/(.*)$': '<rootDir>/src/controllers/$1',
    '^@services/(.*)$': '<rootDir>/src/services/$1',
    '^@config/(.*)$': '<rootDir>/src/config/$1',
    '^@utils/(.*)$': '<rootDir>/src/utils/$1',
    '^@middleware/(.*)$': '<rootDir>/src/middleware/$1',
    '^@validators/(.*)$': '<rootDir>/src/validators/$1',
  },
  
  // Dossiers à mocker automatiquement
  moduleDirectories: ['node_modules', 'src'],
  moduleFileExtensions: ['js', 'json', 'node'],
  
  // Chemins vers les mocks
  modulePaths: ['<rootDir>/tests/__mocks__'],

  // Dossiers de test
  testMatch: ["**/tests/**/*.test.js", "**/tests/**/*.spec.js"],

  // Dossiers à ignorer
  testPathIgnorePatterns: ["/node_modules/", "/dist/", "/build/"],

  // Collecte de la couverture de code
  collectCoverageFrom: [
    "src/**/*.js",
    "!src/server.js",
    "!src/scripts/**",
    "!**/node_modules/**",
  ],

  // Seuil de couverture
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70,
    },
  },

  // Répertoires de couverture
  coverageDirectory: "coverage",
  coverageReporters: ["text", "lcov", "html"],

  // Setup des tests
  setupFilesAfterEnv: ["<rootDir>/tests/setup.js"],

  // Variables d'environnement pour les tests
  testEnvironmentOptions: {
    NODE_ENV: "test",
  },

  // Timeout des tests
  testTimeout: 10000,

  // Verbosité
  verbose: true,

  // Force la fermeture des handles ouverts
  forceExit: true,

  // Nettoyage après les tests
  clearMocks: true,
  resetMocks: true,
  restoreMocks: true,
};
