import { Suspense, lazy, useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { AlertCircle, LoaderCircle } from "lucide-react";
import { auth } from "../../lib/firebase";
import { isAdminUser } from "../../config/env";
import useAuthStore from "../../hooks/useAuthStore";
import AuthGate from "../../components/auth/AuthGate";
import StoreWizard from "../../components/onboarding/StoreWizard";
import AppHeader from "../../components/layout/AppHeader";
import AppSidebar from "../../components/layout/AppSidebar";
import { subscribeOrders, subscribeProducts } from "../../lib/storeData";
import { subscribeBusinessRecords } from "../../lib/businessData";
import { brand } from "../../config/brand";

const DashboardView = lazy(() => import("../../components/dashboard/DashboardView"));
const InventoryView = lazy(() => import("../../components/inventory/InventoryView"));
const OrdersView = lazy(() => import("../../components/orders/OrdersView"));
const StoreSettingsView = lazy(() => import("../../components/settings/StoreSettingsView"));
const BusinessModuleView = lazy(() => import("../../components/management/BusinessModuleView"));

export default function AdminWorkspace() {
  const { user, stores, loading, error: authError } = useAuthStore();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState("");
  const [creatingStore, setCreatingStore] = useState(false);
  const [continueAsOwner, setContinueAsOwner] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [dataState, setDataState] = useState({ storeId: "", products: [], orders: [], error: "", loading: false });
  const [notificationsState, setNotificationsState] = useState({ storeId: "", items: [] });

  const store = stores.find((item) => item.id === selectedStoreId) || stores[0];
  const currentData = dataState.storeId === store?.id ? dataState : { products: [], orders: [], error: "", loading: Boolean(store) };
  function selectStore(storeId) {
    setSelectedStoreId(storeId);
    if (user?.uid) localStorage.setItem(`kafila-store-${user.uid}`, storeId);
  }
  useEffect(() => {
    if (!store?.id) return undefined;
    const loaded = new Set();
    const errors = new Map();
    const formatErrors = () => [...new Set([...errors.values()].map((message) => String(message || "").trim()).filter(Boolean))].join(" ");
    const accept = (key) => (data) => {
      loaded.add(key);
      errors.delete(key);
      setDataState((previous) => ({
        storeId: store.id,
        products: key === "products" ? data : previous.storeId === store.id ? previous.products : [],
        orders: key === "orders" ? data : previous.storeId === store.id ? previous.orders : [],
        error: formatErrors(),
        loading: loaded.size < 2 && errors.size === 0,
      }));
    };
    const fail = (key) => (issue) => {
      loaded.add(key);
      errors.set(key, issue.message);
      setDataState((previous) => ({ ...previous, storeId: store.id, error: formatErrors(), loading: false }));
    };
    const stopProducts = subscribeProducts(store.id, accept("products"), fail("products"));
    const stopOrders = subscribeOrders(store.id, accept("orders"), fail("orders"));
    const stopNotifications = subscribeBusinessRecords(
      store.id,
      "notifications",
      (items) => setNotificationsState({ storeId: store.id, items }),
      () => {},
    );
    return () => { stopProducts(); stopOrders(); stopNotifications(); };
  }, [store?.id]);

  const savedNotifications = notificationsState.storeId === store?.id ? notificationsState.items.filter((item) => !item.archived) : [];
  const savedRelatedIds = new Set(savedNotifications.map((item) => item.relatedId).filter(Boolean));
  const unreadNotifications = savedNotifications.filter((item) => !item.read).length
    + currentData.products.filter((product) => !product.archived && Math.max(0, Number(product.stockQty || 0) - Number(product.reservedQty || 0)) <= 5 && !savedRelatedIds.has(product.id)).length
    + currentData.orders.filter((order) => order.status === "pending" && !savedRelatedIds.has(order.id)).length;

  if (loading) return <main className="loading-screen"><LoaderCircle className="spin" size={25} /><span>Opening your workspace…</span></main>;
  if (!user || (!user.emailVerified && !isAdminUser(user))) return <AuthGate error={authError} user={user} />;
  if (authError && !stores.length && !continueAsOwner) return <main className="loading-screen" role="alert"><AlertCircle size={20} /><div className="workspace-load-error"><span>We could not load your business workspaces: {authError}{authError.includes("Missing or insufficient permissions") ? " Check that the Firestore rules deployed to this Firebase project match firestore.rules in the app." : ""}</span>{authError.includes("Membership index query") && <><p>If you are setting up a new business, you can continue as its owner. If you are joining an existing team, ask the owner to deploy the current Firestore rules instead.</p><button className="button primary" type="button" onClick={() => setContinueAsOwner(true)}>Continue as a new business owner</button></>}</div></main>;
  if (!stores.length || creatingStore) return <StoreWizard user={user}
    onCancel={stores.length ? () => setCreatingStore(false) : undefined}
    onComplete={(storeId) => { setSelectedStoreId(storeId); setCreatingStore(false); }} />;
  return <div className="workspace app-shell" style={{ "--brand": store.brandColor || "#2563EB" }}>
    <AppSidebar store={store} active={activeTab} onNavigate={(tab) => { setActiveTab(tab); setSidebarOpen(false); }} mobileOpen={sidebarOpen}
      pendingCount={currentData.orders.filter((order) => order.status === "pending").length} />
    <div className="workspace-column">
    <AppHeader store={store} stores={stores} active={activeTab} onNavigate={setActiveTab}
      onSignOut={() => signOut(auth)} onSelectStore={selectStore}
      onCreateStore={() => setCreatingStore(true)} onToggleSidebar={() => setSidebarOpen((open) => !open)}
      onSearch={(value) => { setProductSearch(value); setActiveTab("inventory"); }}
      pendingCount={currentData.orders.filter((order) => order.status === "pending").length}
      unreadNotifications={unreadNotifications} user={user} />
    {authError && <p className="workspace-error"><AlertCircle size={16} />{authError}</p>}
    {currentData.error && <p className="workspace-error"><AlertCircle size={16} />{currentData.error}</p>}
    {currentData.loading && <div className="sync-status"><LoaderCircle size={13} className="spin" /> Syncing store records</div>}
    <main className="workspace-main">
      <Suspense fallback={<div className="sync-status">Loading workspace view</div>}>
        {activeTab === "dashboard" && <DashboardView products={currentData.products} orders={currentData.orders} onNavigate={setActiveTab} currency={store.currency || brand.currency} role={store.storeRole} />}
        {activeTab === "inventory" && <InventoryView storeId={store.id} products={currentData.products} searchTerm={productSearch} onSearch={setProductSearch} currency={store.currency || brand.currency} canManage={["Owner", "Manager", "Inventory Staff"].includes(store.storeRole)} />}
        {activeTab === "orders" && <OrdersView store={store} storeId={store.id} products={currentData.products} orders={currentData.orders} />}
        {activeTab === "settings" && <StoreSettingsView key={store.id} store={store} />}
        {!["dashboard", "inventory", "orders", "settings"].includes(activeTab) && <BusinessModuleView module={activeTab} storeId={store.id} products={currentData.products} orders={currentData.orders} store={store} currency={store.currency || brand.currency} user={user} onNavigate={setActiveTab} />}
      </Suspense>
    </main>
    <footer className="workspace-footer"><span>© {new Date().getFullYear()} {store.name} · Wholesale workspace</span><span>Private store data · English interface</span></footer>
    </div>
  </div>;
}
