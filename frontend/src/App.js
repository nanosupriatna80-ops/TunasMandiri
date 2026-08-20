import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { Toaster } from "@/components/ui/sonner";
import AppLayout from "@/components/AppLayout";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Ritase from "@/pages/Ritase";
import Invoices from "@/pages/Invoices";
import InvoicePrint from "@/pages/InvoicePrint";
import Receivables from "@/pages/Receivables";
import { Pelanggan, Sopir, Armada, Rute } from "@/pages/Masters";
import { Expenses, CashFlow, Ledger } from "@/pages/Finance";
import { Rekapan, Users, AuditLog, Settings } from "@/pages/System";
import "@/App.css";

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-500">Memuat...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-right" richColors />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/invoice/:id" element={<Protected><InvoicePrint /></Protected>} />
          <Route element={<Protected><AppLayout /></Protected>}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/ritase" element={<Ritase />} />
            <Route path="/invoice" element={<Invoices />} />
            <Route path="/rekapan" element={<Rekapan />} />
            <Route path="/piutang" element={<Receivables />} />
            <Route path="/biaya" element={<Expenses />} />
            <Route path="/arus-kas" element={<CashFlow />} />
            <Route path="/ledger" element={<Ledger />} />
            <Route path="/pelanggan" element={<Pelanggan />} />
            <Route path="/sopir" element={<Sopir />} />
            <Route path="/armada" element={<Armada />} />
            <Route path="/rute" element={<Rute />} />
            <Route path="/users" element={<Users />} />
            <Route path="/audit" element={<AuditLog />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
