#!/usr/bin/env python3
"""DOCX OOXML 규격 검사 — Word가 '파일에 오류가 발생했습니다/복구'를 띄우는 원인을 잡는다.

검사 규칙(각각 위반 건수를 센다)
  R1  모든 XML 파트 well-formed (lxml, recover 없이)
  R2  w:t 안 제어문자(0x00-0x08, 0x0B, 0x0C, 0x0E-0x1F) 0건
  R3  관계(r:id) 대상 파트 실제 존재
  R4  [Content_Types].xml 에 모든 파트 형식 등록(Default/Override)
  R5  중복 ID — wp:docPr/@id, cNvPr/@id, numbering numId, styleId
  R6  차트 XML — c/a/r 네임스페이스, c:externalData r:id → 임베디드 xlsx 존재, numCache formatCode
  R7  표 격자 — tblGrid gridCol 수 == 행별 (tc + gridSpan 합)
  R8  스타일 참조 — pStyle/rStyle/tblStyle id 가 styles.xml 에 존재
  R9  tblW 단위·값 유효성
  R10 r:id / r:embed 참조가 관계(rels)에 존재
  R11 pPr·rPr·tcPr·trPr·tblPr·sectPr·style 자식 순서가 스키마 순서
사용:
  python3 scripts/qa_docx.py out.docx [more.docx ...]
  python3 scripts/qa_docx.py --dir /path
종료코드 0 = 위반 0
"""
import argparse, glob, os, re, sys, tempfile, zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import qa_ooxml_schema as _schema
except Exception:  # pragma: no cover
    _schema = None

from lxml import etree

NS = {
    'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    'wp': 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',
    'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
    'c': 'http://schemas.openxmlformats.org/drawingml/2006/chart',
    'pic': 'http://schemas.openxmlformats.org/drawingml/2006/picture',
    'pr': 'http://schemas.openxmlformats.org/package/2006/relationships',
    'ct': 'http://schemas.openxmlformats.org/package/2006/content-types',
}
CTRL = re.compile('[\x00-\x08\x0b\x0c\x0e-\x1f]')


def zparts(path):
    with zipfile.ZipFile(path) as z:
        return {n: z.read(n) for n in z.namelist()}


def rels_of(parts, part):
    """part 의 관계 목록 [(id, type, target, mode)]."""
    d, f = os.path.split(part)
    rels_name = (d + '/' if d else '') + '_rels/' + f + '.rels'
    if rels_name not in parts:
        return []
    root = etree.fromstring(parts[rels_name])
    out = []
    for rel in root.findall('pr:Relationship', NS):
        out.append((rel.get('Id'), rel.get('Type', ''), rel.get('Target', ''), rel.get('TargetMode', '')))
    return out


def resolve(part, target):
    if target.startswith('/'):
        return target.lstrip('/')
    base = os.path.dirname(part)
    return os.path.normpath(os.path.join(base, target)).replace('\\', '/')


