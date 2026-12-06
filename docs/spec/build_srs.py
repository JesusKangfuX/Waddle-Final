"""สร้าง Waddle SRS: เติม SVG + สารบัญ (เลขหน้าจริงจากการเรนเดอร์ 2 รอบ) แล้วรวมปก + เนื้อหาเป็น PDF เดียว
ใช้: py -I build_srs.py <spec_dir> <node_exe_dir> <final_pdf>
"""
import io, os, re, subprocess, sys
from pypdf import PdfReader, PdfWriter

spec_dir, node_dir, final_pdf = sys.argv[1], sys.argv[2], sys.argv[3]
proj = os.path.dirname(os.path.dirname(spec_dir))
env = dict(os.environ, PATH=node_dir + os.pathsep + os.environ["PATH"])


def render(src, out, mode):
    subprocess.run(["node", os.path.join("docs", "spec", "render.mjs"), src, out, mode], cwd=proj, env=env, check=True, shell=True)


old = io.open(os.path.join(spec_dir, "spec.html"), encoding="utf-8").read()
svgs = re.findall(r"<svg\b.*?</svg>", old, flags=re.S)
assert len(svgs) == 6, len(svgs)
svgs = [s.replace("ModHiw system", "Waddle system").replace("ModHiw", "Waddle").replace("Runner (“Ant”)", "Runner") for s in svgs]
SVG_EDITS = [
    # use case: runners also review flagged posts
    ("Review held posts", "Review flagged posts"),
    ('<path d="M624 230L478 492"/>', '<path d="M624 230L478 492"/><path d="M624 230L478 420"/>'),
    # main flow
    (">System + Admin<", ">System + Reviewers<"),
    ('class="t">Screen post</text><text x="380" y="180" text-anchor="middle" class="s">automatic</text>', 'class="t">Risk score</text><text x="380" y="180" text-anchor="middle" class="s">rules + LLM</text>'),
    ('class="t">Rejected</text><text x="129" y="179" text-anchor="middle" class="s">reason shown; edit &amp; resubmit</text>', 'class="t">Blocked</text><text x="129" y="179" text-anchor="middle" class="s">reason shown; edit &amp; resubmit</text>'),
    ('class="t">Admin review</text><text x="380" y="267" text-anchor="middle" class="s">approve or reject with reason</text>', 'class="t">Hold for review</text><text x="380" y="267" text-anchor="middle" class="s">2 trusted runners; admin if split</text>'),
    ('class="s">expires at the chosen deadline</text>', 'class="s">labelled if score 30–59</text>'),
    ('<text x="390" y="218">risky / “Other”</text>', '<text x="390" y="218">score ≥ 60</text>'),
    ('<text x="476" y="158" text-anchor="middle">pass</text>', '<text x="476" y="158" text-anchor="middle">&lt; 60</text>'),
    ('<text x="390" y="296">approve</text>', '<text x="390" y="296">approved</text>'),
    # data flow
    ('class="t">Screen post</text>', 'class="t">Score post</text>'),
    ('<text x="91" y="324" text-anchor="middle" class="t">Admin</text>', '<text x="91" y="324" text-anchor="middle" class="t">Reviewers</text>'),
    ('>held post /</text>', '>flagged post /</text>'),
    ('>decision</text>', '>vote</text>'),
    # data model
    ('class="er-f">moderation (level, reasons)</text>', 'class="er-f">riskScore, screening reasons</text>'),
    # data model v1.2: account fields on User, Store and MenuItem drawn
    ('<svg viewBox="0 0 760 500" width="100%">\n  <g class="edge">\n    <path d="M185 60H225"/>',
     '<svg viewBox="0 0 760 540" width="100%">\n  <g class="edge">\n    <path d="M185 60H225"/><path d="M100 322V350"/><path d="M185 380H225"/><path d="M185 470H225"/>'),
    ('<text x="503" y="338">1</text><text x="503" y="364">N</text>',
     '<text x="503" y="338">1</text><text x="503" y="364">N</text><text x="106" y="334">1</text><text x="106" y="347">N</text><text x="188" y="375">0..1</text><text x="215" y="375">1</text><text x="189" y="465">1</text><text x="214" y="465">N</text>'),
    ('<rect x="225" y="250" width="150" height="128" rx="6"', '<rect x="225" y="250" width="150" height="144" rx="6"'),
    ('<text x="235" y="301" class="er-f">name, faculty, year</text><text x="235" y="315" class="er-f">email (@kmutt.ac.th)</text><text x="235" y="329" class="er-f">rating, reviewCount</text><text x="235" y="343" class="er-f">requestsDone</text><text x="235" y="357" class="er-f">antJobsDone</text><text x="235" y="371" class="er-f">verified</text>',
     '<text x="235" y="301" class="er-f">name, faculty, year</text><text x="235" y="315" class="er-f">type (kmutt / external)</text><text x="235" y="329" class="er-f">email, emailVerified</text><text x="235" y="343" class="er-f">studentId, studentCard</text><text x="235" y="357" class="er-f">idCard (status only)</text><text x="235" y="371" class="er-f">linked logins, phone</text><text x="235" y="385" class="er-f">rating, jobs done</text>'),
    ('class="er-f">kind (service / custom)</text>', 'class="er-f">kind (service/shop/custom)</text>'),
    ('  </g>\n  <text x="620" y="160" class="lbl">Also stored (not drawn):</text>',
     '    <rect x="20" y="350" width="165" height="144" rx="6" fill="#fff" stroke="#1f2a4a"/><rect x="20" y="350" width="165" height="22" rx="6" class="er-h"/><rect x="20" y="364" width="165" height="8" class="er-h"/><text x="30" y="366" class="er-ht">Store</text>'
     '<text x="30" y="387" class="er-k">id (PK)</text><text x="30" y="401" class="er-f">ownerId (FK → User)</text><text x="30" y="415" class="er-f">name, category</text><text x="30" y="429" class="er-f">isOpen, openHours</text><text x="30" y="443" class="er-f">delivery (pickup / runner)</text><text x="30" y="457" class="er-f">pickupPointId (FK)</text><text x="30" y="471" class="er-f">homemade, allergens</text><text x="30" y="485" class="er-f">preorder</text>\n'
     '    <rect x="225" y="420" width="150" height="100" rx="6" fill="#fff" stroke="#1f2a4a"/><rect x="225" y="420" width="150" height="22" rx="6" class="er-h"/><rect x="225" y="434" width="150" height="8" class="er-h"/><text x="235" y="436" class="er-ht">MenuItem</text>'
     '<text x="235" y="457" class="er-k">id (PK)</text><text x="235" y="471" class="er-f">storeId (FK → Store)</text><text x="235" y="485" class="er-f">name, description</text><text x="235" y="499" class="er-f">price (฿5–500)</text><text x="235" y="513" class="er-f">stock, allergens</text>\n'
     '  </g>\n  <text x="620" y="160" class="lbl">Also stored (not drawn):</text>'),
    ('<text x="620" y="220" class="lbl">Activity, LostFoundPost</text>', '<text x="620" y="220" class="lbl">Activity, LostFoundPost,</text><text x="620" y="235" class="lbl">ReviewVote</text>'),
    # architecture: LLM screening is part of release 1
    ('class="bx-later"/><text x="648" y="254" text-anchor="middle" class="t">AI moderation</text><text x="648" y="273" text-anchor="middle" class="s">future · server side</text>',
     'class="bx"/><text x="648" y="254" text-anchor="middle" class="t">LLM screening</text><text x="648" y="273" text-anchor="middle" class="s">Typhoon API · server side</text>'),
    ('<path d="M612 194V230" class="edge-d" marker-end="url(#ar5)"/>', '<path d="M612 194V230" class="edge" marker-end="url(#ar5)"/>'),
    ('<text x="620" y="190" class="lbl">WalletEntry, Store,</text>\n  <text x="620" y="205" class="lbl">MenuItem, Listing,</text>\n  <text x="620" y="220" class="lbl">Activity, LostFoundPost,</text><text x="620" y="235" class="lbl">ReviewVote</text>',
     '<text x="620" y="190" class="lbl">WalletEntry, Listing,</text>\n  <text x="620" y="205" class="lbl">Activity, LostFoundPost,</text>\n  <text x="620" y="220" class="lbl">ReviewVote</text>'),
]
joined = "\n<!--SVG-->\n".join(svgs)
for a_, b_ in SVG_EDITS:
    assert a_ in joined, a_[:60]
    joined = joined.replace(a_, b_, 1)
