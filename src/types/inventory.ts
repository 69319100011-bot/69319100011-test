export interface Category {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface Product {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  description: string | null;
  category_id: string | null;
  unit: string;
  quantity: number;
  min_stock: number;
  unit_price: number;
  location_code: string;
  image_url: string | null;
  created_at: string;
  updated_at: string;
  categories?: {
    id: string;
    name: string;
  } | null;
}

export type TransactionType = 'IN' | 'OUT' | 'ADJUST';

export interface StockTransaction {
  id: string;
  product_id: string;
  transaction_type: TransactionType;
  quantity_change: number;
  quantity_before: number;
  quantity_after: number;
  reference_no: string | null;
  staff_name: string;
  note: string | null;
  created_at: string;
  products?: {
    id: string;
    sku: string;
    barcode: string;
    name: string;
    unit: string;
    location_code: string;
  } | null;
}

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export function getStockStatus(product: Pick<Product, 'quantity' | 'min_stock'>): StockStatus {
  if (product.quantity <= 0) return 'out_of_stock';
  if (product.quantity <= product.min_stock) return 'low_stock';
  return 'in_stock';
}
