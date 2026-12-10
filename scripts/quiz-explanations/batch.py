# -*- coding: utf-8 -*-
import json, re, sys, time, os, urllib.request, urllib.error
sys.path.insert(0, '/tmp/expl-gen')
from reference import REFERENCE

KEY = re.search(r'ZHIPU_API_KEY="?([^"\n]+)"?', open('/Users/alex/EduCog-Micro/.env.local').read()).group(1)

SYS = """你是桂林航天工业学院8051微控制器课程的资深教师,为学生期末复习题库写解析。要求:
1. 60~150字一段写完,先点明答案为何对;选择题再点关键干扰项错在哪,补全题聚焦答案本身的机制
2. 事实必须严格依据下面的参考(写作时不要提及"参考""位地址表"本身,直接运用结论),参考未覆盖的按8051标准教材
""" + REFERENCE + """
3. 风格示范:"读-修改-写指令先读端口锁存器、修改后再写回锁存器,不读引脚,可避免引脚被外部负载钳位时把错误电平写回;只有 MOV A,P1 这类读端口指令才读引脚。"
4. 禁止"本题考查""综上所述""由此可见""需要注意""作为AI"等套话,禁止分点列举,只输出解析正文"""

# 事实校验规则:模式→错误描述
FACT_RULES = [
    (r'(ET0|ET1|EX0|EX1|EA|ES)[^。]{0,18}TCON', '中断允许位误植TCON'),
    (r'(TF0|TF1|TR0|TR1|IT0|IT1)[^。]{0,18}IE寄存器', 'TCON位误植IE'),
    (r'(TI|RI|REN|TB8|RB8)[^。]{0,18}TCON', 'SCON位误植TCON'),
    (r'方式2[^。]{0,20}(16位|十三位|13位)', '方式2位宽错误'),
    (r'机器周期[^。]{0,12}(6个|4个)振荡', '机器周期数错误'),
    (r'共阴[^。]{0,30}1[^0-9A-Fa-f]{0,6}(F9H|0F9H)', '共阴1段码错误'),
    (r'FDH[^。]{0,25}(19200|4800)', '波特率对应错误'),
]

def prompt_for(q):
    s = f"【第{q['chapter']}章】{q['questionText']}\n"
    if q.get('code'): s += f"代码:\n{q['code']}\n"
    if q.get('options'): s += "选项: " + " ".join(f"{chr(65+i)}.{o}" for i,o in enumerate(q['options'])) + "\n"
    s += f"正确答案: {q['correctAnswer']}"
    return s

OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))

def gen(q, retries=3):
    body = json.dumps({
        'model':'glm-4-flash','stream':False,'temperature':0.3,'max_tokens':400,
        'messages':[{'role':'system','content':SYS},{'role':'user','content':prompt_for(q)}],
    }).encode()
    for attempt in range(retries):
        try:
            req = urllib.request.Request('https://open.bigmodel.cn/api/paas/v4/chat/completions',
                data=body, headers={'Content-Type':'application/json','Authorization':f'Bearer {KEY}'})
            with OPENER.open(req, timeout=90) as r:
                d = json.loads(r.read())
            return d['choices'][0]['message']['content'].strip()
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < retries-1:
                time.sleep(8*(attempt+1)); continue
            raise
        except Exception:
            if attempt < retries-1:
                time.sleep(5); continue
            raise

def validate(q, e):
    errs = []
    if len(e) < 40: errs.append('太短')
    if len(e) > 300: errs.append('太长')
    if re.search(r'作为AI|本题考查|综上所述|由此可见|需要注意的是|位地址表|事实参考|根据参考', e): errs.append('套话/泄参考')
    for pat, desc in FACT_RULES:
        if re.search(pat, e): errs.append('事实:'+desc)
    ans = str(q['correctAnswer']).replace('`','')
    key_part = ans[:6] if len(ans) >= 6 else ans
    if len(key_part) > 2 and key_part not in e: errs.append('未提答案')
    return errs

def main():
    qs = json.load(open('/tmp/expl-gen/questions.json'))
    outfile = '/tmp/expl-gen/batch_out.json'
    out = json.load(open(outfile)) if os.path.exists(outfile) else {}
    todo = [q for q in qs if str(q['id']) not in out]
    print(f'总{len(qs)}题, 已完成{len(out)}, 本次{len(todo)}', file=sys.stderr)
    for i, q in enumerate(todo):
        for retry_gen in range(2):
            try:
                e = gen(q)
                errs = validate(q, e)
                if '太短' in errs and retry_gen == 0: continue
                break
            except Exception as ex:
                print(f"id{q['id']}: ERROR {str(ex)[:80]}", file=sys.stderr)
                e, errs = None, ['生成失败']
                break
        if e:
            out[str(q['id'])] = {'explanation': e, 'flags': errs, 'chapter': q['chapter'], 'type': q['type']}
            print(f"[{i+1}/{len(todo)}] id{q['id']}: {'FLAG:'+','.join(errs) if errs else 'ok'}", file=sys.stderr)
        if (i+1) % 10 == 0:
            json.dump(out, open(outfile,'w'), ensure_ascii=False, indent=1)
        time.sleep(0.3)
    json.dump(out, open(outfile,'w'), ensure_ascii=False, indent=1)
    flags = sum(1 for v in out.values() if v['flags'])
    print(f'完成 {len(out)}, 其中标记 {flags}', file=sys.stderr)

if __name__ == '__main__':
    main()
