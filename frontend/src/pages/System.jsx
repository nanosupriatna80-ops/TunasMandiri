import { useEffect, useMemo, useState } from "react";
import { api, formatIDR, formatDateID } from "@/lib/tm";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, DataTable, StatusBadge, SearchBar } from "@/components/DataUI";

export function Rekapan() {
  const [invs, setInvs] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [cust, setCust] = useState("all");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    Promise.all([api.get("/invoices"), api.get("/customers")]).then(([i, c]) => { setInvs(i.data); setCustomers(c.data); });
  }, []);
  const custMap = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers]);
  const filtered = invs.filter((r) => (cust === "all" || r.cust_id === cust) && (status === "all" || r.status === status));
  const totalInv = filtered.reduce((s, r) => s + r.grand_total, 0);
  const totalPaid = filtered.reduce((s, r) => s + r.paid_amount, 0);
  const totalOut = filtered.reduce((s, r) => s + r.outstanding, 0);

  return (
    <div className="space-y-5">
      <PageHeader title="Rekapan Tagihan Customer" subtitle="Filter dan cetak rekapan invoice per customer" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 border border-slate-200"><div className="text-xs uppercase font-bold text-slate-500">Jumlah Invoice</div><div className="text-2xl font-bold mt-1">{filtered.length}</div></Card>
        <Card className="p-4 border border-blue-200 bg-blue-50/40"><div className="text-xs uppercase font-bold text-blue-700">Total Tagihan</div><div className="text-xl font-bold mt-1">{formatIDR(totalInv)}</div></Card>
        <Card className="p-4 border border-emerald-200 bg-emerald-50/40"><div className="text-xs uppercase font-bold text-emerald-700">Total Lunas</div><div className="text-xl font-bold mt-1">{formatIDR(totalPaid)}</div></Card>
        <Card className="p-4 border border-amber-200 bg-amber-50/40"><div className="text-xs uppercase font-bold text-amber-700">Total Sisa</div><div className="text-xl font-bold mt-1">{formatIDR(totalOut)}</div></Card>
      </div>
      <Card className="border border-slate-200">
        <div className="p-4 border-b flex gap-3 flex-wrap">
          <Select value={cust} onValueChange={setCust}>
            <SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Semua Customer</SelectItem>{customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.nama}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="issued">Terbit</SelectItem>
              <SelectItem value="partially_paid">Sebagian</SelectItem>
              <SelectItem value="paid">Lunas</SelectItem>
            </SelectContent>
          </Select>
          <button onClick={() => window.print()} className="ml-auto text-sm px-3 py-1.5 bg-slate-800 text-white rounded-md hover:bg-slate-900 no-print" data-testid="print-rekapan">Cetak</button>
        </div>
        <DataTable
          rows={filtered} testId="rekapan-table"
          columns={[
            { key: "invoice_no", label: "No Invoice", render: (r) => <span className="font-mono font-semibold">{r.invoice_no}</span> },
            { key: "cust", label: "Customer", render: (r) => custMap[r.cust_id]?.nama || "-" },
            { key: "invoice_date", label: "Tanggal", render: (r) => formatDateID(r.invoice_date) },
            { key: "sj", label: "# SJ", render: (r) => r.shipment_ids?.length || 0 },
            { key: "grand", label: "Total", className: "text-right", render: (r) => formatIDR(r.grand_total) },
            { key: "paid", label: "Lunas", className: "text-right", render: (r) => formatIDR(r.paid_amount) },
            { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
          ]}
        />
      </Card>
    </div>
  );
}

export function Users() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get("/users").then((r) => setRows(r.data)); }, []);
  return (
    <div className="space-y-5">
      <PageHeader title="User & Role" subtitle="Daftar pengguna sistem" />
      <Card className="border border-slate-200">
        <DataTable
          rows={rows} testId="users-table"
          columns={[
            { key: "username", label: "Username" },
            { key: "email", label: "Email" },
            { key: "full_name", label: "Nama Lengkap" },
            { key: "role", label: "Role", render: (r) => <span className="capitalize">{r.role.replace('_', ' ')}</span> },
            { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
            { key: "last_login_at", label: "Login Terakhir", render: (r) => r.last_login_at ? formatDateID(r.last_login_at) : "-" },
          ]}
        />
      </Card>
    </div>
  );
}

export function AuditLog() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  useEffect(() => { api.get("/audit-logs").then((r) => setRows(r.data)); }, []);
  const filtered = rows.filter((r) => !q || `${r.action} ${r.module} ${r.user_email}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-5">
      <PageHeader title="Audit Log" subtitle="Catatan aktivitas pengguna" />
      <Card className="border border-slate-200">
        <div className="p-4 border-b"><SearchBar value={q} onChange={setQ} placeholder="Cari action / module..." /></div>
        <DataTable
          rows={filtered} testId="audit-table"
          columns={[
            { key: "created_at", label: "Waktu", render: (r) => new Date(r.created_at).toLocaleString("id-ID") },
            { key: "user_email", label: "User" },
            { key: "action", label: "Action", render: (r) => <span className="uppercase text-xs font-bold">{r.action}</span> },
            { key: "module", label: "Module" },
            { key: "record_id", label: "Record", render: (r) => <span className="font-mono text-xs">{r.record_id?.slice(0, 8)}</span> },
          ]}
        />
      </Card>
    </div>
  );
}

export function Settings() {
  return (
    <div className="space-y-5">
      <PageHeader title="Pengaturan" subtitle="Konfigurasi sistem" />
      <Card className="p-6 border border-slate-200 space-y-4">
        <h3 className="font-semibold text-slate-800">Profil Perusahaan</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div><div className="text-xs text-slate-500">Nama</div><div className="font-medium">PT TUNAS MANDIRI</div></div>
          <div><div className="text-xs text-slate-500">Alamat</div><div className="font-medium">Jl. Raya Serang KM 12, Tangerang</div></div>
          <div><div className="text-xs text-slate-500">Telepon</div><div className="font-medium">(021) 1234-5678</div></div>
          <div><div className="text-xs text-slate-500">Email</div><div className="font-medium">finance@tunasmandiri.co.id</div></div>
        </div>
      </Card>
      <Card className="p-6 border border-slate-200 space-y-4">
        <h3 className="font-semibold text-slate-800">Konfigurasi Invoice</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div><div className="text-xs text-slate-500">Prefix Invoice</div><div className="font-medium">INV-YYYYMM-NNNNN</div></div>
          <div><div className="text-xs text-slate-500">PPN Default</div><div className="font-medium">11%</div></div>
          <div><div className="text-xs text-slate-500">PPH Default</div><div className="font-medium">2%</div></div>
        </div>
        <div className="text-xs text-slate-500 italic">Pengaturan lebih lanjut akan tersedia pada fase berikutnya.</div>
      </Card>
    </div>
  );
}
