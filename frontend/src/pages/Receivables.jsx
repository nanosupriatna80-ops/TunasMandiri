import { useEffect, useMemo, useState } from "react";
import { api, apiError, formatIDR, formatDateID, todayISO } from "@/lib/tm";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { DataTable, PageHeader, SearchBar, StatusBadge } from "@/components/DataUI";
import { Plus, HandCoins } from "lucide-react";

const BUCKET_META = {
  current: { label: "Belum JT", cls: "text-emerald-700 bg-emerald-50 border-emerald-200" },
  d1_30: { label: "1-30 Hari", cls: "text-blue-700 bg-blue-50 border-blue-200" },
  d31_60: { label: "31-60 Hari", cls: "text-amber-700 bg-amber-50 border-amber-200" },
  d61_90: { label: "61-90 Hari", cls: "text-orange-700 bg-orange-50 border-orange-200" },
  d90_plus: { label: ">90 Hari", cls: "text-red-700 bg-red-50 border-red-200" },
  d1y_plus: { label: ">1 Tahun", cls: "text-red-900 bg-red-100 border-red-300" },
};

export default function Receivables() {
  const [data, setData] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [selInv, setSelInv] = useState(null);
  const [form, setForm] = useState({ payment_date: todayISO(), amount: 0, method: "transfer", reference_no: "", notes: "" });
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const [r, c] = await Promise.all([api.get("/receivables"), api.get("/customers")]);
    setData(r.data); setCustomers(c.data);
  };
  useEffect(() => { load(); }, []);

  const custMap = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers]);

  const openPay = (inv) => { setSelInv(inv); setForm({ payment_date: todayISO(), amount: inv.outstanding, method: "transfer", reference_no: "", notes: "" }); setOpen(true); };

  const savePayment = async () => {
    if (form.amount <= 0) return toast.error("Nominal harus > 0");
    setLoading(true);
    try {
      await api.post("/payments", { invoice_id: selInv.id, ...form });
      toast.success("Pembayaran tercatat");
      setOpen(false); load();
    } catch (e) { toast.error(apiError(e)); }
    finally { setLoading(false); }
  };

  if (!data) return <div className="p-8 text-slate-500">Memuat...</div>;

  const filtered = data.items.filter((r) => {
    if (!q) return true;
    return `${r.invoice_no} ${custMap[r.cust_id]?.nama || ""}`.toLowerCase().includes(q.toLowerCase());
  });

  const buckets = ["current", "d1_30", "d31_60", "d61_90", "d90_plus", "d1y_plus"];

  return (
    <div className="space-y-5">
      <PageHeader title="Piutang Pelanggan" subtitle="Pantau outstanding dan aging piutang" />

      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        {buckets.map((b) => (
          <Card key={b} className={`p-4 border ${BUCKET_META[b].cls}`}>
            <div className="text-xs font-bold uppercase tracking-wider">{BUCKET_META[b].label}</div>
            <div className="text-lg font-bold mt-1">{formatIDR(data.aging[b])}</div>
          </Card>
        ))}
      </div>

      <Card className="border border-slate-200">
        <div className="p-4 border-b border-slate-200 flex items-center gap-3 justify-between flex-wrap">
          <SearchBar value={q} onChange={setQ} placeholder="Cari invoice / customer..." />
          <div className="text-sm text-slate-600">
            Total Outstanding: <span className="font-bold text-slate-900">{formatIDR(data.total_outstanding)}</span>
          </div>
        </div>
        <DataTable
          rows={filtered}
          testId="receivables-table"
          columns={[
            { key: "invoice_no", label: "No Invoice", render: (r) => <span className="font-mono font-semibold">{r.invoice_no}</span> },
            { key: "cust", label: "Customer", render: (r) => custMap[r.cust_id]?.nama || "-" },
            { key: "invoice_date", label: "Tgl Invoice", render: (r) => formatDateID(r.invoice_date) },
            { key: "due", label: "Jatuh Tempo", render: (r) => formatDateID(r.due_date) },
            { key: "grand", label: "Total", className: "text-right", render: (r) => formatIDR(r.grand_total) },
            { key: "paid", label: "Terbayar", className: "text-right", render: (r) => formatIDR(r.paid_amount) },
            { key: "out", label: "Sisa", className: "text-right", render: (r) => <span className="font-bold text-amber-700">{formatIDR(r.outstanding)}</span> },
            { key: "bucket", label: "Aging", render: (r) => <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold border ${BUCKET_META[r.bucket].cls}`}>{BUCKET_META[r.bucket].label}</span> },
            { key: "act", label: "", render: (r) => (
              <Button size="sm" onClick={() => openPay(r)} className="bg-emerald-600 hover:bg-emerald-700 h-8" data-testid={`pay-${r.id}`}>
                <HandCoins className="w-3.5 h-3.5 mr-1" />Bayar
              </Button>
            )},
          ]}
        />
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Catat Pembayaran</DialogTitle></DialogHeader>
          {selInv && (
            <div className="space-y-3">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">Invoice</span><span className="font-mono font-semibold">{selInv.invoice_no}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Customer</span><span>{custMap[selInv.cust_id]?.nama}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Sisa Outstanding</span><span className="font-bold text-amber-700">{formatIDR(selInv.outstanding)}</span></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Tanggal Bayar</Label><Input type="date" value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} /></div>
                <div><Label>Nominal</Label><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} data-testid="pay-amount" /></div>
                <div>
                  <Label>Metode</Label>
                  <Select value={form.method} onValueChange={(v) => setForm({ ...form, method: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="transfer">Transfer</SelectItem>
                      <SelectItem value="cash">Tunai</SelectItem>
                      <SelectItem value="giro">Giro/Cek</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>No Referensi</Label><Input value={form.reference_no} onChange={(e) => setForm({ ...form, reference_no: e.target.value })} /></div>
                <div className="col-span-2"><Label>Catatan</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} /></div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={savePayment} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700" data-testid="save-payment">Simpan Pembayaran</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
