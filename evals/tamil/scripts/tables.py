import re
from html.parser import HTMLParser

VOID = {"br", "img", "hr", "meta", "link", "input", "wbr"}


class Node:
    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.parent, self.kids = tag, dict(attrs), parent, []

    def text(self):
        return "".join(k if isinstance(k, str) else ("\n" if k.tag == "br" else k.text()) for k in self.kids)

    def find_all(self, tag):
        for k in self.kids:
            if isinstance(k, Node):
                if k.tag == tag:
                    yield k
                yield from k.find_all(tag)


class Builder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root", [], None)
        self.cur = self.root

    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs, self.cur)
        self.cur.kids.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_endtag(self, tag):
        n = self.cur
        while n is not None and n.tag != tag:
            n = n.parent
        if n is not None and n.parent is not None:
            self.cur = n.parent

    def handle_data(self, data):
        self.cur.kids.append(data)


def parse(html):
    b = Builder()
    b.feed(html)
    return b.root


def conj_tables(html):
    """Tables inside the first NavFrame headed 'Conjugation of' in the Tamil section."""
    root = parse(html)
    tamil = html.find('id="Tamil"')
    out = []
    for frame in root.find_all("div"):
        if "NavFrame" not in frame.attrs.get("class", ""):
            continue
        head = next((k for k in frame.kids if isinstance(k, Node) and "NavHead" in k.attrs.get("class", "")), None)
        if head is None or not head.text().startswith("Conjugation of"):
            continue
        out.append((head.text().strip(), list(frame.find_all("table"))))
    return out


def rows_of(table):
    rows = []
    for tr in table.find_all("tr"):
        cells = []
        for c in tr.kids:
            if isinstance(c, Node) and c.tag in ("th", "td"):
                cells.append(c)
        rows.append(cells)
    return rows


def cell_forms(c):
    """Written forms are the Taml spans; roman is the text outside them."""
    forms = [s.text().strip() for s in c.find_all("span") if "Taml" in s.attrs.get("class", "")]
    full = c.text()
    return forms, full


def walk(node):
    yield node
    for k in node.kids:
        if isinstance(k, Node):
            yield from walk(k)


def tamil_frames(html):
    """Conjugation frames of the Tamil section, each with the id of the nearest h3 above it (or None)."""
    root = parse(html)
    lang = None
    h3 = None
    last_ol = None
    out = []
    for n in walk(root):
        if n.tag == "h2":
            lang, h3 = n.attrs.get("id"), None
        elif n.tag == "h3":
            h3 = n.attrs.get("id")
        elif n.tag == "ol" and lang == "Tamil" and n.parent.tag != "li":
            last_ol = n
        elif n.tag == "div" and "NavFrame" in n.attrs.get("class", "") and lang == "Tamil":
            head = next((k for k in n.kids if isinstance(k, Node) and "NavHead" in k.attrs.get("class", "")), None)
            if head is not None and head.text().startswith("Conjugation of"):
                out.append({"etymology": h3, "table": next(n.find_all("table")), "definitions": last_ol})
    return out


def first_definition(ol):
    if ol is None:
        return ""
    li = next((k for k in ol.kids if isinstance(k, Node) and k.tag == "li"), None)
    if li is None:
        return ""
    parts = []
    for k in li.kids:
        if isinstance(k, Node) and k.tag in ("ol", "ul", "dl", "div"):
            continue
        parts.append(k if isinstance(k, str) else k.text())
    return re.sub(r"\s+", " ", "".join(parts)).strip()
