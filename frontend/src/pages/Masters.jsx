import { MasterCrud, StatusBadge } from "@/components/DataUI";
import { formatIDR } from "@/lib/tm";

const statusOpts = [{ value: "aktif", label: "Aktif" }, { value: "nonaktif", label: "Non-aktif" }];

export function Pelanggan() {
  return (
    <MasterCrud
      title="Data Pelanggan"
      subtitle="Kelola master data customer"
      endpoint="/customers"
      testId="pelanggan"
      defaultRow={{ customer_code: "", nama: "", invoice_abbrev: "", alamat: "", hp: "", email: "", npwp: "", top_days: 30, status: "aktif" }}
      fields={[
        { name: "customer_code", label: "Kode (auto jika kosong)" },
        { name: "nama", label: "Nama Perusahaan" },
        { name: "invoice_abbrev", label: "Singkatan Invoice (auto dari nama jika kosong, mis. KINO)" },
        { name: "alamat", label: "Alamat", full: true },
        { name: "hp", label: "No HP" },
        { name: "email", label: "Email" },
        { name: "npwp", label: "NPWP" },
        { name: "top_days", label: "TOP (hari)", type: "number" },
        { name: "status", label: "Status", type: "select", options: statusOpts },
      ]}
      columns={[
        { key: "customer_code", label: "Kode" },
        { key: "nama", label: "Nama" },
        { key: "invoice_abbrev", label: "Singkatan", render: (r) => <span className="font-mono text-xs text-slate-600">{r.invoice_abbrev || "auto"}</span> },
        { key: "hp", label: "HP" },
        { key: "top_days", label: "TOP", render: (r) => `${r.top_days} hari` },
        { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
      ]}
    />
  );
}

export function Sopir() {
  return (
    <MasterCrud
      title="Data Sopir"
      subtitle="Kelola master data driver"
      endpoint="/drivers"
      testId="sopir"
      defaultRow={{ driver_code: "", nama: "", hp: "", sim: "", status: "aktif" }}
      fields={[
        { name: "driver_code", label: "Kode (auto jika kosong)" },
        { name: "nama", label: "Nama Lengkap" },
        { name: "hp", label: "No HP" },
        { name: "sim", label: "SIM" },
        { name: "status", label: "Status", type: "select", options: statusOpts },
      ]}
      columns={[
        { key: "driver_code", label: "Kode" },
        { key: "nama", label: "Nama" },
        { key: "hp", label: "HP" },
        { key: "sim", label: "SIM" },
        { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
      ]}
    />
  );
}

export function Armada() {
  return (
    <MasterCrud
      title="Data Armada"
      subtitle="Kelola master truk"
      endpoint="/trucks"
      testId="armada"
      defaultRow={{ truck_code: "", nopol: "", tipe: "", kapasitas: "", tahun: 2024, status: "aktif" }}
      fields={[
        { name: "truck_code", label: "Kode (auto jika kosong)" },
        { name: "nopol", label: "No Polisi" },
        { name: "tipe", label: "Tipe Kendaraan" },
        { name: "kapasitas", label: "Kapasitas" },
        { name: "tahun", label: "Tahun", type: "number" },
        { name: "status", label: "Status", type: "select", options: statusOpts },
      ]}
      columns={[
        { key: "truck_code", label: "Kode" },
        { key: "nopol", label: "Nopol", render: (r) => <span className="font-mono font-semibold">{r.nopol}</span> },
        { key: "tipe", label: "Tipe" },
        { key: "kapasitas", label: "Kapasitas" },
        { key: "tahun", label: "Tahun" },
        { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
      ]}
    />
  );
}

export function Rute() {
  return (
    <MasterCrud
      title="Rute Pengiriman"
      subtitle="Master rute dengan tarif & uang jalan default"
      endpoint="/routes"
      testId="rute"
      defaultRow={{ route_code: "", asal: "", tujuan: "", tarif: 0, uang_jalan: 0, status: "aktif" }}
      fields={[
        { name: "route_code", label: "Kode (auto)" },
        { name: "asal", label: "Asal" },
        { name: "tujuan", label: "Tujuan" },
        { name: "tarif", label: "Tarif Default", type: "number" },
        { name: "uang_jalan", label: "Uang Jalan Default", type: "number" },
        { name: "status", label: "Status", type: "select", options: statusOpts },
      ]}
      columns={[
        { key: "route_code", label: "Kode" },
        { key: "asal", label: "Asal" },
        { key: "tujuan", label: "Tujuan" },
        { key: "tarif", label: "Tarif", render: (r) => formatIDR(r.tarif), className: "text-right" },
        { key: "uang_jalan", label: "Uang Jalan", render: (r) => formatIDR(r.uang_jalan), className: "text-right" },
        { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
      ]}
    />
  );
}
