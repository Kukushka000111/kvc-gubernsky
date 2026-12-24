#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Сборка итогового отчёта МДП КВЦ «Губернский» в report/MDP_KVC_Gubernsky.docx.

Оформление по правилам КГУ / ГОСТ:
- A4, поля 30/10/20/20 мм;
- Times New Roman 14 пт для всего текста, заголовков, списков, подписей и оглавления
  (12 пт только внутри ячеек таблиц и в колонтитуле с номером страницы);
- интервалы до и после абзаца 0 пт везде, межстрочный интервал 1,5 (в таблицах 1,15);
- выравнивание по ширине и абзацный отступ 1,25 см для обычного текста и списков;
- настоящие списки Word через numbering.xml (маркер «—», буквы «а)», цифры «1.» только в источниках);
- без полужирного и курсива в обычном тексте и списках, без средних тире «–».
"""
import re
import subprocess
import sys
import zipfile
from pathlib import Path

from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Mm, Pt, RGBColor
from lxml import etree
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
REPORT_DIR = ROOT / "report"
SECTIONS_DIR = REPORT_DIR / "sections"
OUT_DOCX = REPORT_DIR / "MDP_KVC_Gubernsky.docx"

BLACK = RGBColor(0x00, 0x00, 0x00)
FONT_BODY = "Times New Roman"

USABLE_WIDTH_CM = 17.0  # 21.0 - 3.0 - 1.0
FIRST_LINE_TWIPS = "709"  # 1,25 см в dxa (twips)

W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
W = f"{{{W_NS}}}"

THEME_FONT_ATTRS = ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme")
THEME_COLOR_ATTRS = ("w:themeColor", "w:themeShade", "w:themeTint")

EN_DASH_BETWEEN_DIGITS_RE = re.compile(r"(?<=\d)\s*[\u2013\u2012]\s*(?=\d)")
EN_DASH_CODE_RANGE_RE = re.compile(r"(?<=\d)[\u2013\u2012](?=[A-Za-zА-Яа-яЁё]{1,4}\d)")
INLINE_RE = re.compile(r"`([^`]+)`|\*\*(.+?)\*\*|\*([^*]+)\*", re.S)
FIGURE_CAPTION_STRICT_RE = re.compile(r"^Рис\.\s+(1\.[1-9]\d*|2\.[1-9]\d*)\.\s+\S")


# ---------------------------------------------------------------------------
# Типографика и очистка встроенной Markdown-разметки
# ---------------------------------------------------------------------------

def normalize_dashes(text: str) -> str:
    """Заменяет среднее тире (\u2013): между цифрами на '-', иначе на '—' (\u2014)."""
    if not text:
        return text
    text = EN_DASH_BETWEEN_DIGITS_RE.sub("-", text)
    text = EN_DASH_CODE_RANGE_RE.sub("-", text)
    text = text.replace("\u2012", "-")
    text = text.replace("\u2013", "\u2014")
    text = text.replace("\u2015", "\u2014")
    return text


def strip_md(text: str) -> str:
    """Снимает маркеры `код`, **жирный**, *курсив* и нормализует тире."""
    def _unwrap(match):
        if match.group(1) is not None:
            return match.group(1)
        if match.group(2) is not None:
            return match.group(2)
        return match.group(3)

    prev = None
    cur = text
    while prev != cur:
        prev = cur
        cur = INLINE_RE.sub(_unwrap, cur)
    return normalize_dashes(cur.strip())


def strip_md_keep_edges(text: str) -> str:
    """Снимает маркеры `код`, **жирный**, *курсив* без обрезки краевых пробелов."""
    def _unwrap(match):
        if match.group(1) is not None:
            return match.group(1)
        if match.group(2) is not None:
            return match.group(2)
        return match.group(3)

    prev = None
    cur = text
    while prev != cur:
        prev = cur
        cur = INLINE_RE.sub(_unwrap, cur)
    return normalize_dashes(cur)


# ---------------------------------------------------------------------------
# Низкоуровневые помощники оформления шрифтов и интервалов
# ---------------------------------------------------------------------------

def _apply_rpr_xml(rpr, name: str, size_pt: float, bold: bool):
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.insert(0, rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rfonts.set(qn(attr), name)
    for attr in THEME_FONT_ATTRS:
        if rfonts.get(qn(attr)) is not None:
            del rfonts.attrib[qn(attr)]

    half_pts = str(int(round(size_pt * 2)))
    for tag in ("w:sz", "w:szCs"):
        el = rpr.find(qn(tag))
        if el is None:
            el = OxmlElement(tag)
            rpr.append(el)
        el.set(qn("w:val"), half_pts)

    for tag in ("w:i", "w:iCs"):
        el = rpr.find(qn(tag))
        if el is not None:
            rpr.remove(el)

    for tag in ("w:b", "w:bCs"):
        el = rpr.find(qn(tag))
        if bold:
            if el is None:
                el = OxmlElement(tag)
                rpr.append(el)
            elif el.get(qn("w:val")) is not None:
                del el.attrib[qn("w:val")]
        else:
            if el is not None:
                rpr.remove(el)

    color_el = rpr.find(qn("w:color"))
    if color_el is None:
        color_el = OxmlElement("w:color")
        rpr.append(color_el)
    color_el.set(qn("w:val"), "000000")
    for attr in THEME_COLOR_ATTRS:
        if color_el.get(qn(attr)) is not None:
            del color_el.attrib[qn(attr)]


def set_run_font(run, name=FONT_BODY, size=14, bold=False):
    run.font.name = name
    run.font.size = Pt(size)
    run.font.bold = bool(bold)
    run.font.italic = False
    run.font.color.rgb = BLACK
    rpr = run._element.get_or_add_rPr()
    _apply_rpr_xml(rpr, name, size, bool(bold))


def set_style_font(style, name=FONT_BODY, size=14, bold=False):
    style.font.name = name
    style.font.size = Pt(size)
    style.font.bold = bool(bold)
    style.font.italic = False
    style.font.color.rgb = BLACK
    rpr = style.element.get_or_add_rPr()
    _apply_rpr_xml(rpr, name, size, bool(bold))


def set_zero_spacing(paragraph_or_style, line_spacing=1.5):
    pf = paragraph_or_style.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(0)
    if line_spacing is not None:
        pf.line_spacing = line_spacing
        pf.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
    ppr = (
        paragraph_or_style._p.get_or_add_pPr()
        if hasattr(paragraph_or_style, "_p")
        else paragraph_or_style.element.get_or_add_pPr()
    )
    spacing = ppr.find(qn("w:spacing"))
    if spacing is None:
        spacing = OxmlElement("w:spacing")
        ppr.append(spacing)
    spacing.set(qn("w:before"), "0")
    spacing.set(qn("w:after"), "0")
    for attr in ("w:beforeAutospacing", "w:afterAutospacing", "w:beforeLines", "w:afterLines"):
        if spacing.get(qn(attr)) is not None:
            del spacing.attrib[qn(attr)]


def add_inline(paragraph, text: str, base_size=14, bold=False):
    """Добавляет очищенный от Markdown текст единым шрифтом Times New Roman без курсива."""
    cleaned = strip_md_keep_edges(text)
    if not cleaned:
        return
    r = paragraph.add_run(cleaned)
    set_run_font(r, FONT_BODY, base_size, bold=bool(bold))


# ---------------------------------------------------------------------------
# Настоящие списки Word (numbering.xml)
# ---------------------------------------------------------------------------

class NumberingManager:
    """Управляет определениями списков в word/numbering.xml."""

    ABSTRACT_BULLET_DASH = 100
    ABSTRACT_RUSSIAN_LOWER = 101
    ABSTRACT_DECIMAL_SOURCES = 102

    def __init__(self, doc):
        self.numbering_el = doc.part.numbering_part.element
        self._next_num_id = 100
        self._install_abstract_nums()

    def _build_abstract_num(self, abstract_id: int, num_fmt: str, lvl_text: str):
        abs_num = OxmlElement("w:abstractNum")
        abs_num.set(qn("w:abstractNumId"), str(abstract_id))

        mlt = OxmlElement("w:multiLevelType")
        mlt.set(qn("w:val"), "singleLevel")
        abs_num.append(mlt)

        lvl = OxmlElement("w:lvl")
        lvl.set(qn("w:ilvl"), "0")

        start = OxmlElement("w:start")
        start.set(qn("w:val"), "1")
        lvl.append(start)

        fmt = OxmlElement("w:numFmt")
        fmt.set(qn("w:val"), num_fmt)
        lvl.append(fmt)

        suff = OxmlElement("w:suff")
        suff.set(qn("w:val"), "space")
        lvl.append(suff)

        txt = OxmlElement("w:lvlText")
        txt.set(qn("w:val"), lvl_text)
        lvl.append(txt)

        jc = OxmlElement("w:lvlJc")
        jc.set(qn("w:val"), "left")
        lvl.append(jc)

        ppr = OxmlElement("w:pPr")
        ind = OxmlElement("w:ind")
        ind.set(qn("w:left"), "0")
        ind.set(qn("w:firstLine"), FIRST_LINE_TWIPS)
        ppr.append(ind)
        lvl.append(ppr)

        rpr = OxmlElement("w:rPr")
        _apply_rpr_xml(rpr, FONT_BODY, 14, bold=False)
        lvl.append(rpr)

        abs_num.append(lvl)
        return abs_num

    def _install_abstract_nums(self):
        defs = [
            self._build_abstract_num(self.ABSTRACT_BULLET_DASH, "bullet", "\u2014"),
            self._build_abstract_num(self.ABSTRACT_RUSSIAN_LOWER, "russianLower", "%1)"),
            self._build_abstract_num(self.ABSTRACT_DECIMAL_SOURCES, "decimal", "%1."),
        ]
        # В схеме OpenXML все w:abstractNum обязаны идти строго перед первым w:num
        first_num = self.numbering_el.find(qn("w:num"))
        if first_num is not None:
            idx = list(self.numbering_el).index(first_num)
            for offset, el in enumerate(defs):
                self.numbering_el.insert(idx + offset, el)
        else:
            for el in defs:
                self.numbering_el.append(el)

    def new_list(self, kind: str) -> int:
        if kind == "ul":
            abstract_id = self.ABSTRACT_BULLET_DASH
        elif kind == "ol_sources":
            abstract_id = self.ABSTRACT_DECIMAL_SOURCES
        elif kind == "ol_alpha":
            abstract_id = self.ABSTRACT_RUSSIAN_LOWER
        else:
            raise ValueError(f"Неизвестный тип списка: {kind}")

        num_id = self._next_num_id
        self._next_num_id += 1

        num = OxmlElement("w:num")
        num.set(qn("w:numId"), str(num_id))

        abs_ref = OxmlElement("w:abstractNumId")
        abs_ref.set(qn("w:val"), str(abstract_id))
        num.append(abs_ref)

        lvl_override = OxmlElement("w:lvlOverride")
        lvl_override.set(qn("w:ilvl"), "0")
        start_override = OxmlElement("w:startOverride")
        start_override.set(qn("w:val"), "1")
        lvl_override.append(start_override)
        num.append(lvl_override)

        self.numbering_el.append(num)
        return num_id


def attach_num_pr(paragraph, num_id: int, ilvl: int = 0):
    ppr = paragraph._p.get_or_add_pPr()
    existing = ppr.find(qn("w:numPr"))
    if existing is not None:
        ppr.remove(existing)

    num_pr = OxmlElement("w:numPr")
    ilvl_el = OxmlElement("w:ilvl")
    ilvl_el.set(qn("w:val"), str(ilvl))
    num_id_el = OxmlElement("w:numId")
    num_id_el.set(qn("w:val"), str(num_id))
    num_pr.append(ilvl_el)
    num_pr.append(num_id_el)

    # В схеме CT_PPr элемент w:numPr располагается после pStyle/keepNext/keepLines/pageBreakBefore,
    # но строго до spacing/ind/jc
    insert_after_tags = {
        qn("w:pStyle"),
        qn("w:keepNext"),
        qn("w:keepLines"),
        qn("w:pageBreakBefore"),
        qn("w:widowControl"),
    }
    insert_idx = 0
    for idx, child in enumerate(list(ppr)):
        if child.tag in insert_after_tags:
            insert_idx = idx + 1
    ppr.insert(insert_idx, num_pr)


# ---------------------------------------------------------------------------
# Поля, колонтитулы и таблицы
# ---------------------------------------------------------------------------

def add_page_field(paragraph):
    """Поле PAGE в нижнем колонтитуле (12 пт Times New Roman)."""
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph.paragraph_format.first_line_indent = Cm(0)
    paragraph.paragraph_format.left_indent = Cm(0)
    set_zero_spacing(paragraph, line_spacing=1.0)
    for kind, text in (
        ("begin", None),
        ("instr", " PAGE "),
        ("separate", None),
        ("text", "2"),
        ("end", None),
    ):
        run = paragraph.add_run()
        set_run_font(run, FONT_BODY, 12, bold=False)
        if kind == "instr":
            el = OxmlElement("w:instrText")
            el.set(qn("xml:space"), "preserve")
            el.text = text
            run._element.append(el)
        elif kind == "text":
            el = OxmlElement("w:t")
            el.text = text
            run._element.append(el)
        else:
            el = OxmlElement("w:fldChar")
            el.set(qn("w:fldCharType"), kind)
            run._element.append(el)


def add_toc_field(doc):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.first_line_indent = Cm(0)
    pf.left_indent = Cm(0)
    pf.alignment = WD_ALIGN_PARAGRAPH.LEFT
    set_zero_spacing(p, line_spacing=1.5)

    def add_fld(kind, instr=None, text=None):
        r = p.add_run()
        set_run_font(r, FONT_BODY, 14, bold=False)
        if instr is not None:
            el = OxmlElement("w:instrText")
            el.set(qn("xml:space"), "preserve")
            el.text = instr
            r._element.append(el)
        elif text is not None:
            el = OxmlElement("w:t")
            el.text = text
            r._element.append(el)
        else:
            el = OxmlElement("w:fldChar")
            el.set(qn("w:fldCharType"), kind)
            r._element.append(el)

    add_fld("begin")
    add_fld(None, instr=' TOC \\o "1-2" \\h \\z \\u ')
    add_fld("separate")
    add_fld(None, text="Обновление оглавления...")
    add_fld("end")


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def set_cell_margins(table, top=30, bottom=30, left=80, right=80):
    tbl_pr = table._tbl.tblPr
    mar = OxmlElement("w:tblCellMar")
    for side, val in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        el = OxmlElement(f"w:{side}")
        el.set(qn("w:w"), str(val))
        el.set(qn("w:type"), "dxa")
        mar.append(el)
    tbl_pr.append(mar)


def set_table_borders(table):
    tbl_pr = table._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), "4")
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), "000000")
        borders.append(el)
    tbl_pr.append(borders)


def set_table_fixed_layout(table):
    tbl_pr = table._tbl.tblPr
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    tbl_pr.append(layout)
    tbl_w = OxmlElement("w:tblW")
    tbl_w.set(qn("w:w"), "5000")
    tbl_w.set(qn("w:type"), "pct")
    tbl_pr.append(tbl_w)


def set_row_cant_split(row):
    tr_pr = row._tr.get_or_add_trPr()
    el = OxmlElement("w:cantSplit")
    tr_pr.append(el)


def set_row_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    el = OxmlElement("w:tblHeader")
    tr_pr.append(el)


# ---------------------------------------------------------------------------
# Настройка документа и всех стилей
# ---------------------------------------------------------------------------

def _configure_doc_defaults(doc):
    styles_el = doc.styles.element
    doc_defaults = styles_el.find(qn("w:docDefaults"))
    if doc_defaults is None:
        doc_defaults = OxmlElement("w:docDefaults")
        styles_el.insert(0, doc_defaults)

    rpr_def = doc_defaults.find(qn("w:rPrDefault"))
    if rpr_def is None:
        rpr_def = OxmlElement("w:rPrDefault")
        doc_defaults.append(rpr_def)
    rpr = rpr_def.find(qn("w:rPr"))
    if rpr is None:
        rpr = OxmlElement("w:rPr")
        rpr_def.append(rpr)
    _apply_rpr_xml(rpr, FONT_BODY, 14, bold=False)
    lang = rpr.find(qn("w:lang"))
    if lang is None:
        lang = OxmlElement("w:lang")
        rpr.append(lang)
    lang.set(qn("w:val"), "ru-RU")
    lang.set(qn("w:eastAsia"), "ru-RU")

    ppr_def = doc_defaults.find(qn("w:pPrDefault"))
    if ppr_def is None:
        ppr_def = OxmlElement("w:pPrDefault")
        doc_defaults.append(ppr_def)
    ppr = ppr_def.find(qn("w:pPr"))
    if ppr is None:
        ppr = OxmlElement("w:pPr")
        ppr_def.append(ppr)
    spacing = ppr.find(qn("w:spacing"))
    if spacing is None:
        spacing = OxmlElement("w:spacing")
        ppr.append(spacing)
    spacing.attrib.clear()
    spacing.set(qn("w:before"), "0")
    spacing.set(qn("w:after"), "0")
    spacing.set(qn("w:line"), "360")
    spacing.set(qn("w:lineRule"), "auto")


def _ensure_toc_and_hyperlink_styles(doc):
    for level, left_cm in ((1, 0.0), (2, 0.5)):
        style_name = f"toc {level}"
        try:
            st = doc.styles[style_name]
        except KeyError:
            try:
                st = doc.styles[f"TOC {level}"]
            except KeyError:
                st = doc.styles.add_style(style_name, WD_STYLE_TYPE.PARAGRAPH)
        st.base_style = doc.styles["Normal"]
        set_style_font(st, FONT_BODY, 14, bold=False)
        st.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
        st.paragraph_format.first_line_indent = Cm(0)
        st.paragraph_format.left_indent = Cm(left_cm)
        set_zero_spacing(st, line_spacing=1.5)
        auto_redef = st.element.find(qn("w:autoRedefine"))
        if auto_redef is not None:
            st.element.remove(auto_redef)

    try:
        hl = doc.styles["Hyperlink"]
    except KeyError:
        hl = doc.styles.add_style("Hyperlink", WD_STYLE_TYPE.CHARACTER)
    set_style_font(hl, FONT_BODY, 14, bold=False)
    hl.font.underline = False
    rpr = hl.element.get_or_add_rPr()
    u_el = rpr.find(qn("w:u"))
    if u_el is None:
        u_el = OxmlElement("w:u")
        rpr.append(u_el)
    u_el.set(qn("w:val"), "none")


def setup_document():
    doc = Document()
    section = doc.sections[0]
    section.page_width = Mm(210)
    section.page_height = Mm(297)
    section.left_margin = Mm(30)
    section.right_margin = Mm(10)
    section.top_margin = Mm(20)
    section.bottom_margin = Mm(20)
    section.header_distance = Mm(10)
    section.footer_distance = Mm(10)

    _configure_doc_defaults(doc)

    # Приводим ВСЕ встроенные стили к Times New Roman без курсива и с нулевыми отступами до/после
    for st in doc.styles:
        st_name_low = (st.name or "").lower()
        is_heading_12 = st_name_low in ("heading 1", "heading 2")
        is_footer_header = "footer" in st_name_low or "header" in st_name_low
        target_size = 12 if is_footer_header else 14
        if st.type in (WD_STYLE_TYPE.PARAGRAPH, WD_STYLE_TYPE.CHARACTER, WD_STYLE_TYPE.TABLE):
            if hasattr(st, "font") and st.font is not None:
                set_style_font(st, FONT_BODY, target_size, bold=is_heading_12)
        if st.type in (WD_STYLE_TYPE.PARAGRAPH, WD_STYLE_TYPE.TABLE):
            if hasattr(st, "paragraph_format") and st.paragraph_format is not None:
                set_zero_spacing(st, line_spacing=None)

    # Normal
    normal = doc.styles["Normal"]
    set_style_font(normal, FONT_BODY, 14, bold=False)
    normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    normal.paragraph_format.first_line_indent = Cm(1.25)
    normal.paragraph_format.left_indent = Cm(0)
    set_zero_spacing(normal, line_spacing=1.5)

    # Heading 1
    h1 = doc.styles["Heading 1"]
    set_style_font(h1, FONT_BODY, 14, bold=True)
    h1.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    h1.paragraph_format.first_line_indent = Cm(0)
    h1.paragraph_format.left_indent = Cm(0)
    h1.paragraph_format.keep_with_next = True
    h1.paragraph_format.page_break_before = True
    set_zero_spacing(h1, line_spacing=1.5)

    # Heading 2
    h2 = doc.styles["Heading 2"]
    set_style_font(h2, FONT_BODY, 14, bold=True)
    h2.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
    h2.paragraph_format.first_line_indent = Cm(0)
    h2.paragraph_format.left_indent = Cm(0)
    h2.paragraph_format.keep_with_next = True
    h2.paragraph_format.page_break_before = False
    set_zero_spacing(h2, line_spacing=1.5)

    _ensure_toc_and_hyperlink_styles(doc)

    # Нижний колонтитул: без номера на титульном листе, по центру 12 пт со 2-й страницы
    section.different_first_page_header_footer = True
    first_header = section.first_page_header
    first_header.is_linked_to_previous = False
    for p in first_header.paragraphs:
        p.text = ""
        set_zero_spacing(p, line_spacing=1.0)
    header = section.header
    header.is_linked_to_previous = False
    for p in header.paragraphs:
        p.text = ""
        set_zero_spacing(p, line_spacing=1.0)
    first_footer = section.first_page_footer
    first_footer.is_linked_to_previous = False
    for p in first_footer.paragraphs:
        p.text = ""
        set_zero_spacing(p, line_spacing=1.0)
    footer = section.footer
    footer.is_linked_to_previous = False
    add_page_field(footer.paragraphs[0])

    # updateFields в settings.xml
    settings = doc.settings.element
    update = OxmlElement("w:updateFields")
    update.set(qn("w:val"), "true")
    settings.append(update)

    return doc


# ---------------------------------------------------------------------------
# Добавление элементов документа
# ---------------------------------------------------------------------------

def add_toc_title(doc, text: str):
    """Заголовок СОДЕРЖАНИЕ обычным абзацем (без Heading 1 и без outlineLvl)."""
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pf.first_line_indent = Cm(0)
    pf.left_indent = Cm(0)
    pf.keep_with_next = True
    pf.page_break_before = True
    set_zero_spacing(p, line_spacing=1.5)
    # Гарантируем отсутствие outlineLvl
    ppr = p._p.get_or_add_pPr()
    outline = ppr.find(qn("w:outlineLvl"))
    if outline is not None:
        ppr.remove(outline)
    add_inline(p, text, base_size=14, bold=True)
    return p


def add_heading(doc, text: str, level: int):
    style_name = "Heading 1" if level == 1 else "Heading 2"
    p = doc.add_paragraph(style=style_name)
    pf = p.paragraph_format
    pf.alignment = WD_ALIGN_PARAGRAPH.CENTER if level == 1 else WD_ALIGN_PARAGRAPH.LEFT
    pf.first_line_indent = Cm(0)
    pf.left_indent = Cm(0)
    pf.keep_with_next = True
    pf.page_break_before = (level == 1)
    set_zero_spacing(p, line_spacing=1.5)
    # Шрифт и размер задаём явно, а полужирность наследуется из стиля Heading 1/2
    # (чтобы Word при сборке TOC не копировал прямое <w:b/> в строки оглавления).
    cleaned = strip_md(text)
    r = p.add_run(cleaned)
    r.font.name = FONT_BODY
    r.font.size = Pt(14)
    r.font.italic = False
    r.font.color.rgb = BLACK
    rpr = r._element.get_or_add_rPr()
    _apply_rpr_xml(rpr, FONT_BODY, 14, bold=True)
    return p


def add_body_paragraph(doc, text: str):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    pf.first_line_indent = Cm(1.25)
    pf.left_indent = Cm(0)
    set_zero_spacing(p, line_spacing=1.5)
    add_inline(p, text, base_size=14, bold=False)
    return p


def add_list_paragraph(doc, text: str, num_id: int):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    pf.left_indent = Cm(0)
    pf.first_line_indent = Cm(1.25)
    set_zero_spacing(p, line_spacing=1.5)
    attach_num_pr(p, num_id=num_id, ilvl=0)
    add_inline(p, text, base_size=14, bold=False)
    return p


def add_caption(doc, text: str):
    """Подпись под рисунком: Times New Roman 14 пт, по центру, интервалы 0 пт."""
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pf.first_line_indent = Cm(0)
    pf.left_indent = Cm(0)
    pf.keep_with_next = False
    set_zero_spacing(p, line_spacing=1.5)
    add_inline(p, text, base_size=14, bold=False)
    return p


def add_table_caption(doc, text: str):
    """Подпись над таблицей: Times New Roman 14 пт, слева без отступа, интервалы 0 пт."""
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.alignment = WD_ALIGN_PARAGRAPH.LEFT
    pf.first_line_indent = Cm(0)
    pf.left_indent = Cm(0)
    pf.keep_with_next = True
    set_zero_spacing(p, line_spacing=1.5)
    add_inline(p, text, base_size=14, bold=False)
    return p


def add_figure(doc, img_path: Path, caption: str):
    norm_caption = strip_md(caption)
    if not FIGURE_CAPTION_STRICT_RE.match(norm_caption) or "Рисунок" in norm_caption:
        raise ValueError(
            f"Некорректный формат подписи рисунка (ожидается 'Рис. X.Y. Название'): {norm_caption}"
        )

    with Image.open(img_path) as im:
        px_w, px_h = im.size
    aspect = px_w / px_h
    max_w = 16.5
    max_h = 13.0 if img_path.name == "proto-mobile.png" else 19.5
    width_cm = min(max_w, max_h * aspect)
    height_cm = width_cm / aspect
    if height_cm > max_h:
        height_cm = max_h
        width_cm = height_cm * aspect

    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pf.first_line_indent = Cm(0)
    pf.left_indent = Cm(0)
    pf.keep_with_next = True
    set_zero_spacing(p, line_spacing=1.0)
    run = p.add_run()
    set_run_font(run, FONT_BODY, 14, bold=False)
    run.add_picture(str(img_path), width=Cm(width_cm), height=Cm(height_cm))
    add_caption(doc, norm_caption)


def add_table(doc, header, rows):
    ncols = len(header)
    table = doc.add_table(rows=1 + len(rows), cols=ncols)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_table_borders(table)
    set_table_fixed_layout(table)
    set_cell_margins(table)

    max_lens = []
    for j in range(ncols):
        lens = [len(strip_md(header[j]) if j < len(header) else "")]
        for row in rows:
            if j < len(row):
                lens.append(len(strip_md(row[j])))
        max_lens.append(max(8, min(max(lens), 70)))
    total = sum(max_lens)
    widths_cm = [USABLE_WIDTH_CM * w / total for w in max_lens]

    def fill_cell(cell, text: str, is_header: bool):
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        pf = p.paragraph_format
        pf.alignment = WD_ALIGN_PARAGRAPH.CENTER if is_header else WD_ALIGN_PARAGRAPH.LEFT
        pf.first_line_indent = Cm(0)
        pf.left_indent = Cm(0)
        set_zero_spacing(p, line_spacing=1.15)
        add_inline(p, text, base_size=12, bold=is_header)

    for j, cell in enumerate(table.rows[0].cells):
        fill_cell(cell, header[j] if j < len(header) else "", True)
        cell.width = Cm(widths_cm[j])
        set_cell_shading(cell, "F2F2F2")
    set_row_header(table.rows[0])
    set_row_cant_split(table.rows[0])

    for i, row_data in enumerate(rows, 1):
        row = table.rows[i]
        set_row_cant_split(row)
        for j, cell in enumerate(row.cells):
            text = row_data[j] if j < len(row_data) else ""
            fill_cell(cell, text, False)
            cell.width = Cm(widths_cm[j])

    return table


# ---------------------------------------------------------------------------
# Разбор Markdown
# ---------------------------------------------------------------------------

IMAGE_RE = re.compile(r"^\[IMAGE:\s*(.+?)\s*\|\s*(.+?)\s*\]$")
TABLE_SEP_RE = re.compile(r"^\|[\s:|-]+\|$")
CAPTION_RE = re.compile(r"^Таблица\s+\d+\.\d+\s+[\u2014\u2013-]")
OL_RE = re.compile(r"^(\s*)(\d+)\.\s+(.*)$")
UL_RE = re.compile(r"^(\s*)[-*]\s+(.*)$")


def collect_images_from_lines(lines):
    found = []
    for line in lines:
        m = IMAGE_RE.match(line.strip())
        if m:
            found.append((m.group(1).strip(), strip_md(m.group(2).strip())))
    return found


def parse_table(lines, i):
    header = [c.strip() for c in lines[i].strip().strip("|").split("|")]
    j = i + 2
    rows = []
    while j < len(lines) and lines[j].strip().startswith("|"):
        cells = [c.strip() for c in lines[j].strip().strip("|").split("|")]
        rows.append(cells)
        j += 1
    return header, rows, j


def process_markdown_lines(doc, lines, num_mgr: NumberingManager, stats: dict):
    i = 0
    n = len(lines)
    active_list_kind = None
    active_num_id = None

    def reset_list():
        nonlocal active_list_kind, active_num_id
        active_list_kind = None
        active_num_id = None

    while i < n:
        raw = lines[i]
        line = raw.strip()
        if not line:
            i += 1
            continue

        if line == "[AUTO_TOC]":
            reset_list()
            add_toc_field(doc)
            i += 1
            continue

        m = IMAGE_RE.match(line)
        if m:
            reset_list()
            img_rel, caption = m.group(1).strip(), strip_md(m.group(2).strip())
            img_path = ROOT / img_rel
            add_figure(doc, img_path, caption)
            stats["figures"] += 1
            stats["figure_captions"].append(caption)
            i += 1
            continue

        if line.startswith("# "):
            reset_list()
            text = strip_md(line[2:].strip())
            stats["current_h1"] = text
            if text.upper() == "СОДЕРЖАНИЕ":
                add_toc_title(doc, text)
            else:
                add_heading(doc, text, level=1)
                stats["headings"].append((1, text))
            i += 1
            continue

        if line.startswith("## "):
            reset_list()
            text = strip_md(line[3:].strip())
            add_heading(doc, text, level=2)
            stats["headings"].append((2, text))
            i += 1
            continue

        if line.startswith("### "):
            reset_list()
            text = strip_md(line[4:].strip())
            add_body_paragraph(doc, text)
            stats["paragraphs"] += 1
            i += 1
            continue

        if CAPTION_RE.match(line):
            reset_list()
            add_table_caption(doc, line)
            i += 1
            continue

        if line.startswith("|") and i + 1 < n and TABLE_SEP_RE.match(lines[i + 1].strip()):
            reset_list()
            header, rows, next_i = parse_table(lines, i)
            add_table(doc, header, rows)
            stats["tables"] += 1
            i = next_i
            continue

        m = OL_RE.match(raw)
        if m:
            item_text = m.group(3).strip()
            is_sources = stats.get("current_h1", "").upper() == "СПИСОК ИСПОЛЬЗУЕМЫХ ИСТОЧНИКОВ"
            kind = "ol_sources" if is_sources else "ol_alpha"
            if active_list_kind != kind:
                active_list_kind = kind
                active_num_id = num_mgr.new_list(kind)
            add_list_paragraph(doc, item_text, num_id=active_num_id)
            stats["list_items"] += 1
            i += 1
            continue

        m = UL_RE.match(raw)
        if m:
            item_text = m.group(2).strip()
            kind = "ul"
            if active_list_kind != kind:
                active_list_kind = kind
                active_num_id = num_mgr.new_list(kind)
            add_list_paragraph(doc, item_text, num_id=active_num_id)
            stats["list_items"] += 1
            i += 1
            continue

        if line.startswith(">"):
            reset_list()
            quote_lines = []
            while i < n and lines[i].strip().startswith(">"):
                q = lines[i].strip()[1:].lstrip()
                if q:
                    quote_lines.append(q)
                i += 1
            add_body_paragraph(doc, " ".join(quote_lines))
            stats["paragraphs"] += 1
            continue

        if line.startswith("```"):
            reset_list()
            code_lines = []
            i += 1
            while i < n and not lines[i].strip().startswith("```"):
                code_lines.append(lines[i].rstrip("\n"))
                i += 1
            i += 1
            for cl in code_lines:
                if cl.strip():
                    add_body_paragraph(doc, cl.strip())
                    stats["paragraphs"] += 1
            continue

        reset_list()
        add_body_paragraph(doc, line)
        stats["paragraphs"] += 1
        i += 1


# ---------------------------------------------------------------------------
# Титульный лист (строго Times New Roman 14 пт, интервалы 0 пт, жирный только ОТЧЁТ)
# ---------------------------------------------------------------------------

def title_para(doc, text="", bold=False, align=WD_ALIGN_PARAGRAPH.CENTER, left_indent_cm=0.0):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.alignment = align
    pf.first_line_indent = Cm(0)
    pf.left_indent = Cm(left_indent_cm)
    set_zero_spacing(p, line_spacing=1.5)
    if text:
        add_inline(p, text, base_size=14, bold=bold)
    return p


def title_spacer(doc, count=1):
    for _ in range(count):
        title_para(doc, "", bold=False, align=WD_ALIGN_PARAGRAPH.CENTER, left_indent_cm=0.0)


def short_name(full: str) -> str:
    parts = full.split()
    if len(parts) >= 3:
        return f"{parts[1][0]}. {parts[2][0]}. {parts[0]}"
    if len(parts) == 2:
        return f"{parts[1][0]}. {parts[0]}"
    return full


def build_title_page(doc, lines):
    clean = [l.strip() for l in lines]
    while clean and not clean[0]:
        clean.pop(0)
    while clean and not clean[-1]:
        clean.pop()

    idx_report = next(i for i, l in enumerate(clean) if strip_md(l) == "ОТЧЁТ")
    header = [strip_md(l) for l in clean[:idx_report] if l]
    report_title = strip_md(clean[idx_report])
    report_subtitle = strip_md(clean[idx_report + 1])

    idx_topic = next(i for i, l in enumerate(clean) if strip_md(l).startswith("на тему:"))
    topic_line = strip_md(clean[idx_topic])
    topic_inline = topic_line[len("на тему:"):].strip()
    if topic_inline:
        topic_lines = [f"на тему: {topic_inline}"]
    else:
        next_non_empty = next(strip_md(l) for l in clean[idx_topic + 1:] if l.strip())
        topic_lines = ["на тему:", next_non_empty]

    idx_exec = next(i for i, l in enumerate(clean) if strip_md(l).startswith("Выполнил:"))
    idx_sup = next(i for i, l in enumerate(clean) if strip_md(l).startswith("Руководитель:"))
    exec_label = strip_md(clean[idx_exec])
    exec_lines = [strip_md(l) for l in clean[idx_exec + 1:idx_sup] if l]

    sup_label = strip_md(clean[idx_sup])
    city_idx = next(i for i in range(len(clean) - 1, -1, -1) if clean[i])
    sup_lines = [strip_md(l) for l in clean[idx_sup + 1:city_idx] if l]
    city = strip_md(clean[city_idx])

    # Шапка университета (без жирного, 14 пт)
    for line in header:
        title_para(doc, line, bold=False, align=WD_ALIGN_PARAGRAPH.CENTER)

    title_spacer(doc, 2)

    # Слово ОТЧЁТ — единственный полужирный элемент на титульном листе
    title_para(doc, report_title, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER)
    title_para(doc, report_subtitle, bold=False, align=WD_ALIGN_PARAGRAPH.CENTER)
    for tl in topic_lines:
        title_para(doc, tl, bold=False, align=WD_ALIGN_PARAGRAPH.CENTER)

    title_spacer(doc, 2)

    # Блок «Выполнил / Руководитель» справа (без жирного)
    left = 8.5
    title_para(doc, exec_label, bold=False, align=WD_ALIGN_PARAGRAPH.LEFT, left_indent_cm=left)
    for l in exec_lines:
        title_para(doc, l, bold=False, align=WD_ALIGN_PARAGRAPH.LEFT, left_indent_cm=left)
    if exec_lines:
        title_para(
            doc,
            f"______________ /{short_name(exec_lines[-1])}/",
            bold=False,
            align=WD_ALIGN_PARAGRAPH.LEFT,
            left_indent_cm=left,
        )

    title_spacer(doc, 1)

    title_para(doc, sup_label, bold=False, align=WD_ALIGN_PARAGRAPH.LEFT, left_indent_cm=left)
    for l in sup_lines:
        title_para(doc, l, bold=False, align=WD_ALIGN_PARAGRAPH.LEFT, left_indent_cm=left)
    if sup_lines:
        title_para(
            doc,
            f"______________ /{short_name(sup_lines[-1])}/",
            bold=False,
            align=WD_ALIGN_PARAGRAPH.LEFT,
            left_indent_cm=left,
        )

    title_spacer(doc, 2)

    # Город и год внизу первой страницы
    title_para(doc, city, bold=False, align=WD_ALIGN_PARAGRAPH.CENTER)


# ---------------------------------------------------------------------------
# Обновление оглавления через Word COM и постобработка XML после сохранения Word
# ---------------------------------------------------------------------------

def _sanitize_rpr_lxml(rpr, size_half_pts="28", allow_bold=False):
    rfonts = rpr.find(f"{W}rFonts")
    if rfonts is None:
        rfonts = etree.Element(f"{W}rFonts")
        rpr.insert(0, rfonts)
    for attr in ("ascii", "hAnsi", "cs", "eastAsia"):
        rfonts.set(f"{W}{attr}", FONT_BODY)
    for attr in ("asciiTheme", "hAnsiTheme", "eastAsiaTheme", "cstheme"):
        rfonts.attrib.pop(f"{W}{attr}", None)

    if size_half_pts is not None:
        for tag in ("sz", "szCs"):
            el = rpr.find(f"{W}{tag}")
            if el is None:
                el = etree.SubElement(rpr, f"{W}{tag}")
            el.set(f"{W}val", size_half_pts)

    for tag in ("i", "iCs"):
        el = rpr.find(f"{W}{tag}")
        if el is not None:
            rpr.remove(el)

    if not allow_bold:
        for tag in ("b", "bCs"):
            el = rpr.find(f"{W}{tag}")
            if el is not None:
                rpr.remove(el)

    color = rpr.find(f"{W}color")
    if color is None:
        color = etree.SubElement(rpr, f"{W}color")
    color.set(f"{W}val", "000000")
    for attr in ("themeColor", "themeShade", "themeTint"):
        color.attrib.pop(f"{W}{attr}", None)


def _sanitize_spacing_lxml(ppr, force_line_360=False):
    spacing = ppr.find(f"{W}spacing")
    if spacing is None:
        spacing = etree.SubElement(ppr, f"{W}spacing")
    spacing.set(f"{W}before", "0")
    spacing.set(f"{W}after", "0")
    for attr in ("beforeAutospacing", "afterAutospacing", "beforeLines", "afterLines"):
        spacing.attrib.pop(f"{W}{attr}", None)
    if force_line_360:
        spacing.set(f"{W}line", "360")
        spacing.set(f"{W}lineRule", "auto")


def post_word_cleanup(path: Path):
    """Нормализует XML-стили TOC, интервалы 0 пт, шрифты Times New Roman и updateFields после Word."""
    tmp = path.with_name(path.name + ".tmp")
    toc_style_ids = set()

    with zipfile.ZipFile(path, "r") as zin:
        styles_bytes = zin.read("word/styles.xml")
        styles_root = etree.fromstring(styles_bytes)
        for st in styles_root.findall(f"{W}style"):
            name_el = st.find(f"{W}name")
            st_name = (name_el.get(f"{W}val") if name_el is not None else "") or ""
            st_low = st_name.lower()
            st_id = st.get(f"{W}styleId") or ""
            if st_low.startswith("toc "):
                toc_style_ids.add(st_id)

    with zipfile.ZipFile(path, "r") as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)

            if item.filename == "word/settings.xml":
                root = etree.fromstring(data)
                upd = root.find(f"{W}updateFields")
                if upd is None:
                    upd = etree.SubElement(root, f"{W}updateFields")
                upd.set(f"{W}val", "true")
                data = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)

            elif item.filename == "word/theme/theme1.xml":
                text = data.decode("utf-8")
                text = text.replace('typeface="Calibri"', f'typeface="{FONT_BODY}"')
                text = text.replace('typeface="Cambria"', f'typeface="{FONT_BODY}"')
                text = text.replace('typeface="Calibri Light"', f'typeface="{FONT_BODY}"')
                data = text.encode("utf-8")

            elif item.filename == "word/styles.xml":
                root = etree.fromstring(data)
                doc_def = root.find(f"{W}docDefaults")
                if doc_def is not None:
                    rpr = doc_def.find(f"{W}rPrDefault/{W}rPr")
                    if rpr is not None:
                        _sanitize_rpr_lxml(rpr, size_half_pts="28", allow_bold=False)
                    ppr = doc_def.find(f"{W}pPrDefault/{W}pPr")
                    if ppr is not None:
                        _sanitize_spacing_lxml(ppr, force_line_360=True)

                for st in root.findall(f"{W}style"):
                    st_type = st.get(f"{W}type") or ""
                    name_el = st.find(f"{W}name")
                    st_name = ((name_el.get(f"{W}val") if name_el is not None else "") or "").lower()
                    is_h12 = st_name in ("heading 1", "heading 2")
                    is_fh = "footer" in st_name or "header" in st_name
                    is_toc = st_name.startswith("toc ")
                    is_hl = st_name == "hyperlink"
                    sz = "24" if is_fh else "28"

                    if st_type in ("paragraph", "table"):
                        ppr = st.find(f"{W}pPr")
                        if ppr is None:
                            ppr = etree.SubElement(st, f"{W}pPr")
                        _sanitize_spacing_lxml(ppr, force_line_360=is_toc)
                        if is_toc:
                            ind = ppr.find(f"{W}ind")
                            if ind is None:
                                ind = etree.SubElement(ppr, f"{W}ind")
                            ind.set(f"{W}firstLine", "0")
                            ind.attrib.pop(f"{W}hanging", None)
                            auto_redef = st.find(f"{W}autoRedefine")
                            if auto_redef is not None:
                                st.remove(auto_redef)

                    rpr = st.find(f"{W}rPr")
                    if rpr is not None or is_toc or is_hl or is_h12:
                        if rpr is None:
                            rpr = etree.SubElement(st, f"{W}rPr")
                        _sanitize_rpr_lxml(rpr, size_half_pts=sz, allow_bold=is_h12)
                        if is_hl or is_toc:
                            u_el = rpr.find(f"{W}u")
                            if u_el is None:
                                u_el = etree.SubElement(rpr, f"{W}u")
                            u_el.set(f"{W}val", "none")

                data = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)

            elif item.filename == "word/document.xml":
                root = etree.fromstring(data)
                # Определяем styleId для Heading 1 и Heading 2
                h12_style_ids = set()
                for st in styles_root.findall(f"{W}style"):
                    name_el = st.find(f"{W}name")
                    st_name = ((name_el.get(f"{W}val") if name_el is not None else "") or "").lower()
                    if st_name in ("heading 1", "heading 2"):
                        h12_style_ids.add(st.get(f"{W}styleId") or "")

                seen_vvedenie = False
                for p in root.iter(f"{W}p"):
                    in_table = any(anc.tag == f"{W}tc" for anc in p.iterancestors())
                    ppr = p.find(f"{W}pPr")
                    if ppr is None:
                        ppr = etree.Element(f"{W}pPr")
                        p.insert(0, ppr)
                    pstyle = ppr.find(f"{W}pStyle")
                    style_val = pstyle.get(f"{W}val") if pstyle is not None else ""
                    p_text = "".join(t.text or "" for t in p.iter(f"{W}t")).strip()
                    if style_val in h12_style_ids and p_text == "ВВЕДЕНИЕ":
                        seen_vvedenie = True

                    is_toc_p = (style_val in toc_style_ids) or any(
                        "TOC " in (it.text or "") or "PAGEREF " in (it.text or "")
                        for it in p.iter(f"{W}instrText")
                    )
                    has_drawing = any(True for _ in p.iter(f"{W}drawing"))
                    is_fig_cap = p_text.startswith("Рис. ")
                    is_tbl_cap = bool(re.match(r"^Таблица\s+\d+\.\d+\s+—", p_text))
                    is_body_or_list = (
                        seen_vvedenie
                        and not in_table
                        and style_val not in h12_style_ids
                        and not is_toc_p
                        and not has_drawing
                        and not is_fig_cap
                        and not is_tbl_cap
                        and bool(p_text)
                    )

                    _sanitize_spacing_lxml(
                        ppr,
                        force_line_360=(is_toc_p or is_body_or_list or style_val in h12_style_ids or is_fig_cap or is_tbl_cap),
                    )
                    if in_table:
                        sp = ppr.find(f"{W}spacing")
                        if sp is not None:
                            sp.set(f"{W}line", "276")
                            sp.set(f"{W}lineRule", "auto")

                    if is_body_or_list:
                        # Вставляем/обновляем ind и jc в порядке CT_PPr (после spacing, до outlineLvl/rPr)
                        ind = ppr.find(f"{W}ind")
                        if ind is None:
                            ind = etree.Element(f"{W}ind")
                            sp_el = ppr.find(f"{W}spacing")
                            sp_idx = list(ppr).index(sp_el) + 1 if sp_el is not None else len(ppr)
                            ppr.insert(sp_idx, ind)
                        ind.attrib.clear()
                        ind.set(f"{W}left", "0")
                        ind.set(f"{W}firstLine", FIRST_LINE_TWIPS)

                        jc = ppr.find(f"{W}jc")
                        if jc is None:
                            jc = etree.Element(f"{W}jc")
                            ind_idx = list(ppr).index(ind) + 1
                            ppr.insert(ind_idx, jc)
                        jc.set(f"{W}val", "both")

                    if is_toc_p and not in_table:
                        ind = ppr.find(f"{W}ind")
                        if ind is None:
                            ind = etree.SubElement(ppr, f"{W}ind")
                        ind.set(f"{W}firstLine", "0")
                        ind.attrib.pop(f"{W}hanging", None)

                        p_rpr = ppr.find(f"{W}rPr")
                        if p_rpr is not None:
                            _sanitize_rpr_lxml(p_rpr, size_half_pts="28", allow_bold=False)

                    # Явно задаём Times New Roman и размер (12 пт в таблицах, 14 пт вне таблиц) каждому run
                    target_sz = "24" if in_table else "28"
                    for r in p.iter(f"{W}r"):
                        rpr = r.find(f"{W}rPr")
                        if rpr is None:
                            rpr = etree.Element(f"{W}rPr")
                            r.insert(0, rpr)
                        if is_toc_p and not in_table:
                            _sanitize_rpr_lxml(rpr, size_half_pts="28", allow_bold=False)
                            u_el = rpr.find(f"{W}u")
                            if u_el is not None:
                                u_el.set(f"{W}val", "none")
                        else:
                            # Сохраняем текущую полужирность (шапки таблиц, ОТЧЁТ, СОДЕРЖАНИЕ, H1/H2), но убираем курсив
                            has_bold = (
                                rpr.find(f"{W}b") is not None
                                and rpr.find(f"{W}b").get(f"{W}val", "1") not in ("0", "false")
                            )
                            _sanitize_rpr_lxml(rpr, size_half_pts=target_sz, allow_bold=has_bold)

                    for rf in p.iter(f"{W}rFonts"):
                        for attr in ("ascii", "hAnsi", "cs", "eastAsia"):
                            rf.set(f"{W}{attr}", FONT_BODY)
                        for attr in ("asciiTheme", "hAnsiTheme", "eastAsiaTheme", "cstheme"):
                            rf.attrib.pop(f"{W}{attr}", None)

                data = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)

            elif item.filename.startswith("word/footer") and item.filename.endswith(".xml"):
                root = etree.fromstring(data)
                for p in root.iter(f"{W}p"):
                    ppr = p.find(f"{W}pPr")
                    if ppr is None:
                        ppr = etree.Element(f"{W}pPr")
                        p.insert(0, ppr)
                    _sanitize_spacing_lxml(ppr, force_line_360=False)
                    for r in p.iter(f"{W}r"):
                        rpr = r.find(f"{W}rPr")
                        if rpr is None:
                            rpr = etree.Element(f"{W}rPr")
                            r.insert(0, rpr)
                        _sanitize_rpr_lxml(rpr, size_half_pts="24", allow_bold=False)
                for rf in root.iter(f"{W}rFonts"):
                    for attr in ("ascii", "hAnsi", "cs", "eastAsia"):
                        rf.set(f"{W}{attr}", FONT_BODY)
                    for attr in ("asciiTheme", "hAnsiTheme", "eastAsiaTheme", "cstheme"):
                        rf.attrib.pop(f"{W}{attr}", None)
                data = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)

            zout.writestr(item, data)

    tmp.replace(path)


def update_toc_via_word_com(docx_path: Path) -> bool:
    """Обновляет поля и оглавление через PowerShell COM (Word.Application) без экспорта в PDF."""
    escaped = str(docx_path.resolve()).replace("'", "''")
    ps_script = (
        "$ErrorActionPreference = 'Stop'; "
        "$word = New-Object -ComObject Word.Application; "
        "$word.Visible = $false; "
        "$word.DisplayAlerts = 0; "
        "try { "
        f"  $doc = $word.Documents.Open('{escaped}'); "
        "  $doc.Fields.Update() | Out-Null; "
        "  $doc.TablesOfContents | ForEach-Object { $_.Update() }; "
        "  foreach ($toc in $doc.TablesOfContents) { "
        "    $toc.Range.Font.Name = 'Times New Roman'; "
        "    $toc.Range.Font.Size = 14; "
        "    $toc.Range.Font.Bold = 0; "
        "    $toc.Range.Font.Italic = 0; "
        "    $toc.Range.Font.Underline = 0; "
        "    foreach ($tp in $toc.Range.Paragraphs) { "
        "      $tp.SpaceBefore = 0; "
        "      $tp.SpaceAfter = 0; "
        "      $tp.LineSpacingRule = 1; "
        "      $tp.FirstLineIndent = 0; "
        "    } "
        "    $toc.UpdatePageNumbers(); "
        "    $toc.Range.Font.Name = 'Times New Roman'; "
        "    $toc.Range.Font.Size = 14; "
        "    $toc.Range.Font.Bold = 0; "
        "    $toc.Range.Font.Italic = 0; "
        "  } "
        "  $doc.Save(); "
        "  $doc.Close($false); "
        "} finally { "
        "  $word.Quit(); "
        "}"
    )
    proc = subprocess.run(
        ["powershell", "-NoProfile", "-NonInteractive", "-Command", ps_script],
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0:
        err = (proc.stderr or proc.stdout or "").strip()
        print(
            f"[build_report] Word COM недоступен в текущем окружении "
            f"(обновите TOC отдельным запуском Word COM): {err.splitlines()[0] if err else proc.returncode}"
        )
        return False
    print("[build_report] Оглавление и поля обновлены через Word.Application COM.")
    return True


# ---------------------------------------------------------------------------
# Точка входа
# ---------------------------------------------------------------------------

def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")

    if "--post-word" in sys.argv or "--ensure-update-fields" in sys.argv:
        post_word_cleanup(OUT_DOCX)
        print("[build_report] Постобработка XML после Word COM выполнена.")
        return

    files = [
        ("01", SECTIONS_DIR / "01_title_and_intro.md"),
        ("02", SECTIONS_DIR / "02_chapter1.md"),
        ("03", SECTIONS_DIR / "03_chapter2.md"),
        ("04", SECTIONS_DIR / "04_conclusion_sources_appendix.md"),
    ]
    for _, f in files:
        if not f.exists():
            print(f"ОШИБКА: не найден файл {f}", file=sys.stderr)
            sys.exit(1)

    text01 = files[0][1].read_text(encoding="utf-8")
    m_start = text01.find("<!-- TITLE_PAGE_START -->")
    m_end = text01.find("<!-- TITLE_PAGE_END -->")
    if m_start < 0 or m_end < 0 or m_end <= m_start:
        print("ОШИБКА: не найдены маркеры титульного листа", file=sys.stderr)
        sys.exit(1)
    title_lines = text01[m_start + len("<!-- TITLE_PAGE_START -->"):m_end].splitlines()
    rest01 = text01[m_end + len("<!-- TITLE_PAGE_END -->"):].splitlines()

    text02 = files[1][1].read_text(encoding="utf-8").splitlines()
    text03 = files[2][1].read_text(encoding="utf-8").splitlines()
    text04 = [
        ln for ln in files[3][1].read_text(encoding="utf-8").splitlines()
        if not ln.strip().upper().startswith("# ПРИЛОЖЕНИЕ")
    ]

    all_content_lines = rest01 + text02 + text03 + text04
    images = collect_images_from_lines(all_content_lines)

    missing = []
    for rel, _ in images:
        path = ROOT / rel
        if not path.exists():
            missing.append(rel)
    if missing:
        print("ОШИБКА: отсутствуют файлы изображений:", file=sys.stderr)
        for m in missing:
            print(f"  - {m}", file=sys.stderr)
        sys.exit(1)

    ch1_imgs = collect_images_from_lines(text02)
    ch2_imgs = collect_images_from_lines(text03)
    if len(ch1_imgs) != 6 or len(ch2_imgs) != 12 or len(images) != 18:
        print(
            f"ОШИБКА: ожидалось 18 рисунков (6 в Главе 1 и 12 в Главе 2), "
            f"найдено {len(images)} ({len(ch1_imgs)} + {len(ch2_imgs)})",
            file=sys.stderr,
        )
        sys.exit(1)
    print(f"[build_report] Проверено изображений: {len(images)} (6 + 12), все PNG найдены.")

    doc = setup_document()
    num_mgr = NumberingManager(doc)
    stats = {
        "figures": 0,
        "tables": 0,
        "paragraphs": 0,
        "list_items": 0,
        "headings": [],
        "figure_captions": [],
        "current_h1": "",
    }

    build_title_page(doc, title_lines)
    process_markdown_lines(doc, rest01, num_mgr, stats)
    process_markdown_lines(doc, text02, num_mgr, stats)
    process_markdown_lines(doc, text03, num_mgr, stats)
    process_markdown_lines(doc, text04, num_mgr, stats)

    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    doc.save(str(OUT_DOCX))
    post_word_cleanup(OUT_DOCX)

    if "--no-word" not in sys.argv:
        if update_toc_via_word_com(OUT_DOCX):
            post_word_cleanup(OUT_DOCX)

    print(f"[build_report] Готово: {OUT_DOCX}")
    print(f"[build_report] Рисунков вставлено: {stats['figures']}")
    print(f"[build_report] Таблиц вставлено: {stats['tables']}")
    print(f"[build_report] Абзацев основного текста: {stats['paragraphs']}")
    print(f"[build_report] Пунктов списков Word: {stats['list_items']}")
    print(f"[build_report] Заголовков H1/H2: {len(stats['headings'])}")
    for cap in stats["figure_captions"]:
        print("  ", cap)
    if stats["figures"] != 18:
        print(
            f"[build_report] ОШИБКА: ожидалось 18 рисунков, вставлено {stats['figures']}",
            file=sys.stderr,
        )
        sys.exit(1)


if __name__ == "__main__":
    main()
