#!/usr/bin/env python3
"""전 종목 데이터 파이프라인 자가 감사·재수집 루프.

감사 대상
  company-data.js   품목·재무·사업개요(전 종목)
  company-extras.js 손익·재무상태표 확장 레이어
  data/intel        실측 뉴스·공시
  data/sectors      섹터 분류·수주
  data/research     증권사 리포트·애널리스트 보도(보강 근거)
  data/enrichment   교차검증 통과 보강 데이터

결함
  P 품목 설명 없음 / F 재무 없음·일부 결측 / C 경쟁력·사업 설명 없음
  S 섹터 미분류 / I 인텔 0건 / R 리서치 미커버 / E 결손인데 보강 0건

루프
  1회 감사 → 결손·리서치 보유·보강 0건 종목을 우선순위로 build_enrichment 재실행
  (리포트 3~4건까지 확대) → 재감사 → 점수 변화 기록. 최대 --rounds 회.

결과
  data/audit/last.json      감사 상세
  data/audit/report.md      사람이 읽는 요약(전후 점수·채운 건수·기각 건수)
사용
  python3 scripts/self_audit_improve.py --rounds 2
  python3 scripts/self_audit_improve.py --audit-only
"""
import argparse
import datetime as dt
import glob
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
AUDIT = os.path.join(DATA, 'audit')
TODAY = dt.date.today()
COMP_KW = re.compile(r'점유율|1위|경쟁우위|경쟁력|진입장벽|기술력|독점|과점|브랜드|세계 최초|국내 최초|'
                     r'market share|competitive advantage|industry leader', re.I)


def load_js(path, var):
    t = open(path, encoding='utf-8').read()
    t = t[t.index(var) + len(var):].strip().rstrip(';')
    return json.loads(t)


def shards(folder):
    out = {}
    d = os.path.join(DATA, folder)
    if not os.path.isdir(d):
        return out
    for f in glob.glob(os.path.join(d, '*.json')) + glob.glob(os.path.join(d, '*', '*.json')):
        try:
            j = json.load(open(f, encoding='utf-8'))
            out.update(j.get('c') or {})
        except Exception:
            pass
    return out


