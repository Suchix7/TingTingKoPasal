import type { Product, ProductBatch } from "@/hooks/useProducts";

/**
 * Resolves the active selling price and regular price for a product or batch,
 * honoring batch-level discounts first and falling back to product-level
 * discounts when the batch inherits the product's regular price.
 */
export function getActiveProductPrice(
  product: Pick<Product, "sale_price" | "discount_price" | "original_price">,
  batch?: Pick<
    ProductBatch,
    "sale_price" | "discount_price" | "original_price"
  > | null,
): { price: number; regular: number; hasDiscount: boolean } {
  const sale = Number(product.sale_price) || 0;
  const orig = Number(product.original_price) || 0;
  const prodRegular = orig > sale && sale > 0 ? orig : sale;
  const prodDisc =
    product.discount_price != null &&
    Number(product.discount_price) > 0 &&
    Number(product.discount_price) < prodRegular
      ? Number(product.discount_price)
      : orig > sale && sale > 0
        ? sale
        : null;

  if (!batch) {
    return prodDisc !== null
      ? { price: prodDisc, regular: prodRegular, hasDiscount: true }
      : { price: prodRegular, regular: prodRegular, hasDiscount: false };
  }

  const bSale = Number(batch.sale_price) || 0;
  const bOrig = Number(batch.original_price) || 0;
  const batchRegular = bOrig > bSale && bSale > 0 ? bOrig : bSale;
  const batchDisc =
    batch.discount_price != null &&
    Number(batch.discount_price) > 0 &&
    Number(batch.discount_price) < batchRegular
      ? Number(batch.discount_price)
      : bOrig > bSale && bSale > 0
        ? bSale
        : null;

  if (batchDisc !== null) {
    return { price: batchDisc, regular: batchRegular, hasDiscount: true };
  }

  if (
    prodDisc !== null &&
    (batchRegular === 0 || batchRegular === prodRegular || batchRegular === sale)
  ) {
    return { price: prodDisc, regular: prodRegular, hasDiscount: true };
  }

  const effective = batchRegular || prodRegular;
  return { price: effective, regular: effective, hasDiscount: false };
}
