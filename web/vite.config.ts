import {defineConfig, loadEnv} from 'vite'
import react from '@vitejs/plugin-react'
import path from "path";
import obfuscatorPlugin from "vite-plugin-javascript-obfuscator";
import {nodePolyfills} from 'vite-plugin-node-polyfills';
import {imagetools} from 'vite-imagetools';
import type { Plugin } from 'vite';

// Generate version info
function generateVersion() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    
    return `${year}${month}${day}-${hours}${minutes}${seconds}`;
}

// https://vite.dev/config/
export default defineConfig(({mode}) => {
    const isProduction = mode === 'production';
    const env = loadEnv(mode, process.cwd(), '');
    const version = generateVersion();
    const obfuscatorPluginConfig = obfuscatorPlugin({
        options: {
            // Optimized settings to reduce bundle size while maintaining protection
            compact: true,
            controlFlowFlattening: false, // Disabled - major size contributor
            deadCodeInjection: false, // Disabled - adds significant bloat
            disableConsoleOutput: false,
            identifierNamesGenerator: 'hexadecimal',
            log: true,
            numbersToExpressions: false, // Disabled - increases size
            renameGlobals: false,
            selfDefending: false, // Disabled - adds overhead
            simplify: true,
            splitStrings: true,
            splitStringsChunkLength: 10, // Increased for less overhead
            stringArray: true,
            stringArrayCallsTransform: false, // Disabled - adds complexity
            stringArrayEncoding: [], // No encoding - reduces size
            stringArrayIndexShift: true,
            stringArrayRotate: true,
            stringArrayShuffle: true,
            stringArrayWrappersCount: 2, // Reduced from 5
            stringArrayWrappersChainedCalls: false, // Disabled
            stringArrayWrappersParametersMaxCount: 2, // Reduced from 5
            stringArrayWrappersType: 'variable', // Simpler than 'function'
            stringArrayThreshold: 0.75, // Reduced from 1
            transformObjectKeys: false, // Disabled - adds overhead
            unicodeEscapeSequence: false
        },
    });

    // Plugin to generate version.json during build
    const versionPlugin = (): Plugin => {
        return {
            name: 'generate-version',
            generateBundle() {
                if (isProduction) {
                    const versionInfo = { id: version };
                    this.emitFile({
                        type: 'asset',
                        fileName: 'version.json',
                        source: JSON.stringify(versionInfo, null, 2)
                    });
                    console.log(`Generated version.json with version: ${version}`);
                }
            }
        };
    };

    return {
        define: {
            'process.env.SOME_KEY': JSON.stringify(env.SOME_KEY),
            'import.meta.env.VITE_APP_VERSION': JSON.stringify(version)
        },
        plugins: [
            react(),
            nodePolyfills({
                include: ['buffer']
            }),
            imagetools(),
            versionPlugin(),
            isProduction && obfuscatorPluginConfig
        ].filter(Boolean), // Filter out falsy values (e.g., plugins not added in development)
        build: {
            sourcemap: false, // Disable source maps in production
            rollupOptions: {
                output: {
                    assetFileNames: 'assets/[name]-[hash][extname]',
                    manualChunks: {
                        // Keep GameScreen and its dependencies in a separate chunk
                        gamescreen: ['./src/routes/GameScreen.tsx']
                    }
                }
            }
        },
        base: '/',
        resolve: {
            alias: {
                "@": path.resolve(__dirname, "./src"),
                "@assets": path.resolve(__dirname, "./src/assets"),
            }
        }
    }
})
