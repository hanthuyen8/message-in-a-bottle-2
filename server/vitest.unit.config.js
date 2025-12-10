"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/// <reference types="vitest" />
var vite_1 = require("vite");
exports.default = (0, vite_1.defineConfig)({
    test: {
        disableConsoleIntercept: true,
        testTimeout: 10000, // 10 seconds for unit tests
        include: [
            'src/**/*.test.ts',
            'src/**/__tests__/**/*.test.ts'
        ],
        // Exclude integration tests - they have their own config
        exclude: [
            './tests/integration/**/*.test.ts',
        ],
    },
});
