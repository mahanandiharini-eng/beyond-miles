from io import BytesIO
from xml.sax.saxutils import escape
from reportlab.platypus import SimpleDocTemplate, Paragraph
from reportlab.lib.styles import getSampleStyleSheet


def report(d, expenses):
    buf = BytesIO()
    doc = SimpleDocTemplate(buf)
    styles = getSampleStyleSheet()
    blocks = []

    def add(text, style="BodyText"):
        blocks.append(Paragraph(escape(str(text)), styles[style]))

    p = d["input"]
    add("Beyond Miles / " + p["destination"], "Title")
    add(
        f"{p['origin']} | {p['start']} to {p['end']} | {p['travelers']} travelers | {p['currency']}"
    )
    add(
        "Sample estimates and proposed times only. Verify all details before departure."
    )
    if not expenses and d["versions"]:
        day = 0
        for r in d["versions"][-1]["activities"]:
            if day != r["day"]:
                day = r["day"]
                add("Day " + str(day), "Heading2")
            add(f"{r['time']}   {r['title']} ({r['minutes']} min)   {r['cost']}")
        for k in ["Transport", "Accommodation", "Safety", "Weather", "Experiences"]:
            add(k, "Heading2")
            for name, v in d["plan"][k].items():
                add(f"{name} - {v}")
        add("Preparation", "Heading2")
        for item in d["items"]:
            add(("[x] " if item["done"] else "[ ] ") + item["label"])
        add(d["notes"])
    add("Budget and spending", "Heading2")
    for k, v in d.get("plan", {}).get("Budget", {}).get("categories", {}).items():
        add(f"{k}   {v}")
    for e in d["expenses"]:
        add(f"{e['date']}   {e['category']}   {e['amount']}   {e['note']}")
    add("Actual total   " + str(d["spent"]), "Heading3")
    doc.build(blocks)
    return buf.getvalue()
