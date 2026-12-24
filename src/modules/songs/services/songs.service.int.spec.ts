import type { DataSource } from "typeorm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PaginationQueryDto } from "../../../common/dto/pagination-query.dto";
import { createTestDataSource, dbTestsEnabled } from "../../../test/integration-db";
import type { TagsService } from "../../tags/services/tags.service";
import { SongPlayStat } from "../entities/song-play-stat.entity";
import { Song } from "../entities/song.entity";
import { TipoCancion } from "../entities/tipo-cancion.entity";
import { SongsService } from "./songs.service";

const SONGS = 230;
const WITH_LINKS = 60;

/**
 * GET /canciones se pagina de a 100 (el frontend las trae todas, tanda por tanda). Una vez la
 * consulta ordenaba también por `links.order`: cada link contaba como una fila, el total salía
 * mal y con canciones de varios links quedaban canciones afuera (en producción, 95 de 108).
 * Con mocks eso no se ve: hace falta Postgres.
 */
describe.skipIf(!dbTestsEnabled)("SongsService.findAll con base real", () => {
  const prefix = `int-${Date.now()}-`;
  let dataSource: DataSource;
  let service: SongsService;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
    service = new SongsService(
      dataSource.getRepository(Song),
      dataSource.getRepository(SongPlayStat),
      {} as TagsService,
      dataSource.getRepository(TipoCancion),
    );
    const tipo = (await dataSource.getRepository(TipoCancion).find({ take: 1 }))[0];
    if (!tipo) throw new Error("La base no tiene tipos de canción: ¿corrió migration:run?");
    // misma fecha de alta para todas (como las importadas juntas): el caso que se rompía
    await dataSource.query(
      `INSERT INTO songs (id, title, artist, key, bpm, duration, cover, chordpro,
                          fecha_hora_alta, fecha_hora_modificacion, compas, tipo_id)
       SELECT gen_random_uuid(), $1 || lpad(g::text, 4, '0'), 'Artista', 'G', 70, 200, '', '',
              '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', '4/4', $2
       FROM generate_series(1, $3) g`,
      [prefix, tipo.id, SONGS],
    );
    // algunas con varios links, creados en desorden para comprobar que se devuelven ordenados
    await dataSource.query(
      `INSERT INTO song_links (id, label, url, "order", song_id)
       SELECT gen_random_uuid(), 'L' || o, 'https://youtu.be/x' || o, o, s.id
       FROM (SELECT id FROM songs WHERE title LIKE $1 ORDER BY title LIMIT $2) s,
            generate_series(5, 0, -1) o`,
      [`${prefix}%`, WITH_LINKS],
    );
  });

  afterAll(async () => {
    if (!dataSource?.isInitialized) return;
    await dataSource.query(
      `DELETE FROM song_links WHERE song_id IN (SELECT id FROM songs WHERE title LIKE $1)`,
      [`${prefix}%`],
    );
    await dataSource.query(`DELETE FROM songs WHERE title LIKE $1`, [`${prefix}%`]);
    await dataSource.destroy();
  });

  async function fetchAllPages() {
    const pages: Song[][] = [];
    let total = 0;
    for (let page = 1; page === 1 || (page - 1) * 100 < total; page += 1) {
      const query = Object.assign(new PaginationQueryDto(), { page, limit: 100 });
      const result = await service.findAll(query);
      total = result.total;
      pages.push(result.data);
    }
    return { pages, total };
  }

  it("el total cuenta canciones (no filas con sus links) y las tandas traen todas, sin repetir", async () => {
    const { pages, total } = await fetchAllPages();
    const [{ count }] = await dataSource.query(
      `SELECT count(*)::int AS count FROM songs WHERE fecha_hora_baja IS NULL`,
    );
    expect(total).toBe(count);
    expect(pages.every((page) => page.length <= 100)).toBe(true);
    const all = pages.flat();
    expect(all).toHaveLength(total);
    expect(new Set(all.map((song) => song.id)).size).toBe(total);
    expect(all.filter((song) => song.title.startsWith(prefix))).toHaveLength(SONGS);
  });

  it("los links de cada canción vienen ordenados por `order`", async () => {
    const { pages } = await fetchAllPages();
    const withLinks = pages
      .flat()
      .filter((song) => song.title.startsWith(prefix) && song.links.length > 0);
    expect(withLinks).toHaveLength(WITH_LINKS);
    for (const song of withLinks) {
      expect(song.links.map((link) => link.order)).toEqual([0, 1, 2, 3, 4, 5]);
    }
  });
});
