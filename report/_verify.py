#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Проверка report/MDP_KVC_Gubernsky.docx на соответствие всем правилам КГУ (doc-check)."""
import re
import sys
import zipfile
from lxml import etree
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

DOCX_PATH = "report/MDP_KVC_Gubernsky.docx"
W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
W = f"{{{W_NS}}}"

doc = Document(DOCX_PATH)
errors = []


def check(name, cond, detail=""):
    print(f"{name} = {cond}" + (f" ({detail})" if detail else ""))
    if not cond:
        errors.append(f"{name}: {detail}")


# 1. Базовая структура, рисунки, таблицы, заголовки, отсутствие Приложения А и сырого Markdown
inline_shapes = len(doc.inline_shapes)
tables_count = len(doc.tables)
h1_paras = [p for p in doc.paragraphs if p.style.name == "Heading 1"]
h2_paras = [p for p in doc.paragraphs if p.style.name == "Heading 2"]

check("inline_shapes_18", inline_shapes == 18, f"actual={inline_shapes}")
check("tables_6", tables_count == 6, f"actual={tables_count}")
check("H1_count_5", len(h1_paras) == 5, f"actual={len(h1_paras)}: {[p.text for p in h1_paras]}")
check("H2_count_7", len(h2_paras) == 7, f"actual={len(h2_paras)}")

fig_re = re.compile(r"^Рис\.\s+(1\.[1-6]|2\.([1-9]|1[0-2]))\.\s+\S")
fig_captions = [p for p in doc.paragraphs if p.text.strip().startswith("Рис.")]
old_risunok = [p.text.strip() for p in doc.paragraphs if p.text.strip().startswith("Рисунок")]
bad_fig_captions = [
    p.text.strip()
    for p in fig_captions
    if not fig_re.match(p.text.strip()) or re.match(r"^Рис\.\s+\d+\.\d+\.?\s*[—–-]", p.text.strip())
]
ch1_figs = [p for p in fig_captions if p.text.strip().startswith("Рис. 1.")]
ch2_figs = [p for p in fig_captions if p.text.strip().startswith("Рис. 2.")]
check(
    "figure_captions_18_strict",
    len(fig_captions) == 18 and len(ch1_figs) == 6 and len(ch2_figs) == 12 and not old_risunok and not bad_fig_captions,
    f"total={len(fig_captions)} (ch1={len(ch1_figs)}, ch2={len(ch2_figs)}), old={len(old_risunok)}, bad={bad_fig_captions}",
)

appendix_hits = [
    p.text.strip() for p in doc.paragraphs
    if p.text.strip().upper().startswith("ПРИЛОЖЕНИЕ")
    or "ПРИЛОЖЕНИЕ А" in p.text.upper()
    or "AGENTS.MD" in p.text.upper()
]
check("no_appendix_or_agents", len(appendix_hits) == 0, f"hits={appendix_hits}")

raw_md = []
for p in doc.paragraphs:
    for pat in ("**", "`", "##", "[IMAGE:", "[AUTO_TOC]", "```"):
        if pat in p.text:
            raw_md.append((pat, p.text[:80]))
for table in doc.tables:
    for row in table.rows:
        for cell in row.cells:
            for pat in ("**", "`", "##", "[IMAGE:", "```"):
                if pat in cell.text:
                    raw_md.append((pat, "TABLE: " + cell.text[:80]))
check("no_raw_markdown", len(raw_md) == 0, f"hits={raw_md[:5]}")

# 2. XML-анализ архива .docx
with zipfile.ZipFile(DOCX_PATH, "r") as zf:
    xml_names = [n for n in zf.namelist() if n.endswith(".xml")]
    courier_files = []
    en_dash_hits = []
    for n in xml_names:
        txt = zf.read(n).decode("utf-8")
        if "Courier New" in txt:
            courier_files.append(n)
        if "\u2013" in txt and n.startswith("word/"):
            en_dash_hits.append(n)

    settings_xml = zf.read("word/settings.xml").decode("utf-8")
    styles_root = etree.fromstring(zf.read("word/styles.xml"))
    doc_root = etree.fromstring(zf.read("word/document.xml"))
    num_root = etree.fromstring(zf.read("word/numbering.xml"))

