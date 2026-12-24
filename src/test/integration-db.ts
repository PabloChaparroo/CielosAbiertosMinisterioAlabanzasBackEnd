import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { DataSource } from "typeorm";
import { SnakeNamingStrategy } from "typeorm-naming-strategies";

/**
 * Las pruebas con base de datos real (`*.int.spec.ts`) solo corren si se pide con
 * `RUN_DB_TESTS=1`: en el CI, que levanta un Postgres vacío, o a mano contra una base descartable
 * (nunca la de producción). Crean sus propias filas, con un prefijo, y las borran al terminar.
 */
export const dbTestsEnabled = process.env["RUN_DB_TESTS"] === "1";

/**
 * Conexión a la base de las variables `DB_*`, ya migrada (`migration:run`), con todas las
 * entidades de `src`. Se cargan una por una porque el glob de `config/data-source.ts` las busca
 * con `require`, que bajo vitest no pasa por el transformador de decoradores.
 */
export async function createTestDataSource(): Promise<DataSource> {
  const srcDir = resolve(process.cwd(), "src");
  const files = readdirSync(srcDir, { recursive: true, encoding: "utf8" }).filter((file) =>
    file.endsWith(".entity.ts"),
  );
  const entities: unknown[] = [];
  for (const file of files) {
    const loaded: Record<string, unknown> = await import(/* @vite-ignore */ join(srcDir, file));
    // las entidades son clases; los enums y demás exports del archivo no son funciones
    entities.push(...Object.values(loaded).filter((value) => typeof value === "function"));
  }
  const dataSource = new DataSource({
    type: "postgres",
    host: process.env["DB_HOST"] ?? "localhost",
    port: Number(process.env["DB_PORT"]) || 5432,
    username: process.env["DB_USER"] ?? "postgres",
    password: process.env["DB_PASSWORD"] ?? "postgres",
    database: process.env["DB_NAME"] ?? "postgres",
    ssl: process.env["DB_SSL"] === "true",
    namingStrategy: new SnakeNamingStrategy(),
    entities: entities as never[],
    synchronize: false,
  });
  return dataSource.initialize();
}
