import React, { useEffect, useMemo, useState } from "react";
import { getProducts, saveProduct, deleteProduct, syncProducts } from "./db";
import { supabase } from "./supabase";
import { onAuthChange, signOut } from "./auth";
import Auth from "./Auth";

const uid = () =>
  globalThis.crypto?.randomUUID?.() ||
  `${Date.now()}-${Math.random()}`;

const blank = {
  name: "",
  buyPrice: "",
  sellPrice: "",
  unit: "قطعة",
  category: ""
};

const words = {
  ar: {
    title: "Almajd Price Manager",
    subtitle: "إدارة المنتجات والأسعار",
    add: "إضافة صنف",
    edit: "تعديل الصنف",
    name: "اسم الصنف",
    buy: "سعر الدخول",
    sell: "سعر البيع",
    unit: "الوحدة",
    category: "القسم / الماركة",
    save: "حفظ",
    cancel: "إلغاء",
    search: "ابحث عن صنف...",
    product: "الصنف",
    profit: "الربح",
    actions: "الإجراءات",
    empty: "لا توجد أصناف بعد. أضف أول صنف.",
    delete: "حذف",
    change: "تعديل",
    voice: "إملاء صوتي",
    listening: "أستمع الآن...",
    count: "عدد الأصناف",
    confirmDelete: "هل تريد حذف هذا الصنف؟",
    noVoice: "الإملاء الصوتي غير مدعوم. جرّب Chrome.",
    all: "كل الأقسام",
    login: "يرجى تسجيل الدخول",
    local: "محفوظ على هذا الجهاز",
    synced: "تمت المزامنة مع السحابة",
    offline: "غير متصل بالإنترنت - الحفظ محلي",
    syncError: "تعذرت المزامنة. بياناتك محفوظة محلياً.",
    logout: "تسجيل الخروج"
  },
  de: {
    title: "Almajd Price Manager",
    subtitle: "Produkte und Preise verwalten",
    add: "Produkt hinzufügen",
    edit: "Produkt bearbeiten",
    name: "Produktname",
    buy: "Einkaufspreis",
    sell: "Verkaufspreis",
    unit: "Einheit",
    category: "Kategorie / Marke",
    save: "Speichern",
    cancel: "Abbrechen",
    search: "Produkt suchen...",
    product: "Produkt",
    profit: "Gewinn",
    actions: "Aktionen",
    empty: "Noch keine Produkte vorhanden.",
    delete: "Löschen",
    change: "Bearbeiten",
    voice: "Spracheingabe",
    listening: "Ich höre zu...",
    count: "Produktanzahl",
    confirmDelete: "Dieses Produkt löschen?",
    noVoice: "Spracheingabe wird nicht unterstützt. Versuchen Sie Chrome.",
    all: "Alle Kategorien",
    login: "Bitte anmelden",
    local: "Auf diesem Gerät gespeichert",
    synced: "Mit der Cloud synchronisiert",
    offline: "Offline - lokal gespeichert",
    syncError: "Synchronisierung fehlgeschlagen. Lokal gespeichert.",
    logout: "Abmelden"
  }
};

