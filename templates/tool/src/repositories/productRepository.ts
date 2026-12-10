// 저장소 계층: 데이터 접근은 여기에만 둔다(DB 드라이버·S3·플랫폼 데이터 API 호출).
// DATABASE_URL이 있으면 플랫폼이 발급한 전용 DB(Postgres)에 저장하고, 없으면(로컬·테스트) 메모리에 저장한다.
// 실제 회사 데이터는 회사 데이터 API를 쓰고, 요청한 사용자 토큰을 그대로 전달해 권한을 서버가 판단하게 한다.
import fs from 'node:fs';
import pg from 'pg';
import type { Config } from '../config.ts';
import type { Product } from '../domain/product.ts';

export interface ProductRepository {
  list(): Promise<Product[]>;
  add(name: string): Promise<Product>;
}

export function createInMemoryProductRepository(): ProductRepository {
  const rows: Product[] = [];
  return {
    list: async () => [...rows],
    add: async (name) => { const p = { id: rows.length + 1, name }; rows.push(p); return p; },
  };
}

// 쿼리만 쓰는 최소 인터페이스(시험에서 가짜로 바꿀 수 있게)
export interface Queryable { query(text: string, params?: unknown[]): Promise<{ rows: any[] }>; }

const LOCK_KEY = 74120001; // 마이그레이션 동시 실행 방지용 고정 키(파드 여러 대가 함께 시작해도 안전)

// db/migrations/*.sql 을 번호 순서로 적용한다. 이미 적용한 파일은 건너뛴다(멱등).
export async function runMigrations(pool: { connect(): Promise<Queryable & { release(): void }> }, dir: string): Promise<string[]> {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const client = await pool.connect();
  const applied: string[] = [];
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const done = new Set((await client.query('SELECT version FROM schema_migrations')).rows.map((r) => r.version as string));
    for (const f of files) {
      if (done.has(f)) continue;
      await client.query('BEGIN');
      try {
        await client.query(fs.readFileSync(`${dir}/${f}`, 'utf8'));
        await client.query('INSERT INTO schema_migrations(version) VALUES($1)', [f]);
        await client.query('COMMIT');
      } catch (e) { await client.query('ROLLBACK'); throw e; }
      applied.push(f);
    }
  } finally {
    try { await client.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]); } catch { /* 연결이 끊겨도 잠금은 함께 풀린다 */ }
    client.release();
  }
  return applied;
}

export function createPgProductRepository(db: Queryable, ready: () => Promise<unknown>): ProductRepository {
  return {
    async list() {
      await ready();
      const r = await db.query('SELECT id, name FROM products ORDER BY id');
      return r.rows.map((x) => ({ id: Number(x.id), name: String(x.name) }));
    },
    async add(name) {
      await ready();
      const r = await db.query('INSERT INTO products(name) VALUES($1) RETURNING id, name', [name]);
      return { id: Number(r.rows[0].id), name: String(r.rows[0].name) };
    },
  };
}

export function createProductRepository(config: Config): ProductRepository {
  if (!config.databaseUrl) return createInMemoryProductRepository();
  // RDS는 TLS를 강제하고 시험 단계에는 CA 번들이 없어 암호화만 쓴다(시험 단계 한정). 운영에서는 CA 검증을 켠다.
  const pool = new pg.Pool({ connectionString: config.databaseUrl, ssl: { rejectUnauthorized: false }, max: 5 });
  const dir = new URL('../../db/migrations', import.meta.url).pathname;
  let migrated: Promise<unknown> | null = null;
  // 마이그레이션은 처음 한 번만 하고, 실패하면 다음 요청에서 다시 시도한다.
  const ready = () => (migrated ??= runMigrations(pool, dir).catch((e) => { migrated = null; throw e; }));
  ready().catch(() => { /* 첫 요청에서 다시 시도한다 */ });
  return createPgProductRepository(pool, ready);
}
