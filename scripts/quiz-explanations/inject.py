# -*- coding: utf-8 -*-
"""把生成的解析注入 quiz-data.ts。只接受无 FLAG 或人工确认过的条目。"""
import json, re, sys

def ts_escape(s):
    return s.replace('\\', '\\\\').replace("'", "\\'").replace('\n', ' ').replace('\r', ' ')

def inject(src_path, expl_json, out_path=None, accept_flagged=False):
    data = json.load(open(expl_json))
    s = open(src_path).read()
    injected, skipped = 0, []
    for qid, item in sorted(data.items(), key=lambda kv: int(kv[0])):
        if item['flags'] and not accept_flagged:
            skipped.append((qid, item['flags']))
            continue
        e = item['explanation'].strip()
        # 定位题目对象: id: N, 开始,到第一个 "\n  }," 结束(缩进两空格的对象闭合)
        pat = re.compile(r'(\n  \{\s*\n    id: ' + re.escape(str(qid)) + r',.*?\n)(  \},)', re.DOTALL)
        m = pat.search(s)
        if not m:
            skipped.append((qid, ['未找到对象']))
            continue
        block = m.group(1)
        if 'explanation' in block:
            skipped.append((qid, ['已有解析']))
            continue
        ins = f"    explanation: '{ts_escape(e)}',\n"
        s = s[:m.start(2)] + ins + s[m.start(2):]
        injected += 1
    if out_path:
        open(out_path, 'w').write(s)
    return injected, skipped

if __name__ == '__main__':
    src = '/Users/alex/EduCog-Micro/src/lib/quiz-data.ts'
    n, skipped = inject(src, '/tmp/expl-gen/batch_out.json', '/tmp/quiz-data-injected.ts')
    print(f'注入 {n}, 跳过 {len(skipped)}')
    for qid, f in skipped[:10]:
        print(' skip', qid, f)
