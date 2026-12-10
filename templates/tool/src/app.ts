// 조립(Composition root): 계층을 한곳에서 연결한다.
import http from 'node:http';
import type { Config } from './config.ts';
import { createProductRepository } from './repositories/productRepository.ts';
import { createProductService } from './services/productService.ts';
import { createHandler } from './ui/handler.ts';

export function createApp(config: Config): http.Server {
  const repo = createProductRepository(config);
  const products = createProductService(repo);
  return http.createServer(createHandler(config, products));
}