check("no_courier_new_anywhere", len(courier_files) == 0, f"files={courier_files}")
check("no_en_dash_u2013_anywhere", len(en_dash_hits) == 0, f"files={en_dash_hits}")
check("updateFields_flag", 'updateFields w:val="true"' in settings_xml)

# 3. Проверка стилей (Heading 1/2 Times New Roman 14 пт, отсутствие курсива и ненулевых интервалов)
toc_style_ids = set()
bad_style_spacing = []
bad_style_italic = []
bad_style_fonts = []
h12_checks = {}

for st in styles_root.findall(f"{W}style"):
    st_id = st.get(f"{W}styleId") or ""
    st_type = st.get(f"{W}type") or ""
    name_el = st.find(f"{W}name")
    st_name = (name_el.get(f"{W}val") if name_el is not None else "") or ""
    st_low = st_name.lower()
    if st_low.startswith("toc "):
        toc_style_ids.add(st_id)

    ppr = st.find(f"{W}pPr")
    if ppr is not None:
        sp = ppr.find(f"{W}spacing")
        if sp is not None:
            b_val = sp.get(f"{W}before")
            a_val = sp.get(f"{W}after")
            if (b_val is not None and b_val != "0") or (a_val is not None and a_val != "0"):
                bad_style_spacing.append((st_name, b_val, a_val))

    rpr = st.find(f"{W}rPr")
    if rpr is not None:
        for tag in ("i", "iCs"):
            i_el = rpr.find(f"{W}{tag}")
            if i_el is not None and i_el.get(f"{W}val", "1") not in ("0", "false"):
                bad_style_italic.append(st_name)
        rf = rpr.find(f"{W}rFonts")
        if rf is not None:
            for attr in ("ascii", "hAnsi", "cs", "eastAsia"):
                val = rf.get(f"{W}{attr}")
                if val is not None and val != "Times New Roman":
                    bad_style_fonts.append((st_name, attr, val))
            for tattr in ("asciiTheme", "hAnsiTheme", "eastAsiaTheme", "cstheme"):
                if rf.get(f"{W}{tattr}") is not None:
                    bad_style_fonts.append((st_name, tattr, rf.get(f"{W}{tattr}")))

    if st_low in ("heading 1", "heading 2"):
        rf = rpr.find(f"{W}rFonts") if rpr is not None else None
        b_el = rpr.find(f"{W}b") if rpr is not None else None
        sz_el = rpr.find(f"{W}sz") if rpr is not None else None
        szcs_el = rpr.find(f"{W}szCs") if rpr is not None else None
        col_el = rpr.find(f"{W}color") if rpr is not None else None
        ok_h = (
            rf is not None
            and rf.get(f"{W}ascii") == "Times New Roman"
            and rf.get(f"{W}hAnsi") == "Times New Roman"
            and rf.get(f"{W}asciiTheme") is None
            and b_el is not None
            and sz_el is not None and sz_el.get(f"{W}val") == "28"
            and szcs_el is not None and szcs_el.get(f"{W}val") == "28"
            and (col_el is None or col_el.get(f"{W}themeColor") is None)
        )
        h12_checks[st_low] = ok_h

check("heading_1_2_tnr_14_bold", h12_checks.get("heading 1") is True and h12_checks.get("heading 2") is True, str(h12_checks))
check("styles_all_times_new_roman", len(bad_style_fonts) == 0, f"bad={bad_style_fonts[:5]}")
check("styles_zero_spacing", len(bad_style_spacing) == 0, f"bad={bad_style_spacing[:5]}")
check("styles_no_italic", len(bad_style_italic) == 0, f"bad={bad_style_italic[:5]}")

# 4. Проверка всех абзацев и runs в документе, таблицах и колонтитулах
bad_para_spacing = []
bad_fonts = []
bad_sizes = []
bad_italic_runs = []
bad_bold_runs = []
bad_body_format = []

# Находим индекс заголовка СОДЕРЖАНИЕ и ВВЕДЕНИЕ для отделения титульника и оглавления
idx_soderzhanie = next((i for i, p in enumerate(doc.paragraphs) if p.text.strip() == "СОДЕРЖАНИЕ"), -1)
idx_vvedenie = next((i for i, p in enumerate(doc.paragraphs) if p.style.name == "Heading 1" and p.text.strip() == "ВВЕДЕНИЕ"), -1)

