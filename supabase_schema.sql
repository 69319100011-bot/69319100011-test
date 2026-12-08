-- ============================================================================
-- kong stock: Inventory Management System (Supabase One-Shot SQL Setup)
-- รันสคริปต์นี้ทั้งหมดใน Supabase SQL Editor เพียงครั้งเดียว
-- ============================================================================

-- 0. Extension สำหรับ UUID
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ตารางหมวดหมู่สินค้า (Categories)
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. ตารางสินค้า (Products)
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text NOT NULL UNIQUE,
  barcode text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  unit text NOT NULL DEFAULT 'ชิ้น',
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  min_stock integer NOT NULL DEFAULT 10 CHECK (min_stock >= 0),
  unit_price numeric(12, 2) NOT NULL DEFAULT 0,
  location_code text NOT NULL DEFAULT 'A-01-01',
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. ตารางประวัติการรับเข้าและเบิกจ่ายสินค้า (Stock Transactions)
CREATE TABLE IF NOT EXISTS public.stock_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  transaction_type text NOT NULL CHECK (transaction_type IN ('IN', 'OUT', 'ADJUST')),
  quantity_change integer NOT NULL,
  quantity_before integer NOT NULL,
  quantity_after integer NOT NULL,
  reference_no text,
  staff_name text NOT NULL DEFAULT 'พนักงานคลังสินค้า',
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Index เพื่อความเร็วในการค้นหา Barcode / SKU และเรียงลำดับประวัติ
CREATE INDEX IF NOT EXISTS idx_products_barcode ON public.products(barcode);
CREATE INDEX IF NOT EXISTS idx_products_sku ON public.products(sku);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_stock_transactions_product_id ON public.stock_transactions(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_transactions_created_at ON public.stock_transactions(created_at DESC);

-- Trigger สำหรับอัปเดต updated_at อัตโนมัติเมื่อแก้ไขข้อมูลสินค้า
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- 4. เปิดใช้งาน Row Level Security (RLS) และสร้าง Policy แยก 4 ตัวทุกตาราง
--    (Select, Insert, Update, Delete) โดยใช้ USING (true) และ WITH CHECK (true)
-- ============================================================================

-- ตาราง categories
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "categories_select_policy" ON public.categories;
CREATE POLICY "categories_select_policy" ON public.categories
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "categories_insert_policy" ON public.categories;
CREATE POLICY "categories_insert_policy" ON public.categories
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "categories_update_policy" ON public.categories;
CREATE POLICY "categories_update_policy" ON public.categories
  FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "categories_delete_policy" ON public.categories;
CREATE POLICY "categories_delete_policy" ON public.categories
  FOR DELETE USING (true);

-- ตาราง products
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "products_select_policy" ON public.products;
CREATE POLICY "products_select_policy" ON public.products
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "products_insert_policy" ON public.products;
CREATE POLICY "products_insert_policy" ON public.products
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "products_update_policy" ON public.products;
CREATE POLICY "products_update_policy" ON public.products
  FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "products_delete_policy" ON public.products;
CREATE POLICY "products_delete_policy" ON public.products
  FOR DELETE USING (true);

-- ตาราง stock_transactions
ALTER TABLE public.stock_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "stock_transactions_select_policy" ON public.stock_transactions;
CREATE POLICY "stock_transactions_select_policy" ON public.stock_transactions
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "stock_transactions_insert_policy" ON public.stock_transactions;
CREATE POLICY "stock_transactions_insert_policy" ON public.stock_transactions
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "stock_transactions_update_policy" ON public.stock_transactions;
CREATE POLICY "stock_transactions_update_policy" ON public.stock_transactions
  FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "stock_transactions_delete_policy" ON public.stock_transactions;
CREATE POLICY "stock_transactions_delete_policy" ON public.stock_transactions
  FOR DELETE USING (true);

-- ============================================================================
-- 5. Storage Bucket สำหรับรูปภาพสินค้า + RLS Policies
--    - เปิด Public Access (ทุกคนอ่านไฟล์ได้)
--    - ให้ผู้ที่ Authenticated อัปโหลด แก้ไข และลบไฟล์ได้
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

-- Policy 1: Public Access สำหรับดูรูปภาพ (SELECT)
DROP POLICY IF EXISTS "product_images_public_select" ON storage.objects;
CREATE POLICY "product_images_public_select" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'product-images');

-- Policy 2: Authenticated Upload (INSERT)
DROP POLICY IF EXISTS "product_images_authenticated_insert" ON storage.objects;
CREATE POLICY "product_images_authenticated_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images');

-- Policy 3: Authenticated Update (UPDATE)
DROP POLICY IF EXISTS "product_images_authenticated_update" ON storage.objects;
CREATE POLICY "product_images_authenticated_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images')
  WITH CHECK (bucket_id = 'product-images');

-- Policy 4: Authenticated Delete (DELETE)
DROP POLICY IF EXISTS "product_images_authenticated_delete" ON storage.objects;
CREATE POLICY "product_images_authenticated_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'product-images');

-- ============================================================================
-- 6. เปิดใช้งาน Supabase Realtime เพื่อให้พนักงานเห็นจำนวนสินค้าล่าสุดพร้อมกัน
-- ============================================================================

ALTER TABLE public.products REPLICA IDENTITY FULL;
ALTER TABLE public.stock_transactions REPLICA IDENTITY FULL;
ALTER TABLE public.categories REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'products'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'stock_transactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.stock_transactions;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'categories'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.categories;
  END IF;
END $$;

-- ============================================================================
-- 7. ข้อมูลหมวดหมู่เริ่มต้น (Seed Default Categories)
-- ============================================================================

INSERT INTO public.categories (name, description) VALUES
  ('อิเล็กทรอนิกส์และอุปกรณ์ไอที', 'อุปกรณ์คอมพิวเตอร์ เซ็นเซอร์ สายสัญญาณ และอะไหล่อิเล็กทรอนิกส์'),
  ('เครื่องมือช่างและฮาร์ดแวร์', 'เครื่องมือซ่อมบำรุง น็อต สกรู และอุปกรณ์โรงงาน'),
  ('วัสดุสิ้นเปลืองและบรรจุภัณฑ์', 'กล่องพัสดุ เทปกาว ถุงแพ็คสินค้า และฉลากบาร์โค้ด'),
  ('อุปกรณ์สำนักงาน', 'กระดาษ หมึกพิมพ์ และเครื่องเขียน')
ON CONFLICT (name) DO NOTHING;
