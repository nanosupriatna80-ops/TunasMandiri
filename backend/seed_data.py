"""Demo seed data for PT Tunas Mandiri."""
import uuid
from datetime import datetime, timezone, timedelta


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def nid():
    return str(uuid.uuid4())


async def _next_no(db, prefix: str, month_delta: int = 0):
    ym = (datetime.now(timezone.utc) + timedelta(days=30 * month_delta)).strftime("%Y%m")
    key = f"{prefix}-{ym}"
    doc = await db.counters.find_one_and_update({"_id": key}, {"$inc": {"seq": 1}}, upsert=True, return_document=True)
    seq = doc["seq"] if doc else 1
    return f"{prefix}-{ym}-{seq:05d}"


async def seed_demo(db):
    # ---- Customers ----
    customers = [
        {"id": nid(), "customer_code": "CUST-0001", "nama": "PT Maju Bersama", "alamat": "Jl. Sudirman No. 12, Jakarta", "hp": "08123456789", "email": "finance@majubersama.co.id", "npwp": "01.234.567.8-901.000", "top_days": 30, "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
        {"id": nid(), "customer_code": "CUST-0002", "nama": "PT Sukses Abadi", "alamat": "Jl. MH Thamrin No. 5, Jakarta", "hp": "08129876543", "email": "ap@suksesabadi.co.id", "npwp": "02.345.678.9-012.000", "top_days": 45, "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
        {"id": nid(), "customer_code": "CUST-0003", "nama": "PT Sentosa Logistik", "alamat": "Jl. Gatot Subroto No. 88, Jakarta", "hp": "08111222333", "email": "billing@sentosalogistik.co.id", "npwp": "03.456.789.0-123.000", "top_days": 30, "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
    ]
    await db.customers.insert_many(customers)

    drivers = [
        {"id": nid(), "driver_code": "DRV-0001", "nama": "Budi Santoso", "hp": "081211112222", "sim": "B-II Umum", "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
        {"id": nid(), "driver_code": "DRV-0002", "nama": "Andi Prasetyo", "hp": "081233334444", "sim": "B-II Umum", "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
        {"id": nid(), "driver_code": "DRV-0003", "nama": "Joko Widodo", "hp": "081255556666", "sim": "B-I Umum", "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
    ]
    await db.drivers.insert_many(drivers)

    trucks = [
        {"id": nid(), "truck_code": "TRK-0001", "nopol": "B 1234 TM", "tipe": "Fuso Colt Diesel", "kapasitas": "8 Ton", "tahun": 2021, "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
        {"id": nid(), "truck_code": "TRK-0002", "nopol": "B 5678 TM", "tipe": "Tronton", "kapasitas": "20 Ton", "tahun": 2020, "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
        {"id": nid(), "truck_code": "TRK-0003", "nopol": "B 9012 TM", "tipe": "Fuso Fighter", "kapasitas": "12 Ton", "tahun": 2022, "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
    ]
    await db.trucks.insert_many(trucks)

    routes = [
        {"id": nid(), "route_code": "RTE-0001", "asal": "Tangerang", "tujuan": "Jakarta", "tarif": 2500000, "uang_jalan": 400000, "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
        {"id": nid(), "route_code": "RTE-0002", "asal": "Tangerang", "tujuan": "Bekasi", "tarif": 3200000, "uang_jalan": 550000, "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
        {"id": nid(), "route_code": "RTE-0003", "asal": "Tangerang", "tujuan": "Bandung", "tarif": 4500000, "uang_jalan": 850000, "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
        {"id": nid(), "route_code": "RTE-0004", "asal": "Tangerang", "tujuan": "Cikarang", "tarif": 3500000, "uang_jalan": 600000, "status": "aktif", "created_at": now_iso(), "updated_at": now_iso()},
    ]
    await db.routes.insert_many(routes)

    # ---- Shipments (past 4 months, varied) ----
    now = datetime.now(timezone.utc)
    ships = []
    ship_seq = 0
    for months_back in range(3, -1, -1):
        base_date = now - timedelta(days=months_back * 30 + 5)
        for i in range(6):
            ship_seq += 1
            c = customers[i % 3]
            r = routes[i % 4]
            drv = drivers[i % 3]
            trk = trucks[i % 3]
            tanggal = (base_date + timedelta(days=i * 3)).date().isoformat()
            no_sj = f"SJ-{base_date.strftime('%Y%m')}-{ship_seq:05d}"
            s = {
                "id": nid(), "no_sj": no_sj, "no_ref_ext": f"PO-{2024}{ship_seq:04d}",
                "tanggal": tanggal, "cust_id": c["id"], "route_id": r["id"],
                "dvr_id": drv["id"], "trk_id": trk["id"],
                "tarif": r["tarif"], "uang_jalan": r["uang_jalan"],
                "biaya_overnight": 250000 if i % 4 == 0 else 0,
                "biaya_bongkar_muat": 300000 if i % 3 == 0 else 0,
                "biaya_multidrop": 0, "biaya_multitrip": 0, "biaya_internal_lain": 0,
                "top_days": c["top_days"], "status": "completed", "invoice_id": "", "invoice_no": "",
                "created_at": now_iso(), "updated_at": now_iso(),
            }
            ships.append(s)
    await db.shipments.insert_many(ships)

    # cash-out for each shipment
    cash_txs = []
    for s in ships:
        for kategori, nominal in [
            ("Uang Jalan", s["uang_jalan"]),
            ("Overnight", s["biaya_overnight"]),
            ("Bongkar Muat", s["biaya_bongkar_muat"]),
        ]:
            if nominal > 0:
                cash_txs.append({
                    "id": nid(), "transaction_no": f"CSH-AUTO-{len(cash_txs)+1:05d}",
                    "tanggal": s["tanggal"], "tipe": "keluar", "sumber": "Ritase",
                    "kategori": kategori, "nominal": float(nominal),
                    "keterangan": f"{kategori} SJ {s['no_sj']}",
                    "reference_type": "shipment", "reference_id": s["id"],
                    "created_at": now_iso(),
                })

    # ---- Invoices (make some invoices for oldest shipments) ----
    invoices = []
    payments = []
    inv_seq = 0
    ships_by_cust: dict = {}
    for s in ships:
        ships_by_cust.setdefault(s["cust_id"], []).append(s)

    for cust_id, cust_ships in ships_by_cust.items():
        cust_ships.sort(key=lambda x: x["tanggal"])
        # Invoice first 4 shipments of each customer
        chunk = cust_ships[:4]
        if not chunk:
            continue
        inv_seq += 1
        inv_date = chunk[-1]["tanggal"]
        subtotal = sum(s["tarif"] + s["biaya_overnight"] + s["biaya_bongkar_muat"] for s in chunk)
        ppn = round(subtotal * 0.11, 2)
        grand = subtotal + ppn
        top = 30
        due = (datetime.fromisoformat(inv_date) + timedelta(days=top)).date().isoformat()
        no = f"INV-{datetime.fromisoformat(inv_date).strftime('%Y%m')}-{inv_seq:05d}"
        # random payment status
        if inv_seq % 3 == 0:
            paid = grand
            status = "paid"
        elif inv_seq % 3 == 1:
            paid = grand * 0.5
            status = "partially_paid"
        else:
            paid = 0
            status = "issued"
        inv = {
            "id": nid(), "invoice_no": no, "invoice_date": inv_date,
            "cust_id": cust_id, "shipment_ids": [s["id"] for s in chunk],
            "subtotal": subtotal, "include_ppn": True, "include_pph": False,
            "ppn_rate": 11, "pph_rate": 2, "ppn_amount": ppn, "pph_amount": 0,
            "grand_total": grand, "top_days": top, "due_date": due,
            "paid_amount": paid, "outstanding": grand - paid, "status": status,
            "show_overnight": True, "show_unloading": True, "show_multidrop": True, "show_multitrip": True,
            "notes": "", "created_at": now_iso(), "updated_at": now_iso(),
        }
        invoices.append(inv)
        # link shipments
        for s in chunk:
            s["invoice_id"] = inv["id"]
            s["invoice_no"] = no
            s["status"] = "paid" if status == "paid" else "invoiced"
        # payment tx
        if paid > 0:
            pay_date = (datetime.fromisoformat(inv_date) + timedelta(days=10)).date().isoformat()
            payments.append({
                "id": nid(), "payment_no": f"PAY-AUTO-{inv_seq:05d}",
                "invoice_id": inv["id"], "cust_id": cust_id, "payment_date": pay_date,
                "amount": paid, "method": "transfer", "reference_no": f"TF-{inv_seq:06d}",
                "notes": "Demo payment", "created_by": "seed", "created_at": now_iso(),
            })
            cash_txs.append({
                "id": nid(), "transaction_no": f"CSH-PAY-{inv_seq:05d}",
                "tanggal": pay_date, "tipe": "masuk", "sumber": "Customer Payment",
                "kategori": "Pelunasan Invoice", "nominal": paid,
                "keterangan": f"Pembayaran {no} - transfer",
                "reference_type": "payment", "reference_id": payments[-1]["id"],
                "created_at": now_iso(),
            })
    # update ship statuses
    if invoices:
        await db.invoices.insert_many(invoices)
        for s in ships:
            if s["invoice_id"]:
                await db.shipments.update_one({"id": s["id"]}, {"$set": {"invoice_id": s["invoice_id"], "invoice_no": s["invoice_no"], "status": s["status"]}})
    if payments:
        await db.payments.insert_many(payments)

    # ---- Operational costs ----
    exp_categories = [("BBM", 3500000), ("Listrik", 850000), ("Maintenance", 1200000), ("Sparepart", 2100000), ("Gaji", 8500000), ("ATK", 350000)]
    expenses = []
    for months_back in range(3, -1, -1):
        base = (now - timedelta(days=months_back * 30 + 10)).date().isoformat()
        for i, (kat, nom) in enumerate(exp_categories):
            expenses.append({
                "id": nid(), "expense_no": f"EXP-AUTO-{len(expenses)+1:05d}",
                "tanggal": base, "kategori": kat, "nominal": nom,
                "keterangan": f"{kat} bulan {base[:7]}", "status": "posted",
                "created_at": now_iso(),
            })
            cash_txs.append({
                "id": nid(), "transaction_no": f"CSH-EXP-{len(cash_txs)+1:05d}",
                "tanggal": base, "tipe": "keluar", "sumber": "Operasional Pool",
                "kategori": kat, "nominal": nom, "keterangan": f"{kat} bulan {base[:7]}",
                "reference_type": "expense", "reference_id": expenses[-1]["id"],
                "created_at": now_iso(),
            })
    await db.operational_costs.insert_many(expenses)

    if cash_txs:
        await db.cash_transactions.insert_many(cash_txs)
