#!/usr/bin/env python3
"""PPTX 규격·레이아웃 검사.

 규칙
  P1 XML well-formed
  P2 슬라이드 도형이 슬라이드 경계를 벗어남(EMU)
  P3 슬라이드 내 도형 id 중복
  P4 표 격자(행×열)와 셀 수 불일치
  P5 차트 XML — c:chartSpace, 시리즈/축, externalData 관계
  P6 관계 대상 파트 존재 + Content Types 등록
사용: python3 scripts/qa_pptx.py file.pptx ...
"""
import argparse, glob, os, re, sys, zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import qa_ooxml_schema as _schema
except Exception:  # pragma: no cover
    _schema = None
from lxml import etree

A = 'http://schemas.openxmlformats.org/drawingml/2006/main'
P = 'http://schemas.openxmlformats.org/presentationml/2006/main'
C = 'http://schemas.openxmlformats.org/drawingml/2006/chart'
R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
PR = 'http://schemas.openxmlformats.org/package/2006/relationships'
CT = 'http://schemas.openxmlformats.org/package/2006/content-types'
NS = {'a': A, 'p': P, 'c': C, 'r': R, 'pr': PR, 'ct': CT}
EMU = 914400


def check(path):
    z = zipfile.ZipFile(path)
    parts = {n: z.read(n) for n in z.namelist()}
    res = {k: [] for k in ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7']}
    xml = {}
    for n, d in parts.items():
        if n.endswith('.xml') or n.endswith('.rels'):
            try:
                xml[n] = etree.fromstring(d)
            except Exception as e:
                res['P1'].append('%s: %s' % (n, str(e)[:100]))

    pres = xml.get('ppt/presentation.xml')
    size = (12192000, 6858000)
    if pres is not None:
        s = pres.find('p:sldSz', NS)
        if s is not None:
            size = (int(s.get('cx')), int(s.get('cy')))

    for n in sorted(xml):
        if not re.match(r'ppt/slides/slide\d+\.xml$', n):
            continue
        root = xml[n]
        ids = []
        for sp in root.xpath('//p:sp | //p:pic | //p:graphicFrame | //p:cxnSp', namespaces=NS):
            idel = sp.find('.//p:cNvPr', NS)
            if idel is not None:
                ids.append(idel.get('id'))
            xfrm = sp.find('.//a:xfrm', NS)
            if xfrm is None:
                continue
            off = xfrm.find('a:off', NS)
            ext = xfrm.find('a:ext', NS)
            if off is None or ext is None:
                continue
            x, y = int(off.get('x')), int(off.get('y'))
            cx, cy = int(ext.get('cx')), int(ext.get('cy'))
            if x < -1000 or y < -1000 or x + cx > size[0] + 1000 or y + cy > size[1] + 1000:
                res['P2'].append('%s (%d,%d)+(%d,%d) 슬라이드 %dx%d' % (n, x, y, cx, cy, size[0], size[1]))
            if cx <= 0 or cy <= 0:
                res['P2'].append('%s 크기 0' % n)
        dup = {i for i in ids if ids.count(i) > 1}
        if dup:
            res['P3'].append('%s id 중복 %s' % (n, sorted(dup)))
        for tbl in root.xpath('//a:tbl', namespaces=NS):
            grid = len(tbl.findall('a:tblGrid/a:gridCol', NS))
            for ri, tr in enumerate(tbl.findall('a:tr', NS)):
                cells = len(tr.findall('a:tc', NS))
                if cells != grid:
                    res['P4'].append('%s 표%d r%d %d/%d' % (n, 0, ri, cells, grid))
                    break

    for n in [k for k in parts if re.match(r'ppt/charts/chart\d+\.xml$', k)]:
        root = xml.get(n)
        if root is None:
            continue
        if etree.QName(root).localname != 'chartSpace':
            res['P5'].append('%s root 아님' % n)
        if not root.xpath('//c:ser', namespaces=NS):
            res['P5'].append('%s 시리즈 없음' % n)
        rels_name = n.replace('ppt/charts/', 'ppt/charts/_rels/') + '.rels'
        rels = xml.get(rels_name)
        rel_ids = set()
        if rels is not None:
            rel_ids = {r.get('Id') for r in rels.findall('pr:Relationship', NS)}
        for ext in root.xpath('//c:externalData', namespaces=NS):
            rid = ext.get('{%s}id' % R)
            if rid and rid not in rel_ids:
                res['P5'].append('%s externalData %s 미해결' % (n, rid))

    ct = xml.get('[Content_Types].xml')
    defaults = {d.get('Extension', '').lower() for d in ct.findall('ct:Default', NS)} if ct is not None else set()
    overrides = {o.get('PartName', '') for o in ct.findall('ct:Override', NS)} if ct is not None else set()
    for n in parts:
        ext = n.rsplit('.', 1)[-1].lower() if '.' in n else ''
        if ('/' + n) not in overrides and ext and ext not in defaults:
            res['P6'].append('%s 형식 미등록' % n)
    for n in [k for k in parts if k.endswith('.rels')]:
        base = re.sub(r'_rels/([^/]+)\.rels$', r'\1', n)
        base_dir = '' if n == '_rels/.rels' else os.path.dirname(base)
        root = xml.get(n)
        if root is None:
            continue
        for rel in root.findall('pr:Relationship', NS):
            if rel.get('TargetMode') == 'External':
                continue
            t = os.path.normpath(os.path.join(base_dir, rel.get('Target', ''))).replace('\\', '/')
            if t not in parts:
                res['P6'].append('%s %s -> %s 없음' % (n, rel.get('Id'), t))
    # P7 — ISO/IEC 29500-4 XSD 엄격 스키마 검증 (PowerPoint '복구' 팝업의 직접 원인)
    if _schema is not None:
        sch = _schema.check(path)
        for k, v in sch.items():
            for msg in v:
                res['P7'].append('%s %s' % (k, msg))
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='*')
    ap.add_argument('--dir', default='')
    args = ap.parse_args()
    files = list(args.files) + (sorted(glob.glob(os.path.join(args.dir, '*.pptx'))) if args.dir else [])
    if not files:
        print('검사할 pptx가 없습니다')
        return 2
    bad = 0
    tot = {k: 0 for k in ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7']}
    for f in files:
        r = check(f)
        c = {k: len(v) for k, v in r.items()}
        for k, v in c.items():
            tot[k] += v
        ok = not any(c.values())
        if not ok:
            bad += 1
        print(('PASS' if ok else 'FAIL'), os.path.basename(f), c)
        for k, v in r.items():
            for m in v[:3]:
                print('   ', k, m)
    print('TOTAL', {'files': len(files), 'fail': bad, **tot})
    return 0 if bad == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