def audit():
    real = load_js(os.path.join(DATA, 'company-data.js'), 'window.SRS_REAL=')
    extras = load_js(os.path.join(DATA, 'company-extras.js'), 'window.SRS_EXTRAS=')
    krp = json.load(open(os.path.join(DATA, 'companies-products.json'), encoding='utf-8'))['companies']
    krp = {k: v for k, v in krp.items() if isinstance(v, dict)}
    usp = json.load(open(os.path.join(DATA, 'companies-products-us.json'), encoding='utf-8'))['companies']
    research = {'kr': shards('research/kr'), 'us': shards('research/us')}
    enrich = {'kr': shards('enrichment/kr'), 'us': shards('enrichment/us')}
    sectors = {'kr': shards('sectors/kr'), 'us': shards('sectors/us')}
    intel = {'kr': shards('intel/kr'), 'us': shards('intel/us')}

    rows = []
    for store_mkt, store in (('kr', real['companies']), ('us', real['usAll'])):
        for key, e in store.items():
            k = str(key).upper()
            # companies[]에는 미국 큐레이션 종목도 섞여 있다 — 코드 형식으로 시장을 가른다
            m = 'kr' if re.match(r'^\d{6}$', str(key)) else 'us'
            if store_mkt == 'kr' and m != 'kr':
                continue
            prods = e.get('products') or []
            if m == 'kr' and not prods:
                prods = [{'n': p.get('name')} for p in (krp.get(key, {}).get('products') or [])]
            pd_missing = sum(1 for p in prods if not p.get('d'))
            no_prod = 0 if prods else 1
            f = e.get('fin') or {}
            rev = f.get('revenue') or []
            op = f.get('op') or []
            cols = f.get('cols') or f.get('years') or []
            ai = -1
            for i, c in enumerate(cols):
                if not re.search(r'[EF]$', str(c)) and i < len(rev) and rev[i] is not None:
                    ai = i
            has_fin = ai >= 0 and ai < len(op) and op[ai] is not None
            if not cols:
                has_fin = bool(rev and any(x is not None for x in rev) and op and any(x is not None for x in op))
            fin_missing = 0 if has_fin else 1
            if not (extras['kr'].get(key) if m == 'kr' else extras['us'].get(k)):
                fin_missing += 1
            txt = ' '.join((e.get('overview') or []) + [e.get('description') or '', e.get('oneLiner') or ''])
            if m == 'us':
                txt += ' ' + ((e.get('business') or {}).get('text') or '') + ' ' + ((usp.get(k) or {}).get('excerpt') or '')
            comp_missing = 0 if COMP_KW.search(txt) else 1
            en = enrich[m].get(key) or enrich[m].get(k) or {}
            pd_fill = len(en.get('pd') or {})
            cp_fill = len(en.get('cp') or [])
            fq_fill = len(en.get('fq') or [])
            res = research[m].get(k) or {}
            rows.append({
                'k': key, 'n': e.get('name') or '', 'mk': m,
                'pd_missing': pd_missing, 'no_prod': no_prod, 'fin_missing': fin_missing,
                'comp_missing': comp_missing,
                'sector': 1 if sectors[m].get(key) or sectors[m].get(k) else 0,
                'intel': len((intel[m].get(k) or intel[m].get(key) or {}).get('items') or []),
                'research': 1 if res.get('cov') else 0,
                'pdf': sum(1 for r in (res.get('r') or []) if r.get('pdf')),
                'enrich_pd': pd_fill, 'enrich_cp': cp_fill, 'enrich_fq': fq_fill,
                'rej_num': (en.get('r') or {}).get('num') or 0,
                'rej_single': (en.get('r') or {}).get('single') or 0,
                'num_ok': (en.get('r') or {}).get('numOk') or 0
            })

    n = len(rows)
    def share(fn):
        return round(sum(1 for r in rows if fn(r)) / n * 100, 1)
    summary = {
        'companies': n,
        'productCovered': share(lambda r: r['pd_missing'] == 0 and r['no_prod'] == 0),
        'financialCovered': share(lambda r: r['fin_missing'] == 0),
        'competitionCovered': share(lambda r: r['comp_missing'] == 0),
        'sectorCovered': share(lambda r: r['sector']),
        'intelCovered': share(lambda r: r['intel'] > 0),
        'researchCovered': share(lambda r: r['research']),
        'enrichedStocks': sum(1 for r in rows if r['enrich_pd'] or r['enrich_cp'] or r['enrich_fq']),
        'enrichProducts': sum(r['enrich_pd'] for r in rows),
        'enrichCompetition': sum(r['enrich_cp'] for r in rows),
        'enrichFinance': sum(r['enrich_fq'] for r in rows),
        'numVerified': sum(r['num_ok'] for r in rows),
        'numRejected': sum(r['rej_num'] for r in rows),
        'singleRejected': sum(r['rej_single'] for r in rows),
    }
    # 데이터 품질 점수(0~100): 결손 비율 가중
    score = round(
        0.30 * summary['productCovered'] + 0.22 * summary['financialCovered'] +
        0.18 * summary['competitionCovered'] + 0.12 * summary['sectorCovered'] +
        0.10 * summary['intelCovered'] + 0.08 * summary['researchCovered'], 1)
    summary['qualityScore'] = score
    return rows, summary


def candidates(rows, limit):
    """결손이 남았고 리서치가 있는데 보강이 0건인 종목 — 다음 재수집 우선순위."""
    c = [r for r in rows if r['research'] and r['pdf'] and
         (r['pd_missing'] or r['fin_missing'] or r['comp_missing']) and
         not (r['enrich_pd'] or r['enrich_cp'] or r['enrich_fq'])]
    c.sort(key=lambda r: -(r['pd_missing'] * 2 + r['fin_missing'] + r['comp_missing'] + (3 if r['mk'] == 'kr' else 0)))
    return c[:limit]


