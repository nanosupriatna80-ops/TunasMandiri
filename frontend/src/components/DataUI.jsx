import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { api, apiError } from "@/lib/tm";
import { toast } from "sonner";

export function DataTable({ columns, rows, onEdit, onDelete, testId, emptyText = "Belum ada data" }) {
  return (
    <div className="overflow-x-auto -mx-4 lg:mx-0" data-testid={testId}>
      <table className="w-full text-sm min-w-[640px]">
        <thead>
          <tr className="text-xs uppercase tracking-wider text-slate-500 bg-slate-50 border-y border-slate-200">
            {columns.map((c) => (
              <th key={c.key} className={`text-left py-3 px-3 ${c.className || ""}`}>{c.label}</th>
            ))}
            {(onEdit || onDelete) && <th className="py-3 px-3 text-right">Aksi</th>}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr><td colSpan={columns.length + 1} className="py-8 px-3 text-center text-slate-500">{emptyText}</td></tr>
          )}
          {rows.map((r, i) => (
            <tr key={r.id || i} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
              {columns.map((c) => (
                <td key={c.key} className={`py-2.5 px-3 ${c.className || ""}`}>{c.render ? c.render(r) : r[c.key]}</td>
              ))}
              {(onEdit || onDelete) && (
                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                  {onEdit && <Button variant="ghost" size="icon" onClick={() => onEdit(r)} data-testid={`edit-${r.id}`}><Pencil className="w-4 h-4" /></Button>}
                  {onDelete && <Button variant="ghost" size="icon" onClick={() => onDelete(r)} data-testid={`delete-${r.id}`}><Trash2 className="w-4 h-4 text-red-500" /></Button>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="flex items-start justify-between gap-4 flex-wrap">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function SearchBar({ value, onChange, placeholder = "Cari..." }) {
  return (
    <div className="relative w-full sm:max-w-sm">
      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-9" data-testid="search-input" />
    </div>
  );
}

export function StatusBadge({ value }) {
  const map = {
    aktif: "bg-emerald-100 text-emerald-700 border-emerald-200",
    nonaktif: "bg-slate-100 text-slate-600 border-slate-200",
    draft: "bg-slate-100 text-slate-700",
    scheduled: "bg-blue-100 text-blue-700",
    in_transit: "bg-amber-100 text-amber-700",
    completed: "bg-emerald-100 text-emerald-700",
    invoiced: "bg-purple-100 text-purple-700",
    paid: "bg-emerald-100 text-emerald-700",
    cancelled: "bg-red-100 text-red-700",
    issued: "bg-blue-100 text-blue-700",
    partially_paid: "bg-amber-100 text-amber-700",
    overdue: "bg-red-100 text-red-700",
  };
  const labels = {
    aktif: "Aktif", nonaktif: "Non-aktif", draft: "Draft", scheduled: "Dijadwalkan",
    in_transit: "Dalam Perjalanan", completed: "Selesai", invoiced: "Terinvoice", paid: "Lunas",
    cancelled: "Batal", issued: "Terbit", partially_paid: "Sebagian", overdue: "Overdue",
  };
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold border ${map[value] || "bg-slate-100 text-slate-700"}`}>{labels[value] || value}</span>;
}

/**
 * Generic Master CRUD component
 */
export function MasterCrud({ title, subtitle, endpoint, fields, columns, defaultRow, testId }) {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(defaultRow);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get(endpoint);
      setRows(data);
    } catch (e) { toast.error(apiError(e)); }
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm(defaultRow); setOpen(true); };
  const openEdit = (r) => { setEditing(r); setForm(r); setOpen(true); };
  const del = async (r) => {
    if (!window.confirm(`Hapus ${r.nama || r.nopol || r.asal || 'data ini'}?`)) return;
    try { await api.delete(`${endpoint}/${r.id}`); toast.success("Data dihapus"); load(); }
    catch (e) { toast.error(apiError(e)); }
  };

  const save = async () => {
    setLoading(true);
    try {
      if (editing) await api.put(`${endpoint}/${editing.id}`, form);
      else await api.post(endpoint, form);
      toast.success("Data tersimpan");
      setOpen(false); load();
    } catch (e) { toast.error(apiError(e)); }
    finally { setLoading(false); }
  };

  const filtered = rows.filter((r) => {
    if (!q) return true;
    const hay = Object.values(r).join(" ").toLowerCase();
    return hay.includes(q.toLowerCase());
  });

  return (
    <div className="space-y-5" data-testid={testId}>
      <PageHeader
        title={title} subtitle={subtitle}
        action={<Button onClick={openNew} className="bg-emerald-600 hover:bg-emerald-700" data-testid={`add-${testId}`}><Plus className="w-4 h-4 mr-2" />Tambah</Button>}
      />
      <Card className="border border-slate-200 shadow-sm">
        <div className="p-4 border-b border-slate-200">
          <SearchBar value={q} onChange={setQ} />
        </div>
        <DataTable columns={columns} rows={filtered} onEdit={openEdit} onDelete={del} testId={`${testId}-table`} />
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Edit" : "Tambah"} {title}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {fields.map((f) => (
              <div key={f.name} className={f.full ? "md:col-span-2" : ""}>
                <Label className="text-xs text-slate-600">{f.label}</Label>
                {f.type === "select" ? (
                  <Select value={String(form[f.name] ?? "")} onValueChange={(v) => setForm({ ...form, [f.name]: v })}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {f.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : f.type === "textarea" ? (
                  <Textarea value={form[f.name] ?? ""} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} className="mt-1" />
                ) : (
                  <Input
                    type={f.type || "text"}
                    value={form[f.name] ?? ""}
                    onChange={(e) => setForm({ ...form, [f.name]: f.type === "number" ? Number(e.target.value) : e.target.value })}
                    className="mt-1"
                    data-testid={`field-${f.name}`}
                  />
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={save} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700" data-testid="save-btn">Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
