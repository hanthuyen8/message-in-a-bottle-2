"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/// <reference types="vitest" />
var vite_1 = require("vite");
exports.default = (0, vite_1.defineConfig)({
    test: {
        disableConsoleIntercept: true,
        testTimeout: 30000, // 30 seconds for all kind of tests
    },
});
