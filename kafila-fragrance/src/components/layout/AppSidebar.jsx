import { useState } from "react";
import {
  Activity, BarChart3, Bell, Boxes, ChevronLeft, ChevronRight, CircleDollarSign,
  ClipboardList, CreditCard, LayoutDashboard, Package, ReceiptText, Settings2,
  ShoppingCart, Truck, Users, WalletCards,
} from "lucide-react";
import { brand } from "../../config/brand";

const groups = [
  { title: "Main", items: [["Dashboard", "dashboard", LayoutDashboard]] },
  { title: "Operations", items: [["Products", "inventory", Package], ["Inventory", "stock", Boxes], ["Orders", "orders", ShoppingCart], ["Customers", "customers", Users], ["Suppliers", "suppliers", Truck], ["Purchases", "purchases", ClipboardList]] },
  { title: "Finance", items: [["Payments", "payments", CreditCard], ["Credit accounts", "credit", WalletCards], ["Expenses", "expenses", CircleDollarSign], ["Receipts", "receipts", ReceiptText]] },
  { title: "Insights", items: [["Reports and analytics", "reports", BarChart3]] },
  { title: "Management", items: [["Staff", "staff", Users], ["Notifications", "notifications", Bell], ["Activity history", "activity", Activity], ["Settings", "settings", Settings2]] },
];

export default function AppSidebar({ store, active, onNavigate, pendingCount, mobileOpen = false }) {
  const [collapsed, setCollapsed] = useState(false);
  const roleItems = {
    Owner: null,
    Manager: null,
    "Sales Staff": new Set(["dashboard", "inventory", "orders", "customers", "notifications"]),
    "Inventory Staff": new Set(["dashboard", "inventory", "stock", "suppliers", "purchases", "notifications"]),
    Accountant: new Set(["dashboard", "inventory", "payments", "credit", "expenses", "receipts", "reports", "notifications", "activity"]),
  };
  const allowedItems = roleItems[store.storeRole] || roleItems["Sales Staff"];
  const visibleGroups = groups.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      (!allowedItems || allowedItems.has(item[1]))
      && (item[1] !== "staff" || store.storeRole === "Owner")
      && (item[1] !== "settings" || store.storeRole === "Owner")),
  }));
  return <aside className={`app-sidebar ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}>
    <button className="sidebar-brand" type="button" onClick={() => onNavigate("dashboard")} title={`${brand.name} dashboard`}>
      <span className="sidebar-mark">{brand.name.slice(0, 1).toUpperCase()}</span><span className="sidebar-brand-copy"><strong>{brand.name}</strong><small>BUSINESS PLATFORM</small></span>
    </button>
    <div className="sidebar-store">
      {store.logoUrl ? <img src={store.logoUrl} alt="" loading="lazy" /> : <span className="sidebar-store-mark">{(store.name || "B").slice(0, 1).toUpperCase()}</span>}
      <span className="sidebar-store-copy"><strong title={store.name}>{store.name}</strong><small>{store.category || "Business workspace"}</small></span>
    </div>
    <nav className="sidebar-nav" aria-label="Business workspace">
      {visibleGroups.map((group) => <section className="sidebar-group" key={group.title}>
        <p>{group.title}</p>
        {group.items.map(([label, key, Icon]) => <button key={key} type="button" title={collapsed ? label : undefined} className={active === key ? "active" : ""} onClick={() => onNavigate(key)}>
          <Icon size={17} /><span>{label}</span>{key === "orders" && pendingCount > 0 && <b>{pendingCount}</b>}
        </button>)}
      </section>)}
    </nav>
    <button className="sidebar-collapse" type="button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}<span>{collapsed ? "Expand menu" : "Collapse menu"}</span></button>
  </aside>;
}
