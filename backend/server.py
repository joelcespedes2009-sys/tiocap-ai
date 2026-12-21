import json
import sqlite3
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE = Path(__file__).resolve().parent
DB = BASE / "tiocap.db"

def connect():
    db = sqlite3.connect(DB, timeout=10)
    db.row_factory = sqlite3.Row
    return db

def initialize():
    with connect() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                price INTEGER NOT NULL,
                stock INTEGER NOT NULL CHECK(stock >= 0),
                color TEXT,
                image TEXT,
                sizes TEXT
            )
        """)

        db.execute("""
            CREATE TABLE IF NOT EXISTS sales (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                items TEXT NOT NULL,
                total INTEGER NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)

        products = json.loads(
            (BASE / "products.json").read_text()
        )

        for p in products:
            db.execute("""
                INSERT OR IGNORE INTO products
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                p["id"], p["name"], p["category"],
                p["price"], p["stock"], p["color"],
                p["image"], json.dumps(p.get("sizes", []))
            ))

def get_products(db):
    result = []
    for row in db.execute("SELECT * FROM products ORDER BY id"):
        p = dict(row)
        p["sizes"] = json.loads(p["sizes"])
        result.append(p)
    return result

class Handler(BaseHTTPRequestHandler):

    def reply(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        with connect() as db:
            if self.path == "/products":
                return self.reply(get_products(db))

            if self.path == "/health":
                return self.reply({"status": "ok"})

        self.reply({"error": "Ruta no encontrada"}, 404)

    def do_POST(self):
        if self.path != "/checkout":
            return self.reply({"error": "Ruta no encontrada"}, 404)

        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= 65536:
                raise ValueError("Solicitud inválida")

            data = json.loads(self.rfile.read(length))
            items = data["items"]

            if not isinstance(items, list) or not items:
                raise ValueError("El carrito está vacío")

            quantities = {}

            for item in items:
                pid = item["id"]
                qty = item["quantity"]

                if type(pid) is not int or type(qty) is not int or qty <= 0:
                    raise ValueError("Cantidad inválida")

                quantities[pid] = quantities.get(pid, 0) + qty

            total = 0
            purchased = []

            with connect() as db:
                db.execute("BEGIN IMMEDIATE")

                for pid, qty in quantities.items():
                    product = db.execute(
                        "SELECT * FROM products WHERE id = ?",
                        (pid,)
                    ).fetchone()

                    if not product:
                        raise ValueError("Producto inexistente")

                    if product["stock"] < qty:
                        raise ValueError(
                            "Stock insuficiente: " + product["name"]
                        )

                    db.execute(
                        "UPDATE products SET stock = stock - ? WHERE id = ?",
                        (qty, pid)
                    )

                    total += product["price"] * qty

                    purchased.append({
                        "id": pid,
                        "name": product["name"],
                        "quantity": qty,
                        "price": product["price"]
                    })

                sale = db.execute(
                    "INSERT INTO sales (items, total) VALUES (?, ?)",
                    (json.dumps(purchased), total)
                )

                sale_id = sale.lastrowid
                products = get_products(db)

            self.reply({
                "success": True,
                "sale_id": sale_id,
                "total": total,
                "products": products
            })

        except (ValueError, KeyError, TypeError) as e:
            self.reply({"error": str(e)}, 400)

        except Exception:
            self.reply({"error": "Error al registrar la compra"}, 500)

if __name__ == "__main__":
    initialize()
    print("TIOCAP API activa en puerto 3001", flush=True)
    ThreadingHTTPServer(
        ("127.0.0.1", 3001), Handler
    ).serve_forever()
