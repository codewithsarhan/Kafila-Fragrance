import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Boxes, CircleDollarSign, PackageCheck, ShoppingBag } from "lucide-react";
import FitNumber from "../ui/FitNumber";
import { formatCurrency, formatNumber, asDate, multiplyMoney, sumMoney } from "../../lib/format";

function chartData(orders, range) {
  const now = new Date();
  const buckets = range === "Daily" ? 7 : range === "Weekly" ? 8 : 6;
  const rows = Array.from({ length: buckets }, (_, index) => {
    const date = new Date(now);
    if (range === "Daily") date.setDate(now.getDate() - (buckets - index - 1));
    if (range === "Weekly") date.setDate(now.getDate() - (buckets - index - 1) * 7);
    if (range === "Monthly") date.setMonth(now.getMonth() - (buckets - index - 1), 1);
    const start = new Date(date);
    const end = new Date(date);
    if (range === "Daily") { start.setHours(0, 0, 0, 0); end.setHours(23, 59, 59, 999); }
    if (range === "Weekly") { start.setDate(start.getDate() - start.getDay()); start.setHours(0, 0, 0, 0); end.setDate(start.getDate() + 6); end.setHours(23, 59, 59, 999); }
    if (range === "Monthly") { start.setDate(1); start.setHours(0, 0, 0, 0); end.setMonth(start.getMonth() + 1, 0); end.setHours(23, 59, 59, 999); }
    return { start, end, label: range === "Daily" ? start.toLocaleDateString("en", { weekday: "short" }) : range === "Weekly" ? `Week ${index + 1}` : start.toLocaleDateString("en", { month: "short" }), sales: 0 };
  });
  orders.filter((order) => (order.status === "approved" || order.status === "completed") && order.orderType !== "tester").forEach((order) => {
    const date = asDate(order.resolvedAt || order.createdAt);
    if (!date) return;
    const bucket = rows.find((row) => date >= row.start && date <= row.end);
    if (bucket) bucket.sales = sumMoney([bucket.sales, order.totalAmount]);
  });
  return rows;
}

export default function DashboardView({ products, orders, onNavigate, currency = "USD", role, canManageInventory }) {
  const [range, setRange] = useState("Daily");
  const activeProducts = useMemo(() => products.filter((item) => !item.archived), [products]);
  const revenueOrders = useMemo(() => orders.filter((item) => (item.status === "approved" || item.status === "completed") && item.orderType !== "tester"), [orders]);
  const metrics = useMemo(() => ({
    stock: activeProducts.reduce((sum, item) => sum + Number(item.initialStockQty || 0), 0),
    value: sumMoney(activeProducts.map((item) => multiplyMoney(item.unitPrice, item.stockQty))),
    revenue: sumMoney(revenueOrders.map((item) => item.totalAmount)),
    remaining: activeProducts.reduce((sum, item) => sum + Number(item.stockQty || 0), 0),
  }), [activeProducts, revenueOrders]);
  const data = useMemo(() => chartData(orders, range), [orders, range]);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning." : hour < 18 ? "Good afternoon." : "Good evening.";
  const canManage = canManageInventory ?? (role ? ["Owner", "Manager", "Inventory Staff"].includes(role) : true);
  const cards = [
    { title: "Total stock received", value: metrics.stock, label: "units received", icon: Boxes, tone: "sand" },
    { title: "Inventory value", value: metrics.value, label: "current stock value", icon: CircleDollarSign, tone: "blue", monetary: true },
    { title: "Total sales revenue", value: metrics.revenue, label: "approved & completed orders", icon: ShoppingBag, tone: "green", monetary: true },
    { title: "Remaining stock", value: metrics.remaining, label: "units in inventory", icon: PackageCheck, tone: "rose" },
  ];
  return <section className="page-content">
    <div className="page-heading"><div><p className="eyebrow">YOUR BUSINESS, AT A GLANCE</p><h1>{greeting}</h1><p className="subtle">Here’s how your store is doing today.</p></div>{canManage && <button type="button" className="button primary" onClick={() => onNavigate("inventory")}><PackageCheck size={16} /> Add inventory</button>}</div>
    <div className="metric-grid">{cards.map(({ title, value, label, icon: Icon, tone, monetary }) => <article className="metric-card" key={title}><div className={`metric-icon ${tone}`}><Icon size={18} /></div><p>{title}</p><FitNumber value={value} exactValue={monetary ? formatCurrency(value, currency) : formatNumber(value)} /><small>{label}</small></article>)}</div>
    <div className="dashboard-grid">
      <section className="panel sales-panel"><div className="panel-title"><div><p className="eyebrow">REVENUE</p><h2>Sales trend</h2></div><div className="segmented">{["Daily", "Weekly", "Monthly"].map((item) => <button type="button" className={range === item ? "selected" : ""} key={item} onClick={() => setRange(item)}>{item}</button>)}</div></div>
        <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}><defs><linearGradient id="salesFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#2563EB" stopOpacity={0.22} /><stop offset="95%" stopColor="#2563EB" stopOpacity={0.015} /></linearGradient></defs><CartesianGrid stroke="#DCE5F0" vertical={false} /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 10 }} tickFormatter={(value) => value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value} width={36} /><Tooltip formatter={(value) => formatCurrency(value, currency)} contentStyle={{ border: "1px solid #DCE5F0", borderRadius: 10, background: "#FFFFFF" }} /><Area type="monotone" dataKey="sales" stroke="#2563EB" strokeWidth={2.5} fill="url(#salesFill)" activeDot={{ r: 5, fill: "#2563EB" }} /></AreaChart></ResponsiveContainer></div>
      </section>
      <section className="panel attention-panel"><div className="panel-title"><div><p className="eyebrow">ORDER FLOW</p><h2>Needs attention</h2></div></div>
        <div className="attention-stat"><span className="attention-icon blue"><ArrowUpRight size={17} /></span><span><strong>{orders.filter((order) => order.status === "pending").length} pending</strong><small>Orders awaiting a decision</small></span></div>
        <div className="attention-stat"><span className="attention-icon green"><ArrowDownRight size={17} /></span><span><strong>{orders.filter((order) => order.status === "completed").length} completed</strong><small>Orders completed</small></span></div>
        <button type="button" className="text-button" onClick={() => onNavigate("orders")}>Open order desk <span>→</span></button>
      </section>
    </div>
    <section className="panel recent-panel"><div className="panel-title"><div><p className="eyebrow">LATEST ACTIVITY</p><h2>Recent orders</h2></div><button className="text-button" type="button" onClick={() => onNavigate("orders")}>All orders →</button></div>
      {orders.slice(0, 4).map((order) => <div className="recent-row" key={order.id}><div className="recent-avatar">{(order.buyerName || "B").slice(0, 1).toUpperCase()}</div><div className="recent-buyer"><strong>{order.buyerName || "Buyer"}</strong><small>{order.receiptNo}</small></div><span className={`status-pill ${order.status}`}>{order.status}</span><strong className="recent-total">{formatCurrency(order.totalAmount, currency)}</strong></div>)}
      {!orders.length && <div className="empty-state compact"><ShoppingBag size={21} /><p>Your new orders will appear here.</p></div>}
    </section>
  </section>;
}
