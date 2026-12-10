# 题库解析生成管线(2026-12 期末清理产物)

为考纲内缺解析题目批量生成解析的工具链。已用于 236 题,剩余拓展 59 题待期末考试后处理。

## 流程
1. `batch.py` — 调 Zhipu glm-4-flash 生成(免费额度;glm-4-plus 需充值,4.5-flash 慢但质量略高)。
   关键: reference.py 的 SFR 事实表注入 system prompt;必须绕过代理直连
   (urllib ProxyHandler({})),否则延迟 20-50s/题。断点续跑,缓存 batch_out.json。
2. `revalidate.py` — 离线校验:答案提及(全半角归一化)、事实规则(ET0∈IE 等高频错点)。
3. 人工复核 — **必须**。本轮 236 题人工修正 36 处事实错误(15%),集中在:
   堆栈方向、TMOD 模式位、中断向量表、共阴共阳电平、波特率算式。fixes.json 是修正集。
4. `clean.py` — 剥离"正确答案:X/解析:"格式化壳。
5. `inject.py` — 注入 quiz-data.ts,只加 explanation 字段,注入后做剥离对比验证字节级一致。

## 教训
- glm-4.5-flash 即使 thinking:disabled 也要 50s/题,不可用;glm-4-flash 6s/题但事实错误率高
- 批量生成不能只查长度/答案字符串,必须数值断言级复核(考试内容,错解析比没解析更害人)