def check(path):
    parts = zparts(path)
    res = {k: [] for k in ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10', 'R11', 'R12']}
    xml = {}
    for name, data in parts.items():
        if not (name.endswith('.xml') or name.endswith('.rels')):
            continue
        try:
            xml[name] = etree.fromstring(data)
        except Exception as e:
            res['R1'].append('%s: %s' % (name, str(e)[:120]))

    # R2 제어문자
    for name in [n for n in parts if n.endswith('.xml')]:
        if name not in xml:
            continue
        for el in xml[name].iter():
            if el.tag.endswith('}t') and el.text and CTRL.search(el.text):
                res['R2'].append('%s: %r' % (name, el.text[:40]))
        for bad in xml[name].xpath('//w:instrText', namespaces=NS):
            if bad.text and CTRL.search(bad.text):
                res['R2'].append('%s instrText' % name)

    # R3 관계 대상 존재
    for name in [n for n in parts if n.endswith('.rels')]:
        base_part = re.sub(r'_rels/([^/]+)\.rels$', r'\1', name)
        for (rid, typ, target, mode) in rels_of(parts, base_part):
            if mode == 'External':
                continue
            t = resolve(base_part, target)
            if t not in parts:
                res['R3'].append('%s %s -> %s 없음' % (name, rid, t))

    # R4 Content Types
    ct = xml.get('[Content_Types].xml')
    defaults = {d.get('Extension', '').lower() for d in ct.findall('ct:Default', NS)} if ct is not None else set()
    overrides = {o.get('PartName', '') for o in ct.findall('ct:Override', NS)} if ct is not None else set()
    for name in parts:
        if name.endswith('/'):
            continue
        ext = name.rsplit('.', 1)[-1].lower() if '.' in name else ''
        if ('/' + name) not in overrides and ext not in defaults:
            res['R4'].append('%s 형식 미등록' % name)

    # R5 중복 ID
    doc = xml.get('word/document.xml')
    if doc is not None:
        ids = [e.get('id') for e in doc.xpath('//wp:docPr', namespaces=NS)]
        dup = {i for i in ids if ids.count(i) > 1}
        if dup:
            res['R5'].append('wp:docPr 중복 id %s' % sorted(dup))
        pics = [e.get('id') for e in doc.xpath('//pic:cNvPr', namespaces=NS)]
        dup = {i for i in pics if pics.count(i) > 1}
        if dup:
            res['R5'].append('pic:cNvPr 중복 id %s' % sorted(dup))
    numbering = xml.get('word/numbering.xml')
    if numbering is not None:
        nids = [e.get('{%s}numId' % NS['w']) for e in numbering.findall('w:num', NS)]
        dup = {i for i in nids if nids.count(i) > 1}
        if dup:
            res['R5'].append('numbering numId 중복 %s' % sorted(dup))
    styles = xml.get('word/styles.xml')
    style_ids = set()
    if styles is not None:
        style_ids = {e.get('{%s}styleId' % NS['w']) for e in styles.findall('w:style', NS)}
        dup = [i for i in style_ids if list(styles.xpath('//w:style[@w:styleId="%s"]' % i, namespaces=NS)).__len__() > 1]
        if dup:
            res['R5'].append('styleId 중복 %s' % sorted(dup))

    # R6 차트
    for name in [n for n in parts if re.match(r'word/charts/chart\d*\.xml$', n)]:
        root = xml.get(name)
        if root is None:
            continue
        tag = etree.QName(root).localname
        if tag != 'chartSpace':
            res['R6'].append('%s root=%s' % (name, tag))
        if not root.nsmap.get('c') or not root.nsmap.get('a'):
            res['R6'].append('%s c/a 네임스페이스 없음' % name)
        for ext in root.xpath('//c:externalData', namespaces=NS):
            rid = ext.get('{%s}id' % NS['r'])
            targets = {i: t for (i, ty, t, m) in rels_of(parts, name)}
            if not rid or rid not in targets:
                res['R6'].append('%s externalData r:id 미해결(%s)' % (name, rid))
            else:
                t = resolve(name, targets[rid])
                if t not in parts:
                    res['R6'].append('%s 임베디드 워크북 없음(%s)' % (name, t))
        for nc in root.xpath('//c:numCache', namespaces=NS):
            if not nc.find('c:formatCode', NS) is not None:
                res['R6'].append('%s numCache formatCode 누락' % name)
                break
        for cache in root.xpath('//c:numCache | //c:strCache', namespaces=NS):
            pts = cache.findall('c:pt', NS)
            if not pts:
                res['R6'].append('%s 캐시 포인트 0' % name)
                break

    # R7 표 격자 · R9 tblW
    if doc is not None:
        for ti, tbl in enumerate(doc.xpath('//w:tbl', namespaces=NS)):
            cols = tbl.findall('w:tblGrid/w:gridCol', NS)
            n = len(cols)
            if n == 0:
                res['R7'].append('tbl%d gridCol 0' % ti)
                continue
            for ri, tr in enumerate(tbl.findall('w:tr', NS)):
                span = 0
                for tc in tr.findall('w:tc', NS):
                    gs = tc.find('w:tcPr/w:gridSpan', NS)
                    span += int(gs.get('{%s}val' % NS['w'])) if gs is not None else 1
                if span != n:
                    res['R7'].append('tbl%d r%d tc=%d grid=%d' % (ti, ri, span, n))
            tw = tbl.find('w:tblPr/w:tblW', NS)
            if tw is not None:
                ttype = tw.get('{%s}type' % NS['w'])
                val = tw.get('{%s}w' % NS['w'])
                if ttype not in ('auto', 'dxa', 'pct', 'nil'):
                    res['R9'].append('tbl%d tblW type=%s' % (ti, ttype))
                elif ttype == 'pct' and val is not None and not (0 <= int(val) <= 5000):
                    res['R9'].append('tbl%d tblW pct=%s' % (ti, val))
                elif ttype == 'dxa' and val is not None and int(val) < 0:
                    res['R9'].append('tbl%d tblW dxa=%s' % (ti, val))

    # R8 스타일 참조
    if doc is not None and style_ids:
        for tag in ('pStyle', 'rStyle', 'tblStyle'):
            for el in doc.xpath('//w:%s' % tag, namespaces=NS):
                sid = el.get('{%s}val' % NS['w'])
                if sid and sid not in style_ids:
                    res['R8'].append('%s → %s 없음' % (tag, sid))


    # R10 r:id 참조 → 관계 존재
    for name in [n for n in parts if n.endswith('.xml')]:
        root = xml.get(name)
        if root is None:
            continue
        ids = set(i for (i, t, tg, m) in rels_of(parts, name))
        for el in root.iter():
            for attr, val in el.attrib.items():
                if attr.startswith('{%s}' % NS['r']) and attr.endswith('}id') or attr.endswith('}embed') or attr.endswith('}link'):
                    if val and val not in ids:
                        res['R10'].append('%s %s=%s 관계 없음' % (name, attr.split('}')[-1], val))

    # R11 자식 요소 순서
    ORDER = {
        'pPr': ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl', 'numPr', 'suppressLineNumbers', 'pBdr', 'shd', 'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap', 'overflowPunct', 'topLinePunct', 'autoSpaceDE', 'autoSpaceDN', 'bidi', 'adjustRightInd', 'snapToGrid', 'spacing', 'ind', 'contextualSpacing', 'mirrorIndents', 'suppressOverlap', 'jc', 'textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr', 'sectPr', 'pPrChange'],
        'rPr': ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow', 'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'],
        'tcPr': ['cnfStyle', 'tcW', 'gridSpan', 'hMerge', 'vMerge', 'tcBorders', 'shd', 'noWrap', 'tcMar', 'textDirection', 'tcFitText', 'vAlign', 'hideMark', 'headers', 'cellIns', 'cellDel', 'cellMerge'],
        'trPr': ['cnfStyle', 'divId', 'gridBefore', 'gridAfter', 'wBefore', 'wAfter', 'cantSplit', 'trHeight', 'tblHeader', 'tblCellSpacing', 'jc', 'hidden'],
        'tblPr': ['tblStyle', 'tblpPr', 'tblOverlap', 'bidiVisual', 'tblStyleRowBandSize', 'tblStyleColBandSize', 'tblW', 'jc', 'tblCellSpacing', 'tblInd', 'tblBorders', 'shd', 'tblLayout', 'tblCellMar', 'tblLook', 'tblCaption', 'tblDescription'],
        'sectPr': ['headerReference', 'footerReference', 'footnotePr', 'endnotePr', 'type', 'pgSz', 'pgMar', 'paperSrc', 'pgBorders', 'lnNumType', 'pgNumType', 'cols', 'formProt', 'vAlign', 'noEndnote', 'titlePg', 'textDirection', 'bidi', 'rtlGutter', 'docGrid', 'printerSettings'],
        'style': ['name', 'aliases', 'basedOn', 'next', 'link', 'autoRedefine', 'hidden', 'uiPriority', 'semiHidden', 'unhideWhenUsed', 'qFormat', 'locked', 'personal', 'personalCompose', 'personalReply', 'rsid', 'pPr', 'rPr', 'tblPr', 'trPr', 'tcPr', 'tblStylePr'],
    }
    for name in [n for n in parts if n.endswith('.xml')]:
        root = xml.get(name)
        if root is None:
            continue
        for tag, seq in ORDER.items():
            for el in root.iter('{%s}%s' % (NS['w'], tag)):
                idxs = [seq.index(c.tag.split('}')[-1]) if c.tag.split('}')[-1] in seq else 999 for c in el if isinstance(c.tag, str)]
                if any(idxs[i] > idxs[i + 1] for i in range(len(idxs) - 1)):
                    kids = [c.tag.split('}')[-1] for c in el if isinstance(c.tag, str)]
                    res['R11'].append('%s %s 순서 %s' % (name, tag, kids[:8]))

    # R12 — ISO/IEC 29500-4 XSD 엄격 스키마 검증 (Word '복구' 팝업의 직접 원인)
    if _schema is not None:
        sch = _schema.check(path)
        for k, v in sch.items():
            for msg in v:
                res['R12'].append('%s %s' % (k, msg))
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='*')
    ap.add_argument('--dir', default='')
    args = ap.parse_args()
    files = list(args.files)
    if args.dir:
        files += sorted(glob.glob(os.path.join(args.dir, '*.docx')))
    if not files:
        print('검사할 docx가 없습니다')
        return 2
    bad = 0
    total = {k: 0 for k in ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10', 'R11', 'R12']}
    for f in files:
        r = check(f)
        counts = {k: len(v) for k, v in r.items()}
        for k, v in counts.items():
            total[k] += v
        ok = not any(counts.values())
        if not ok:
            bad += 1
        print(('PASS' if ok else 'FAIL'), os.path.basename(f), counts)
        for k, v in r.items():
            for msg in v[:4]:
                print('   ', k, msg)
    print('TOTAL', {'files': len(files), 'fail': bad, **total})
    return 0 if bad == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
