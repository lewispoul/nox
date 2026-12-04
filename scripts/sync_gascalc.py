"""Sync maintained calculator sources into the self-contained HTML (no build deps)."""
from pathlib import Path
import re
import argparse
from html import escape

ROOT = Path(__file__).resolve().parents[1]
MODULE = ROOT / 'chemlab/web/gascalc'


def synchronize(check=False):
    page = MODULE / 'index.html'
    original = page.read_text(encoding='utf-8')
    result = original
    for name, signature in [('parr-estimates.js', 'var ParrEstimate ='),
                            ('parr-simple-ui.js', 'const el = id => document.getElementById(\'plan-\''),
                            ('parr-heating.js', 'var ParrHeating ='),
                            ('parr-heating-ui.js', '/* GasCalc heating UI */')]:
        source = (MODULE / name).read_text(encoding='utf-8').rstrip()
        found = False

        def replace(match):
            nonlocal found
            if signature not in match[2]:
                return match[0]
            if found:
                raise ValueError(f'Duplicate embedded script: {name}')
            found = True
            return f'<script{match[1]}>\n{source}\n</script>'

        result = re.sub(r'<script([^>]*)>(.*?)</script>', replace, result, flags=re.S)
        if not found:
            result = result.replace('</html>', f'<script>\n{source}\n</script>\n</html>')
    panel = (MODULE / 'parr-heating-panel.html').read_text(encoding='utf-8').rstrip()
    result, count = re.subn(r'<!-- heating-panel:start -->.*?<!-- heating-panel:end -->',
                           lambda _: f'<!-- heating-panel:start -->\n{panel}\n<!-- heating-panel:end -->', result, flags=re.S)
    if count != 1:
        raise ValueError('Expected exactly one heating panel marker')
    notice = ('<!-- gascalc-license:start --><details><summary>Licence des données redistribuées</summary>'
              '<pre style="white-space:pre-wrap">' + escape((MODULE / 'LICENSE-donnees.txt').read_text(encoding='utf-8'))
              + '</pre></details><!-- gascalc-license:end -->')
    if '<!-- gascalc-license:start -->' in result:
        result = re.sub(r'<!-- gascalc-license:start -->.*?<!-- gascalc-license:end -->', lambda _: notice, result, flags=re.S)
    else:
        result = result.replace('</footer>', notice + '</footer>', 1)
        if '<!-- gascalc-license:start -->' not in result:
            raise ValueError('Footer not found for data license notice')
    if check:
        if result != original:
            raise SystemExit('GasCalc HTML is out of sync; run python scripts/sync_gascalc.py')
    else:
        page.write_text(result, encoding='utf-8', newline='\n')
    print('GasCalc standalone HTML: synchronized')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    synchronize(parser.parse_args().check)