for idx, p in enumerate(doc.paragraphs):
    pf = p.paragraph_format
    sb = pf.space_before.pt if pf.space_before is not None else 0.0
    sa = pf.space_after.pt if pf.space_after is not None else 0.0
    ppr = p._p.pPr
    sp = ppr.find(qn_sp := f"{W}spacing") if ppr is not None else None
    xb = sp.get(f"{W}before") if sp is not None else "0"
    xa = sp.get(f"{W}after") if sp is not None else "0"
    if sb != 0.0 or sa != 0.0 or xb not in (None, "0") or xa not in (None, "0"):
        bad_para_spacing.append((idx, sb, sa, xb, xa, p.text[:40]))

    pstyle_el = ppr.find(f"{W}pStyle") if ppr is not None else None
    pstyle_id = pstyle_el.get(f"{W}val") if pstyle_el is not None else ""
    is_toc_para = (idx_soderzhanie < idx < idx_vvedenie) or (pstyle_id in toc_style_ids)
    is_title_para = idx < idx_soderzhanie
    txt = p.text.strip()
    is_h12 = p.style.name in ("Heading 1", "Heading 2")
    is_allowed_bold_para = is_h12 or (is_title_para and txt == "ОТЧЁТ") or (idx == idx_soderzhanie and txt == "СОДЕРЖАНИЕ")

    # Проверяем XML runs (включая вложенные в w:hyperlink внутри TOC)
    for r_el in p._p.iter(f"{W}r"):
        rpr = r_el.find(f"{W}rPr")
        t_text = "".join(t.text or "" for t in r_el.findall(f"{W}t"))
        if rpr is not None:
            rf = rpr.find(f"{W}rFonts")
            if rf is not None:
                for attr in ("ascii", "hAnsi", "cs", "eastAsia"):
                    v = rf.get(f"{W}{attr}")
                    if v is not None and v != "Times New Roman":
                        bad_fonts.append((idx, v, t_text[:30]))
                for tattr in ("asciiTheme", "hAnsiTheme", "eastAsiaTheme", "cstheme"):
                    if rf.get(f"{W}{tattr}") is not None:
                        bad_fonts.append((idx, tattr, t_text[:30]))
            for sz_tag in ("sz", "szCs"):
                sz_el = rpr.find(f"{W}{sz_tag}")
                if sz_el is not None and sz_el.get(f"{W}val") != "28":
                    bad_sizes.append((idx, sz_tag, sz_el.get(f"{W}val"), t_text[:30]))
            for i_tag in ("i", "iCs"):
                i_el = rpr.find(f"{W}{i_tag}")
                if i_el is not None and i_el.get(f"{W}val", "1") not in ("0", "false"):
                    bad_italic_runs.append((idx, t_text[:30]))
            for b_tag in ("b", "bCs"):
                b_el = rpr.find(f"{W}{b_tag}")
                if b_el is not None and b_el.get(f"{W}val", "1") not in ("0", "false"):
                    if not is_allowed_bold_para:
                        bad_bold_runs.append((idx, p.style.name, t_text[:40]))

    # Обычные текстовые абзацы и пункты списков основной части
    has_drawing = len(list(p._p.iter(f"{W}drawing"))) > 0
    is_fig_cap = txt.startswith("Рис. ")
    is_tbl_cap = bool(re.match(r"^Таблица\s+\d+\.\d+\s+—", txt))
    if idx > idx_vvedenie and not is_h12 and not has_drawing and not is_fig_cap and not is_tbl_cap and txt:
        ls = pf.line_spacing
        al = pf.alignment
        fi = round(pf.first_line_indent.cm, 2) if pf.first_line_indent is not None else None
        if ls != 1.5 or al != WD_ALIGN_PARAGRAPH.JUSTIFY or fi != 1.25:
            bad_body_format.append((idx, ls, al, fi, txt[:40]))

