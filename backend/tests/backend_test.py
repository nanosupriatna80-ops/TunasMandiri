"""
Backend regression tests — PT Tunas Mandiri (Ekspedisi & Keuangan)
Covers 15 test scenarios: auth, master CRUD, shipment, invoice, payment, expenses, cash, ledger, receivables, dashboard, audit, auth guards.
"""
import os
import re
import uuid
import pytest
import requests
from datetime import datetime, timezone, timedelta

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # fallback: read frontend .env
    try:
        with open("/app/frontend/.env") as f:
            for line in f:
                if line.startswith("REACT_APP_BACKEND_URL="):
                    BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
    except Exception:
        pass

API = f"{BASE_URL}/api"

ADMIN_EMAIL = "nano.supriatna80@gmail.com"
ADMIN_PASSWORD = "admin123"


# --------------- Fixtures ---------------
@pytest.fixture(scope="session")
def token():
    r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=30)
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    return r.json()["token"]


@pytest.fixture(scope="session")
def H(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def created_ids():
    return {"customers": [], "shipments": [], "invoices": [], "payments": [], "expenses": [], "cash": []}


# --------------- TEST 1: Auth ---------------
class TestAuth:
    def test_login_success(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200
        data = r.json()
        assert "token" in data and isinstance(data["token"], str) and len(data["token"]) > 20
        assert data["user"]["role"] == "super_admin"
        assert data["user"]["email"].lower() == ADMIN_EMAIL.lower()

    def test_auth_me(self, H):
        r = requests.get(f"{API}/auth/me", headers=H)
        assert r.status_code == 200
        u = r.json()
        assert u["email"].lower() == ADMIN_EMAIL.lower()
        assert u["role"] == "super_admin"
        assert "password_hash" not in u

    def test_login_wrong_password(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401


# --------------- TEST 2: Master data ---------------
class TestMasterList:
    def test_customers_min_3(self, H):
        r = requests.get(f"{API}/customers", headers=H)
        assert r.status_code == 200
        assert len(r.json()) >= 3

    def test_drivers_min_3(self, H):
        r = requests.get(f"{API}/drivers", headers=H)
        assert r.status_code == 200
        assert len(r.json()) >= 3

    def test_trucks_min_3(self, H):
        r = requests.get(f"{API}/trucks", headers=H)
        assert r.status_code == 200
        assert len(r.json()) >= 3

    def test_routes_min_4(self, H):
        r = requests.get(f"{API}/routes", headers=H)
        assert r.status_code == 200
        assert len(r.json()) >= 4


# --------------- TEST 3: Customer CRUD ---------------
class TestCustomerCRUD:
    def test_create_update_delete(self, H, created_ids):
        payload = {"nama": f"TEST Corp {uuid.uuid4().hex[:6]}", "top_days": 30, "status": "aktif"}
        r = requests.post(f"{API}/customers", headers=H, json=payload)
        assert r.status_code == 200, r.text
        c = r.json()
        assert c["nama"] == payload["nama"]
        assert c["top_days"] == 30
        assert "id" in c
        cid = c["id"]

        # GET verification
        rl = requests.get(f"{API}/customers", headers=H)
        assert any(x["id"] == cid for x in rl.json())

        # Update
        upd = {**c, "nama": c["nama"] + " Updated", "top_days": 45}
        r2 = requests.put(f"{API}/customers/{cid}", headers=H, json=upd)
        assert r2.status_code == 200
        assert r2.json()["nama"].endswith("Updated")
        assert r2.json()["top_days"] == 45

        # Delete
        r3 = requests.delete(f"{API}/customers/{cid}", headers=H)
        assert r3.status_code == 200

        # Verify gone
        rl2 = requests.get(f"{API}/customers", headers=H)
        assert not any(x["id"] == cid for x in rl2.json())


# --------------- TEST 4: Shipment auto cash-out + no_sj format ---------------
@pytest.fixture(scope="session")
def shipment_deps(H):
    """Pick existing seed customer/route/driver/truck."""
    c = requests.get(f"{API}/customers", headers=H).json()
    r = requests.get(f"{API}/routes", headers=H).json()
    d = requests.get(f"{API}/drivers", headers=H).json()
    t = requests.get(f"{API}/trucks", headers=H).json()
    assert c and r and d and t
    return {"cust": c[0], "route": r[0], "driver": d[0], "truck": t[0]}


class TestShipment:
    def test_create_completed_shipment_generates_cash_out(self, H, shipment_deps, created_ids):
        today = datetime.now(timezone.utc).date().isoformat()
        payload = {
            "tanggal": today,
            "cust_id": shipment_deps["cust"]["id"],
            "route_id": shipment_deps["route"]["id"],
            "dvr_id": shipment_deps["driver"]["id"],
            "trk_id": shipment_deps["truck"]["id"],
            "tarif": 5000000,
            "uang_jalan": 1000000,
            "biaya_overnight": 200000,
            "biaya_bongkar_muat": 150000,
            "biaya_multidrop": 0,
            "biaya_multitrip": 0,
            "biaya_internal_lain": 0,
            "top_days": 30,
            "status": "completed",
        }
        r = requests.post(f"{API}/shipments", headers=H, json=payload)
        assert r.status_code == 200, r.text
        s = r.json()
        # no_sj format SJ-YYYYMM-NNNNN
        assert re.match(r"^SJ-\d{6}-\d{5}$", s["no_sj"]), f"bad no_sj: {s['no_sj']}"
        assert s["status"] == "completed"
        created_ids["shipments"].append(s["id"])

        # Check cash-out
        cash = requests.get(f"{API}/cash", headers=H).json()
        shipment_cash = [c for c in cash if c.get("reference_type") == "shipment" and c.get("reference_id") == s["id"]]
        assert len(shipment_cash) >= 3, f"expected >=3 cash-out (uang jalan, overnight, bongkar_muat), got {len(shipment_cash)}"
        assert all(c["tipe"] == "keluar" for c in shipment_cash)
        total = sum(c["nominal"] for c in shipment_cash)
        assert abs(total - (1000000 + 200000 + 150000)) < 0.01


# --------------- TEST 5: Invoice creation ---------------
class TestInvoice:
    def test_create_invoice_multi_shipment(self, H, shipment_deps, created_ids):
        today = datetime.now(timezone.utc).date().isoformat()
        # Create 2 completed shipments same customer
        sids = []
        for i in range(2):
            payload = {
                "tanggal": today,
                "cust_id": shipment_deps["cust"]["id"],
                "route_id": shipment_deps["route"]["id"],
                "dvr_id": shipment_deps["driver"]["id"],
                "trk_id": shipment_deps["truck"]["id"],
                "tarif": 3000000,
                "uang_jalan": 500000,
                "biaya_overnight": 100000,
                "top_days": 30,
                "status": "completed",
            }
            r = requests.post(f"{API}/shipments", headers=H, json=payload)
            assert r.status_code == 200
            sids.append(r.json()["id"])
        created_ids["shipments"].extend(sids)

        inv_payload = {
            "cust_id": shipment_deps["cust"]["id"],
            "shipment_ids": sids,
            "invoice_date": today,
            "include_ppn": True,
            "include_pph": False,
            "ppn_rate": 11,
            "pph_rate": 2,
            "top_days": 30,
        }
        r = requests.post(f"{API}/invoices", headers=H, json=inv_payload)
        assert r.status_code == 200, r.text
        inv = r.json()
        assert re.match(r"^INV-\d{6}-\d{5}$", inv["invoice_no"])
        # subtotal = 2 * (3000000+100000) = 6,200,000
        expected_sub = 2 * (3000000 + 100000)
        assert abs(inv["subtotal"] - expected_sub) < 0.01
        expected_ppn = round(expected_sub * 0.11, 2)
        assert abs(inv["ppn_amount"] - expected_ppn) < 0.01
        assert abs(inv["grand_total"] - (expected_sub + expected_ppn)) < 0.01
        created_ids["invoices"].append(inv["id"])
        created_ids["_inv_ship_ids"] = sids

        # Verify shipments status invoiced
        ss = requests.get(f"{API}/shipments", headers=H).json()
        for sid in sids:
            row = next(x for x in ss if x["id"] == sid)
            assert row["status"] == "invoiced"
            assert row["invoice_id"] == inv["id"]


# --------------- TEST 6: Business validation on invoices ---------------
class TestInvoiceValidations:
    def test_double_invoice_fails(self, H, shipment_deps, created_ids):
        # Self-contained: create shipment, invoice it, then try to invoice again
        today = datetime.now(timezone.utc).date().isoformat()
        payload = {
            "tanggal": today, "cust_id": shipment_deps["cust"]["id"],
            "route_id": shipment_deps["route"]["id"],
            "dvr_id": shipment_deps["driver"]["id"],
            "trk_id": shipment_deps["truck"]["id"],
            "tarif": 1500000, "top_days": 30, "status": "completed",
        }
        rs = requests.post(f"{API}/shipments", headers=H, json=payload)
        assert rs.status_code == 200
        sid = rs.json()["id"]

        r1 = requests.post(f"{API}/invoices", headers=H, json={
            "cust_id": shipment_deps["cust"]["id"], "shipment_ids": [sid], "invoice_date": today,
        })
        assert r1.status_code == 200, r1.text
        # Second invoice on same shipment must fail
        r2 = requests.post(f"{API}/invoices", headers=H, json={
            "cust_id": shipment_deps["cust"]["id"], "shipment_ids": [sid], "invoice_date": today,
        })
        assert r2.status_code == 400

    def test_multi_customer_invoice_fails(self, H, shipment_deps, created_ids):
        # Need 2 shipments from 2 diff customers, both completed, not invoiced
        customers = requests.get(f"{API}/customers", headers=H).json()
        # Pick 2 distinct customers
        if len(customers) < 2:
            pytest.skip("need 2 customers")
        c1, c2 = customers[0], customers[1]
        today = datetime.now(timezone.utc).date().isoformat()
        sids = []
        for c in [c1, c2]:
            payload = {
                "tanggal": today, "cust_id": c["id"],
                "route_id": shipment_deps["route"]["id"],
                "dvr_id": shipment_deps["driver"]["id"],
                "trk_id": shipment_deps["truck"]["id"],
                "tarif": 2000000, "top_days": 30, "status": "completed",
            }
            r = requests.post(f"{API}/shipments", headers=H, json=payload)
            assert r.status_code == 200
            sids.append(r.json()["id"])
        created_ids["shipments"].extend(sids)

        r = requests.post(f"{API}/invoices", headers=H, json={
            "cust_id": c1["id"], "shipment_ids": sids, "invoice_date": today,
        })
        assert r.status_code == 400


# --------------- TEST 7 & 8: Payments ---------------
class TestPayment:
    def test_partial_then_full_payment(self, H, created_ids):
        inv_id = created_ids["invoices"][0]
        inv = requests.get(f"{API}/invoices/{inv_id}", headers=H).json()
        outstanding = inv["outstanding"]
        gt = inv["grand_total"]
        today = datetime.now(timezone.utc).date().isoformat()

        # Partial payment
        half = round(outstanding / 2, 2)
        r = requests.post(f"{API}/payments", headers=H, json={
            "invoice_id": inv_id, "payment_date": today, "amount": half, "method": "transfer",
        })
        assert r.status_code == 200, r.text
        created_ids["payments"].append(r.json()["id"])

        inv2 = requests.get(f"{API}/invoices/{inv_id}", headers=H).json()
        assert inv2["status"] == "partially_paid"
        assert abs(inv2["outstanding"] - (outstanding - half)) < 0.5

        # Overpayment attempt
        r_over = requests.post(f"{API}/payments", headers=H, json={
            "invoice_id": inv_id, "payment_date": today, "amount": outstanding * 10,
        })
        assert r_over.status_code == 400

        # Full payment
        remaining = inv2["outstanding"]
        r2 = requests.post(f"{API}/payments", headers=H, json={
            "invoice_id": inv_id, "payment_date": today, "amount": remaining, "method": "transfer",
        })
        assert r2.status_code == 200
        created_ids["payments"].append(r2.json()["id"])

        inv3 = requests.get(f"{API}/invoices/{inv_id}", headers=H).json()
        assert inv3["status"] == "paid"
        assert abs(inv3["outstanding"]) < 0.5

        # Shipments now paid
        ss = requests.get(f"{API}/shipments", headers=H).json()
        for sid in created_ids["_inv_ship_ids"]:
            row = next(x for x in ss if x["id"] == sid)
            assert row["status"] == "paid"

        # cash-in exists with kategori "Pelunasan Invoice"
        cash = requests.get(f"{API}/cash", headers=H, params={"tipe": "masuk"}).json()
        pelunasan = [c for c in cash if c.get("kategori") == "Pelunasan Invoice"]
        assert len(pelunasan) >= 2

        # cannot pay already paid invoice
        r3 = requests.post(f"{API}/payments", headers=H, json={
            "invoice_id": inv_id, "payment_date": today, "amount": 100,
        })
        assert r3.status_code == 400


# --------------- TEST 9: Aging receivables ---------------
class TestReceivables:
    def test_aging_structure(self, H):
        r = requests.get(f"{API}/receivables", headers=H)
        assert r.status_code == 200
        d = r.json()
        for k in ["current", "d1_30", "d31_60", "d61_90", "d90_plus", "d1y_plus"]:
            assert k in d["aging"], f"missing bucket {k}"
        assert "total_outstanding" in d
        # Sum of buckets == total_outstanding (approx)
        s = sum(d["aging"].values())
        assert abs(s - d["total_outstanding"]) < 1.0


# --------------- TEST 10: Expenses ---------------
class TestExpenses:
    def test_create_and_delete_expense_with_cash(self, H, created_ids):
        today = datetime.now(timezone.utc).date().isoformat()
        r = requests.post(f"{API}/expenses", headers=H, json={
            "tanggal": today, "kategori": "TEST Kategori", "nominal": 250000, "keterangan": "TEST expense",
        })
        assert r.status_code == 200
        exp = r.json()
        eid = exp["id"]

        # Cash-out exists
        cash = requests.get(f"{API}/cash", headers=H).json()
        c_exp = [c for c in cash if c.get("reference_type") == "expense" and c.get("reference_id") == eid]
        assert len(c_exp) == 1
        assert c_exp[0]["tipe"] == "keluar"
        assert c_exp[0]["nominal"] == 250000

        # Delete
        rd = requests.delete(f"{API}/expenses/{eid}", headers=H)
        assert rd.status_code == 200
        cash2 = requests.get(f"{API}/cash", headers=H).json()
        assert not [c for c in cash2 if c.get("reference_type") == "expense" and c.get("reference_id") == eid]


# --------------- TEST 11: Manual cash tx ---------------
class TestCash:
    def test_manual_cash_masuk_keluar(self, H):
        today = datetime.now(timezone.utc).date().isoformat()
        for tipe in ("masuk", "keluar"):
            r = requests.post(f"{API}/cash", headers=H, json={
                "tanggal": today, "tipe": tipe, "kategori": "TEST", "nominal": 100000, "keterangan": "TEST",
            })
            assert r.status_code == 200, r.text

    def test_manual_cash_invalid_tipe(self, H):
        today = datetime.now(timezone.utc).date().isoformat()
        r = requests.post(f"{API}/cash", headers=H, json={
            "tanggal": today, "tipe": "invalid", "kategori": "TEST", "nominal": 100,
        })
        assert r.status_code == 400


# --------------- TEST 12: Ledger ---------------
class TestLedger:
    def test_ledger_consistency(self, H):
        r = requests.get(f"{API}/ledger", headers=H)
        assert r.status_code == 200
        d = r.json()
        assert "rows" in d and "total_debit" in d and "total_kredit" in d and "saldo" in d
        assert abs(d["saldo"] - (d["total_debit"] - d["total_kredit"])) < 1.0


# --------------- TEST 13: Dashboard ---------------
class TestDashboard:
    def test_dashboard_shape(self, H):
        r = requests.get(f"{API}/dashboard", headers=H)
        assert r.status_code == 200
        d = r.json()
        for k in ["total_shipments", "total_revenue", "total_internal_cost", "net_profit", "outstanding", "overdue_total"]:
            assert k in d["kpi"], f"missing kpi.{k}"
        assert isinstance(d["monthly"], list)
        assert isinstance(d["cashflow"], list)
        assert isinstance(d["top_customers"], list)
        assert isinstance(d["top_routes"], list)


# --------------- TEST 14: Audit logs ---------------
class TestAudit:
    def test_audit_logs_present(self, H):
        r = requests.get(f"{API}/audit-logs", headers=H)
        assert r.status_code == 200
        logs = r.json()
        assert len(logs) > 0
        actions = {log["action"] for log in logs}
        assert "login" in actions
        assert "create" in actions


# --------------- TEST 15: Auth guards ---------------
class TestAuthGuards:
    endpoints = ["/customers", "/drivers", "/trucks", "/routes", "/shipments",
                 "/invoices", "/payments", "/expenses", "/cash", "/ledger",
                 "/receivables", "/dashboard", "/audit-logs", "/auth/me"]

    def test_no_token_returns_401(self):
        for ep in self.endpoints:
            r = requests.get(f"{API}{ep}")
            assert r.status_code == 401, f"{ep} should be 401 without token, got {r.status_code}"

    def test_invalid_token_returns_401(self):
        h = {"Authorization": "Bearer invalid.token.here"}
        for ep in self.endpoints[:5]:
            r = requests.get(f"{API}{ep}", headers=h)
            assert r.status_code == 401, f"{ep} should be 401 with invalid token"
