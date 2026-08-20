import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, apiError, formatIDR, formatDateID, todayISO } from "@/lib/tm";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Printer, X, Eye } from "lucide-react";
import { toast } from "sonner";
import { DataTable, PageHeader, SearchBar, StatusBadge } from "@/components/DataUI";

export default function Invoices() {
  const nav = useNavigate();
  const [rows, setRows] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [shipments, setShipments] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selCust, setSelCust] = useState("");
  const [selShips, setSelShips] = useState([]);
  const [invDate, setInvDate] = useState(todayISO());
  const [includePpn, setIncludePpn] = useState(true);
  const [includePph, setIncludePph] = useState(false);
  const [ppnRate, setPpnRate] = useState(11);
  const [pphRate, setPphRate] = useState(2);
  const [topDays, setTopDays] = useState(30);
  const [notes, setNotes] = useState("");
  const [showOvernight, setShowOvernight] = useState(true);
  const [showUnloading, setShowUnloading] = useState(true);
  const [showMultidrop, setShowMultidrop] = useState(true);
  const [showMultitrip, setShowMultitrip] = useState(true);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const [i, c, s, r] = await Promise.all([
      api.get("/invoices"), api.get("/customers"), api.get("/shipments"), api.get("/routes"),
    ]);
    setRows(i.data); setCustomers(c.data); setShipments(s.data); setRoutes(r.data);
  };
  useEffect(() => { load(); }, []);

  const custMap = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers]);
  const routeMap = useMemo(() => Object.fromEntries(routes.map((r) => [r.id, r])), [routes]);

  const eligibleShips = shipments.filter((s) =>
    selCust && s.cust_id === selCust && !s.invoice_id && s.status === "completed"
  );

  const selectedShipDocs = eligibleShips.filter((s) => selShips.includes(s.id));
  const subtotal = selectedShipDocs.reduce((sum, s) => sum + s.tarif + s.biaya_overnight + s.biaya_bongkar_muat + s.biaya_multidrop + s.biaya_multitrip, 0);
  const ppn = includePpn ? Math.round(subtotal * ppnRate / 100) : 0;
  const pph = includePph ? Math.round(subtotal * pphRate / 100) : 0;
  const grand = subtotal + ppn - pph;

  const openNew = () => {
    setSelCust(""); setSelShips([]); setInvDate(todayISO()); setIncludePpn(true); setIncludePph(false);
    setTopDays(30); setNotes(""); setOpen(true);
  };

  const save = async () => {
    if (!selCust) return toast.error("Pilih customer");
    if (selShips.length === 0) return toast.error("Pilih minimal satu shipment");
    setLoading(true);
    try {
      const { data } = await api.post("/invoices", {
        cust_id: selCust, shipment_ids: selShips, invoice_date: invDate,
        include_ppn: includePpn, include_pph: includePph,
        ppn_rate: ppnRate, pph_rate: pphRate, top_days: topDays,
        show_overnight: showOvernight, show_unloading: showUnloading,
        show_multidrop: showMultidrop, show_multitrip: showMultitrip, notes,
      });
      toast.success(`Invoice ${data.invoice_no} berhasil dibuat`);
      setOpen(false); load();
    } catch (e) { toast.error(apiError(e)); }
    finally { setLoading(false); }
  };

  const cancel = async (r) => {
    if (!window.confirm(`Batalkan invoice ${r.invoice_no}?`)) return;
    try { await api.post(`/invoices/${r.id}/cancel`); toast.success("Dibatalkan"); load(); }
    catch (e) { toast.error(apiError(e)); }
  };

  const filtered = rows.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (!q) return true;
    return `${r.invoice_no} ${custMap[r.cust_id]?.nama || ""}`.toLowerCase().includes(q.toLowerCase());
  });

  const columns = [
    { key: "invoice_no", label: "No Invoice", render: (r) => <span className="font-mono font-semibold">{r.invoice_no}</span> },
    { key: "invoice_date", label: "Tgl", render: (r) => formatDateID(r.invoice_date) },
    { key: "cust", label: "Customer", render: (r) => custMap[r.cust_id]?.nama || "-" },
    { key: "sj_count", label: "# SJ", render: (r) => r.shipment_ids?.length || 0 },
    { key: "grand_total", label: "Total", className: "text-right", render: (r) => formatIDR(r.grand_total) },
    { key: "paid", label: "Terbayar", className: "text-right", render: (r) => formatIDR(r.paid_amount) },
    { key: "outstanding", label: "Sisa", className: "text-right", render: (r) => <span className={r.outstanding > 0 ? "font-semibold text-amber-700" : "text-slate-500"}>{formatIDR(r.outstanding)}</span> },
    { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
    { key: "act", label: "", render: (r) => (
      <div className="flex gap-1">
        <Button size="icon" variant="ghost" onClick={() => nav(`/invoice/${r.id}`)} data-testid={`preview-${r.id}`}><Eye className="w-4 h-4" /></Button>
        <Button size="icon" variant="ghost" onClick={() => nav(`/invoice/${r.id}`)}><Printer className="w-4 h-4" /></Button>
        {r.status !== "cancelled" && r.status !== "paid" && (
          <Button size="icon" variant="ghost" onClick={() => cancel(r)}><X className="w-4 h-4 text-red-500" /></Button>
        )}
      </div>
    )},
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Faktur / Invoice" subtitle="Buat invoice tunggal maupun gabungan dari beberapa surat jalan"
        action={<Button onClick={openNew} className="bg-emerald-600 hover:bg-emerald-700" data-testid="new-invoice"><Plus className="w-4 h-4 mr-2" />Invoice Baru</Button>}
      />

      <Card className="border border-slate-200">
        <div className="p-4 border-b border-slate-200 flex flex-wrap gap-3">
          <SearchBar value={q} onChange={setQ} placeholder="Cari no invoice / customer..." />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="issued">Terbit</SelectItem>
              <SelectItem value="partially_paid">Sebagian</SelectItem>
              <SelectItem value="paid">Lunas</SelectItem>
              <SelectItem value="cancelled">Batal</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <DataTable columns={columns} rows={filtered} testId="invoice-table" />
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Buat Invoice</DialogTitle></DialogHeader>
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <Label>Customer</Label>
                <Select value={selCust} onValueChange={(v) => { setSelCust(v); setSelShips([]); const c = customers.find((x) => x.id === v); setTopDays(c?.top_days || 30); }}>
                  <SelectTrigger data-testid="inv-cust"><SelectValue placeholder="Pilih customer" /></SelectTrigger>
                  <SelectContent>{customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.nama}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Tanggal Invoice</Label><Input type="date" value={invDate} onChange={(e) => setInvDate(e.target.value)} /></div>
              <div><Label>TOP (hari)</Label><Input type="number" value={topDays} onChange={(e) => setTopDays(Number(e.target.value))} /></div>
            </div>

            {selCust && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-slate-700 text-sm">Pilih Shipment ({eligibleShips.length} tersedia)</h4>
                  {eligibleShips.length > 0 && (
                    <button
                      type="button"
                      className="text-xs text-emerald-700 font-semibold hover:underline"
                      onClick={() => setSelShips(selShips.length === eligibleShips.length ? [] : eligibleShips.map((s) => s.id))}
                    >
                      {selShips.length === eligibleShips.length ? "Batalkan Semua" : "Pilih Semua"}
                    </button>
                  )}
                </div>
                <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-72 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 sticky top-0">
                      <tr>
                        <th className="p-2 w-10"></th>
                        <th className="p-2 text-left">No SJ</th>
                        <th className="p-2 text-left">Tanggal</th>
                        <th className="p-2 text-left">Rute</th>
                        <th className="p-2 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {eligibleShips.length === 0 && <tr><td colSpan={5} className="text-center p-4 text-slate-500">Tidak ada shipment yang bisa diinvoicekan</td></tr>}
                      {eligibleShips.map((s) => {
                        const sub = s.tarif + s.biaya_overnight + s.biaya_bongkar_muat + s.biaya_multidrop + s.biaya_multitrip;
                        return (
                          <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                            <td className="p-2"><Checkbox checked={selShips.includes(s.id)} onCheckedChange={(v) => setSelShips(v ? [...selShips, s.id] : selShips.filter((x) => x !== s.id))} data-testid={`select-ship-${s.id}`} /></td>
                            <td className="p-2 font-mono">{s.no_sj}</td>
                            <td className="p-2">{formatDateID(s.tanggal)}</td>
                            <td className="p-2">{routeMap[s.route_id] ? `${routeMap[s.route_id].asal} → ${routeMap[s.route_id].tujuan}` : "-"}</td>
                            <td className="p-2 text-right font-medium">{formatIDR(sub)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-4 border border-slate-200 space-y-2">
                <h4 className="font-semibold text-slate-700 text-sm mb-2">Pajak</h4>
                <div className="flex items-center gap-2">
                  <Checkbox checked={includePpn} onCheckedChange={setIncludePpn} id="ppn" />
                  <Label htmlFor="ppn" className="text-sm">Sertakan PPN</Label>
                  <Input type="number" step="0.1" value={ppnRate} onChange={(e) => setPpnRate(Number(e.target.value))} className="w-20 h-8" />
                  <span className="text-xs text-slate-500">%</span>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox checked={includePph} onCheckedChange={setIncludePph} id="pph" />
                  <Label htmlFor="pph" className="text-sm">Sertakan PPH</Label>
                  <Input type="number" step="0.1" value={pphRate} onChange={(e) => setPphRate(Number(e.target.value))} className="w-20 h-8" />
                  <span className="text-xs text-slate-500">%</span>
                </div>
              </Card>
              <Card className="p-4 border border-slate-200 space-y-2">
                <h4 className="font-semibold text-slate-700 text-sm mb-2">Komponen di Dokumen Cetak</h4>
                {[["Overnight", showOvernight, setShowOvernight], ["Bongkar Muat", showUnloading, setShowUnloading], ["Multi Drop", showMultidrop, setShowMultidrop], ["Multi Trip", showMultitrip, setShowMultitrip]].map(([lbl, v, s]) => (
                  <div className="flex items-center gap-2" key={lbl}>
                    <Checkbox checked={v} onCheckedChange={s} id={lbl} />
                    <Label htmlFor={lbl} className="text-sm">{lbl}</Label>
                  </div>
                ))}
              </Card>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <div><div className="text-xs text-slate-500">Jumlah SJ</div><div className="font-bold">{selShips.length}</div></div>
              <div><div className="text-xs text-slate-500">Subtotal</div><div className="font-bold">{formatIDR(subtotal)}</div></div>
              <div><div className="text-xs text-slate-500">PPN / PPH</div><div className="font-bold text-slate-700">+{formatIDR(ppn)} / -{formatIDR(pph)}</div></div>
              <div><div className="text-xs text-slate-500">Grand Total</div><div className="font-bold text-emerald-700 text-base">{formatIDR(grand)}</div></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={save} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700" data-testid="save-invoice">Buat Invoice</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
