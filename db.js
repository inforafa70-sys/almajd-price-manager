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

export async function getProducts() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result.filter(p => !p.deleted));
    req.onerror = () => reject(req.error);
  });
}

export async function saveProduct(product) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(product);
    tx.oncomplete = () => resolve(product);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteProduct(product) {
  // Keep a tombstone so a future cloud sync can propagate deletion.
  return saveProduct({ ...product, deleted: true, updatedAt: new Date().toISOString() });
}
