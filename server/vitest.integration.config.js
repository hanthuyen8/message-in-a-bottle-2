"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/// <reference types="vitest" />
var vite_1 = require("vite");
exports.default = (0, vite_1.defineConfig)({
    test: {
        disableConsoleIntercept: true,
        testTimeout: 30000, // 30 seconds for integration tests
        include: [
            './tests/integration/**/*.test.ts',
        ],
        // Integration tests may need more time and different setup
        hookTimeout: 30000,
        teardownTimeout: 30000,
        // Run integration tests sequentially to avoid conflicts
        pool: 'forks',
        poolOptions: {
            forks: {
                singleFork: true
            }
        }
    },
});
