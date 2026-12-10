// 화면(ui) 계층: HTTP 입출력만. 업무 규칙은 services, 데이터 접근은 repositories(서비스 경유)에 둔다.
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Config } from '../config.ts';
import type { ProductService } from '../services/productService.ts';

export function createHandler(config: Config, products: ProductService) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (req.url === '/healthz') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, version: config.appVersion }));
      return;
    }
    if (req.url === '/') {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(`AX 도구: ${config.toolId} (버전 ${config.appVersion})\n`);
      return;
    }
    if (req.url === '/sample') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ rows: await products.listProducts() }));
      return;
    }
    if (req.url === '/api/products' && req.method === 'POST') {
      let body = '';
      for await (const c of req) { body += c; if (body.length > 10_000) break; }
      try {
        const name = (JSON.parse(body || '{}') as { name?: unknown }).name;
        const created = await products.addProduct(name);
        res.writeHead(201, { 'content-type': 'application/json' });
        res.end(JSON.stringify(created));
      } catch (e) {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: e instanceof Error ? e.message : '요청을 처리할 수 없습니다' }));
      }
      return;
    }
    if (req.url === '/api/products') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ rows: await products.listProducts() }));
      return;
    }
    res.writeHead(404);
    res.end();
  };
}
