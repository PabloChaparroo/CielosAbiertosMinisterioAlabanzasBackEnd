import type { DataSource } from "typeorm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDataSource, dbTestsEnabled } from "../test/integration-db";

/**
 * Los permisos que dejan las migraciones corridas desde cero. Fijan decisiones del ministerio:
 * si cambian a propósito (otra migración), se actualiza esta prueba junto con ella.
 */
describe.skipIf(!dbTestsEnabled)("Permisos de los roles después de las migraciones", () => {
  let dataSource: DataSource;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
  });
  afterAll(async () => {
    await dataSource?.destroy();
  });

  const permissionsOf = async (role: string): Promise<string[]> => {
    const rows: Array<{ permission: string }> = await dataSource.query(
      `SELECT rp.permission FROM role_permissions rp
       JOIN roles r ON r.id = rp.role_id WHERE r.name = $1`,
      [role],
    );
    return rows.map((row) => row.permission);
  };

  it("Músico: ve canciones, listas y estadísticas, pero no Equipo y Roles", async () => {
    const musico = await permissionsOf("Músico");
    expect(musico).toEqual(
      expect.arrayContaining(["cancion:read", "setlist:read", "estadisticas:read"]),
    );
    expect(musico).not.toContain("equipo:read");
    expect(musico).not.toContain("rol:read");
  });

  it("Admin ve Equipo y Roles", async () => {
    const admin = await permissionsOf("Admin");
    expect(admin).toEqual(expect.arrayContaining(["equipo:read", "rol:read", "estadisticas:read"]));
  });
});
