// Bundles the API for the Vercel function (api/index.mjs) into one ES module.
//
// Why: Vercel's function loader cannot `require()` ES-module-only packages,
// even on Node 24 (ERR_REQUIRE_ESM). That hits both our code (tsc emits
// CommonJS, which requires zod, better-auth, ...) and some dependencies
// (@fastify/static requires the ESM-only content-disposition). Bundling turns
// all those imports into references inside a single file, so the loader never
// has to require an ES module.
//
// Kept outside the bundle (loaded from node_modules at runtime, and traced by
// Vercel so they ship with the function): packages that are CommonJS all the
// way down AND read their own files at runtime, which must stay where they
// are. Prisma (generated client and query engine) and @fastify/swagger-ui
// (its static assets; only used when NODE_ENV=development).
// Before adding a package here, check that nothing it requires is ESM-only:
// run the function with `node --no-experimental-require-module` (see README).
import path from "node:path";
import { build } from "esbuild";

const apiDir = path.resolve(import.meta.dirname, "..");

const external = [
  "@prisma/client",
  "@prisma/client/*",
  ".prisma/*",
  "@prisma/adapter-pg",
  "pg",
  "@fastify/swagger-ui",
  // Optional native binding that pg looks for; not installed.
  "pg-native",
];

await build({
  entryPoints: ["src/app.ts"],
  outfile: "dist/vercel.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external,
  absWorkingDir: apiDir,
  // Only the "@/..." aliases from tsconfig.json. Its "zod" mapping (for the
  // type checker) would make esbuild load zod as a plain folder, a second
  // copy; zod is found below like any other package instead.
  tsconfigRaw: {
    compilerOptions: {
      paths: {
        "@/packages/*": ["../packages/*"],
        "@/*": ["./src/*"],
      },
    },
  },
  // ../packages has no node_modules of its own: use the API's.
  nodePaths: [path.join(apiDir, "node_modules")],
  // CommonJS code inside an ES module bundle still calls require() for Node
  // built-ins and uses __filename/__dirname; give it real ones.
  banner: {
    js: [
      'import { createRequire as __createRequire } from "node:module";',
      'import { fileURLToPath as __fileURLToPath } from "node:url";',
      'import { dirname as __pathDirname } from "node:path";',
      "const require = __createRequire(import.meta.url);",
      "const __filename = __fileURLToPath(import.meta.url);",
      "const __dirname = __pathDirname(__filename);",
    ].join("\n"),
  },
  sourcemap: true,
  logLevel: "warning",
});
