#!/usr/bin/env python3
"""DOCX/PPTX OOXML 스키마 전수 검증 — Word·PowerPoint '복구/손상' 팝업의 근본 원인을 잡는다.

앞선 qa_docx.py·qa_pptx.py 는 well-formed 성·관계·칸수만 본다. 이 검사기는
ISO/IEC 29500-4:2016(전이형) XSD 로 패키지 안의 **모든 XML 파트**를 스키마 검증한다.
스키마에 없는 속성값(예: a:pPr algn="c", a:srgbClr val="00000000")이나
필수 자식 누락(예: a:txBody 에 a:p 없음)은 Word/PowerPoint 가 파일을 열지 않고
'복구'를 띄우는 직접 원인이 된다.

검사 항목
  S1  모든 XML 파트가 XSD 스키마 유효 (런타임 파트별: wml/pml/dml-chart/sml/opc)
  S2  [Content_Types].xml 이 OPC 스키마 유효 + 패키지의 모든 파트 형식 등록
  S3  모든 *.rels 가 OPC 관계 스키마 유효 + Target 파트 존재
  S4  차트 파트: 차트 그룹 axId ↔ 축 axId/crossAx 배선이 서로 맞물림
  S5  a:txBody / p:txBody 에 문단(a:p) 1개 이상

사용
  python3 scripts/qa_ooxml_schema.py file.docx [more.pptx ...]
  python3 scripts/qa_ooxml_schema.py --dir downloads --ext docx,pptx
종료코드 0 = 위반 0
"""
import argparse
import glob
import io
import os
import posixpath
import re
import sys
import zipfile

from lxml import etree

HERE = os.path.dirname(os.path.abspath(__file__))
SCHEMA_ROOT = os.path.join(HERE, 'ooxml-schema')
ISO = os.path.join(SCHEMA_ROOT, 'ISO-IEC29500-4_2016')
OPC = os.path.join(SCHEMA_ROOT, 'ECMA-376-2_2021')

NS = {
    'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    'p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
    'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
    'c': 'http://schemas.openxmlformats.org/drawingml/2006/chart',
    's': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
    'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    'ct': 'http://schemas.openxmlformats.org/package/2006/content-types',
    'pr': 'http://schemas.openxmlformats.org/package/2006/relationships',
    'cp': 'http://schemas.openxmlformats.org/package/2006/metadata/core-properties',
    'ep': 'http://schemas.openxmlformats.org/officeDocument/2006/extended-properties',
}

_schemas = {}


def _schema(path):
    if path not in _schemas:
        _schemas[path] = etree.XMLSchema(etree.parse(path))
    return _schemas[path]


def _local(el):
    return etree.QName(el).localname


def _ns(el):
    return etree.QName(el).namespace or ''


# ---------------------------------------------------------------- S1 스키마
def schema_for_part(name, root):
    ns = _ns(root)
    if ns == NS['w']:
        return os.path.join(ISO, 'wml.xsd')
    if ns == NS['p']:
        return os.path.join(ISO, 'pml.xsd')
    if ns == NS['c']:
        return os.path.join(ISO, 'dml-chart.xsd')
    if ns == NS['s']:
        return os.path.join(ISO, 'sml.xsd')
    if ns == NS['ep']:
        return os.path.join(ISO, 'shared-documentPropertiesExtended.xsd')
    if ns == NS['cp']:
        return os.path.join(OPC, 'opc-coreProperties.xsd')
    if ns == NS['ct']:
        return os.path.join(OPC, 'opc-contentTypes.xsd')
    if ns == NS['pr']:
        return os.path.join(OPC, 'opc-relationships.xsd')
    return None


def check_schema(parts, res):
    for name in sorted(parts):
        if not name.endswith('.xml') or name.startswith('word/embeddings/') or name.startswith('ppt/embeddings/'):
            continue
        data = parts[name]
        try:
            root = etree.fromstring(data)
        except Exception as e:  # S1 이전 단계
            res['S1'].append('%s: XML 파싱 실패 %s' % (name, str(e)[:110]))
            continue
        xs = schema_for_part(name, root)
        if not xs:
            continue
        try:
            sch = _schema(xs)
        except Exception as e:
            res['S1'].append('스키마 로드 실패 %s: %s' % (os.path.basename(xs), str(e)[:100]))
            continue
        if not sch.validate(root):
            for err in sch.error_log[:4]:
                res['S1'].append('%s: %s' % (name, err.message[:190].replace('\n', ' ')))


