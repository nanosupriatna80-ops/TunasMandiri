from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import uuid
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal, Any, Dict
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict

# ---------------- Config ----------------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGO = "HS256"
ADMIN_EMAIL = os.environ["ADMIN_EMAIL"]
ADMIN_PASSWORD = os.environ["ADMIN_PASSWORD"]

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="PT Tunas Mandiri API")
api = APIRouter(prefix="/api")
bearer = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("tunas")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


def hash_pw(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()


def verify_pw(p: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode(), h.encode())
    except Exception:
        return False


def create_token(uid: str, email: str, role: str) -> str:
    payload = {
        "sub": uid,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=12),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


async def get_current_user(creds: HTTPAuthorizationCredentials = Depends(bearer)) -> Dict[str, Any]:
    if not creds or not creds.credentials:
        raise HTTPException(401, "Tidak terautentikasi")
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALGO])
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Sesi kedaluwarsa")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Token tidak valid")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(401, "User tidak ditemukan")
    return user


async def audit(user: Dict[str, Any], action: str, module: str, record_id: str = "", meta: Dict = None):
    await db.audit_logs.insert_one({
        "id": new_id(),
        "user_id": user["id"],
        "user_email": user["email"],
        "action": action,
        "module": module,
        "record_id": record_id,
        "meta": meta or {},
        "created_at": now_iso(),
    })


# ---------------- Numbering ----------------
async def next_no(prefix: str) -> str:
    ym = datetime.now(timezone.utc).strftime("%Y%m")
    key = f"{prefix}-{ym}"
    doc = await db.counters.find_one_and_update(
        {"_id": key},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True,
    )
    seq = doc["seq"] if doc else 1
    return f"{prefix}-{ym}-{seq:05d}"


ROMAN_MONTHS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]


def derive_abbrev(name: str) -> str:
    """Turn 'PT KINO INDONESIA' -> 'KINO', 'PT. Enseval Putera Megatrading' -> 'ENSEVAL'."""
    if not name:
        return "CUST"
    n = name.strip().upper()
    # Strip common Indonesian company prefixes
    for prefix in ["PT.", "PT ", "CV.", "CV ", "UD.", "UD ", "PT-", "CV-"]:
        if n.startswith(prefix):
            n = n[len(prefix):].strip()
            break
    tokens = n.split()
    if not tokens:
        return "CUST"
    first = tokens[0]
    # Keep only alphanumerics
    cleaned = "".join(c for c in first if c.isalnum())
    return cleaned or "CUST"


async def next_invoice_no(cust: Dict[str, Any], invoice_date_iso: str) -> str:
    """Format: INV/{seq:03d}/TM-{ABBREV}/{ROMAN_MONTH}/{YEAR}, sequence resets monthly per customer."""
    d = parse_date(invoice_date_iso)
    year = d.year
    month = d.month
    abbrev = (cust.get("invoice_abbrev") or derive_abbrev(cust.get("nama", ""))).upper()
    key = f"INV-{abbrev}-{year}{month:02d}"
    doc = await db.counters.find_one_and_update(
        {"_id": key}, {"$inc": {"seq": 1}}, upsert=True, return_document=True,
    )
    seq = doc["seq"] if doc else 1
    return f"INV/{seq:03d}/TM-{abbrev}/{ROMAN_MONTHS[month-1]}/{year}"


