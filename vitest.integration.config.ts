import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

/**
 * Pruebas con base de datos real (`x.int.spec.ts`, al lado del archivo que prueban). Necesitan un
 * Postgres ya migrado y `RUN_DB_TESTS=1` (ver src/test/integration-db.ts). Usan swc para que los
 * decoradores de TypeORM / Nest emitan su metadata, igual que el build.
 */
export default defineConfig({
  plugins: [swc.vite({ module: { type: "es6" } })],
  test: {
    include: ["src/**/*.int.spec.ts"],
    // los decoradores de class-validator y TypeORM leen su metadata con Reflect.getMetadata
    setupFiles: ["reflect-metadata"],
    environment: "node",
    // una sola base compartida: los archivos corren de a uno
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