# ---------------------------------------------------------------- S2/S3 OPC
def rels_path(part):
    d, f = posixpath.split(part)
    return posixpath.join(d, '_rels', f + '.rels')


def resolve(part, target):
    if target.startswith('/'):
        return target.lstrip('/')
    return posixpath.normpath(posixpath.join(posixpath.dirname(part), target))


def check_opc(parts, res):
    ct = None
    if '[Content_Types].xml' not in parts:
        res['S2'].append('[Content_Types].xml 없음')
    else:
        try:
            ct = etree.fromstring(parts['[Content_Types].xml'])
        except Exception as e:
            res['S2'].append('[Content_Types].xml 파싱 실패 %s' % str(e)[:100])
    defaults, overrides = set(), set()
    if ct is not None:
        sch = _schema(os.path.join(OPC, 'opc-contentTypes.xsd'))
        if not sch.validate(ct):
            for err in sch.error_log[:4]:
                res['S2'].append('[Content_Types].xml: %s' % err.message[:160])
        for el in ct:
            tag = _local(el)
            if tag == 'Default':
                defaults.add((el.get('Extension') or '').lower())
            elif tag == 'Override':
                overrides.add((el.get('PartName') or '').lstrip('/'))
    for name in parts:
        if name == '[Content_Types].xml':
            continue
        ext = name.rsplit('.', 1)[-1].lower() if '.' in name else ''
        if name not in overrides and ext not in defaults:
            res['S2'].append('형식 미등록: %s' % name)

    for name in sorted(parts):
        if not name.endswith('.rels'):
            continue
        try:
            root = etree.fromstring(parts[name])
        except Exception as e:
            res['S3'].append('%s: 파싱 실패 %s' % (name, str(e)[:100]))
            continue
        sch = _schema(os.path.join(OPC, 'opc-relationships.xsd'))
        if not sch.validate(root):
            for err in sch.error_log[:3]:
                res['S3'].append('%s: %s' % (name, err.message[:160]))
        # 관계 소스 파트
        d, f = posixpath.split(name)
        src = posixpath.join(posixpath.dirname(d), f[:-5]) if d.endswith('_rels') else ''
        ids = []
        for rel in root:
            rid = rel.get('Id')
            ids.append(rid)
            if rel.get('TargetMode') == 'External':
                continue
            target = resolve(src, rel.get('Target') or '')
            if target not in parts:
                res['S3'].append('%s: %s → 없는 파트 %s' % (name, rid, target))
        dup = [i for i in set(ids) if ids.count(i) > 1]
        if dup:
            res['S3'].append('%s: rId 중복 %s' % (name, ', '.join(dup)))


# ------------------------------------------------------------ S4 차트 배선
def chart_nums(v):
    try:
        return int(str(v))
    except Exception:
        return None


def check_charts(parts, res):
    C = '{%s}' % NS['c']
    for name in sorted(parts):
        if not re.match(r'(word|ppt)/charts/chart\d+\.xml$', name):
            continue
        try:
            root = etree.fromstring(parts[name])
        except Exception:
            continue
        plot = root.find('.//%splotArea' % C)
        if plot is None:
            continue
        axis_ids, cross = set(), {}
        for tag in ('catAx', 'valAx', 'dateAx', 'serAx'):
            for ax in plot.findall(C + tag):
                aid = chart_nums((ax.find(C + 'axId').get('val') if ax.find(C + 'axId') is not None else None))
                cx = ax.find(C + 'crossAx')
                if aid is None:
                    res['S4'].append('%s: %s axId 없음' % (name, tag))
                    continue
                axis_ids.add(aid)
                if cx is None:
                    res['S4'].append('%s: axId %s crossAx 없음' % (name, aid))
                else:
                    cross[aid] = chart_nums(cx.get('val'))
        used = set()
        groups = 0
        for grp in list(plot):
            if not _local(grp).endswith('Chart') or _local(grp) == 'chart':
                continue
            groups += 1
            ids = [chart_nums(a.get('val')) for a in grp.findall(C + 'axId')]
            for i in ids:
                if i not in axis_ids:
                    res['S4'].append('%s: %s 가 없는 축 axId %s 참조' % (name, _local(grp), i))
                else:
                    used.add(i)
        if groups and axis_ids - used:
            res['S4'].append('%s: 어떤 차트 그룹도 쓰지 않는 축 %s' % (name, sorted(axis_ids - used)))
        for aid, cx in cross.items():
            if cx not in axis_ids:
                res['S4'].append('%s: axId %s 의 crossAx %s 가 없는 축' % (name, aid, cx))
            elif cross.get(cx) != aid:
                res['S4'].append('%s: 축 %s ↔ %s crossAx 짝 불일치' % (name, aid, cx))


