import { useEffect, useMemo, useState } from "react";
import { api, apiError, formatIDR, formatDateID, todayISO } from "@/lib/tm";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DataTable, PageHeader, SearchBar, StatusBadge } from "@/components/DataUI";

const emptyShip = {
  no_sj: "", no_ref_ext: "", tanggal: todayISO(),
  cust_id: "", route_id: "", dvr_id: "", trk_id: "",
  tarif: 0, uang_jalan: 0, biaya_overnight: 0, biaya_bongkar_muat: 0,
  biaya_multidrop: 0, biaya_multitrip: 0, biaya_internal_lain: 0,
  top_days: 30, status: "completed",
};

export default function Ritase() {
  const [rows, setRows] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyShip);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const [s, c, r, d, t] = await Promise.all([
      api.get("/shipments"), api.get("/customers"), api.get("/routes"), api.get("/drivers"), api.get("/trucks"),
    ]);
    setRows(s.data); setCustomers(c.data); setRoutes(r.data); setDrivers(d.data); setTrucks(t.data);
  };
  useEffect(() => { load(); }, []);

  const custMap = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers]);
  const routeMap = useMemo(() => Object.fromEntries(routes.map((r) => [r.id, r])), [routes]);
  const drvMap = useMemo(() => Object.fromEntries(drivers.map((d) => [d.id, d])), [drivers]);
  const trkMap = useMemo(() => Object.fromEntries(trucks.map((t) => [t.id, t])), [trucks]);

  const openNew = () => { setEditing(null); setForm({ ...emptyShip, tanggal: todayISO() }); setOpen(true); };
  const openEdit = (r) => { setEditing(r); setForm(r); setOpen(true); };

  const chooseRoute = (route_id) => {
    const r = routeMap[route_id];
    setForm((f) => ({ ...f, route_id, tarif: r?.tarif ?? f.tarif, uang_jalan: r?.uang_jalan ?? f.uang_jalan }));
  };
  const chooseCustomer = (cust_id) => {
    const c = custMap[cust_id];
    setForm((f) => ({ ...f, cust_id, top_days: c?.top_days ?? f.top_days }));
  };

  const subtotal = Number(form.tarif) + Number(form.biaya_overnight) + Number(form.biaya_bongkar_muat) + Number(form.biaya_multidrop) + Number(form.biaya_multitrip);
  const internal = Number(form.uang_jalan) + Number(form.biaya_internal_lain);
  const marginShip = subtotal - internal;

  const save = async () => {
    if (!form.cust_id || !form.route_id || !form.dvr_id || !form.trk_id) {
      toast.error("Customer, Rute, Sopir, dan Armada wajib diisi");
      return;
    }
    setLoading(true);
    try {
      if (editing) await api.put(`/shipments/${editing.id}`, form);
      else await api.post("/shipments", form);
      toast.success("Ritase tersimpan");
      setOpen(false); load();
    } catch (e) { toast.error(apiError(e)); }
    finally { setLoading(false); }
  };

  const del = async (r) => {
    if (!window.confirm(`Hapus ritase ${r.no_sj}?`)) return;
    try { await api.delete(`/shipments/${r.id}`); toast.success("Dihapus"); load(); }
    catch (e) { toast.error(apiError(e)); }
  };

  const filtered = rows.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (!q) return true;
    const hay = `${r.no_sj} ${r.no_ref_ext} ${custMap[r.cust_id]?.nama || ""} ${routeMap[r.route_id]?.asal || ""} ${routeMap[r.route_id]?.tujuan || ""}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  });

  const columns = [
    { key: "no_sj", label: "No SJ", render: (r) => <span className="font-mono font-semibold text-slate-800">{r.no_sj}</span> },
    { key: "tanggal", label: "Tanggal", render: (r) => formatDateID(r.tanggal) },
    { key: "cust", label: "Customer", render: (r) => custMap[r.cust_id]?.nama || "-" },
    { key: "route", label: "Rute", render: (r) => routeMap[r.route_id] ? `${routeMap[r.route_id].asal} → ${routeMap[r.route_id].tujuan}` : "-" },
    { key: "sopir", label: "Sopir", render: (r) => drvMap[r.dvr_id]?.nama || "-" },
    { key: "truck", label: "Armada", render: (r) => trkMap[r.trk_id]?.nopol || "-" },
    { key: "total", label: "Subtotal", className: "text-right", render: (r) => formatIDR(r.tarif + r.biaya_overnight + r.biaya_bongkar_muat + r.biaya_multidrop + r.biaya_multitrip) },
    { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transaksi Ritase" subtitle="Input dan pantau seluruh pengiriman armada"
        action={<Button onClick={openNew} className="bg-emerald-600 hover:bg-emerald-700" data-testid="add-shipment"><Plus className="w-4 h-4 mr-2" />Input Ritase</Button>}
      />

      <Card className="border border-slate-200">
        <div className="p-4 border-b border-slate-200 flex flex-wrap gap-3">
          <SearchBar value={q} onChange={setQ} placeholder="Cari no SJ, PO, customer..." />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="scheduled">Dijadwalkan</SelectItem>
              <SelectItem value="in_transit">Dalam Perjalanan</SelectItem>
              <SelectItem value="completed">Selesai</SelectItem>
              <SelectItem value="invoiced">Terinvoice</SelectItem>
              <SelectItem value="paid">Lunas</SelectItem>
              <SelectItem value="cancelled">Batal</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <DataTable columns={columns} rows={filtered} onEdit={openEdit} onDelete={del} testId="shipment-table" />
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Edit" : "Input"} Ritase</DialogTitle></DialogHeader>
          <div className="space-y-5">
            <section>
              <h4 className="font-semibold text-slate-700 text-sm mb-3 uppercase tracking-wider">Informasi Pengiriman</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <Label>No SJ / PO (auto jika kosong)</Label>
                  <Input value={form.no_sj} onChange={(e) => setForm({ ...form, no_sj: e.target.value })} data-testid="field-no_sj" />
                </div>
                <div><Label>No Referensi Ext.</Label><Input value={form.no_ref_ext} onChange={(e) => setForm({ ...form, no_ref_ext: e.target.value })} /></div>
                <div><Label>Tanggal</Label><Input type="date" value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} data-testid="field-tanggal" /></div>
                <div>
                  <Label>Customer</Label>
                  <Select value={form.cust_id} onValueChange={chooseCustomer}>
                    <SelectTrigger data-testid="field-cust_id"><SelectValue placeholder="Pilih customer" /></SelectTrigger>
                    <SelectContent>{customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.nama}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Rute</Label>
                  <Select value={form.route_id} onValueChange={chooseRoute}>
                    <SelectTrigger data-testid="field-route_id"><SelectValue placeholder="Pilih rute" /></SelectTrigger>
                    <SelectContent>{routes.map((r) => <SelectItem key={r.id} value={r.id}>{r.asal} → {r.tujuan}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Sopir</Label>
                  <Select value={form.dvr_id} onValueChange={(v) => setForm({ ...form, dvr_id: v })}>
                    <SelectTrigger data-testid="field-dvr_id"><SelectValue placeholder="Pilih sopir" /></SelectTrigger>
                    <SelectContent>{drivers.map((d) => <SelectItem key={d.id} value={d.id}>{d.nama}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Armada</Label>
                  <Select value={form.trk_id} onValueChange={(v) => setForm({ ...form, trk_id: v })}>
                    <SelectTrigger data-testid="field-trk_id"><SelectValue placeholder="Pilih armada" /></SelectTrigger>
                    <SelectContent>{trucks.map((t) => <SelectItem key={t.id} value={t.id}>{t.nopol} · {t.tipe}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            </section>

            <section>
              <h4 className="font-semibold text-slate-700 text-sm mb-3 uppercase tracking-wider">Biaya Tagihan</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <NumField label="Tarif Dasar" value={form.tarif} onChange={(v) => setForm({ ...form, tarif: v })} testId="field-tarif" />
                <NumField label="Overnight" value={form.biaya_overnight} onChange={(v) => setForm({ ...form, biaya_overnight: v })} />
                <NumField label="Bongkar Muat" value={form.biaya_bongkar_muat} onChange={(v) => setForm({ ...form, biaya_bongkar_muat: v })} />
                <NumField label="Multi Drop" value={form.biaya_multidrop} onChange={(v) => setForm({ ...form, biaya_multidrop: v })} />
                <NumField label="Multi Trip" value={form.biaya_multitrip} onChange={(v) => setForm({ ...form, biaya_multitrip: v })} />
              </div>
            </section>

            <section>
              <h4 className="font-semibold text-slate-700 text-sm mb-3 uppercase tracking-wider">Biaya Internal</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <NumField label="Uang Jalan" value={form.uang_jalan} onChange={(v) => setForm({ ...form, uang_jalan: v })} testId="field-uang_jalan" />
                <NumField label="Biaya Internal Lainnya" value={form.biaya_internal_lain} onChange={(v) => setForm({ ...form, biaya_internal_lain: v })} />
              </div>
            </section>

            <section>
              <h4 className="font-semibold text-slate-700 text-sm mb-3 uppercase tracking-wider">Pembayaran & Status</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <NumField label="TOP (hari)" value={form.top_days} onChange={(v) => setForm({ ...form, top_days: v })} />
                <div>
                  <Label>Status</Label>
                  <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="scheduled">Dijadwalkan</SelectItem>
                      <SelectItem value="in_transit">Dalam Perjalanan</SelectItem>
                      <SelectItem value="completed">Selesai</SelectItem>
                      <SelectItem value="cancelled">Batal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </section>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 grid grid-cols-3 gap-3 text-sm">
              <div><div className="text-xs text-slate-500">Subtotal Tagihan</div><div className="font-bold text-blue-700">{formatIDR(subtotal)}</div></div>
              <div><div className="text-xs text-slate-500">Total Biaya Internal</div><div className="font-bold text-amber-700">{formatIDR(internal)}</div></div>
              <div><div className="text-xs text-slate-500">Margin</div><div className="font-bold text-emerald-700">{formatIDR(marginShip)}</div></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={save} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700" data-testid="save-shipment">Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function NumField({ label, value, onChange, testId }) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Input type="number" min="0" value={value} onChange={(e) => onChange(Number(e.target.value || 0))} data-testid={testId} />
    </div>
  );
}
