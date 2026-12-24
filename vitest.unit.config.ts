import { defineConfig } from "vitest/config";

/**
 * Tests unitarios: co-ubicados junto al archivo que testean (`x.service.spec.ts` al lado de
 * `x.service.ts`), con dependencias simuladas a mano — sin levantar Nest ni la base de datos.
 * Ver claude/stack-y-patrones-base.md (frontend), sección 5.
 */
export default defineConfig({
  test: {
    include: ["src/**/*.spec.ts"],
    // las que usan la base de datos real van aparte: npm run test:integration
    exclude: ["src/**/*.int.spec.ts", "node_modules/**"],
    environment: "node",
  },
});