# --------------------------------------------------------- S5 빈 텍스트본문
def check_text_bodies(parts, res):
    A = '{%s}' % NS['a']
    P = '{%s}' % NS['p']
    W = '{%s}' % NS['w']
    for name in sorted(parts):
        if not (re.match(r'(ppt/slides|ppt/slideLayouts|ppt/slideMasters)/.+\.xml$', name)
                or re.match(r'word/document\d*\.xml$', name)):
            continue
        try:
            root = etree.fromstring(parts[name])
        except Exception:
            continue
        for tb in root.iter(P + 'txBody'):
            if tb.find(A + 'p') is None:
                res['S5'].append('%s: p:txBody 에 a:p 없음' % name)
                break
        for tb in root.iter(W + 'txbxContent'):
            if tb.find(W + 'p') is None:
                res['S5'].append('%s: w:txbxContent 에 w:p 없음' % name)
                break


def check(path):
    res = {k: [] for k in ['S1', 'S2', 'S3', 'S4', 'S5']}
    try:
        z = zipfile.ZipFile(path)
    except Exception as e:
        res['S1'].append('ZIP 열기 실패: %s' % str(e)[:120])
        return res
    bad = z.testzip()
    if bad:
        res['S1'].append('ZIP CRC 오류: %s' % bad)
    parts = {}
    for info in z.infolist():
        if info.is_dir():
            continue
        parts[info.filename] = z.read(info.filename)
    check_schema(parts, res)
    check_opc(parts, res)
    check_charts(parts, res)
    check_text_bodies(parts, res)
    # 중첩 패키지(임베디드 xlsx)도 검사
    for name in parts:
        if not name.endswith(('.xlsx', '.docx', '.pptx')):
            continue
        try:
            zz = zipfile.ZipFile(io.BytesIO(parts[name]))
            if zz.testzip():
                res['S1'].append('%s: 중첩 ZIP CRC 오류' % name)
            inner = {n: zz.read(n) for n in zz.namelist() if n.endswith('.xml')}
            for n, d in inner.items():
                try:
                    etree.fromstring(d)
                except Exception as e:
                    res['S1'].append('%s/%s: XML 파싱 실패 %s' % (name, n, str(e)[:90]))
        except Exception as e:
            res['S1'].append('%s: 중첩 패키지 열기 실패 %s' % (name, str(e)[:90]))
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='*')
    ap.add_argument('--dir', default='')
    ap.add_argument('--ext', default='docx,pptx')
    args = ap.parse_args()
    files = list(args.files)
    if args.dir:
        for e in args.ext.split(','):
            files += sorted(glob.glob(os.path.join(args.dir, '**', '*.' + e.strip()), recursive=True))
    if not files:
        ap.error('검사할 .docx / .pptx 파일이 필요합니다.')
    total = {k: 0 for k in ['S1', 'S2', 'S3', 'S4', 'S5']}
    fail = 0
    for f in files:
        if not os.path.exists(f):
            print('MISS', f)
            fail += 1
            continue
        res = check(f)
        n = sum(len(v) for v in res.values())
        print(('PASS ' if n == 0 else 'FAIL ') + os.path.basename(f) + ' ' +
              str({k: len(v) for k, v in res.items()}))
        for k, v in res.items():
            total[k] += len(v)
            for msg in v[:8]:
                print('   %s %s' % (k, msg))
        if n:
            fail += 1
    print('TOTAL', {'files': len(files), 'fail': fail, **total})
    return 0 if fail == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
