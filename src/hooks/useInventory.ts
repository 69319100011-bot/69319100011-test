import { useState, useEffect, useCallback } from 'react';
import type { User } from '@supabase/supabase-js';
import { dbClient, PRODUCT_IMAGES_BUCKET } from '../lib/supabaseClient';
import type { Category, Product, StockTransaction, TransactionType } from '../types/inventory';

export type RealtimeState = 'connecting' | 'connected' | 'disconnected';

export interface ProductInput {
  sku: string;
  barcode: string;
  name: string;
  description?: string;
  category_id: string | null;
  unit: string;
  quantity: number;
  min_stock: number;
  unit_price: number;
  location_code: string;
  image_url?: string | null;
}

export interface StockMovementInput {
  productId: string;
  type: TransactionType;
  quantity: number; // for IN/OUT: positive delta; for ADJUST: new target quantity
  referenceNo?: string;
  staffName?: string;
  note?: string;
}

export function useInventory() {
  const [user, setUser] = useState<User | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [schemaMissing, setSchemaMissing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [realtimeState, setRealtimeState] = useState<RealtimeState>('connecting');
  const [lastRealtimeUpdate, setLastRealtimeUpdate] = useState<string | null>(null);

  // 1. Auth Session Listener
  useEffect(() => {
    let mounted = true;

    dbClient.auth.getSession().then(({ data }) => {
      if (mounted) {
        setUser(data.session?.user ?? null);
      }
    });

    const { data: authListener } = dbClient.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user ?? null);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // 2. Fetch all data from Supabase
  const fetchAllData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
    }
    setErrorMessage(null);

    try {
      const [catRes, prodRes, txRes] = await Promise.all([
        dbClient.from('categories').select('*').order('name', { ascending: true }),
        dbClient
          .from('products')
          .select('*, categories(id, name)')
          .order('updated_at', { ascending: false }),
        dbClient
          .from('stock_transactions')
          .select('*, products(id, sku, barcode, name, unit, location_code)')
          .order('created_at', { ascending: false })
          .limit(150),
      ]);

      const firstError = catRes.error || prodRes.error || txRes.error;
      if (firstError) {
        const msg = firstError.message || '';
        const code = firstError.code || '';
        if (
          code === '42P01' ||
          code === 'PGRST205' ||
          msg.includes('does not exist') ||
          msg.includes('schema cache')
        ) {
          setSchemaMissing(true);
          setErrorMessage('ยังไม่ได้สร้างตารางฐานข้อมูลใน Supabase กรุณารันสคริปต์ SQL ก่อนเริ่มใช้งาน');
        } else {
          setErrorMessage(msg);
        }
        return;
      }

      setSchemaMissing(false);
      setCategories((catRes.data as Category[]) || []);
      setProducts((prodRes.data as Product[]) || []);
      setTransactions((txRes.data as StockTransaction[]) || []);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อฐานข้อมูล Supabase ได้');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // 3. Supabase Realtime Subscription
  useEffect(() => {
    if (schemaMissing) {
      setRealtimeState('disconnected');
      return;
    }

    setRealtimeState('connecting');

    const channel = dbClient
      .channel('kongstock-realtime-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        (payload) => {
          setLastRealtimeUpdate(`อัปเดตสินค้า (${payload.eventType}) เมื่อ ${new Date().toLocaleTimeString('th-TH')}`);
          fetchAllData(true);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stock_transactions' },
        (payload) => {
          setLastRealtimeUpdate(`รายการเคลื่อนไหวสต็อก (${payload.eventType}) เมื่อ ${new Date().toLocaleTimeString('th-TH')}`);
          fetchAllData(true);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'categories' },
        () => {
          fetchAllData(true);
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeState('connected');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setRealtimeState('disconnected');
        }
      });

    return () => {
      dbClient.removeChannel(channel);
    };
  }, [schemaMissing, fetchAllData]);

  // 4. Product CRUD
  const addProduct = async (input: ProductInput): Promise<Product> => {
    const payload = {
      sku: input.sku.trim(),
      barcode: input.barcode.trim(),
      name: input.name.trim(),
      description: input.description?.trim() || null,
      category_id: input.category_id || null,
      unit: input.unit.trim() || 'ชิ้น',
      quantity: Math.max(0, Math.floor(input.quantity)),
      min_stock: Math.max(0, Math.floor(input.min_stock)),
      unit_price: Math.max(0, Number(input.unit_price) || 0),
      location_code: input.location_code.trim() || 'A-01-01',
      image_url: input.image_url?.trim() || null,
    };

    const { data, error } = await dbClient
      .from('products')
      .insert(payload)
      .select('*, categories(id, name)')
      .single();

    if (error) {
      throw new Error(error.message);
    }

    const created = data as Product;

    // If initial quantity > 0, record opening stock transaction
    if (created.quantity > 0) {
      await dbClient.from('stock_transactions').insert({
        product_id: created.id,
        transaction_type: 'IN',
        quantity_change: created.quantity,
        quantity_before: 0,
        quantity_after: created.quantity,
        reference_no: 'OPENING-STOCK',
        staff_name: user?.email || 'พนักงานคลังสินค้า',
        note: 'ยอดยกมาเริ่มต้นเมื่อเพิ่มสินค้าเข้าสู่ระบบ',
      });
    }

    await fetchAllData(true);
    return created;
  };

  const updateProduct = async (id: string, input: ProductInput): Promise<Product> => {
    const payload = {
      sku: input.sku.trim(),
      barcode: input.barcode.trim(),
      name: input.name.trim(),
      description: input.description?.trim() || null,
      category_id: input.category_id || null,
      unit: input.unit.trim() || 'ชิ้น',
      quantity: Math.max(0, Math.floor(input.quantity)),
      min_stock: Math.max(0, Math.floor(input.min_stock)),
      unit_price: Math.max(0, Number(input.unit_price) || 0),
      location_code: input.location_code.trim() || 'A-01-01',
      image_url: input.image_url?.trim() || null,
    };

    const { data, error } = await dbClient
      .from('products')
      .update(payload)
      .eq('id', id)
      .select('*, categories(id, name)')
      .single();

    if (error) {
      throw new Error(error.message);
    }

    await fetchAllData(true);
    return data as Product;
  };

  const deleteProduct = async (id: string): Promise<void> => {
    const { error } = await dbClient.from('products').delete().eq('id', id);
    if (error) {
      throw new Error(error.message);
    }
    await fetchAllData(true);
  };

  // 5. Category CRUD
  const addCategory = async (name: string, description?: string): Promise<Category> => {
    const { data, error } = await dbClient
      .from('categories')
      .insert({ name: name.trim(), description: description?.trim() || null })
      .select('*')
      .single();

    if (error) {
      throw new Error(error.message);
    }
    await fetchAllData(true);
    return data as Category;
  };

  const deleteCategory = async (id: string): Promise<void> => {
    const { error } = await dbClient.from('categories').delete().eq('id', id);
    if (error) {
      throw new Error(error.message);
    }
    await fetchAllData(true);
  };

  // 6. Stock Movement (IN / OUT / ADJUST)
  const recordStockMovement = async (input: StockMovementInput): Promise<Product> => {
    // Always fetch latest quantity from DB to prevent stale overwrites
    const { data: latestProduct, error: fetchErr } = await dbClient
      .from('products')
      .select('*')
      .eq('id', input.productId)
      .single();

    if (fetchErr || !latestProduct) {
      throw new Error(fetchErr?.message || 'ไม่พบข้อมูลสินค้าในระบบ');
    }

    const qtyBefore = Number(latestProduct.quantity) || 0;
    const amount = Math.floor(input.quantity);

    let qtyAfter = qtyBefore;
    let qtyChange = 0;

    if (input.type === 'IN') {
      if (amount <= 0) throw new Error('จำนวนรับเข้าต้องมากกว่า 0');
      qtyAfter = qtyBefore + amount;
      qtyChange = amount;
    } else if (input.type === 'OUT') {
      if (amount <= 0) throw new Error('จำนวนเบิกจ่ายต้องมากกว่า 0');
      if (amount > qtyBefore) {
        throw new Error(`สต็อกคงเหลือไม่เพียงพอ (คงเหลือ ${qtyBefore} ${latestProduct.unit})`);
      }
      qtyAfter = qtyBefore - amount;
      qtyChange = -amount;
    } else {
      if (amount < 0) throw new Error('ยอดสต็อกต้องไม่ติดลบ');
      qtyAfter = amount;
      qtyChange = amount - qtyBefore;
    }

    const { data: updatedProduct, error: updateErr } = await dbClient
      .from('products')
      .update({ quantity: qtyAfter })
      .eq('id', input.productId)
      .select('*, categories(id, name)')
      .single();

    if (updateErr) {
      throw new Error(updateErr.message);
    }

    const { error: txErr } = await dbClient.from('stock_transactions').insert({
      product_id: input.productId,
      transaction_type: input.type,
      quantity_change: qtyChange,
      quantity_before: qtyBefore,
      quantity_after: qtyAfter,
      reference_no: input.referenceNo?.trim() || null,
      staff_name: input.staffName?.trim() || user?.email || 'พนักงานคลังสินค้า',
      note: input.note?.trim() || null,
    });

    if (txErr) {
      throw new Error(txErr.message);
    }

    await fetchAllData(true);
    return updatedProduct as Product;
  };

  // 7. Storage Upload (requires Authenticated user per SQL Policy)
  const uploadProductImage = async (file: File): Promise<string> => {
    const { data: sessionData } = await dbClient.auth.getSession();
    if (!sessionData.session) {
      throw new Error('AUTH_REQUIRED_FOR_UPLOAD');
    }

    const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${fileExt}`;
    const filePath = `items/${safeName}`;

    const { error: uploadError } = await dbClient.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const { data: publicUrlData } = dbClient.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .getPublicUrl(filePath);

    return publicUrlData.publicUrl;
  };

  // 8. Barcode / SKU Lookup
  const findProductByCode = useCallback(
    async (rawCode: string): Promise<Product | null> => {
      const code = rawCode.trim();
      if (!code) return null;

      // First check local cache for zero-latency hit, then confirm from DB
      const { data, error } = await dbClient
        .from('products')
        .select('*, categories(id, name)')
        .or(`barcode.eq.${code},sku.eq.${code}`)
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        return data as Product;
      }

      const fallback = products.find(
        (p) =>
          p.barcode.toLowerCase() === code.toLowerCase() ||
          p.sku.toLowerCase() === code.toLowerCase()
      );
      return fallback || null;
    },
    [products]
  );

  // 9. Seed Sample Inventory Data
  const seedSampleData = async (): Promise<number> => {
    const { data: catData, error: catErr } = await dbClient
      .from('categories')
      .upsert(
        [
          { name: 'อิเล็กทรอนิกส์และอุปกรณ์ไอที', description: 'อุปกรณ์คอมพิวเตอร์และเซ็นเซอร์' },
          { name: 'เครื่องมือช่างและฮาร์ดแวร์', description: 'เครื่องมือซ่อมบำรุงและอะไหล่' },
          { name: 'วัสดุสิ้นเปลืองและบรรจุภัณฑ์', description: 'กล่องพัสดุและเทปกาว' },
        ],
        { onConflict: 'name' }
      )
      .select('*');

    if (catErr) {
      const msg = catErr.message || '';
      if (
        catErr.code === '42P01' ||
        catErr.code === 'PGRST205' ||
        msg.includes('does not exist') ||
        msg.includes('schema cache')
      ) {
        setSchemaMissing(true);
        throw new Error('ยังไม่ได้สร้างตารางฐานข้อมูลใน Supabase กรุณากด "สคริปต์ SQL (Supabase)" แล้วนำไปรันใน SQL Editor ก่อน');
      }
      throw new Error(catErr.message);
    }

    const currentCats = (catData as Category[]) || categories;
    const catElec = currentCats.find((c) => c.name.includes('อิเล็กทรอนิกส์'))?.id || currentCats[0]?.id || null;
    const catTools = currentCats.find((c) => c.name.includes('เครื่องมือ'))?.id || currentCats[0]?.id || null;
    const catPack = currentCats.find((c) => c.name.includes('บรรจุภัณฑ์'))?.id || currentCats[0]?.id || null;

    const sampleProducts = [
      {
        sku: 'IT-SCN-001',
        barcode: '8850123400015',
        name: 'เครื่องสแกนบาร์โค้ดไร้สาย 2D/QR Handheld',
        description: 'รองรับการสแกน 1D/2D ผ่าน USB และ Bluetooth แบตเตอรี่ 2200mAh',
        category_id: catElec,
        unit: 'เครื่อง',
        quantity: 24,
        min_stock: 8,
        unit_price: 2450,
        location_code: 'A-01-01',
      },
      {
        sku: 'IT-PRN-002',
        barcode: '8850123400022',
        name: 'เครื่องพิมพ์สติ๊กเกอร์บาร์โค้ด Thermal 100x150mm',
        description: 'พิมพ์ความร้อนไม่ต้องใช้หมึก ความเร็ว 150mm/s',
        category_id: catElec,
        unit: 'เครื่อง',
        quantity: 5,
        min_stock: 6,
        unit_price: 3890,
        location_code: 'A-01-04',
      },
      {
        sku: 'HW-DRL-010',
        barcode: '8850123400107',
        name: 'สว่านไขควงไร้สาย Brushless 20V',
        description: 'ชุดพร้อมแบตเตอรี่ 2 ก้อน และแท่นชาร์จเร็ว',
        category_id: catTools,
        unit: 'ชุด',
        quantity: 14,
        min_stock: 5,
        unit_price: 3200,
        location_code: 'B-02-01',
      },
      {
        sku: 'PK-BOX-050',
        barcode: '8850123400503',
        name: 'กล่องลูกฟูก 5 ชั้น ขนาด M (30x40x20 ซม.)',
        description: 'แพ็คละ 20 ใบ แข็งแรงสำหรับส่งสินค้าหนัก',
        category_id: catPack,
        unit: 'แพ็ค',
        quantity: 65,
        min_stock: 20,
        unit_price: 340,
        location_code: 'C-01-02',
      },
      {
        sku: 'PK-LBL-088',
        barcode: '8850123400886',
        name: 'สติ๊กเกอร์ความร้อน Thermal Label 50x30mm (1,000 ดวง)',
        description: 'กันน้ำ กันรอยขีดข่วน สำหรับติดฉลากคลังสินค้า',
        category_id: catPack,
        unit: 'ม้วน',
        quantity: 0,
        min_stock: 15,
        unit_price: 95,
        location_code: 'C-02-05',
      },
    ];

    const { data: existingRows } = await dbClient
      .from('products')
      .select('sku, barcode');

    const existingSkus = new Set((existingRows || []).map((r) => String(r.sku).toLowerCase()));
    const existingBarcodes = new Set((existingRows || []).map((r) => String(r.barcode).toLowerCase()));

    const productsToInsert = sampleProducts.filter(
      (p) => !existingSkus.has(p.sku.toLowerCase()) && !existingBarcodes.has(p.barcode.toLowerCase())
    );

    if (productsToInsert.length === 0) {
      await fetchAllData(true);
      return 0;
    }

    const { data: insertedProducts, error } = await dbClient
      .from('products')
      .insert(productsToInsert)
      .select('*');

    if (error) {
      throw new Error(error.message);
    }

    if (insertedProducts && insertedProducts.length > 0) {
      const txRows = insertedProducts
        .filter((p) => p.quantity > 0)
        .map((p) => ({
          product_id: p.id,
          transaction_type: 'IN',
          quantity_change: p.quantity,
          quantity_before: 0,
          quantity_after: p.quantity,
          reference_no: 'PO-SEED-001',
          staff_name: user?.email || 'หัวหน้าคลังสินค้า',
          note: 'นำเข้าข้อมูลสินค้าตัวอย่างเริ่มต้น',
        }));

      if (txRows.length > 0) {
        await dbClient.from('stock_transactions').insert(txRows);
      }
    }

    await fetchAllData(true);
    return insertedProducts?.length || 0;
  };

  return {
    user,
    categories,
    products,
    transactions,
    loading,
    schemaMissing,
    errorMessage,
    realtimeState,
    lastRealtimeUpdate,
    fetchAllData,
    addProduct,
    updateProduct,
    deleteProduct,
    addCategory,
    deleteCategory,
    recordStockMovement,
    uploadProductImage,
    findProductByCode,
    seedSampleData,
  };
}
