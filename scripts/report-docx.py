#!/usr/bin/env python3
"""Генератор клиентского DOCX-отчёта ARTEX.

Вход (JSON-файлы, экспортируются из ARTEX / создаются вручную):
  --meta      metadata.json  — данные проекта/задачи (см. META_SCHEMA ниже)
  --findings  findings.json  — список находок (поля как в таблице findings ARTEX)
  --report-md report.md      — полный отчёт агента (markdown, приложение)

Выход: --out report.docx (python-docx).

Пример:
  python3 scripts/report-docx.py \
    --meta export/meta.json --findings export/findings.json \
    --report-md export/report.md --out report.docx
"""

import argparse
import datetime
import json
import sys

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor

SEVERITY_RU = {
    "critical": ("Критический", RGBColor(0xC6, 0x28, 0x28)),
    "high": ("Высокий", RGBColor(0xE5, 0x3E, 0x3E)),
    "medium": ("Средний", RGBColor(0xD6, 0x9E, 0x2E)),
    "low": ("Низкий", RGBColor(0x31, 0x81, 0x35)),
    "info": ("Информационный", RGBColor(0x2B, 0x6C, 0xB0)),
}

METHODOLOGY = (
    "Тестирование проводилось по методологии PTES (Penetration Testing Execution Standard) "
    "с использованием контрольных списков OWASP Web Security Testing Guide и OWASP Top 10. "
    "Работы выполнялись только в согласованном объёме (scope), без воздействия на системы вне периметра. "
    "Все проверки, где это применимо, фиксировались системой записи трафика с привязкой доказательств "
    "(запрос/ответ) к каждой находке."
)

CONFIDENTIALITY = (
    "Настоящий документ содержит конфиденциальную информацию о защищённости информационных систем "
    "заказчика и предназначен исключительно для уполномоченных лиц. Распространение, копирование "
    "и передача третьим лицам без письменного согласия сторон запрещены."
)


def shade_cell(cell, hex_color: str):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:fill"), hex_color)
    tc_pr.append(shd)


def set_cell_text(cell, text: str, bold=False, color=None, size=9):
    cell.text = ""
    p = cell.paragraphs[0]
    run = p.add_run(str(text))
    run.bold = bold
    run.font.size = Pt(size)
    if color is not None:
        run.font.color.rgb = color


def h1(doc, text):
    p = doc.add_heading(text, level=1)
    return p


def h2(doc, text):
    return doc.add_heading(text, level=2)


def para(doc, text, size=10.5):
    p = doc.add_paragraph(text)
    p.paragraph_format.space_after = Pt(6)
    for run in p.runs:
        run.font.size = Pt(size)
    return p


