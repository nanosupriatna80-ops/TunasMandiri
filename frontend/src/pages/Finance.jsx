import { useEffect, useMemo, useState } from "react";
import { api, apiError, formatIDR, formatDateID, todayISO } from "@/lib/tm";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { DataTable, PageHeader, SearchBar } from "@/components/DataUI";

const KATEGORI = ["BBM", "Listrik", "Air", "Internet", "Maintenance", "Sparepart", "Gaji", "Sewa", "ATK", "Lainnya"];

export function Expenses() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ tanggal: todayISO(), kategori: "BBM", nominal: 0, keterangan: "" });
  const [loading, setLoading] = useState(false);

  const load = async () => { const r = await api.get("/expenses"); setRows(r.data); };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (form.nominal <= 0) return toast.error("Nominal harus > 0");
    setLoading(true);
    try { await api.post("/expenses", form); toast.success("Biaya tercatat"); setOpen(false); load(); }
    catch (e) { toast.error(apiError(e)); }
    finally { setLoading(false); }
  };

  const del = async (r) => {
    if (!window.confirm("Hapus biaya?")) return;
    try { await api.delete(`/expenses/${r.id}`); toast.success("Dihapus"); load(); }
    catch (e) { toast.error(apiError(e)); }
  };

  const filtered = rows.filter((r) => !q || `${r.kategori} ${r.keterangan}`.toLowerCase().includes(q.toLowerCase()));
  const total = filtered.reduce((s, r) => s + r.nominal, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Biaya Operasional" subtitle="Catat biaya pool armada dan operasional kantor"
        action={<Button onClick={() => { setForm({ tanggal: todayISO(), kategori: "BBM", nominal: 0, keterangan: "" }); setOpen(true); }} className="bg-emerald-600 hover:bg-emerald-700" data-testid="add-expense"><Plus className="w-4 h-4 mr-2" />Catat Biaya</Button>}
      />
      <Card className="border border-slate-200">
        <div className="p-4 border-b flex justify-between items-center gap-3 flex-wrap">
          <SearchBar value={q} onChange={setQ} />
          <div className="text-sm">Total: <span className="font-bold">{formatIDR(total)}</span></div>
        </div>
        <DataTable
          rows={filtered} onDelete={del} testId="expense-table"
          columns={[
            { key: "expense_no", label: "No", render: (r) => <span className="font-mono">{r.expense_no}</span> },
            { key: "tanggal", label: "Tanggal", render: (r) => formatDateID(r.tanggal) },
            { key: "kategori", label: "Kategori" },
            { key: "keterangan", label: "Keterangan" },
            { key: "nominal", label: "Nominal", className: "text-right", render: (r) => <span className="font-semibold text-amber-700">{formatIDR(r.nominal)}</span> },
          ]}
        />
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Catat Biaya Operasional</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Tanggal</Label><Input type="date" value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} /></div>
            <div>
              <Label>Kategori</Label>
              <Select value={form.kategori} onValueChange={(v) => setForm({ ...form, kategori: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{KATEGORI.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="col-span-2"><Label>Nominal</Label><Input type="number" value={form.nominal} onChange={(e) => setForm({ ...form, nominal: Number(e.target.value) })} data-testid="expense-nominal" /></div>
            <div className="col-span-2"><Label>Keterangan</Label><Textarea value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={save} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700" data-testid="save-expense">Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function CashFlow() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [tipeFilter, setTipeFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ tanggal: todayISO(), tipe: "masuk", sumber: "", kategori: "", nominal: 0, keterangan: "" });

  const load = async () => { const r = await api.get("/cash"); setRows(r.data); };
  useEffect(() => { load(); }, []);

  const save = async () => {
    try { await api.post("/cash", form); toast.success("Tercatat"); setOpen(false); load(); }
    catch (e) { toast.error(apiError(e)); }
  };

  const filtered = rows.filter((r) => (tipeFilter === "all" || r.tipe === tipeFilter) && (!q || `${r.transaction_no} ${r.keterangan} ${r.kategori}`.toLowerCase().includes(q.toLowerCase())));
  const totalIn = filtered.filter((r) => r.tipe === "masuk").reduce((s, r) => s + r.nominal, 0);
  const totalOut = filtered.filter((r) => r.tipe === "keluar").reduce((s, r) => s + r.nominal, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Arus Kas" subtitle="Semua transaksi kas masuk dan keluar"
        action={<Button onClick={() => setOpen(true)} className="bg-emerald-600 hover:bg-emerald-700" data-testid="add-cash"><Plus className="w-4 h-4 mr-2" />Transaksi Kas</Button>}
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4 border border-emerald-200 bg-emerald-50/50"><div className="text-xs uppercase font-bold text-emerald-700 tracking-wider">Kas Masuk</div><div className="text-2xl font-bold text-emerald-900 mt-1">{formatIDR(totalIn)}</div></Card>
        <Card className="p-4 border border-amber-200 bg-amber-50/50"><div className="text-xs uppercase font-bold text-amber-700 tracking-wider">Kas Keluar</div><div className="text-2xl font-bold text-amber-900 mt-1">{formatIDR(totalOut)}</div></Card>
        <Card className="p-4 border border-blue-200 bg-blue-50/50"><div className="text-xs uppercase font-bold text-blue-700 tracking-wider">Saldo Bersih</div><div className="text-2xl font-bold text-blue-900 mt-1">{formatIDR(totalIn - totalOut)}</div></Card>
      </div>
      <Card className="border border-slate-200">
        <div className="p-4 border-b flex gap-3 flex-wrap">
          <SearchBar value={q} onChange={setQ} />
          <Select value={tipeFilter} onValueChange={setTipeFilter}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Semua</SelectItem><SelectItem value="masuk">Masuk</SelectItem><SelectItem value="keluar">Keluar</SelectItem></SelectContent>
          </Select>
        </div>
        <DataTable
          rows={filtered} testId="cash-table"
          columns={[
            { key: "transaction_no", label: "No", render: (r) => <span className="font-mono text-xs">{r.transaction_no}</span> },
            { key: "tanggal", label: "Tanggal", render: (r) => formatDateID(r.tanggal) },
            { key: "tipe", label: "Tipe", render: (r) => <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${r.tipe === "masuk" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{r.tipe === "masuk" ? "Masuk" : "Keluar"}</span> },
            { key: "sumber", label: "Sumber" },
            { key: "kategori", label: "Kategori" },
            { key: "keterangan", label: "Keterangan" },
            { key: "nominal", label: "Nominal", className: "text-right", render: (r) => <span className={`font-semibold ${r.tipe === "masuk" ? "text-emerald-700" : "text-amber-700"}`}>{formatIDR(r.nominal)}</span> },
          ]}
        />
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Transaksi Kas</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Tanggal</Label><Input type="date" value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} /></div>
            <div>
              <Label>Tipe</Label>
              <Select value={form.tipe} onValueChange={(v) => setForm({ ...form, tipe: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="masuk">Masuk</SelectItem><SelectItem value="keluar">Keluar</SelectItem></SelectContent>
              </Select>
            </div>
            <div><Label>Sumber</Label><Input value={form.sumber} onChange={(e) => setForm({ ...form, sumber: e.target.value })} placeholder="mis. Modal / Pendapatan Lain" /></div>
            <div><Label>Kategori</Label><Input value={form.kategori} onChange={(e) => setForm({ ...form, kategori: e.target.value })} /></div>
            <div className="col-span-2"><Label>Nominal</Label><Input type="number" value={form.nominal} onChange={(e) => setForm({ ...form, nominal: Number(e.target.value) })} data-testid="cash-nominal" /></div>
            <div className="col-span-2"><Label>Keterangan</Label><Textarea value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={save} className="bg-emerald-600 hover:bg-emerald-700" data-testid="save-cash">Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function Ledger() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get("/ledger").then((r) => setData(r.data)); }, []);
  if (!data) return <div className="p-8 text-slate-500">Memuat...</div>;
  return (
    <div className="space-y-5">
      <PageHeader title="Buku Besar / Ledger" subtitle="Rangkuman debit-kredit dari seluruh transaksi kas" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4 border border-emerald-200 bg-emerald-50/50"><div className="text-xs uppercase font-bold text-emerald-700">Total Debit</div><div className="text-xl font-bold text-emerald-900 mt-1">{formatIDR(data.total_debit)}</div></Card>
        <Card className="p-4 border border-amber-200 bg-amber-50/50"><div className="text-xs uppercase font-bold text-amber-700">Total Kredit</div><div className="text-xl font-bold text-amber-900 mt-1">{formatIDR(data.total_kredit)}</div></Card>
        <Card className="p-4 border border-blue-200 bg-blue-50/50"><div className="text-xs uppercase font-bold text-blue-700">Saldo Kas</div><div className="text-xl font-bold text-blue-900 mt-1">{formatIDR(data.saldo)}</div></Card>
      </div>
      <Card className="border border-slate-200">
        <DataTable
          rows={data.rows} testId="ledger-table"
          columns={[
            { key: "tanggal", label: "Tanggal", render: (r) => formatDateID(r.tanggal) },
            { key: "reference", label: "Ref", render: (r) => <span className="font-mono text-xs">{r.reference}</span> },
            { key: "deskripsi", label: "Deskripsi" },
            { key: "kategori", label: "Kategori" },
            { key: "debit", label: "Debit", className: "text-right", render: (r) => r.debit ? <span className="text-emerald-700 font-semibold">{formatIDR(r.debit)}</span> : "-" },
            { key: "kredit", label: "Kredit", className: "text-right", render: (r) => r.kredit ? <span className="text-amber-700 font-semibold">{formatIDR(r.kredit)}</span> : "-" },
            { key: "saldo", label: "Saldo", className: "text-right", render: (r) => <span className="font-bold">{formatIDR(r.saldo)}</span> },
          ]}
        />
      </Card>
    </div>
  );
}
