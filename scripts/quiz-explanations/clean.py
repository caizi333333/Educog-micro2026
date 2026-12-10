# -*- coding: utf-8 -*-
"""后处理清洗:去格式化壳、去补全题干扰项凑数句、统一收尾"""
import json, re

def clean(e, qtype):
    # 去开头"正确答案:X"行和"解析:"标签
    e = re.sub(r'^正确答案[:：][^\n。]*[。\n]\s*', '', e)
    e = re.sub(r'^答案[:：][^\n。]*[。\n]\s*', '', e)
    e = re.sub(r'^解析[:：]\s*', '', e)
    e = re.sub(r'^因此[,,]?\s*', lambda m: m.group(0), e)  # 保留
    # 补全题删除凑数干扰项句
    if qtype == 'code-completion':
        e = re.sub(r'干扰项可能包括[^。]*。?', '', e)
        e = re.sub(r'本题无干扰项[^。]*。?', '', e)
    # 压缩空句与多余空白
    e = re.sub(r'\s*\n\s*', '', e)
    e = re.sub(r'。。+', '。', e)
    return e.strip()

if __name__ == '__main__':
    d = json.load(open('/tmp/expl-gen/batch_out.json'))
    changed = 0
    for qid, item in d.items():
        c = clean(item['explanation'], item['type'])
        if c != item['explanation']:
            item['explanation'] = c
            changed += 1
    json.dump(d, open('/tmp/expl-gen/batch_clean.json','w'), ensure_ascii=False, indent=1)
    print(f'清洗 {changed}/{len(d)}')