# ---------------- Models ----------------
class LoginIn(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    username: str
    role: str
    status: str


class Customer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    customer_code: str = ""
    nama: str
    invoice_abbrev: str = ""
    alamat: str = ""
    hp: str = ""
    email: str = ""
    npwp: str = ""
    top_days: int = 30
    status: str = "aktif"
    created_at: str = Field(default_factory=now_iso)
    updated_at: str = Field(default_factory=now_iso)


class Driver(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    driver_code: str = ""
    nama: str
    hp: str = ""
    sim: str = ""
    status: str = "aktif"
    created_at: str = Field(default_factory=now_iso)
    updated_at: str = Field(default_factory=now_iso)


class Truck(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    truck_code: str = ""
    nopol: str
    tipe: str = ""
    kapasitas: str = ""
    tahun: int = 0
    status: str = "aktif"
    created_at: str = Field(default_factory=now_iso)
    updated_at: str = Field(default_factory=now_iso)


class Route(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    route_code: str = ""
    asal: str
    tujuan: str
    tarif: float = 0
    uang_jalan: float = 0
    status: str = "aktif"
    created_at: str = Field(default_factory=now_iso)
    updated_at: str = Field(default_factory=now_iso)


class Shipment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    no_sj: str = ""
    no_ref_ext: str = ""
    tanggal: str
    cust_id: str
    route_id: str
    dvr_id: str
    trk_id: str
    tarif: float = 0
    uang_jalan: float = 0
    biaya_overnight: float = 0
    biaya_bongkar_muat: float = 0
    biaya_multidrop: float = 0
    biaya_multitrip: float = 0
    biaya_internal_lain: float = 0
    top_days: int = 30
    status: str = "draft"  # draft, scheduled, in_transit, completed, invoiced, paid, cancelled
    invoice_id: str = ""
    invoice_no: str = ""
    created_at: str = Field(default_factory=now_iso)
    updated_at: str = Field(default_factory=now_iso)


class Invoice(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    invoice_no: str = ""
    invoice_date: str
    cust_id: str
    shipment_ids: List[str] = []
    subtotal: float = 0
    include_ppn: bool = True
    include_pph: bool = False
    ppn_rate: float = 11
    pph_rate: float = 2
    ppn_amount: float = 0
    pph_amount: float = 0
    grand_total: float = 0
    top_days: int = 30
    due_date: str = ""
    paid_amount: float = 0
    outstanding: float = 0
    status: str = "issued"  # issued, partially_paid, paid, cancelled
    show_overnight: bool = True
    show_unloading: bool = True
    show_multidrop: bool = True
    show_multitrip: bool = True
    notes: str = ""
    created_at: str = Field(default_factory=now_iso)
    updated_at: str = Field(default_factory=now_iso)


class Payment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    payment_no: str = ""
    invoice_id: str
    cust_id: str
    payment_date: str
    amount: float
    method: str = "transfer"
    reference_no: str = ""
    notes: str = ""
    created_at: str = Field(default_factory=now_iso)


class Expense(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    expense_no: str = ""
    tanggal: str
    kategori: str
    nominal: float
    keterangan: str = ""
    status: str = "posted"
    created_at: str = Field(default_factory=now_iso)


class CashTx(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    transaction_no: str = ""
    tanggal: str
    tipe: str  # masuk / keluar
    sumber: str = ""
    kategori: str = ""
    nominal: float
    keterangan: str = ""
    reference_type: str = ""
    reference_id: str = ""
    created_at: str = Field(default_factory=now_iso)


# ---------------- Helpers ----------------
def shipment_revenue(s: Dict[str, Any]) -> float:
    return float(s.get("tarif", 0)) + float(s.get("biaya_overnight", 0)) + float(s.get("biaya_bongkar_muat", 0)) + float(s.get("biaya_multidrop", 0)) + float(s.get("biaya_multitrip", 0))


def shipment_internal_cost(s: Dict[str, Any]) -> float:
    return float(s.get("uang_jalan", 0)) + float(s.get("biaya_internal_lain", 0))


def strip_id(d: Dict) -> Dict:
    d.pop("_id", None)
    return d


def parse_date(s: str) -> datetime:
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        try:
            return datetime.strptime(s, "%Y-%m-%d")
        except Exception:
            return datetime.now(timezone.utc)


# ---------------- Auth ----------------
@api.post("/auth/login")
async def login(body: LoginIn):
    email = body.email.strip().lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_pw(body.password, user["password_hash"]):
        raise HTTPException(401, "Email atau password salah")
    token = create_token(user["id"], user["email"], user["role"])
    await db.users.update_one({"id": user["id"]}, {"$set": {"last_login_at": now_iso()}})
    await db.audit_logs.insert_one({
        "id": new_id(), "user_id": user["id"], "user_email": user["email"],
        "action": "login", "module": "auth", "record_id": user["id"], "meta": {}, "created_at": now_iso(),
    })
    return {
        "token": token,
        "user": {
            "id": user["id"], "email": user["email"], "full_name": user.get("full_name", ""),
            "username": user.get("username", ""), "role": user["role"], "status": user.get("status", "aktif"),
        },
    }


@api.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return user


@api.post("/auth/logout")
async def logout(user=Depends(get_current_user)):
    await audit(user, "logout", "auth", user["id"])
    return {"ok": True}


# ---------------- Generic CRUD helpers ----------------
async def list_docs(coll: str, filt: Dict = None, sort_key: str = "created_at", limit: int = 5000):
    filt = filt or {}
    docs = await db[coll].find(filt, {"_id": 0}).sort(sort_key, -1).to_list(limit)
    return docs


# ---------------- Customers ----------------
@api.get("/customers")
async def list_customers(user=Depends(get_current_user)):
    return await list_docs("customers", sort_key="nama")


@api.post("/customers")
async def create_customer(body: Customer, user=Depends(get_current_user)):
    d = body.model_dump()
    if not d["customer_code"]:
        count = await db.customers.count_documents({})
        d["customer_code"] = f"CUST-{count+1:04d}"
    await db.customers.insert_one(d)
    await audit(user, "create", "customer", d["id"])
    return strip_id(d)


@api.put("/customers/{id}")
async def update_customer(id: str, body: Customer, user=Depends(get_current_user)):
    d = body.model_dump()
    d["id"] = id
    d["updated_at"] = now_iso()
    await db.customers.update_one({"id": id}, {"$set": d})
    await audit(user, "update", "customer", id)
    return d


@api.delete("/customers/{id}")
async def delete_customer(id: str, user=Depends(get_current_user)):
    await db.customers.delete_one({"id": id})
    await audit(user, "delete", "customer", id)
    return {"ok": True}


# ---------------- Drivers ----------------
@api.get("/drivers")
async def list_drivers(user=Depends(get_current_user)):
    return await list_docs("drivers", sort_key="nama")


@api.post("/drivers")
async def create_driver(body: Driver, user=Depends(get_current_user)):
    d = body.model_dump()
    if not d["driver_code"]:
        count = await db.drivers.count_documents({})
        d["driver_code"] = f"DRV-{count+1:04d}"
    await db.drivers.insert_one(d)
    await audit(user, "create", "driver", d["id"])
    return strip_id(d)


@api.put("/drivers/{id}")
async def update_driver(id: str, body: Driver, user=Depends(get_current_user)):
    d = body.model_dump(); d["id"] = id; d["updated_at"] = now_iso()
    await db.drivers.update_one({"id": id}, {"$set": d})
    await audit(user, "update", "driver", id)
    return d


@api.delete("/drivers/{id}")
async def delete_driver(id: str, user=Depends(get_current_user)):
    await db.drivers.delete_one({"id": id})
    await audit(user, "delete", "driver", id)
    return {"ok": True}


# ---------------- Trucks ----------------
@api.get("/trucks")
async def list_trucks(user=Depends(get_current_user)):
    return await list_docs("trucks", sort_key="nopol")


@api.post("/trucks")
async def create_truck(body: Truck, user=Depends(get_current_user)):
    d = body.model_dump()
    if not d["truck_code"]:
        count = await db.trucks.count_documents({})
        d["truck_code"] = f"TRK-{count+1:04d}"
    await db.trucks.insert_one(d)
    await audit(user, "create", "truck", d["id"])
    return strip_id(d)


@api.put("/trucks/{id}")
async def update_truck(id: str, body: Truck, user=Depends(get_current_user)):
    d = body.model_dump(); d["id"] = id; d["updated_at"] = now_iso()
    await db.trucks.update_one({"id": id}, {"$set": d})
    await audit(user, "update", "truck", id)
    return d


@api.delete("/trucks/{id}")
async def delete_truck(id: str, user=Depends(get_current_user)):
    await db.trucks.delete_one({"id": id})
    await audit(user, "delete", "truck", id)
    return {"ok": True}


# ---------------- Routes ----------------
@api.get("/routes")
async def list_routes(user=Depends(get_current_user)):
    return await list_docs("routes", sort_key="asal")


@api.post("/routes")
async def create_route(body: Route, user=Depends(get_current_user)):
    d = body.model_dump()
    if not d["route_code"]:
        count = await db.routes.count_documents({})
        d["route_code"] = f"RTE-{count+1:04d}"
    await db.routes.insert_one(d)
    await audit(user, "create", "route", d["id"])
    return strip_id(d)


@api.put("/routes/{id}")
async def update_route(id: str, body: Route, user=Depends(get_current_user)):
    d = body.model_dump(); d["id"] = id; d["updated_at"] = now_iso()
    await db.routes.update_one({"id": id}, {"$set": d})
    await audit(user, "update", "route", id)
    return d


@api.delete("/routes/{id}")
async def delete_route(id: str, user=Depends(get_current_user)):
    await db.routes.delete_one({"id": id})
    await audit(user, "delete", "route", id)
    return {"ok": True}


# ---------------- Shipments ----------------
async def create_shipment_cash_out(s: Dict, user: Dict):
    """Create cash-out entries for internal costs, referenced by shipment id."""
    ops = []
    if s.get("uang_jalan", 0) > 0:
        ops.append(("Uang Jalan", s["uang_jalan"], "uang_jalan"))
    if s.get("biaya_overnight", 0) > 0:
        ops.append(("Overnight", s["biaya_overnight"], "overnight"))
    if s.get("biaya_bongkar_muat", 0) > 0:
        ops.append(("Bongkar Muat", s["biaya_bongkar_muat"], "bongkar_muat"))
    if s.get("biaya_multidrop", 0) > 0:
        ops.append(("Multi Drop", s["biaya_multidrop"], "multidrop"))
    if s.get("biaya_multitrip", 0) > 0:
        ops.append(("Multi Trip", s["biaya_multitrip"], "multitrip"))
    if s.get("biaya_internal_lain", 0) > 0:
        ops.append(("Biaya Internal Lainnya", s["biaya_internal_lain"], "internal_lain"))
    for kategori, nominal, tag in ops:
        no = await next_no("CSH")
        await db.cash_transactions.insert_one({
            "id": new_id(), "transaction_no": no, "tanggal": s["tanggal"],
            "tipe": "keluar", "sumber": "Ritase", "kategori": kategori,
            "nominal": float(nominal), "keterangan": f"{kategori} SJ {s['no_sj']}",
            "reference_type": "shipment", "reference_id": s["id"],
            "reference_tag": tag, "created_at": now_iso(),
        })


@api.get("/shipments")
async def list_shipments(user=Depends(get_current_user), status: Optional[str] = None, cust_id: Optional[str] = None):
    filt = {}
    if status: filt["status"] = status
    if cust_id: filt["cust_id"] = cust_id
    return await list_docs("shipments", filt, sort_key="tanggal")


@api.post("/shipments")
async def create_shipment(body: Shipment, user=Depends(get_current_user)):
    d = body.model_dump()
    if not d["no_sj"]:
        d["no_sj"] = await next_no("SJ")
    # server-side re-compute negatives protection
    for k in ["tarif", "uang_jalan", "biaya_overnight", "biaya_bongkar_muat", "biaya_multidrop", "biaya_multitrip", "biaya_internal_lain"]:
        d[k] = max(0.0, float(d.get(k, 0) or 0))
    await db.shipments.insert_one(d)
    if d["status"] in ("completed", "in_transit", "scheduled"):
        await create_shipment_cash_out(d, user)
    await audit(user, "create", "shipment", d["id"], {"no_sj": d["no_sj"]})
    return strip_id(d)


@api.put("/shipments/{id}")
async def update_shipment(id: str, body: Shipment, user=Depends(get_current_user)):
    existing = await db.shipments.find_one({"id": id}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "Shipment tidak ditemukan")
    if existing.get("status") in ("invoiced", "paid"):
        raise HTTPException(400, "Shipment sudah masuk invoice, tidak dapat diubah")
    d = body.model_dump(); d["id"] = id; d["updated_at"] = now_iso()
    for k in ["tarif", "uang_jalan", "biaya_overnight", "biaya_bongkar_muat", "biaya_multidrop", "biaya_multitrip", "biaya_internal_lain"]:
        d[k] = max(0.0, float(d.get(k, 0) or 0))
    await db.shipments.update_one({"id": id}, {"$set": d})
    # rebuild cash-out entries
    await db.cash_transactions.delete_many({"reference_type": "shipment", "reference_id": id})
    if d["status"] in ("completed", "in_transit", "scheduled"):
        await create_shipment_cash_out(d, user)
    await audit(user, "update", "shipment", id)
    return d


@api.delete("/shipments/{id}")
async def delete_shipment(id: str, user=Depends(get_current_user)):
    existing = await db.shipments.find_one({"id": id})
    if not existing:
        raise HTTPException(404, "Tidak ditemukan")
    if existing.get("status") in ("invoiced", "paid"):
        raise HTTPException(400, "Tidak dapat menghapus shipment yang sudah masuk invoice")
    await db.shipments.delete_one({"id": id})
    await db.cash_transactions.delete_many({"reference_type": "shipment", "reference_id": id})
    await audit(user, "delete", "shipment", id)
    return {"ok": True}


# ---------------- Invoices ----------------
class InvoiceCreate(BaseModel):
    cust_id: str
    shipment_ids: List[str]
    invoice_date: str
    include_ppn: bool = True
    include_pph: bool = False
    ppn_rate: float = 11
    pph_rate: float = 2
    top_days: int = 30
    show_overnight: bool = True
    show_unloading: bool = True
    show_multidrop: bool = True
    show_multitrip: bool = True
    notes: str = ""


@api.get("/invoices")
async def list_invoices(user=Depends(get_current_user), status: Optional[str] = None, cust_id: Optional[str] = None):
    filt = {}
    if status: filt["status"] = status
    if cust_id: filt["cust_id"] = cust_id
    return await list_docs("invoices", filt, sort_key="invoice_date")


@api.get("/invoices/{id}")
async def get_invoice(id: str, user=Depends(get_current_user)):
    inv = await db.invoices.find_one({"id": id}, {"_id": 0})
    if not inv:
        raise HTTPException(404, "Invoice tidak ditemukan")
    return inv


@api.post("/invoices")
async def create_invoice(body: InvoiceCreate, user=Depends(get_current_user)):
    if not body.shipment_ids:
        raise HTTPException(400, "Minimal satu shipment harus dipilih")
    ships = await db.shipments.find({"id": {"$in": body.shipment_ids}}, {"_id": 0}).to_list(1000)
    if len(ships) != len(body.shipment_ids):
        raise HTTPException(400, "Beberapa shipment tidak ditemukan")
    for s in ships:
        if s.get("invoice_id"):
            raise HTTPException(400, f"Shipment {s['no_sj']} sudah masuk invoice")
        if s["cust_id"] != body.cust_id:
            raise HTTPException(400, "Semua shipment harus dari customer yang sama")
        if s.get("status") == "cancelled":
            raise HTTPException(400, f"Shipment {s['no_sj']} sudah dibatalkan")
    subtotal = sum(shipment_revenue(s) for s in ships)
    ppn_amount = round(subtotal * body.ppn_rate / 100, 2) if body.include_ppn else 0
    pph_amount = round(subtotal * body.pph_rate / 100, 2) if body.include_pph else 0
    grand_total = subtotal + ppn_amount - pph_amount
    cust_doc = await db.customers.find_one({"id": body.cust_id}, {"_id": 0})
    if not cust_doc:
        raise HTTPException(404, "Customer tidak ditemukan")
    inv_no = await next_invoice_no(cust_doc, body.invoice_date)
    inv_date = parse_date(body.invoice_date)
    due_date = (inv_date + timedelta(days=body.top_days)).date().isoformat()
    inv = {
        "id": new_id(), "invoice_no": inv_no, "invoice_date": body.invoice_date,
        "cust_id": body.cust_id, "shipment_ids": body.shipment_ids,
        "subtotal": subtotal, "include_ppn": body.include_ppn, "include_pph": body.include_pph,
        "ppn_rate": body.ppn_rate, "pph_rate": body.pph_rate,
        "ppn_amount": ppn_amount, "pph_amount": pph_amount, "grand_total": grand_total,
        "top_days": body.top_days, "due_date": due_date,
        "paid_amount": 0, "outstanding": grand_total, "status": "issued",
        "show_overnight": body.show_overnight, "show_unloading": body.show_unloading,
        "show_multidrop": body.show_multidrop, "show_multitrip": body.show_multitrip,
        "notes": body.notes, "created_at": now_iso(), "updated_at": now_iso(),
    }
    await db.invoices.insert_one(inv)
    await db.shipments.update_many(
        {"id": {"$in": body.shipment_ids}},
        {"$set": {"invoice_id": inv["id"], "invoice_no": inv_no, "status": "invoiced", "updated_at": now_iso()}},
    )
    await audit(user, "create", "invoice", inv["id"], {"invoice_no": inv_no, "grand_total": grand_total})
    return strip_id(inv)


@api.post("/invoices/{id}/cancel")
async def cancel_invoice(id: str, user=Depends(get_current_user)):
    inv = await db.invoices.find_one({"id": id})
    if not inv:
        raise HTTPException(404, "Tidak ditemukan")
    if inv.get("status") == "paid":
        raise HTTPException(400, "Invoice sudah lunas, tidak dapat dibatalkan")
    await db.invoices.update_one({"id": id}, {"$set": {"status": "cancelled", "updated_at": now_iso()}})
    await db.shipments.update_many(
        {"id": {"$in": inv.get("shipment_ids", [])}},
        {"$set": {"invoice_id": "", "invoice_no": "", "status": "completed", "updated_at": now_iso()}},
    )
    await audit(user, "cancel", "invoice", id)
    return {"ok": True}


# ---------------- Payments ----------------
class PaymentCreate(BaseModel):
    invoice_id: str
    payment_date: str
    amount: float
    method: str = "transfer"
    reference_no: str = ""
    notes: str = ""


@api.get("/payments")
async def list_payments(user=Depends(get_current_user), invoice_id: Optional[str] = None):
    filt = {}
    if invoice_id: filt["invoice_id"] = invoice_id
    return await list_docs("payments", filt, sort_key="payment_date")


@api.post("/payments")
async def create_payment(body: PaymentCreate, user=Depends(get_current_user)):
    inv = await db.invoices.find_one({"id": body.invoice_id}, {"_id": 0})
    if not inv:
        raise HTTPException(404, "Invoice tidak ditemukan")
    if inv["status"] == "paid":
        raise HTTPException(400, "Invoice sudah lunas")
    if inv["status"] == "cancelled":
        raise HTTPException(400, "Invoice sudah dibatalkan")
    if body.amount <= 0:
        raise HTTPException(400, "Nominal harus lebih dari 0")
    if body.amount > inv["outstanding"] + 0.01:
        raise HTTPException(400, f"Nominal melebihi outstanding (Rp {inv['outstanding']:,.0f})")
    pay_no = await next_no("PAY")
    payment = {
        "id": new_id(), "payment_no": pay_no, "invoice_id": body.invoice_id,
        "cust_id": inv["cust_id"], "payment_date": body.payment_date,
        "amount": body.amount, "method": body.method, "reference_no": body.reference_no,
        "notes": body.notes, "created_by": user["id"], "created_at": now_iso(),
    }
    await db.payments.insert_one(payment)
    new_paid = inv["paid_amount"] + body.amount
    new_out = inv["grand_total"] - new_paid
    new_status = "paid" if new_out <= 0.01 else "partially_paid"
    await db.invoices.update_one({"id": body.invoice_id}, {"$set": {
        "paid_amount": new_paid, "outstanding": new_out, "status": new_status, "updated_at": now_iso(),
    }})
    if new_status == "paid":
        await db.shipments.update_many({"invoice_id": body.invoice_id}, {"$set": {"status": "paid", "updated_at": now_iso()}})
    # cash-in tx
    cash_no = await next_no("CSH")
    await db.cash_transactions.insert_one({
        "id": new_id(), "transaction_no": cash_no, "tanggal": body.payment_date,
        "tipe": "masuk", "sumber": "Customer Payment", "kategori": "Pelunasan Invoice",
        "nominal": body.amount, "keterangan": f"Pembayaran {inv['invoice_no']} - {body.method}",
        "reference_type": "payment", "reference_id": payment["id"], "created_at": now_iso(),
    })
    await audit(user, "create", "payment", payment["id"], {"payment_no": pay_no, "amount": body.amount})
    return strip_id(payment)


# ---------------- Expenses ----------------
@api.get("/expenses")
async def list_expenses(user=Depends(get_current_user)):
    return await list_docs("operational_costs", sort_key="tanggal")


@api.post("/expenses")
async def create_expense(body: Expense, user=Depends(get_current_user)):
    d = body.model_dump()
    if not d["expense_no"]:
        d["expense_no"] = await next_no("EXP")
    if d["nominal"] < 0:
        raise HTTPException(400, "Nominal tidak boleh negatif")
    await db.operational_costs.insert_one(d)
    # auto cash-out
    cash_no = await next_no("CSH")
    await db.cash_transactions.insert_one({
        "id": new_id(), "transaction_no": cash_no, "tanggal": d["tanggal"],
        "tipe": "keluar", "sumber": "Operasional Pool", "kategori": d["kategori"],
        "nominal": d["nominal"], "keterangan": d.get("keterangan", ""),
        "reference_type": "expense", "reference_id": d["id"], "created_at": now_iso(),
    })
    await audit(user, "create", "expense", d["id"])
    return strip_id(d)


@api.delete("/expenses/{id}")
async def delete_expense(id: str, user=Depends(get_current_user)):
    await db.operational_costs.delete_one({"id": id})
    await db.cash_transactions.delete_many({"reference_type": "expense", "reference_id": id})
    await audit(user, "delete", "expense", id)
    return {"ok": True}


# ---------------- Cash Transactions ----------------
@api.get("/cash")
async def list_cash(user=Depends(get_current_user), tipe: Optional[str] = None):
    filt = {}
    if tipe: filt["tipe"] = tipe
    return await list_docs("cash_transactions", filt, sort_key="tanggal")


@api.post("/cash")
async def create_cash(body: CashTx, user=Depends(get_current_user)):
    d = body.model_dump()
    if not d["transaction_no"]:
        d["transaction_no"] = await next_no("CSH")
    if d["nominal"] < 0:
        raise HTTPException(400, "Nominal tidak boleh negatif")
    if d["tipe"] not in ("masuk", "keluar"):
        raise HTTPException(400, "Tipe harus 'masuk' atau 'keluar'")
    await db.cash_transactions.insert_one(d)
    await audit(user, "create", "cash", d["id"])
    return strip_id(d)


# ---------------- Ledger ----------------
@api.get("/ledger")
async def ledger(user=Depends(get_current_user)):
    txs = await db.cash_transactions.find({}, {"_id": 0}).sort("tanggal", 1).to_list(10000)
    saldo = 0.0
    rows = []
    for t in txs:
        debit = t["nominal"] if t["tipe"] == "masuk" else 0
        kredit = t["nominal"] if t["tipe"] == "keluar" else 0
        saldo += debit - kredit
        rows.append({
            "tanggal": t["tanggal"], "reference": t.get("transaction_no", ""),
            "deskripsi": t.get("keterangan", "") or t.get("kategori", ""),
            "kategori": t.get("kategori", ""), "sumber": t.get("sumber", ""),
            "debit": debit, "kredit": kredit, "saldo": saldo,
        })
    total_debit = sum(r["debit"] for r in rows)
    total_kredit = sum(r["kredit"] for r in rows)
    return {"rows": rows, "total_debit": total_debit, "total_kredit": total_kredit, "saldo": saldo}


# ---------------- Receivables + Aging ----------------
@api.get("/receivables")
async def receivables(user=Depends(get_current_user)):
    invs = await db.invoices.find({"status": {"$in": ["issued", "partially_paid"]}}, {"_id": 0}).sort("due_date", 1).to_list(10000)
    today = datetime.now(timezone.utc).date()
    result = []
    aging = {"current": 0, "d1_30": 0, "d31_60": 0, "d61_90": 0, "d90_plus": 0, "d1y_plus": 0}
    for inv in invs:
        due = parse_date(inv["due_date"]).date() if inv.get("due_date") else today
        days_overdue = (today - due).days
        if days_overdue <= 0:
            bucket = "current"
        elif days_overdue <= 30:
            bucket = "d1_30"
        elif days_overdue <= 60:
            bucket = "d31_60"
        elif days_overdue <= 90:
            bucket = "d61_90"
        elif days_overdue <= 365:
            bucket = "d90_plus"
        else:
            bucket = "d1y_plus"
        aging[bucket] += inv["outstanding"]
        result.append({**inv, "days_overdue": days_overdue, "bucket": bucket})
    total_outstanding = sum(inv["outstanding"] for inv in invs)
    return {"items": result, "aging": aging, "total_outstanding": total_outstanding}


# ---------------- Dashboard ----------------
@api.get("/dashboard")
async def dashboard(user=Depends(get_current_user)):
    ships = await db.shipments.find({}, {"_id": 0}).to_list(10000)
    invs = await db.invoices.find({}, {"_id": 0}).to_list(10000)
    txs = await db.cash_transactions.find({}, {"_id": 0}).to_list(10000)
    expenses = await db.operational_costs.find({}, {"_id": 0}).to_list(10000)

    total_shipments = len(ships)
    total_revenue = sum(inv["grand_total"] for inv in invs if inv["status"] != "cancelled")
    total_internal_cost = sum(shipment_internal_cost(s) for s in ships)
    total_operational = sum(e["nominal"] for e in expenses)
    net_profit = total_revenue - total_internal_cost - total_operational

    # monthly aggregates
    monthly: Dict[str, Dict] = {}
    for s in ships:
        d = parse_date(s["tanggal"])
        key = d.strftime("%Y-%m")
        m = monthly.setdefault(key, {"month": key, "omzet": 0, "biaya": 0, "profit": 0, "ritase": 0})
        rev = shipment_revenue(s)
        cost = shipment_internal_cost(s)
        m["omzet"] += rev
        m["biaya"] += cost
        m["profit"] += rev - cost
        m["ritase"] += 1
    for e in expenses:
        d = parse_date(e["tanggal"])
        key = d.strftime("%Y-%m")
        m = monthly.setdefault(key, {"month": key, "omzet": 0, "biaya": 0, "profit": 0, "ritase": 0})
        m["biaya"] += e["nominal"]
        m["profit"] -= e["nominal"]
    monthly_list = sorted(monthly.values(), key=lambda x: x["month"])[-12:]

    # cash flow chart
    cf_monthly: Dict[str, Dict] = {}
    for t in txs:
        d = parse_date(t["tanggal"])
        key = d.strftime("%Y-%m")
        c = cf_monthly.setdefault(key, {"month": key, "masuk": 0, "keluar": 0})
        if t["tipe"] == "masuk":
            c["masuk"] += t["nominal"]
        else:
            c["keluar"] += t["nominal"]
    cf_list = sorted(cf_monthly.values(), key=lambda x: x["month"])[-12:]

    # top customer
    cust_agg: Dict[str, float] = {}
    for inv in invs:
        if inv["status"] != "cancelled":
            cust_agg[inv["cust_id"]] = cust_agg.get(inv["cust_id"], 0) + inv["grand_total"]
    customers = await db.customers.find({}, {"_id": 0}).to_list(1000)
    cust_map = {c["id"]: c["nama"] for c in customers}
    top_customers = sorted(
        [{"name": cust_map.get(k, "-"), "omzet": v} for k, v in cust_agg.items()],
        key=lambda x: -x["omzet"],
    )[:5]

    # top routes
    route_agg: Dict[str, Dict] = {}
    for s in ships:
        r = route_agg.setdefault(s["route_id"], {"count": 0, "omzet": 0})
        r["count"] += 1
        r["omzet"] += shipment_revenue(s)
    routes = await db.routes.find({}, {"_id": 0}).to_list(1000)
    route_map = {r["id"]: f"{r['asal']} → {r['tujuan']}" for r in routes}
    top_routes = sorted(
        [{"name": route_map.get(k, "-"), "ritase": v["count"], "omzet": v["omzet"]} for k, v in route_agg.items()],
        key=lambda x: -x["omzet"],
    )[:5]

    # outstanding / overdue
    outstanding = sum(inv["outstanding"] for inv in invs if inv["status"] in ("issued", "partially_paid"))
    paid_total = sum(inv["paid_amount"] for inv in invs)
    today = datetime.now(timezone.utc).date()
    overdue_total = 0
    for inv in invs:
        if inv["status"] in ("issued", "partially_paid") and inv.get("due_date"):
            due = parse_date(inv["due_date"]).date()
            if due < today:
                overdue_total += inv["outstanding"]

    return {
        "kpi": {
            "total_shipments": total_shipments,
            "total_revenue": total_revenue,
            "total_internal_cost": total_internal_cost,
            "total_operational": total_operational,
            "net_profit": net_profit,
            "outstanding": outstanding,
            "paid_total": paid_total,
            "overdue_total": overdue_total,
        },
        "monthly": monthly_list,
        "cashflow": cf_list,
        "top_customers": top_customers,
        "top_routes": top_routes,
    }


# ---------------- Audit Log / Users ----------------
@api.get("/audit-logs")
async def list_audit(user=Depends(get_current_user)):
    return await db.audit_logs.find({}, {"_id": 0}).sort("created_at", -1).limit(500).to_list(500)


@api.get("/users")
async def list_users(user=Depends(get_current_user)):
    return await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(500)


# ---------------- Startup ----------------
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.customers.create_index("customer_code")
    await db.shipments.create_index("no_sj")
    await db.invoices.create_index("invoice_no")
    # Seed admin
    existing = await db.users.find_one({"email": ADMIN_EMAIL.lower()})
    if not existing:
        await db.users.insert_one({
            "id": new_id(),
            "email": ADMIN_EMAIL.lower(),
            "username": "admin",
            "full_name": "Nano Supriatna",
            "password_hash": hash_pw(ADMIN_PASSWORD),
            "role": "super_admin",
            "status": "aktif",
            "created_at": now_iso(),
        })
        log.info(f"Admin user seeded: {ADMIN_EMAIL}")
    else:
        # keep password in sync
        if not verify_pw(ADMIN_PASSWORD, existing["password_hash"]):
            await db.users.update_one({"email": ADMIN_EMAIL.lower()}, {"$set": {"password_hash": hash_pw(ADMIN_PASSWORD)}})
            log.info("Admin password updated to match .env")

    # Seed demo data (only if empty)
    if await db.customers.count_documents({}) == 0:
        from seed_data import seed_demo
        await seed_demo(db)
        log.info("Demo data seeded")


@app.on_event("shutdown")
async def shutdown():
    client.close()


app.include_router(api)

# CORS
_cors = os.environ.get("CORS_ORIGINS", "*")
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=_cors.split(",") if _cors != "*" else ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