# Проверка таблиц (12 пт Times New Roman, жирный только в шапке row 0, интервалы 0 пт)
for t_idx, table in enumerate(doc.tables):
    for r_idx, row in enumerate(table.rows):
        for c_idx, cell in enumerate(row.cells):
            for p in cell.paragraphs:
                pf = p.paragraph_format
                sb = pf.space_before.pt if pf.space_before is not None else 0.0
                sa = pf.space_after.pt if pf.space_after is not None else 0.0
                if sb != 0.0 or sa != 0.0:
                    bad_para_spacing.append((f"tbl{t_idx}_r{r_idx}", sb, sa))
                for run in p.runs:
                    if run.font.name != "Times New Roman":
                        bad_fonts.append((f"tbl{t_idx}", run.font.name, run.text[:25]))
                    if run.font.size is None or round(run.font.size.pt, 1) != 12.0:
                        bad_sizes.append((f"tbl{t_idx}", run.font.size.pt if run.font.size else None, run.text[:25]))
                    if run.font.italic:
                        bad_italic_runs.append((f"tbl{t_idx}", run.text[:25]))
                    if r_idx > 0 and run.font.bold:
                        bad_bold_runs.append((f"tbl{t_idx}_r{r_idx}", "table_data", run.text[:25]))

# Проверка колонтитула (12 пт Times New Roman, без жирного и курсива, интервалы 0 пт)
sec = doc.sections[0]
for fp in list(sec.footer.paragraphs) + list(sec.first_page_footer.paragraphs):
    sb = fp.paragraph_format.space_before.pt if fp.paragraph_format.space_before else 0.0
    sa = fp.paragraph_format.space_after.pt if fp.paragraph_format.space_after else 0.0
    if sb != 0.0 or sa != 0.0:
        bad_para_spacing.append(("footer", sb, sa))
    for run in fp.runs:
        if run.font.name != "Times New Roman":
            bad_fonts.append(("footer", run.font.name))
        if run.font.size is None or round(run.font.size.pt, 1) != 12.0:
            bad_sizes.append(("footer", run.font.size.pt if run.font.size else None))
        if run.font.italic:
            bad_italic_runs.append(("footer", run.text))
        if run.font.bold:
            bad_bold_runs.append(("footer", "footer", run.text))

check("all_runs_times_new_roman", len(bad_fonts) == 0, f"bad={bad_fonts[:5]}")
check("all_font_sizes_14_and_12_strict", len(bad_sizes) == 0, f"bad={bad_sizes[:5]}")
check("no_italic_runs", len(bad_italic_runs) == 0, f"bad={bad_italic_runs[:5]}")
check("no_inline_bold_in_regular_text", len(bad_bold_runs) == 0, f"bad={bad_bold_runs[:5]}")
check("all_paragraphs_zero_spacing", len(bad_para_spacing) == 0, f"bad={bad_para_spacing[:5]}")
check("body_and_lists_15_justify_125cm", len(bad_body_format) == 0, f"bad={bad_body_format[:5]}")

# 5. Проверка настоящих списков Word (numbering.xml) и отсутствия ручных маркеров
abstract_map = {}
for abs_el in num_root.findall(f"{W}abstractNum"):
    aid = abs_el.get(f"{W}abstractNumId")
    lvl0 = abs_el.find(f"{W}lvl[@{W}ilvl='0']")
    if lvl0 is not None:
        nfmt = lvl0.find(f"{W}numFmt")
        ltxt = lvl0.find(f"{W}lvlText")
        abstract_map[aid] = (
            nfmt.get(f"{W}val") if nfmt is not None else "",
            ltxt.get(f"{W}val") if ltxt is not None else "",
        )
num_to_fmt = {}
for num_el in num_root.findall(f"{W}num"):
    nid = num_el.get(f"{W}numId")
    aref = num_el.find(f"{W}abstractNumId")
    if aref is not None:
        num_to_fmt[nid] = abstract_map.get(aref.get(f"{W}val"), ("", ""))

list_counts = {"bullet_dash": 0, "russian_lower": 0, "decimal_sources": 0, "illegal": []}
manual_list_hits = []
cur_h1 = ""
manual_prefix_re = re.compile(r"^([-•–—]\s+|\d+\.\s+|[а-яё]\)\s+)")

