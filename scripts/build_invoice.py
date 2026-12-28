"""Собирает учебный PDF-счёт из data/order.json, чтобы счёт и страница не расходились.

Запуск:
    pip install fpdf2
    python scripts/build_invoice.py путь/к/Regular.ttf путь/к/Bold.ttf

Подойдёт любой шрифт с кириллицей. В репозитории лежит счёт с Liberation Sans.
"""

import json
import sys
from pathlib import Path

from fpdf import FPDF

ROOT = Path(__file__).resolve().parent.parent


def money(kopecks: int) -> str:
    rubles, rest = divmod(kopecks, 100)
    return f"{rubles:,}".replace(",", "\u00a0") + f",{rest:02d}"


def build(order: dict, regular: str, bold: str) -> FPDF:
    priced = [item for item in order["items"] if item["lineTotalKopecks"] is not None]
    skipped = [item for item in order["items"] if item["lineTotalKopecks"] is None]
    total = sum(item["quantity"] * item["unitPriceKopecks"] for item in priced)
    if total != order["totalKopecks"]:
        raise ValueError("Сумма строк не равна итогу заявки")

    pdf = FPDF()
    pdf.set_margins(18, 18)
    pdf.add_font("main", "", regular)
    pdf.add_font("main", "B", bold)
    pdf.set_title(f"Учебный счёт {order['invoice']['number']}")
    pdf.add_page()

    def line(text: str, size: int = 10, style: str = "", gap: float = 5.5) -> None:
        pdf.set_font("main", style, size)
        pdf.multi_cell(0, gap, text, new_x="LMARGIN", new_y="NEXT")

    payer = order["payer"]
    line(f"Счёт {order['invoice']['number']}", 20, "B", 10)
    line(f"по заявке №{order['number']}", 11, gap=7)
    pdf.set_text_color(180, 80, 31)
    line("Учебный документ с вымышленными данными. Не для реальных платежей.", 10, "B", 8)
    pdf.set_text_color(28, 43, 48)
    pdf.ln(2)
    line("Поставщик: ООО Учебный поставщик (вымышленная организация)")
    line(f"Плательщик: {payer['name']}, ИНН {payer['inn']}, КПП {payer['kpp']}")
    line(f"{payer['address']}, {payer['email']}")
    line("Банковские реквизиты не указаны: документ учебный.")
    pdf.ln(5)

    pdf.set_font("main", "", 9)
    pdf.set_draw_color(207, 217, 218)
    with pdf.table(
        col_widths=(8, 92, 18, 26, 30),
        text_align=("LEFT", "LEFT", "RIGHT", "RIGHT", "RIGHT"),
        borders_layout="HORIZONTAL_LINES",
        line_height=5,
        padding=1.6,
    ) as table:
        table.row(("№", "Товар", "Кол-во", "Цена, руб.", "Сумма, руб."))
        for item in priced:
            table.row(
                (
                    str(item["id"]),
                    item["supplierName"],
                    f"{item['quantity']} {item['unit']}",
                    money(item["unitPriceKopecks"]),
                    money(item["lineTotalKopecks"]),
                )
            )

    pdf.ln(5)
    pdf.set_font("main", "B", 13)
    pdf.cell(0, 8, f"Итого: {money(total)} руб.", align="R", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("main", "", 9)
    pdf.cell(0, 6, "Отдельное начисление НДС не предусмотрено", align="R", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(5)
    for item in skipped:
        line(
            f"Позиция {item['id']} ({item['clientName']}, {item['quantity']} {item['unit']}) "
            "в счёт и итог не включена.",
            9,
        )
    return pdf


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    data = json.loads((ROOT / "data" / "order.json").read_text(encoding="utf-8"))
    target = ROOT / "assets" / data["invoice"]["filename"]
    build(data, sys.argv[1], sys.argv[2]).output(str(target))
    print(f"Готово: {target}")
