import { supabase } from "./supabase";

// تحويل المنتج من صيغة التطبيق إلى صيغة قاعدة البيانات
function toCloudProduct(product, userId) {
  return {
    id: product.id,
    user_id: userId,
    name: product.name,
    purchase_price: Number(product.buyPrice) || 0,
    sale_price: Number(product.sellPrice) || 0,
    unit: product.unit || "قطعة",
    category: product.category || "",
    created_at: product.createdAt || new Date().toISOString(),
    updated_at: product.updatedAt || new Date().toISOString(),
    deleted_at: product.deleted
      ? (product.updatedAt || new Date().toISOString())
      : null,
    version: product.version || 1,
  };
}

// تحويل المنتج من قاعدة البيانات إلى صيغة التطبيق
function fromCloudProduct(product) {
  return {
    id: product.id,
    name: product.name,
    buyPrice: product.purchase_price,
    sellPrice: product.sale_price,
    unit: product.unit,
    category: product.category,
    createdAt: product.created_at,
    updatedAt: product.updated_at,
    deleted: Boolean(product.deleted_at),
    version: product.version || 1,
  };
}

// جلب جميع منتجات المستخدم، بما فيها علامات الحذف
export async function getCloudProducts(userId) {
  if (!userId) throw new Error("User ID is required");

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("user_id", userId);

  if (error) throw error;

  return (data || []).map(fromCloudProduct);
}

// حفظ منتج في السحابة
export async function saveCloudProduct(product, userId) {
  if (!userId) throw new Error("User ID is required");

  const cloudProduct = toCloudProduct(product, userId);

  const { data, error } = await supabase
    .from("products")
    .upsert(cloudProduct, { onConflict: "id" })
    .select()
    .single();

  if (error) throw error;

  return fromCloudProduct(data);
}
