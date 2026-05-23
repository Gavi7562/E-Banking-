import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Shell from "./components/Shell.jsx";
import LoginRegister from "./pages/LoginRegister.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import CustomerDashboard from "./pages/CustomerDashboard.jsx";
import TransactionsPage from "./pages/TransactionsPage.jsx";
import LoanPage from "./pages/LoanPage.jsx";
import ComplaintPage from "./pages/ComplaintPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import BalancePage from "./pages/BalancePage.jsx";
import PasswordFramePage from "./pages/PasswordFramePage.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import "./styles/app.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginRegister />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/password-update-frame" element={<PasswordFramePage />} />
            <Route element={<Shell />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<RoleDashboard />} />
              <Route path="/balance" element={<CustomerOnlyBalance />} />
              <Route path="/transactions" element={<TransactionsPage />} />
              <Route path="/loans" element={<LoanPage />} />
              <Route path="/complaints" element={<ComplaintPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);

function RoleDashboard() {
  const role = JSON.parse(localStorage.getItem("bank_user") || "{}").role;
  return role === "ADMIN" ? <AdminDashboard /> : <CustomerDashboard />;
}

function CustomerOnlyBalance() {
  const { user } = useAuth();
  return user?.role === "ADMIN" ? <Navigate to="/dashboard" replace /> : <BalancePage />;
}
