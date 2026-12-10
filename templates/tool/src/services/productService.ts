// 서비스 계층: 업무 규칙. 저장소 계층을 통해서만 데이터를 읽고, 화면(ui)을 알지 못한다.
import type { Product } from '../domain/product.ts';
import type { ProductRepository } from '../repositories/productRepository.ts';

export function createProductService(repo: ProductRepository) {
  return {
    async listProducts(): Promise<Product[]> {
      return repo.list();
    },
    async addProduct(name: unknown): Promise<Product> {
      const n = typeof name === 'string' ? name.trim() : '';
      if (n.length === 0 || n.length > 100) throw new Error('이름은 1~100자로 입력해 주세요');
      return repo.add(n);
    },
  };
}
export type ProductService = ReturnType<typeof createProductService>;
