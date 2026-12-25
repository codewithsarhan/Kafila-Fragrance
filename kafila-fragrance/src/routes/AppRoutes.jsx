import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import StoreLayout from "../layouts/StoreLayout";
import AdminRoute from "./AdminRoute";
import Loader from "../components/common/Loader";

const AdminLayout = lazy(() => import("../layouts/AdminLayout"));
const Home = lazy(() => import("../pages/store/Home"));
const Shop = lazy(() => import("../pages/store/Shop"));
const ProductDetails = lazy(() => import("../pages/store/ProductDetails"));
const Checkout = lazy(() => import("../pages/store/Checkout"));
const TrackOrder = lazy(() => import("../pages/store/TrackOrder"));
const ContactOwner = lazy(() => import("../pages/store/ContactOwner"));
const AuthPage = lazy(() => import("../pages/store/AuthPage"));
const CustomerAccount = lazy(() => import("../pages/store/CustomerAccount"));
const Dashboard = lazy(() => import("../pages/admin/Dashboard"));
const ManageProducts = lazy(() => import("../pages/admin/ManageProducts"));
const ManageOrders = lazy(() => import("../pages/admin/ManageOrders"));
const StoreSettings = lazy(() => import("../pages/admin/StoreSettings"));
const CustomerMessages = lazy(() => import("../pages/admin/CustomerMessages"));

export default function AppRoutes() {
  return (
    <Suspense fallback={<Loader label="Opening Kafila Fragrance" />}>
      <Routes>
        <Route element={<StoreLayout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="product/:productId" element={<ProductDetails />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="account" element={<CustomerAccount />} />
          <Route path="track-order" element={<TrackOrder />} />
          <Route path="contact" element={<ContactOwner />} />
          <Route path="auth" element={<AuthPage />} />
        </Route>
        <Route path="track" element={<Navigate to="/track-order" replace />} />
        <Route path="admin/login" element={<Navigate to="/auth" replace />} />
        <Route element={<AdminRoute />}>
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<ManageProducts />} />
            <Route path="orders" element={<ManageOrders />} />
            <Route path="settings" element={<StoreSettings />} />
            <Route path="messages" element={<CustomerMessages />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}