def run_enrich(batch, reports):
    kr = [r['k'] for r in batch if r['mk'] == 'kr']
    us = [r['k'] for r in batch if r['mk'] == 'us']
    cmds = []
    if kr:
        cmds.append([sys.executable, os.path.join(ROOT, 'scripts', 'build_enrichment.py'),
                     '--market', 'kr', '--key', ','.join(kr), '--max-reports', str(reports),
                     '--workers', '10', '--append'])
    if us:
        cmds.append([sys.executable, os.path.join(ROOT, 'scripts', 'build_enrichment.py'),
                     '--market', 'us', '--key', ','.join(us), '--max-reports', str(reports),
                     '--sec-item1', str(min(len(us), 80)), '--workers', '10', '--append'])
    out = []
    for cmd in cmds:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=1500)
        out.append({'cmd': ' '.join(cmd[:6]) + ' …', 'code': p.returncode,
                    'tail': (p.stdout or '')[-400:]})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--rounds', type=int, default=2)
    ap.add_argument('--batch', type=int, default=120)
    ap.add_argument('--audit-only', action='store_true')
    args = ap.parse_args()
    os.makedirs(AUDIT, exist_ok=True)

    rows, before = audit()
    print('감사 전', json.dumps(before, ensure_ascii=False))
    history = [{'round': 0, **before}]
    runs = []
    if not args.audit_only:
        for i in range(1, args.rounds + 1):
            batch = candidates(rows, args.batch)
            if not batch:
                print('재수집 우선순위 없음 — 루프 종료')
                break
            print('라운드 %d · 재수집 %d종목 (PDF 최대 %d건)' % (i, len(batch), 2 + i))
            runs.append({'round': i, 'batch': len(batch), 'result': run_enrich(batch, 2 + i)})
            rows, after = audit()
            history.append({'round': i, **after})
            print('감사 후', json.dumps(after, ensure_ascii=False))
            if after['qualityScore'] <= before['qualityScore'] and after['enrichProducts'] <= before['enrichProducts']:
                print('개선 없음 — 루프 종료')
                break
            before = after

    final = history[-1]
    detail = {
        'generatedAt': dt.datetime.now().strftime('%Y-%m-%dT%H:%M:%S'),
        'asOf': TODAY.isoformat(), 'before': history[0], 'final': final,
        'history': history, 'runs': runs,
        'topDeficits': sorted(rows, key=lambda r: -(r['pd_missing'] * 2 + r['fin_missing'] + r['comp_missing']))[:40],
        'note': '품목 설명·재무·경쟁력 결손을 전 종목 감사하고, 리서치가 있는데 보강 0건인 종목을 우선 재수집했습니다.'
    }
    json.dump(detail, open(os.path.join(AUDIT, 'last.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    md = ['# 데이터 파이프라인 자가 감사 · 재수집 리포트', '',
          '- 기준일: %s' % TODAY.isoformat(),
          '- 대상: 국내 %d · 해외 %d (합계 %d종목)' % (
              sum(1 for r in rows if r['mk'] == 'kr'), sum(1 for r in rows if r['mk'] == 'us'), len(rows)), '',
          '| 지표 | 감사 전 | 최종 |', '| --- | --- | --- |']
    for k, label in [('qualityScore', '데이터 품질 점수'), ('productCovered', '품목 설명 보유율(%)'),
                     ('financialCovered', '재무 완전성(%)'), ('competitionCovered', '경쟁력 설명 보유율(%)'),
                     ('sectorCovered', '섹터 분류율(%)'), ('intelCovered', '인텔 보유율(%)'),
                     ('researchCovered', '리서치 커버리지(%)'), ('enrichedStocks', '보강 적용 종목'),
                     ('enrichProducts', '보강 품목'), ('enrichCompetition', '보강 경쟁력'),
                     ('enrichFinance', '보강 재무'), ('numVerified', '수치 교차검증 통과'),
                     ('numRejected', '수치 불일치 기각'), ('singleRejected', '단일 출처 기각')]:
        md.append('| %s | %s | %s |' % (label, history[0].get(k, 0), final.get(k, 0)))
    md += ['', '## 재수집 루프', '']
    if not runs:
        md.append('- 이번 실행은 감사만 수행했습니다.')
    for x in runs:
        md.append('- 라운드 %d: %d종목 재수집' % (x['round'], x['batch']))
    md += ['', '## 남은 결손 상위', '', '| 종목 | 시장 | 품목 결손 | 재무 | 경쟁력 | 보강 |', '| --- | --- | --- | --- | --- | --- |']
    for r in detail['topDeficits'][:15]:
        md.append('| %s | %s | %d | %d | %d | %d |' % (r['n'], r['mk'], r['pd_missing'], r['fin_missing'], r['comp_missing'], r['enrich_pd']))
    open(os.path.join(AUDIT, 'report.md'), 'w', encoding='utf-8').write('\n'.join(md) + '\n')
    print('\n'.join(md[:40]))


if __name__ == '__main__':
    main()
