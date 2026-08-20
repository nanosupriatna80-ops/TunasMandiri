import { useEffect, useState } from "react";
import { api, formatIDR, formatDateID } from "@/lib/tm";
import { Card } from "@/components/ui/card";
import {
  Truck, TrendingUp, TrendingDown, Wallet, AlertTriangle, DollarSign, Receipt, ArrowUpRight
} from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  BarChart, Bar, PieChart, Pie, Cell,
} from "recharts";

const kpiConfig = [
  { key: "total_shipments", label: "Total Pengiriman", icon: Truck, tone: "blue", isCount: true },
  { key: "total_revenue", label: "Omzet Tagihan", icon: TrendingUp, tone: "emerald" },
  { key: "total_internal_cost", label: "Beban Kas Ritase", icon: Wallet, tone: "amber" },
  { key: "net_profit", label: "Profit Bersih", icon: DollarSign, tone: "emerald" },
];

const tones = {
  blue: "text-blue-600 bg-blue-50",
  emerald: "text-emerald-600 bg-emerald-50",
  amber: "text-amber-600 bg-amber-50",
  red: "text-red-600 bg-red-50",
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [aging, setAging] = useState(null);

  useEffect(() => {
    api.get("/dashboard").then((r) => setData(r.data));
    api.get("/receivables").then((r) => setAging(r.data));
  }, []);

  if (!data) return <div className="p-8 text-slate-500">Memuat dashboard...</div>;

  const { kpi, monthly, cashflow, top_customers, top_routes } = data;

  const monthlyFmt = monthly.map((m) => ({ ...m, month: m.month.slice(5) }));
  const cashFmt = cashflow.map((c) => ({ ...c, month: c.month.slice(5) }));

  const agingChart = aging ? [
    { name: "Belum JT", value: aging.aging.current, color: "#10b981" },
    { name: "1-30 hari", value: aging.aging.d1_30, color: "#3b82f6" },
    { name: "31-60 hari", value: aging.aging.d31_60, color: "#f59e0b" },
    { name: "61-90 hari", value: aging.aging.d61_90, color: "#f97316" },
    { name: ">90 hari", value: aging.aging.d90_plus, color: "#ef4444" },
    { name: ">1 tahun", value: aging.aging.d1y_plus, color: "#7f1d1d" },
  ].filter((x) => x.value > 0) : [];

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">Ringkasan operasional dan keuangan PT Tunas Mandiri</p>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiConfig.map((c) => (
          <Card key={c.key} className="p-5 border border-slate-200 shadow-sm" data-testid={`kpi-${c.key}`}>
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{c.label}</div>
                <div className="text-2xl font-bold text-slate-900 mt-2">
                  {c.isCount ? kpi[c.key] : formatIDR(kpi[c.key])}
                </div>
              </div>
              <div className={`p-2.5 rounded-lg ${tones[c.tone]}`}>
                <c.icon className="w-5 h-5" />
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Second row: outstanding + overdue + paid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 border border-blue-200 bg-blue-50/50">
          <div className="flex items-center gap-3">
            <Receipt className="w-5 h-5 text-blue-600" />
            <div>
              <div className="text-xs uppercase font-semibold tracking-wider text-blue-700">Outstanding</div>
              <div className="text-xl font-bold text-blue-900 mt-1">{formatIDR(kpi.outstanding)}</div>
            </div>
          </div>
        </Card>
        <Card className="p-5 border border-red-200 bg-red-50/50">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <div>
              <div className="text-xs uppercase font-semibold tracking-wider text-red-700">Overdue</div>
              <div className="text-xl font-bold text-red-900 mt-1">{formatIDR(kpi.overdue_total)}</div>
            </div>
          </div>
        </Card>
        <Card className="p-5 border border-emerald-200 bg-emerald-50/50">
          <div className="flex items-center gap-3">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
            <div>
              <div className="text-xs uppercase font-semibold tracking-wider text-emerald-700">Total Lunas</div>
              <div className="text-xl font-bold text-emerald-900 mt-1">{formatIDR(kpi.paid_total)}</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 border border-slate-200 lg:col-span-2">
          <h3 className="font-semibold text-slate-800 mb-4">Omzet, Biaya & Profit Bulanan</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={monthlyFmt}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} tickFormatter={(v) => `${(v / 1000000).toFixed(0)}jt`} />
              <Tooltip formatter={(v) => formatIDR(v)} />
              <Legend />
              <Line type="monotone" dataKey="omzet" stroke="#2563eb" strokeWidth={2} name="Omzet" />
              <Line type="monotone" dataKey="biaya" stroke="#f59e0b" strokeWidth={2} name="Biaya" />
              <Line type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2} name="Profit" />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-5 border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-4">Aging Piutang</h3>
          {agingChart.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={agingChart} dataKey="value" innerRadius={50} outerRadius={90}>
                  {agingChart.map((e, i) => <Cell key={i} fill={e.color} />)}
                </Pie>
                <Tooltip formatter={(v) => formatIDR(v)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-sm text-slate-500 h-[280px] flex items-center justify-center">Tidak ada piutang</div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-4">Arus Kas Bulanan</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={cashFmt}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} tickFormatter={(v) => `${(v / 1000000).toFixed(0)}jt`} />
              <Tooltip formatter={(v) => formatIDR(v)} />
              <Legend />
              <Bar dataKey="masuk" fill="#10b981" name="Kas Masuk" radius={[4, 4, 0, 0]} />
              <Bar dataKey="keluar" fill="#f59e0b" name="Kas Keluar" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-5 border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-4">Top Customer (Omzet)</h3>
          <div className="space-y-3">
            {top_customers.length === 0 && <div className="text-sm text-slate-500">Belum ada data</div>}
            {top_customers.map((c, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-semibold text-xs">{i + 1}</div>
                  <div className="font-medium text-slate-800 text-sm">{c.name}</div>
                </div>
                <div className="font-semibold text-slate-900 text-sm">{formatIDR(c.omzet)}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-5 border border-slate-200">
        <h3 className="font-semibold text-slate-800 mb-4">Top Rute</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-slate-500 uppercase tracking-wider">
              <tr className="border-b border-slate-200">
                <th className="text-left py-2 px-2">Rute</th>
                <th className="text-right py-2 px-2">Ritase</th>
                <th className="text-right py-2 px-2">Omzet</th>
              </tr>
            </thead>
            <tbody>
              {top_routes.map((r, i) => (
                <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-2 px-2 font-medium text-slate-800">{r.name}</td>
                  <td className="py-2 px-2 text-right">{r.ritase}</td>
                  <td className="py-2 px-2 text-right font-semibold text-slate-900">{formatIDR(r.omzet)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
