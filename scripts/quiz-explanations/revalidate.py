# -*- coding: utf-8 -*-
"""离线重校验:修正答案匹配误判(全半角/空格/括号归一化),重扫事实规则"""
import json, re, sys

FACT_RULES = [
    (r'(ET0|ET1|EX0|EX1|EA|ES)[^。；;]{0,18}TCON', '中断允许位误植TCON'),
    (r'TCON[^。；;]{0,18}(ET0|ET1|EX0|EX1|EA\b|ES\b)', '中断允许位误植TCON'),
    (r'(TF0|TF1|TR0|TR1|IT0|IT1|IE0|IE1)[^。；;]{0,18}IE寄存器', 'TCON位误植IE'),
    (r'(TI|RI|REN|TB8|RB8|SM0|SM1|SM2)[^。；;]{0,18}TCON', 'SCON位误植TCON'),
    (r'方式\s?2[^。；;]{0,20}(16位|十三位|13位)', '方式2位宽错误'),
    (r'( Princeton|普林斯顿)[^。；;]{0,15}哈佛[^。；;]{0,6}(别称|同一|相同|等同)', '普林斯顿≠哈佛'),
    (r'哈佛[^。；;]{0,15}(普林斯顿|冯·诺依曼)[^。；;]{0,6}(别称|同一|相同|等同)', '哈佛≠普林斯顿'),
    (r'机器周期[^。；;]{0,12}(6个|4个|2个)振荡', '机器周期数错误'),
    (r'共阴[^。；;]{0,30}1[^0-9A-Fa-f]{0,6}(F9H|0F9H)', '共阴1段码错误'),
    (r'FDH[^。；;]{0,25}(19200|4800)bps', '波特率对应错误'),
]

def norm(s):
    s = s.replace('（','(').replace('）',')').replace(' ','').replace('　','')
    return s.upper()

def revalidate():
    d = json.load(open('/tmp/expl-gen/batch_out.json'))
    qs = {q['id']: q for q in json.load(open('/tmp/expl-gen/questions.json'))}
    real_flags, fp = {}, 0
    for qid, item in d.items():
        e = item['explanation']
        errs = []
        if len(e) < 40: errs.append('太短')
        if len(e) > 300: errs.append('太长')
        if re.search(r'作为AI|本题考查|综上所述|由此可见|需要注意的是|位地址表|事实参考|根据参考|参考资料', e): errs.append('套话/泄参考')
        for pat, desc in FACT_RULES:
            if re.search(pat, e): errs.append('事实:'+desc)
        # 答案提及检查:归一化后检查,代码题放宽
        q = qs.get(int(qid))
        if q:
            ans = norm(str(q['correctAnswer']).replace('`',''))
            en = norm(e)
            key = ans[:6] if len(ans) >= 6 else ans
            if len(key) > 2 and key not in en:
                # 放宽:答案主体(去括号注解)是否提及
                main = re.sub(r'\(.*?\)', '', ans)[:4]
                if len(main) > 2 and main not in en:
                    errs.append('未提答案')
        if errs:
            real_flags[qid] = errs
        elif item['flags']:
            fp += 1
    print(f'总{len(d)}, 真问题{len(real_flags)}, 误判消除{fp}')
    for qid, errs in sorted(real_flags.items(), key=lambda kv:int(kv[0])):
        print(f'  id{qid}: {",".join(errs)}')
    json.dump(real_flags, open('/tmp/expl-gen/real_flags.json','w'), ensure_ascii=False)

if __name__ == '__main__':
    revalidate()