def risk_level(by_sev):
    if by_sev.get("critical", 0) > 0:
        return "Высокий"
    if by_sev.get("high", 0) > 0:
        return "Повышенный"
    if by_sev.get("medium", 0) > 0:
        return "Средний"
    if by_sev.get("low", 0) > 0:
        return "Низкий"
    return "Низкий (уязвимостей не выявлено)"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--meta", required=True)
    ap.add_argument("--findings", required=True)
    ap.add_argument("--report-md", required=True)
    ap.add_argument("--out", default="report.docx")
    args = ap.parse_args()

    meta = json.load(open(args.meta, encoding="utf-8"))
    findings = json.load(open(args.findings, encoding="utf-8"))
    try:
        report_md = open(args.report_md, encoding="utf-8").read()
    except FileNotFoundError:
        report_md = "(полный отчёт агента не приложен)"

    by_sev = {}
    for f in findings:
        sev = (f.get("severity") or "info").lower()
        by_sev[sev] = by_sev.get(sev, 0) + 1

    doc = Document()
    for section in doc.sections:
        section.top_margin = Mm(20)
        section.bottom_margin = Mm(20)
        section.left_margin = Mm(22)
        section.right_margin = Mm(22)

    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(10.5)

    # ── Титульная страница ────────────────────────────────────────────────
    for _ in range(6):
        doc.add_paragraph()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("ОТЧЁТ О ТЕСТИРОВАНИИ\nНА ПРОНИКНОВЕНИЕ")
    r.bold = True
    r.font.size = Pt(24)
    r.font.color.rgb = RGBColor(0x1F, 0x3B, 0x5C)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(meta.get("project", "Без названия"))
    r.font.size = Pt(15)

    doc.add_paragraph()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(f"Заказчик: {meta.get('client', '—')}")
    r.font.size = Pt(12)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(
        f"Дата отчёта: {meta.get('date') or datetime.date.today().isoformat()}    "
        f"Исполнитель: {meta.get('tester', '—')}"
    )
    r.font.size = Pt(12)

    doc.add_paragraph()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("КОНФИДЕНЦИАЛЬНО")
    r.bold = True
    r.font.size = Pt(14)
    r.font.color.rgb = RGBColor(0xC6, 0x28, 0x28)

    doc.add_page_break()

    # ── 1. Резюме для руководства ─────────────────────────────────────────
    h1(doc, "1. Резюме для руководства")
    total = len(findings)
    sev_line = "; ".join(
        f"{SEVERITY_RU.get(k, (k, None))[0]}: {v}" for k, v in sorted(by_sev.items())
    ) or "нет"
    para(doc, CONFIDENTIALITY, size=9)
    para(
        doc,
        f"Проведено тестирование на проникновение: {meta.get('project', '—')}. "
        f"Период работ: {meta.get('start', '—')} — {meta.get('end', '—')}. "
        f"Всего выявлено находок: {total} ({sev_line}). "
        f"Итоговая оценка риска: {risk_level(by_sev)}.",
    )
    targets = meta.get("targets") or []
    para(doc, "Объём тестирования: " + (", ".join(targets) if targets else meta.get("scope", "—")) + ".")
    limitations = meta.get("limitations") or []
    if limitations:
        p = doc.add_paragraph()
        r = p.add_run("Ограничения тестирования:")
        r.bold = True
        r.font.size = Pt(10.5)
        r.font.color.rgb = RGBColor(0x9C, 0x27, 0x00)
        for lim in limitations:
            lp = doc.add_paragraph()
            lp.paragraph_format.left_indent = Mm(6)
            lr = lp.add_run("• " + lim)
            lr.font.size = Pt(10)
    if total:
        para(doc, "Ключевые рекомендации:")
        for f in sorted(
            findings,
            key=lambda x: ["critical", "high", "medium", "low", "info"].index(
                (x.get("severity") or "info").lower()
            ),
        )[:3]:
            sev_ru, color = SEVERITY_RU.get((f.get("severity") or "info").lower(), ("?", RGBColor(0, 0, 0)))
            para(doc, f"• [{sev_ru}] {f.get('name', '—')}: устранить в первую очередь.", size=10)

    # ── 2. Методология ────────────────────────────────────────────────────
    h1(doc, "2. Методология")
    para(doc, METHODOLOGY)
    tools = meta.get("tools") or []
    if tools:
        para(doc, "Использованные средства: " + ", ".join(tools) + ".")

    # ── 3. Сводная таблица находок ────────────────────────────────────────
    h1(doc, "3. Сводная таблица находок")
    table = doc.add_table(rows=1, cols=5)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    headers = ["ID", "Критичность", "Класс", "Название", "Статус проверки"]
    widths = [Mm(12), Mm(25), Mm(30), Mm(75), Mm(35)]
    for i, htext in enumerate(headers):
        set_cell_text(table.rows[0].cells[i], htext, bold=True, size=9)
        shade_cell(table.rows[0].cells[i], "D9E2F3")
    for f in sorted(
        findings,
        key=lambda x: ["critical", "high", "medium", "low", "info"].index(
            (x.get("severity") or "info").lower()
        ),
    ):
        row = table.add_row()
        sev = (f.get("severity") or "info").lower()
        sev_ru, color = SEVERITY_RU.get(sev, (sev, RGBColor(0, 0, 0)))
        set_cell_text(row.cells[0], f.get("id", ""), size=9)
        set_cell_text(row.cells[1], sev_ru, bold=True, color=color, size=9)
        set_cell_text(row.cells[2], f.get("vulnclass", "—"), size=9)
        set_cell_text(row.cells[3], f.get("name", "—"), size=9)
        ver = f.get("verification_status") or f.get("status") or "—"
        set_cell_text(row.cells[4], ver, size=9)
    for row in table.rows:
        for i, w in enumerate(widths):
            row.cells[i].width = w

    # ── 4. Детали находок ─────────────────────────────────────────────────
    h1(doc, "4. Детали находок")
    if not findings:
        para(doc, "Находок не зафиксировано.")
    for i, f in enumerate(sorted(
        findings,
        key=lambda x: ["critical", "high", "medium", "low", "info"].index(
            (x.get("severity") or "info").lower()
        ),
    ), 1):
        sev = (f.get("severity") or "info").lower()
        sev_ru, color = SEVERITY_RU.get(sev, (sev, RGBColor(0, 0, 0)))
        h2(doc, f"4.{i} [{sev_ru}] {f.get('name', 'Без названия')}")
        para(doc, f"Класс: {f.get('vulnclass', '—')}    Актив: {f.get('asset', '—')}")
        if f.get("summary"):
            para(doc, f.get("summary"))
        if f.get("evidence"):
            p = doc.add_paragraph()
            r = p.add_run("Доказательства:\n")
            r.bold = True
            r.font.size = Pt(10)
            ev = doc.add_paragraph(f.get("evidence"))
            for run in ev.runs:
                run.font.name = "Consolas"
                run.font.size = Pt(8.5)
        note = f.get("verification_note") or f.get("recommendation") or ""
        if note:
            p = doc.add_paragraph()
            r = p.add_run("Рекомендации: ")
            r.bold = True
            r.font.size = Pt(10)
            p.add_run(note)

    # ── 5. Приложение: полный отчёт агента ────────────────────────────────
    doc.add_page_break()
    h1(doc, "Приложение А. Полный отчёт системы")
    for line in report_md.splitlines():
        if line.startswith("# "):
            h2(doc, line[2:])
        elif line.startswith("## "):
            doc.add_heading(line[3:], level=3)
        elif line.strip():
            para(doc, line, size=9.5)

    doc.save(args.out)
    print(f"Отчёт сохранён: {args.out}")


if __name__ == "__main__":
    main()