export default function App() {
  const [lang, setLang] = useState("ar");
  const t = words[lang];

  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("");
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState("local");

  async function refreshLocal() {
    const data = await getProducts();
    setProducts(data);
  }

  async function runSync(currentUser) {
    if (!currentUser || !navigator.onLine) {
      setSyncStatus("offline");
      return;
    }

    try {
      setSyncStatus("syncing");
      const data = await syncProducts(currentUser.id);
      setProducts(data);
      setSyncStatus("synced");
    } catch (error) {
      console.error("Sync error:", error);
      setSyncStatus("error");
    }
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        await refreshLocal();

        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (active) {
          const currentUser = data.session?.user || null;
          setUser(currentUser);
          setAuthLoading(false);

          if (currentUser) {
            await runSync(currentUser);
          }
        }
      } catch (error) {
        console.error(error);
        if (active) {
          setNotice("تعذر تحميل البيانات.");
          setAuthLoading(false);
        }
      }
    }

    initialize();

    const { data: authListener } = onAuthChange(
      async (_event, session) => {
        if (!active) return;

        const currentUser = session?.user || null;
        setUser(currentUser);
        setAuthLoading(false);

        if (currentUser) {
          await runSync(currentUser);
        } else {
          setSyncStatus("local");
        }
      }
    );

    const handleOnline = () => {
      if (user) runSync(user);
    };

    window.addEventListener("online", handleOnline);

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
      window.removeEventListener("online", handleOnline);
    };
  }, [user?.id]);

  const filtered = useMemo(
    () =>
      products.filter(p =>
        `${p.name} ${p.category || ""}`
          .toLowerCase()
          .includes(query.toLowerCase())
      ),
    [products, query]
  );

  const totalProfit = products.reduce(
    (sum, p) =>
      sum + (Number(p.sellPrice) - Number(p.buyPrice)),
    0
  );

  function openNew() {
    setEditing(null);
    setForm(blank);
    setShowForm(true);
    setNotice("");
  }

  function openEdit(p) {
    setEditing(p.id);
    setForm({
      name: p.name,
      buyPrice: String(p.buyPrice),
      sellPrice: String(p.sellPrice),
      unit: p.unit || "قطعة",
      category: p.category || ""
    });
    setShowForm(true);
    setNotice("");
  }

  async function submit(e) {
    e.preventDefault();

    if (!form.name.trim() ||
        form.buyPrice === "" ||
        form.sellPrice === "") return;

    const previous = products.find(p => p.id === editing);

    const item = {
      id: editing || uid(),
      name: form.name.trim(),
      buyPrice: Number(form.buyPrice),
      sellPrice: Number(form.sellPrice),
      unit: form.unit.trim() || "قطعة",
      category: form.category.trim(),
      createdAt: previous?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deleted: false,
      version: (previous?.version || 0) + 1
    };

    try {
      await saveProduct(item);
      await refreshLocal();

      setShowForm(false);
      setForm(blank);
      setEditing(null);

      setNotice(
        lang === "ar"
          ? "تم الحفظ على الجهاز."
          : "Lokal gespeichert."
      );

      if (user && navigator.onLine) {
        await runSync(user);
      } else {
        setSyncStatus("offline");
      }
    } catch (error) {
      console.error(error);
      setNotice("تعذر حفظ المنتج.");
    }
  }

  async function remove(p) {
    if (!confirm(t.confirmDelete)) return;

    try {
      await deleteProduct(p);
      await refreshLocal();

      if (user && navigator.onLine) {
        await runSync(user);
      }
    } catch (error) {
      console.error(error);
      setNotice("تعذر حذف المنتج.");
    }
  }

  async function handleLogout() {
    try {
      await signOut();
      setUser(null);
      setProducts([]);
      setNotice("");
    } catch (error) {
      setNotice(error.message);
    }
  }

  function dictate(field) {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setNotice(t.noVoice);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang === "ar" ? "ar" : "de-DE";
    recognition.interimResults = false;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);

    recognition.onerror = () => {
      setListening(false);
      setNotice(t.noVoice);
    };

    recognition.onresult = event => {
      const spoken = event.results[0][0].transcript;

      setForm(old => ({
        ...old,
        [field]:
          field === "name" || field === "category"
            ? spoken
            : spoken.replace(",", ".").replace(/[^\d.]/g, "")
      }));
    };

    recognition.start();
  }

  if (authLoading) {
    return <main className="app">يرجى الانتظار...</main>;
  }

  if (!user) {
    return (
      <div>
        <div style={{ textAlign: "left", padding: 12 }}>
          <button
            className="lang"
            onClick={() => setLang(lang === "ar" ? "de" : "ar")}
          >
            {lang === "ar" ? "Deutsch" : "العربية"}
          </button>
        </div>
        <Auth onLogin={setUser} />
      </div>
    );
  }

  return (
    <main
      className={lang === "ar" ? "app rtl" : "app ltr"}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      <header className="topbar">
        <div>
          <div className="brand">ALMAJD</div>
          <h1>{t.title}</h1>
          <p>{t.subtitle}</p>
          <small>{user.email}</small>
        </div>

        <div>
          <button
            className="lang"
            onClick={() => setLang(lang === "ar" ? "de" : "ar")}
          >
            {lang === "ar" ? "Deutsch" : "العربية"}
          </button>
          <button className="secondary" onClick={handleLogout}>
            {t.logout}
          </button>
        </div>
      </header>

      <section className="summary">
        <div className="summary-card">
          <span>{t.count}</span>
          <strong>{products.length}</strong>
        </div>

        <div className="summary-card">
          <span>
            {lang === "ar"
              ? "مجموع الربح للوحدة لكل الأصناف"
              : "Gewinnsumme je Einheit"}
          </span>
          <strong>{totalProfit.toFixed(2)} €</strong>
        </div>

        <div className="sync-state">
          <span className="dot"></span>
          {syncStatus === "synced"
            ? t.synced
            : syncStatus === "syncing"
              ? "جارٍ المزامنة..."
              : syncStatus === "error"
                ? t.syncError
                : syncStatus === "offline"
                  ? t.offline
                  : t.local}
        </div>
      </section>

      <section className="toolbar">
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={t.search}
        />
        <button className="primary" onClick={openNew}>
          ＋ {t.add}
        </button>
      </section>

      {notice && <div className="notice">{notice}</div>}

      {showForm && (
        <section className="panel">
          <h2>{editing ? t.edit : t.add}</h2>

          <form onSubmit={submit}>
            <label>
              {t.name}
              <div className="voice-row">
                <input
                  autoFocus
                  value={form.name}
                  onChange={e =>
                    setForm({ ...form, name: e.target.value })
                  }
                  required
                />
                <button
                  type="button"
                  className="voice"
                  onClick={() => dictate("name")}
                >
                  🎙 {t.voice}
                </button>
              </div>
            </label>

            <div className="two">
              <label>
                {t.buy}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.buyPrice}
                  onChange={e =>
                    setForm({ ...form, buyPrice: e.target.value })
                  }
                  required
                />
              </label>

              <label>
                {t.sell}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.sellPrice}
                  onChange={e =>
                    setForm({ ...form, sellPrice: e.target.value })
                  }
                  required
                />
              </label>
            </div>

            <div className="two">
              <label>
                {t.unit}
                <input
                  value={form.unit}
                  onChange={e =>
                    setForm({ ...form, unit: e.target.value })
                  }
                />
              </label>

              <label>
                {t.category}
                <div className="voice-row">
                  <input
                    value={form.category}
                    onChange={e =>
                      setForm({ ...form, category: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="voice"
                    onClick={() => dictate("category")}
                  >
                    🎙
                  </button>
                </div>
              </label>
            </div>

            <div className="live-profit">
              {t.profit}:{" "}
              <b>
                {(
                  Number(form.sellPrice || 0) -
                  Number(form.buyPrice || 0)
                ).toFixed(2)} €
              </b>
            </div>

            {listening && (
              <div className="notice">{t.listening}</div>
            )}

            <div className="form-actions">
              <button className="primary" type="submit">
                {t.save}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setShowForm(false)}
              >
                {t.cancel}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="products">
        <div className="section-title">
          <h2>
            {lang === "ar" ? "قائمة المنتجات" : "Produktliste"}
          </h2>
          <span>{filtered.length}</span>
        </div>

        {filtered.length === 0 ? (
          <div className="empty">{t.empty}</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.product}</th>
                  <th>{t.buy}</th>
                  <th>{t.sell}</th>
                  <th>{t.profit}</th>
                  <th>{t.actions}</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map(p => (
                  <tr key={p.id}>
                    <td>
                      <b>{p.name}</b>
                      <small>
                        {[p.category, p.unit].filter(Boolean).join(" · ")}
                      </small>
                    </td>

                    <td>{Number(p.buyPrice).toFixed(2)} €</td>
                    <td>{Number(p.sellPrice).toFixed(2)} €</td>

                    <td
                      className={
                        Number(p.sellPrice) - Number(p.buyPrice) >= 0
                          ? "positive"
                          : "negative"
                      }
                    >
                      {(Number(p.sellPrice) - Number(p.buyPrice)).toFixed(2)} €
                    </td>

                    <td>
                      <div className="row-actions">
                        <button onClick={() => openEdit(p)}>
                          {t.change}
                        </button>
                        <button
                          className="danger"
                          onClick={() => remove(p)}
                        >
                          {t.delete}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <footer>
        Almajd Price Manager ·{" "}
        {lang === "ar" ? "نسخة أولية" : "Erste Version"}
      </footer>
    </main>
  );
}
