import type { ProductWithRelations } from "@/lib/data/products";
import { decimalToNumber } from "@/lib/utils/money";

export function getProductPrice(product: ProductWithRelations) {
  return product.discountedPrice ?? decimalToNumber(product.price);
}

export function getProductBasePrice(product: ProductWithRelations) {
  return decimalToNumber(product.price);
}
