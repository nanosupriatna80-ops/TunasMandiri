import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import {
  LayoutDashboard, Truck, FileText, Receipt, Wallet, HandCoins,
  BarChart3, ArrowLeftRight, BookOpen, MapPin, Users, User as UserIcon,
  Users2, ShieldCheck, Settings as SettingsIcon, LogOut, Menu, X, ChevronDown
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";

const groups = [
  {
    title: "MENU UTAMA",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/ritase", label: "Transaksi Ritase", icon: Truck },
      { to: "/invoice", label: "Faktur / Invoice", icon: FileText },
      { to: "/rekapan", label: "Rekapan Tagihan", icon: Receipt },
      { to: "/piutang", label: "Piutang Pelanggan", icon: HandCoins },
    ],
  },
  {
    title: "MANAJEMEN KEUANGAN",
    items: [
      { to: "/biaya", label: "Biaya Operasional", icon: Wallet },
      { to: "/arus-kas", label: "Arus Kas", icon: ArrowLeftRight },
      { to: "/ledger", label: "Buku Besar", icon: BookOpen },
    ],
  },
  {
    title: "MASTER DATA",
    items: [
      { to: "/rute", label: "Rute Pengiriman", icon: MapPin },
      { to: "/pelanggan", label: "Data Pelanggan", icon: Users },
      { to: "/sopir", label: "Data Sopir", icon: UserIcon },
      { to: "/armada", label: "Data Armada", icon: Truck },
    ],
  },
  {
    title: "SISTEM",
    items: [
      { to: "/users", label: "User & Role", icon: Users2 },
      { to: "/audit", label: "Audit Log", icon: ShieldCheck },
      { to: "/settings", label: "Pengaturan", icon: SettingsIcon },
    ],
  },
];

function SidebarInner({ onNav }) {
  return (
    <div className="h-full flex flex-col bg-slate-900 text-slate-200 w-64">
      <div className="px-5 py-5 border-b border-slate-800 flex items-center gap-3">
        <div className="w-11 h-11 bg-white rounded-lg flex items-center justify-center overflow-hidden p-1 flex-shrink-0">
          <img src="https://customer-assets-4nw71qhi.emergentagent.net/job_tunas-logistik/artifacts/g0s6axoq_WhatsApp%20Image%202026-06-08%20at%2006.22.40.jpeg" alt="TM Logo" className="w-full h-full object-contain" />
        </div>
        <div>
          <div className="font-bold text-white text-sm leading-tight">PT TUNAS MANDIRI</div>
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Ekspedisi & Keuangan</div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto sidebar-scroll py-4 px-3 space-y-6">
        {groups.map((g) => (
          <div key={g.title}>
            <div className="text-[10px] text-slate-500 font-bold tracking-widest px-3 mb-2">{g.title}</div>
            <div className="space-y-0.5">
              {g.items.map((it) => (
                <NavLink
                  key={it.to} to={it.to} end={it.end}
                  onClick={onNav}
                  data-testid={`nav-${it.to.replace('/', '') || 'dashboard'}`}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors duration-150 ${
                      isActive ? "bg-emerald-600 text-white font-medium" : "text-slate-300 hover:bg-slate-800 hover:text-white"
                    }`}
                >
                  <it.icon className="w-4 h-4" strokeWidth={2} />
                  <span>{it.label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="px-4 py-3 border-t border-slate-800 text-[10px] text-slate-500">
        v1.0 · © 2026
      </div>
    </div>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);

  const doLogout = async () => { await logout(); nav("/login"); };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100">
      <aside className="hidden lg:flex flex-shrink-0">
        <SidebarInner />
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 flex-shrink-0 bg-white border-b border-slate-200 flex items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden" data-testid="sidebar-toggle">
                  <Menu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-64 border-0">
                <SidebarInner onNav={() => setOpen(false)} />
              </SheetContent>
            </Sheet>
            <div className="hidden md:block">
              <div className="text-xs text-slate-500">Selamat datang kembali,</div>
              <div className="font-semibold text-slate-800 text-sm">{user?.full_name || user?.email}</div>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-slate-100 transition-colors" data-testid="user-menu">
                <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-semibold text-sm">
                  {(user?.full_name || user?.email || "U").slice(0, 1).toUpperCase()}
                </div>
                <div className="hidden md:block text-left">
                  <div className="text-sm font-medium text-slate-800 leading-tight">{user?.full_name || "User"}</div>
                  <div className="text-xs text-slate-500 leading-tight capitalize">{user?.role?.replace('_', ' ')}</div>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>{user?.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={doLogout} data-testid="logout-btn">
                <LogOut className="w-4 h-4 mr-2" /> Keluar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="flex-1 overflow-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
