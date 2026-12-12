import { getCloudProducts, saveCloudProduct } from "./cloud";

const DB_NAME = "almajd-price-manager";
const STORE = "products";

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getAllLocalProducts() {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getProducts() {
  const products = await getAllLocalProducts();
  return products.filter(p => !p.deleted);
}

export async function saveProduct(product) {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");

    tx.objectStore(STORE).put(product);

    tx.oncomplete = () => resolve(product);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function deleteProduct(product) {
  return saveProduct({
    ...product,
    deleted: true,
    updatedAt: new Date().toISOString(),
    version: (product.version || 1) + 1
  });
}

// مزامنة المنتجات المحلية والسحابية
export async function syncProducts(userId) {
  if (!userId) {
    throw new Error("يجب تسجيل الدخول قبل المزامنة.");
  }

  if (!navigator.onLine) {
    throw new Error("لا يوجد اتصال بالإنترنت. ستبقى البيانات محفوظة محلياً.");
  }

  const localProducts = await getAllLocalProducts();
  const cloudProducts = await getCloudProducts(userId);

  const cloudMap = new Map(
    cloudProducts.map(product => [product.id, product])
  );

  const localMap = new Map(
    localProducts.map(product => [product.id, product])
  );

  // رفع المنتجات المحلية الجديدة أو الأحدث
  for (const local of localProducts) {
    const cloud = cloudMap.get(local.id);

    if (!cloud) {
      await saveCloudProduct(local, userId);
      continue;
    }

    const localTime = new Date(local.updatedAt || 0).getTime();
    const cloudTime = new Date(cloud.updatedAt || 0).getTime();

    if (localTime >= cloudTime) {
      await saveCloudProduct(local, userId);
    } else {
      await saveProduct(cloud);
    }
  }

  // تنزيل المنتجات الموجودة في السحابة فقط
  for (const cloud of cloudProducts) {
    if (!localMap.has(cloud.id)) {
      await saveProduct(cloud);
    }
  }

  return await getProducts();
}
