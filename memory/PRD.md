# PRD — PT TUNAS MANDIRI · Sistem Ekspedisi & Keuangan

## Problem Statement
Aplikasi web full-stack ERP internal untuk PT Tunas Mandiri yang mengelola pengiriman/ritase armada, invoice (tunggal & gabungan), piutang & aging, pembayaran, biaya operasional, arus kas, buku besar, master data (customer/sopir/armada/rute), user & audit log. Menggantikan sistem lama berbasis Google Sheets. UI 100% Bahasa Indonesia, format Rp 1.500.000, tanggal DD/MM/YYYY.

## Stack (Adopted)
- Backend: FastAPI + MongoDB (motor) + JWT (bcrypt hashing)
- Frontend: React 19 + Tailwind + shadcn/ui + Recharts + Sonner
- Fonts: Manrope (heading) + IBM Plex Sans (body)
- Theme: sidebar slate-900 · surface white · primary emerald-600 · revenue blue · biaya amber · overdue red

## Login Demo
- **nano.supriatna80@gmail.com** / **admin123** (Super Admin)

## Implemented (2026-02)
### Backend
- JWT auth (POST /api/auth/login|logout, GET /me) + admin seed idempotent
- Master CRUD: customers, drivers, trucks, routes (auto-code)
- Shipments (SJ-YYYYMM-NNNNN) with auto cash-out on internal costs (uang_jalan, overnight, bongkar_muat, multidrop, multitrip, internal_lain)
- Invoices (INV-YYYYMM-NNNNN) single & gabungan, PPN/PPH configurable, business guards: same customer, not-already-invoiced, not-cancelled
- Payments (PAY-YYYYMM-NNNNN) with overpayment guard, auto cash-in, invoice→paid, shipments→paid
- Expenses (EXP-YYYYMM-NNNNN) auto cash-out + delete cascades
- Cash transactions (CSH-YYYYMM-NNNNN) manual + auto (reference_type/id)
- Ledger (running balance from cash txs)
- Receivables aging: current, 1-30, 31-60, 61-90, >90, >1y
- Dashboard KPI + monthly omzet/biaya/profit + cash flow + top customer/rute
- Audit log (login, create, update, delete, cancel)
- Demo seed: 3 customers, 3 drivers, 3 trucks, 4 routes, 24 shipments over 4 months, 3 invoices (paid/partial/outstanding), payments, 24 monthly expenses

### Frontend
- Login split-screen with truck hero
- Sidebar (grouped MENU UTAMA / MANAJEMEN KEUANGAN / MASTER DATA / SISTEM) + mobile drawer
- Topbar user menu, logout
- Dashboard: 4 KPI cards + outstanding/overdue/paid + line chart (omzet/biaya/profit) + pie (aging) + bar (cash flow) + top customer + top rute
- Master CRUD pages (Pelanggan, Sopir, Armada, Rute) with search + status badge
- Ritase page (input, filter status, edit — locked if invoiced)
- Invoice list + combined-invoice builder (multi-select shipments per customer + PPN/PPH toggles + component visibility)
- Invoice A4 print page with terbilang, subtotal/PPN/PPH/grand total, signature
- Rekapan Tagihan (filter customer/status + summary + cetak)
- Piutang Pelanggan (aging buckets colored + record payment)
- Biaya Operasional CRUD
- Arus Kas list + manual input
- Buku Besar with running saldo
- User & Role list, Audit Log, Pengaturan

## Backlog (Prioritized)
### P0 (Next Phase)
- Import Excel/CSV (Customer, Driver, Truck, Route, Shipment)
- Export Excel/CSV/PDF pada semua laporan
- Global search across modules
- User management (add/edit user + assign role)
- Tax settings CRUD (rate configurable via UI)

### P1
- Company profile & invoice signature via Settings UI
- Rate limit login + brute force lockout
- CORS explicit origins in prod
- Split server.py into routers module
- Backup/export database

### P2
- Report drill-downs (profit per rute/sopir/armada)
- Driver performance / truck utilization charts
- Detail pages for customer (riwayat SJ, invoice, payment)
- Soft delete + restore
- Email invoice ke customer (Resend)