for idx, p in enumerate(doc.paragraphs):
    txt = p.text.strip()
    if p.style.name == "Heading 1":
        cur_h1 = txt
    if idx > idx_vvedenie and p.style.name not in ("Heading 1", "Heading 2") and txt:
        if manual_prefix_re.match(txt):
            manual_list_hits.append((idx, txt[:50]))
    ppr = p._p.pPr
    num_pr = ppr.find(f"{W}numPr") if ppr is not None else None
    if num_pr is not None:
        nid_el = num_pr.find(f"{W}numId")
        nid = nid_el.get(f"{W}val") if nid_el is not None else ""
        fmt, ltxt = num_to_fmt.get(nid, ("", ""))
        if fmt == "bullet" and ltxt == "\u2014":
            list_counts["bullet_dash"] += 1
        elif fmt == "russianLower" and ltxt == "%1)" and cur_h1.upper() != "СПИСОК ИСПОЛЬЗУЕМЫХ ИСТОЧНИКОВ":
            list_counts["russian_lower"] += 1
        elif fmt == "decimal" and ltxt == "%1." and cur_h1.upper() == "СПИСОК ИСПОЛЬЗУЕМЫХ ИСТОЧНИКОВ":
            list_counts["decimal_sources"] += 1
        else:
            list_counts["illegal"].append((idx, cur_h1, fmt, ltxt, txt[:40]))

check(
    "word_lists_valid",
    list_counts["bullet_dash"] > 0
    and list_counts["russian_lower"] > 0
    and list_counts["decimal_sources"] == 20
    and len(list_counts["illegal"]) == 0,
    str(list_counts),
)
check("no_manual_list_markers", len(manual_list_hits) == 0, f"hits={manual_list_hits[:5]}")

# 6. Проверка заголовка СОДЕРЖАНИЕ и обновлённого оглавления
sod_para = doc.paragraphs[idx_soderzhanie] if idx_soderzhanie >= 0 else None
sod_outline = (
    sod_para._p.pPr.find(f"{W}outlineLvl") is not None
    if (sod_para is not None and sod_para._p.pPr is not None)
    else True
)
check(
    "soderzhanie_not_h1_no_outlineLvl",
    sod_para is not None
    and sod_para.style.name == "Normal"
    and not sod_outline
    and sod_para.paragraph_format.alignment == WD_ALIGN_PARAGRAPH.CENTER,
)

toc_paras = doc.paragraphs[idx_soderzhanie + 1:idx_vvedenie] if (0 <= idx_soderzhanie < idx_vvedenie) else []
toc_full_text = "\n".join(p.text for p in toc_paras)
doc_xml_str = etree.tostring(doc_root, encoding="unicode")
check("TOC_field_present", 'TOC \\o "1-2" \\h \\z \\u' in doc_xml_str)
check(
    "TOC_updated_with_sections",
    all(k in toc_full_text for k in ("ВВЕДЕНИЕ", "Глава 1.", "Глава 2.", "ЗАКЛЮЧЕНИЕ", "СПИСОК ИСПОЛЬЗУЕМЫХ ИСТОЧНИКОВ"))
    and "Обновление оглавления" not in toc_full_text,
    f"toc_lines={len(toc_paras)}",
)
check("TOC_excludes_soderzhanie", "СОДЕРЖАНИЕ" not in toc_full_text, f"toc_text_sample={toc_full_text[:120]!r}")

# 7. Параметры страницы и колонтитулов
check(
    "page_geometry_a4_margins",
    (
        round(sec.page_width.mm),
        round(sec.page_height.mm),
        round(sec.left_margin.mm),
        round(sec.right_margin.mm),
        round(sec.top_margin.mm),
        round(sec.bottom_margin.mm),
    )
    == (210, 297, 30, 10, 20, 20),
)
check(
    "footer_pagination_setup",
    sec.different_first_page_header_footer
    and "PAGE" in sec.footer._element.xml
    and sec.first_page_footer.paragraphs[0].text.strip() == "",
)

if errors:
    print("\nFAILED CHECKS:")
    for e in errors:
        print(" -", e)
    sys.exit(1)

print("\nALL CHECKS PASSED")
