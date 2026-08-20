import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api, formatIDR, formatDateID } from "@/lib/tm";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer } from "lucide-react";

function terbilang(n) {
  n = Math.floor(Math.abs(n));
  const words = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
  if (n < 12) return words[n];
  if (n < 20) return terbilang(n - 10) + " belas";
  if (n < 100) return terbilang(Math.floor(n / 10)) + " puluh " + terbilang(n % 10);
  if (n < 200) return "seratus " + terbilang(n - 100);
  if (n < 1000) return terbilang(Math.floor(n / 100)) + " ratus " + terbilang(n % 100);
  if (n < 2000) return "seribu " + terbilang(n - 1000);
  if (n < 1_000_000) return terbilang(Math.floor(n / 1000)) + " ribu " + terbilang(n % 1000);
  if (n < 1_000_000_000) return terbilang(Math.floor(n / 1_000_000)) + " juta " + terbilang(n % 1_000_000);
  if (n < 1_000_000_000_000) return terbilang(Math.floor(n / 1_000_000_000)) + " milyar " + terbilang(n % 1_000_000_000);
  return "";
}

export default function InvoicePrint() {
  const { id } = useParams();
  const nav = useNavigate();
  const [inv, setInv] = useState(null);
  const [cust, setCust] = useState(null);
  const [ships, setShips] = useState([]);
  const [routeMap, setRouteMap] = useState({});

  useEffect(() => {
    (async () => {
      const i = await api.get(`/invoices/${id}`);
      setInv(i.data);
      const [c, allShips, allRoutes] = await Promise.all([
        api.get("/customers"), api.get("/shipments"), api.get("/routes"),
      ]);
      setCust(c.data.find((x) => x.id === i.data.cust_id));
      setShips(allShips.data.filter((s) => i.data.shipment_ids.includes(s.id)));
      setRouteMap(Object.fromEntries(allRoutes.data.map((r) => [r.id, r])));
    })();
  }, [id]);

  if (!inv || !cust) return <div className="p-8 text-slate-500">Memuat...</div>;

  return (
    <div className="min-h-screen bg-slate-100 py-6">
      <div className="max-w-4xl mx-auto no-print flex justify-between items-center mb-4 px-6">
        <Button variant="ghost" onClick={() => nav("/invoice")} data-testid="back-btn"><ArrowLeft className="w-4 h-4 mr-2" />Kembali</Button>
        <Button onClick={() => window.print()} className="bg-emerald-600 hover:bg-emerald-700" data-testid="print-btn"><Printer className="w-4 h-4 mr-2" />Cetak / PDF</Button>
      </div>

      <div className="print-page max-w-4xl mx-auto bg-white shadow-lg p-10" style={{ minHeight: "297mm" }}>
        <div className="flex justify-between border-b-2 border-slate-800 pb-4 mb-6">
          <div className="flex items-center gap-4">
            <img src="https://customer-assets-4nw71qhi.emergentagent.net/job_tunas-logistik/artifacts/g0s6axoq_WhatsApp%20Image%202026-06-08%20at%2006.22.40.jpeg" alt="TM Logo" className="w-20 h-20 object-contain" />
            <div>
              <div className="text-2xl font-bold text-slate-900">PT TUNAS MANDIRI</div>
              <div className="text-xs text-slate-600 mt-1">Jl. Raya Serang KM 12, Tangerang</div>
              <div className="text-xs text-slate-600">Telp: (021) 1234-5678 · Email: finance@tunasmandiri.co.id</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-emerald-700">INVOICE</div>
            <div className="text-sm text-slate-700 mt-1">No: <span className="font-mono font-semibold">{inv.invoice_no}</span></div>
            <div className="text-sm text-slate-700">Tanggal: {formatDateID(inv.invoice_date)}</div>
            <div className="text-sm text-slate-700">Jatuh Tempo: {formatDateID(inv.due_date)}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 mb-6 text-sm">
          <div>
            <div className="text-xs text-slate-500 uppercase font-semibold mb-1">Kepada:</div>
            <div className="font-bold text-slate-900">{cust.nama}</div>
            <div className="text-slate-700">{cust.alamat}</div>
            {cust.npwp && <div className="text-slate-700">NPWP: {cust.npwp}</div>}
          </div>
          <div>
            <div className="text-xs text-slate-500 uppercase font-semibold mb-1">Termin:</div>
            <div className="text-slate-700">TOP {inv.top_days} hari</div>
          </div>
        </div>

        <table className="w-full text-sm mb-6 border-collapse">
          <thead>
            <tr className="bg-slate-800 text-white">
              <th className="p-2 text-left w-8">No</th>
              <th className="p-2 text-left">No SJ / PO</th>
              <th className="p-2 text-left">Tanggal</th>
              <th className="p-2 text-left">Rute</th>
              <th className="p-2 text-right">Tarif</th>
              <th className="p-2 text-right">Tambahan</th>
              <th className="p-2 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {ships.map((s, i) => {
              const tambahan = (inv.show_overnight ? s.biaya_overnight : 0) + (inv.show_unloading ? s.biaya_bongkar_muat : 0) + (inv.show_multidrop ? s.biaya_multidrop : 0) + (inv.show_multitrip ? s.biaya_multitrip : 0);
              const sub = s.tarif + tambahan;
              const r = routeMap[s.route_id];
              return (
                <tr key={s.id} className="border-b border-slate-200">
                  <td className="p-2">{i + 1}</td>
                  <td className="p-2 font-mono">{s.no_sj}</td>
                  <td className="p-2">{formatDateID(s.tanggal)}</td>
                  <td className="p-2">{r ? `${r.asal} → ${r.tujuan}` : "-"}</td>
                  <td className="p-2 text-right">{formatIDR(s.tarif)}</td>
                  <td className="p-2 text-right">{formatIDR(tambahan)}</td>
                  <td className="p-2 text-right font-semibold">{formatIDR(sub)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="flex justify-end mb-8">
          <div className="w-72 text-sm space-y-1">
            <div className="flex justify-between"><span>Subtotal</span><span className="font-semibold">{formatIDR(inv.subtotal)}</span></div>
            {inv.include_ppn && <div className="flex justify-between"><span>PPN ({inv.ppn_rate}%)</span><span>{formatIDR(inv.ppn_amount)}</span></div>}
            {inv.include_pph && <div className="flex justify-between"><span>PPH ({inv.pph_rate}%)</span><span>-{formatIDR(inv.pph_amount)}</span></div>}
            <div className="flex justify-between border-t-2 border-slate-800 pt-2 mt-2 text-lg font-bold text-emerald-700">
              <span>GRAND TOTAL</span><span>{formatIDR(inv.grand_total)}</span>
            </div>
            {inv.paid_amount > 0 && (
              <>
                <div className="flex justify-between text-slate-600"><span>Terbayar</span><span>{formatIDR(inv.paid_amount)}</span></div>
                <div className="flex justify-between font-bold text-amber-700"><span>Sisa</span><span>{formatIDR(inv.outstanding)}</span></div>
              </>
            )}
          </div>
        </div>

        <div className="text-xs italic text-slate-700 mb-8"><span className="font-semibold not-italic">Terbilang:</span> {terbilang(inv.grand_total)} rupiah</div>

        <div className="grid grid-cols-2 gap-6 text-sm mt-16">
          <div className="text-slate-600 text-xs">
            <div className="font-semibold text-slate-700 mb-1">Catatan Pembayaran:</div>
            <div>Transfer ke: BCA 1234-56-7890 a.n. PT Tunas Mandiri</div>
            <div>Mohon cantumkan No Invoice pada bukti transfer.</div>
          </div>
          <div className="text-center">
            <div className="text-sm text-slate-600 mb-16">Hormat kami,</div>
            <div className="border-t border-slate-800 pt-1 inline-block px-8">
              <div className="font-semibold">Finance & Accounting</div>
              <div className="text-xs text-slate-500">PT TUNAS MANDIRI</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
