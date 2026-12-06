import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import svgrPlugin from 'vite-plugin-svgr'
import path from 'path'
import eslintPlugin from 'vite-plugin-eslint2'
import { copySync } from 'fs-extra'
import mdPlugin from 'vite-plugin-markdown'
import child_process from 'child_process'
import { ViteEjsPlugin } from 'vite-plugin-ejs'

// Gets the current git commit (used in <head>)
const commitHash = child_process
  .execSync('git rev-parse HEAD')
  .toString()
  .trim()

/**
 * React PDF Copy plugin
 * I could not find an official way to use with vite, this small plugin
 * does what is explained here: https://github.com/wojtekmaj/react-pdf/blob/v5.x/README.md
 * but for Vitejs
 * @type {import('vite').PluginOption}
 * */
const copyPdfData = () => {
  const prod = process.env.NODE_ENV === 'production'
  const pdfjsDistPath = path.dirname(require.resolve('pdfjs-dist/package.json'))
  const cMapsDir = path.join(pdfjsDistPath, 'cmaps')
  const standardFontsDir = path.join(pdfjsDistPath, 'standard_fonts')

  // The worker itself is bundled via `pdf.worker.min.mjs?url` in the PDF
  // component; only cMaps and standard fonts need copying.
  const copy_data = (root = '') => {
    copySync(cMapsDir, `${root}cmaps/`, {
      overwrite: true,
    })
    copySync(standardFontsDir, `${root}standard_fonts/`, {
      overwrite: true,
    })
  }
  return {
    name: 'vite-plugin-copy-react-pdf',
    buildStart: !prod
      ? () => {
          copy_data('public/')
        }
      : null,
    writeBundle: prod
      ? () => {
          copy_data('build/')
        }
      : null,
  }
}

// Project based aliases
const teiaAliases = {
  '@atoms': path.resolve(__dirname, 'src', 'atoms'),
  '@components': path.resolve(__dirname, 'src', 'components'),
  '@constants': path.resolve(__dirname, 'src', 'constants'),
  '@context': path.resolve(__dirname, 'src', 'context'),
  '@data': path.resolve(__dirname, 'src', 'data'),
  '@pages': path.resolve(__dirname, 'src', 'pages'),
  '@hooks': path.resolve(__dirname, 'src', 'hooks'),
  '@icons': path.resolve(__dirname, 'src', 'icons'),
  '@styles': path.resolve(__dirname, 'src', 'styles'),
  '@style': './index.module.scss',
  '@utils': path.resolve(__dirname, 'src', 'utils'),
  '@types': path.resolve(__dirname, 'src', 'types.d.ts'),
  '../core/compat/globalThis': 'node_modules/@magenta/music/esm/core/compat/global.js',
  './evaluate-audio-worklet-globalThis-scope-function': 'node_modules/standardized-audio-context/build/es2019/types/evaluate-audio-worklet-global-scope-function.js'
}

export default defineConfig(({ mode }) => {
  const prod = mode === 'production'

  let prod_plugs = []

  if (prod) {
    prod_plugs.push(eslintPlugin({ build: true, dev: false }))
  }

  return {
    base: process.env.GH_BASE_URL || '/',
    clearScreen: prod,
    appType: 'mpa',
    plugins: [
      ...prod_plugs,
      react(),
      // import svg as ReactComponent
      svgrPlugin({
        include: '**/*.svg',
        svgrOptions: { exportType: 'named', namedExport: 'ReactComponent' },
      }),
      // import md as ReactComponent
      mdPlugin({ mode: 'react' }),
      // our custom plugin
      //copyPdfData(),
      // EJS replacement in HTML
      ViteEjsPlugin({
        BUILD_COMMIT: commitHash,
      }),
    ],
    define: {
      global: 'globalThis',
    },
    server: {
      host: true,
      port: 3000,
    },
    build: {
      commonjsOptions: {
        transformMixedEsModules: true
      },
      outDir: 'build',
      // Vite 4's default target. Vite 8 defaults to "baseline widely
      // available" (Safari 16.4+), which ships syntax such as class static
      // blocks that blank the whole app on older Safari / iOS 15.
      target: ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'],
      // Same browsers, but from Chrome 88: Chrome 87 lacks :is(), and the
      // CSS minifier then adds :-webkit-any() fallbacks for every selector
      // list it merges into :is(), which carry higher specificity and flip
      // which rule wins (e.g. the tab tour "?" grew from 13 to 16px).
      cssTarget: ['edge88', 'firefox78', 'chrome88', 'safari14'],
      sourcemap: !prod,
      rollupOptions: {
        output: {
          // Emit .mjs assets (the pdf.js worker, imported via ?url) as .js
          assetFileNames: (assetInfo) =>
            assetInfo.name?.endsWith('.mjs')
              ? 'assets/[name]-[hash].js'
              : 'assets/[name]-[hash][extname]',
          // manualChunks: processChunks,
          // Rolldown (Vite 8) dropped the object form of manualChunks;
          // these groups produce the same three chunks.
          codeSplitting: {
            groups: [
              {
                name: 'contracts',
                test: /[\\/]node_modules[\\/](@taquito[\\/](beacon-wallet|michelson-encoder|taquito)|@stablelib[\\/](ed25519|nacl|x25519-session))[\\/]/,
              },
              {
                name: 'pdf',
                test: /[\\/]node_modules[\\/](react-pdf|pdfjs-dist)[\\/]/,
              },
              {
                name: 'ui',
                test: /[\\/]node_modules[\\/](classnames|prop-types|react|react-router|react-dom|framer-motion|zustand)[\\/]/,
              },
            ],
          },
        },
      },
    },

    optimizeDeps: {
      commonjsOptions: {
        transformMixedEsModules: true,
      },
      esbuildOptions: {},
    },
    resolve: {
      tsconfigPaths: true,
      alias: [
        // react-pdf imports the modern pdf.js build, which relies on APIs
        // like Promise.withResolvers that older browsers lack. The legacy
        // build ships the polyfills (the worker URL in the PDF component
        // points at the legacy worker for the same reason).
        {
          find: /^pdfjs-dist$/,
          replacement: 'pdfjs-dist/legacy/build/pdf.mjs',
        },
        ...Object.entries({
          'readable-stream': 'vite-compatible-readable-stream',
          stream: 'vite-compatible-readable-stream',
          path: require.resolve('path-browserify'),
          util: 'rollup-plugin-node-polyfills/polyfills/util',
          ...teiaAliases,
        }).map(([find, replacement]) => ({ find, replacement })),
      ],
    },
  }
})
