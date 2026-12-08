import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';

// ใช้ชื่อตัวแปร dbClient แทนคำว่า supabase เพื่อไม่ให้ชนกับชื่อ Library หลัก
export const dbClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

export const PRODUCT_IMAGES_BUCKET = 'product-images';