svgs = joined.split("\n<!--SVG-->\n")
usecase, flow, state, dfd, er, arch = svgs

tpl = io.open(os.path.join(spec_dir, "srs-body.template.html"), encoding="utf-8").read()
for key, val in {"SVG_USECASE": usecase, "SVG_FLOW": flow, "SVG_STATE": state, "SVG_DFD": dfd, "SVG_ER": er, "SVG_ARCH": arch}.items():
    tpl = tpl.replace("{{" + key + "}}", val)

heads = re.findall(r'<h([12])[^>]*data-toc="([\d.]+)"[^>]*>\s*<span class="n">[\d.]+</span>(.*?)</h\1>', tpl)


def toc_html(pages):
    rows = []
    for level, num, title in heads:
        cls = "l1" if level == "1" else "l2"
        pg = pages.get(num, "")
        rows.append(f'<div class="row {cls}"><span>{num}&nbsp;&nbsp;{title}</span><span class="dots"></span><span class="pg">{pg}</span></div>')
    return "\n".join(rows)


def write_body(pages):
    path = os.path.join(spec_dir, "srs-body.html")
    io.open(path, "w", encoding="utf-8").write(tpl.replace("{{TOC}}", toc_html(pages)))
    return os.path.join("docs", "spec", "srs-body.html")


body_pdf = os.path.join("docs", "spec", "srs-body.pdf")
render(write_body({}), body_pdf, "body")

# หาเลขหน้าของแต่ละหัวข้อ (ข้ามหน้าแรกที่เป็นสารบัญ)
norm = lambda s: re.sub(r"\s+", "", s.replace("&amp;", "&")).lower()
reader = PdfReader(os.path.join(proj, body_pdf))
texts = [norm(p.extract_text() or "") for p in reader.pages]
pages = {}
for level, num, title in heads:
    needle = norm(num + title)
    for i, t in enumerate(texts):
        if i < 2:  # หน้า 1 = Document control, หน้า 2 = Contents
            continue
        if needle in t:
            pages[num] = i + 1
            break
missing = [n for _, n, _ in heads if n not in pages]
print("toc pages found:", len(pages), "missing:", missing)
render(write_body(pages), body_pdf, "body")

cover_pdf = os.path.join("docs", "spec", "srs-cover.pdf")
render(os.path.join("docs", "spec", "srs-cover.html"), cover_pdf, "cover")

w = PdfWriter()
for src in (cover_pdf, body_pdf):
    for p in PdfReader(os.path.join(proj, src)).pages:
        w.add_page(p)
w.add_metadata({"/Title": "Waddle — Software Requirements Specification", "/Subject": "SRS v1.2", "/Author": "Group C09"})
with open(final_pdf, "wb") as f:
    w.write(f)
print("final pages:", len(w.pages), "->", final_pdf)
