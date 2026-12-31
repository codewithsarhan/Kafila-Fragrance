import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import StoreLayout from "../layouts/StoreLayout";
import AdminRoute from "./AdminRoute";
import Loader from "../components/common/Loader";

const Home = lazy(() => import("../pages/store/Home"));
const Shop = lazy(() => import("../pages/store/Shop"));
const ProductDetails = lazy(() => import("../pages/store/ProductDetails"));
const Checkout = lazy(() => import("../pages/store/Checkout"));
const CustomerOrders = lazy(() => import("../pages/store/CustomerOrders"));
const CustomerAccount = lazy(() => import("../pages/store/CustomerAccount"));
const AuthPage = lazy(() => import("../pages/store/AuthPage"));
const AdminLogin = lazy(() => import("../pages/admin/AdminLogin"));
const AdminDashboard = lazy(() => import("../pages/admin/AdminDashboard"));

export default function AppRoutes() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0B0B0D]"><Loader label="Opening Kafila Fragrance…" /></div>}>
      <Routes>
        <Route element={<StoreLayout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="product/:productId" element={<ProductDetails />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="orders" element={<CustomerOrders />} />
          <Route path="track-order" element={<Navigate to="/orders" replace />} />
          <Route path="account" element={<CustomerAccount />} />
          <Route path="auth" element={<AuthPage />} />
        </Route>

        <Route path="admin/login" element={<AdminLogin />} />
        <Route element={<AdminRoute />}>
          <Route path="admin" element={<AdminDashboard />} />
          <Route path="admin/*" element={<Navigate to="/admin" replace />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
