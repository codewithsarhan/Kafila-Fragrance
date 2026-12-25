import { Bell, ChevronDown, LogOut, Menu, Plus, Search, Store } from "lucide-react";

export default function AppHeader({ store, stores, onSignOut, onSelectStore, onCreateStore, onToggleSidebar, onSearch, onNavigate, unreadNotifications = 0, user }) {
  return <header className="app-header">
    <button className="mobile-menu" type="button" aria-label="Toggle navigation" onClick={() => onToggleSidebar?.()}><Menu size={20} /></button>
    <form className="global-search" onSubmit={(event) => { event.preventDefault(); onSearch?.(event.currentTarget.elements.namedItem("global-search").value); }}><Search size={16} /><input name="global-search" placeholder="Search products and SKU" aria-label="Search products and SKU" /><kbd>Enter</kbd></form>
    <div className="header-tools">
      <button className="icon-action header-notifications" type="button" title="Notifications" aria-label={unreadNotifications > 0 ? `Notifications (${unreadNotifications} unread)` : "Notifications"} onClick={() => onNavigate?.("notifications")}>
        <Bell size={17} />
        {unreadNotifications > 0 && <b className="header-bell-badge">{unreadNotifications > 99 ? "99+" : unreadNotifications}</b>}
      </button>
      {stores.length > 1 && <label className="store-switch"><Store size={15} /><select aria-label="Selected store" value={store?.id || ""} onChange={(e) => onSelectStore(e.target.value)}>{stores.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><ChevronDown size={12} /></label>}
      {store?.storeRole === "Owner" && <button className="button secondary small add-store-button" type="button" onClick={onCreateStore} aria-label="Add business workspace"><Plus size={14} /> Add business</button>}
      <span className="user-chip">{user?.displayName?.slice(0, 1) || user?.email?.slice(0, 1) || "U"}</span>
      <button className="icon-action" type="button" title="Sign out" aria-label="Sign out" onClick={onSignOut}><LogOut size={17} /></button>
    </div>
  </header>;
}
