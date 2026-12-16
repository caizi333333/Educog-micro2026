import {
  EXAM_OUT_PATTERN,
  EXAM_SKELETON,
  EXAM_WEIGHTS,
  CLASS_EMPHASIS,
  SHOW_CLASS_EMPHASIS,
  examTagFor,
  quizExamScope,
  subjectiveExamScope,
} from '@/lib/exam-scope';
import { quizQuestions } from '@/lib/quiz-data';
import { subjectiveQuestions } from '@/lib/subjective-data';
import type { Question } from '@/lib/quiz-data';

const findQuestion = (id: number): Question => {
  const question = quizQuestions.find((item) => item.id === id);
  if (!question) throw new Error(`question ${id} not found`);
  return question;
};

const scopeText = (question: Question): string =>
  `${question.questionText}\n${question.type === 'code-completion' ? question.code ?? '' : ''}`;

describe('exam-scope 期末考查口径', () => {
  describe('quizExamScope', () => {
    it('平台单元 4（C51）整体为拓展', () => {
      const question = findQuestion(263); // chapter 4
      expect(question.chapter).toBe(4);
      expect(quizExamScope(question.chapter, scopeText(question))).toBe('extension');
    });

    it('平台单元 9 / 10 默认及 0872 为拓展，3084 单元 9 可靠性与抗干扰题为期末范围', () => {
      const ch9 = quizQuestions.find((q) => q.chapter === 9 && !/可靠性|抗干扰|干扰|故障|看门狗|监控电路|滤波|屏蔽|接地/.test(q.questionText))
        ?? quizQuestions.find((q) => q.chapter === 9);
      const ch10 = quizQuestions.find((q) => q.chapter === 10);
      expect(ch9).toBeDefined();
      expect(ch10).toBeDefined();
      expect(quizExamScope(ch9!.chapter, scopeText(ch9!))).toBe('extension');
      expect(quizExamScope(ch10!.chapter, scopeText(ch10!))).toBe('extension');

      const relText = '系统运行后期因元器件老化磨损引起的故障按发生时期属于哪一类';
      expect(quizExamScope(9, relText, '3084')).toBe('exam');
      expect(quizExamScope(9, relText, '0872')).toBe('extension');
      expect(quizExamScope(9, relText)).toBe('extension');
    });

    it('电机/PWM 题目标为拓展（id 294）', () => {
      const question = findQuestion(294);
      expect(question.chapter).toBe(8);
      expect(question.questionText).toContain('PWM');
      expect(quizExamScope(question.chapter, scopeText(question))).toBe('extension');
    });

    it('8KB RAM 片选地址计算题目标为拓展（id 586/587）', () => {
      for (const id of [586, 587]) {
        const question = findQuestion(id);
        expect(question.chapter).toBe(8);
        expect(quizExamScope(question.chapter, scopeText(question))).toBe('extension');
      }
    });

    it('单元 8 的 ADC0809/DAC0832 题保持期末范围', () => {
      for (const id of [109, 110, 111, 244, 245]) {
        const question = findQuestion(id);
        expect(question.chapter).toBe(8);
        expect(quizExamScope(question.chapter, scopeText(question))).toBe('exam');
      }
    });

    it('单元 3 指令系统题保持期末范围', () => {
      const question = findQuestion(4);
      expect(question.chapter).toBe(3);
      expect(quizExamScope(question.chapter, scopeText(question))).toBe('exam');
    });

    it('code-completion 题的 code 字段参与判定', () => {
      const adcCode = findQuestion(110); // code 内含 ADC0809，仍在考纲
      expect(adcCode.type).toBe('code-completion');
      expect(quizExamScope(adcCode.chapter, scopeText(adcCode))).toBe('exam');
      // 直接验证：题面干净但 code 命中拓展词时仍判拓展
      expect(quizExamScope(6, '补全定时器初值\nMOV TH0, #___ ; PWM 输出')).toBe('extension');
      expect(quizExamScope(6, '补全定时器初值\nMOV TH0, #___')).toBe('exam');
    });
  });

  describe('subjectiveExamScope', () => {
    it('ch10 / ch11 整章为拓展', () => {
      expect(subjectiveExamScope(10, '任意题干')).toBe('extension');
      expect(subjectiveExamScope(11, '任意题干')).toBe('extension');
    });

    it('题面命中拓展词为拓展，其余为期末范围', () => {
      expect(subjectiveExamScope(8, '设计 ADC0809 采集电路')).toBe('exam');
      expect(subjectiveExamScope(8, '步进电机驱动电路设计')).toBe('extension');
      expect(subjectiveExamScope(3, '写出 MOV 指令的功能')).toBe('exam');
    });

    it('题库内 ch10/ch11 全部命中拓展', () => {
      const ch10 = subjectiveQuestions.filter((q) => q.chapter === 10);
      const ch11 = subjectiveQuestions.filter((q) => q.chapter === 11);
      expect(ch10.length).toBeGreaterThan(0);
      expect(ch11.length).toBeGreaterThan(0);
      for (const q of [...ch10, ...ch11]) {
        expect(subjectiveExamScope(q.chapter, `${q.title ?? ''}${q.questionText ?? ''}`)).toBe('extension');
      }
    });
  });

  describe('examTagFor', () => {
    it('单元 3 常规题映射到第3章指令系统 ★★★', () => {
      const tag = examTagFor(findQuestion(4), '0872');
      expect(tag.chapterLabel).toBe('第3章 指令系统');
      expect(tag.stars).toBe(3);
      expect(tag.pointsRange).toBe('28-29');
      expect(tag.typeLabel).toBe('单选');
    });

    it('ka 以 4. 开头或题面含伪指令/延时的单元3题映射到第4章', () => {
      const pseudo = quizQuestions.find(
        (q) => q.chapter === 3 && ((q.ka ?? '').startsWith('4.') || /伪指令|延时/.test(q.questionText)),
      );
      expect(pseudo).toBeDefined();
      expect(examTagFor(pseudo!, '3084').chapterLabel).toBe('第4章 汇编程序');
    });

    it('单元 8 数码管/LED/按键题映射到第9章，其余映射第8章', () => {
      const led = quizQuestions.find(
        (q) => q.chapter === 8 && /数码管|LED|按键|键盘|段码/.test(q.questionText) && quizExamScope(q.chapter, scopeText(q)) === 'exam',
      );
      const analog = quizQuestions.find(
        (q) => q.chapter === 8 && !/数码管|LED|按键|键盘|段码/.test(q.questionText) && quizExamScope(q.chapter, scopeText(q)) === 'exam',
      );
      expect(led).toBeDefined();
      expect(analog).toBeDefined();
      expect(examTagFor(led!, '0872').chapterLabel).toBe('第9章 人机接口');
      expect(examTagFor(analog!, '0872').chapterLabel).toBe('第8章 模拟通道');
      expect(examTagFor(analog!, '0872').stars).toBe(3);
    });

    it('判断题已停出：题库无正确/错误两选项题，typeLabel 不再出现判断', () => {
      const judgment = quizQuestions.find(
        (q) => q.type === 'multiple-choice' && q.options.length === 2 && q.options[0] === '正确' && q.options[1] === '错误',
      );
      expect(judgment).toBeUndefined();
      const sample = quizQuestions.filter((q) => q.type === 'multiple-choice').slice(0, 50);
      for (const q of sample) {
        expect(examTagFor(q, '0872').typeLabel).not.toBe('判断');
      }
    });

    it('code-completion 题 typeLabel 为写指令/程序填空', () => {
      const code = findQuestion(110);
      expect(examTagFor(code, '0872').typeLabel).toBe('写指令/程序填空');
    });

    it('拓展题统一标「拓展 · 期末不考」', () => {
      const tag = examTagFor(findQuestion(294), '0872');
      expect(tag.chapterLabel).toBe('拓展 · 期末不考');
      expect(tag.stars).toBe(0);
      expect(tag.pointsRange).toBe('—');
    });

    it('无课程归属时使用 0872/3084 合并分值区间', () => {
      const tag = examTagFor(findQuestion(4), null);
      expect(tag.pointsRange).toBe('28-29'); // ch3 两班同为 28-29
      const ch7 = quizQuestions.find((q) => q.chapter === 7 && quizExamScope(q.chapter, scopeText(q)) === 'exam');
      expect(ch7).toBeDefined();
      expect(examTagFor(ch7!, null).pointsRange).toBe('2-17'); // 0872 2-17 / 3084 2-9 合并
    });
  });

  describe('权重表与骨架', () => {
    it('0872 覆盖第1~9章、3084 覆盖第1~11章且星级符合口径', () => {
      expect(EXAM_WEIGHTS['0872'].map((row) => row.key)).toEqual([
        'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch56', 'ch6', 'ch7', 'ch8', 'ch9',
      ]);
      expect(EXAM_WEIGHTS['3084'].map((row) => row.key)).toEqual([
        'ch1', 'ch2', 'ch3', 'ch4', 'ch56', 'ch6', 'ch8', 'ch9', 'ch10', 'ch11',
      ]);
      expect(subjectiveExamScope(10, '步进电机驱动电路设计', '3084')).toBe('exam');
      expect(subjectiveExamScope(10, '步进电机驱动电路设计', '0872')).toBe('extension');
      expect(subjectiveExamScope(11, '系统电源抗干扰与看门狗监控电路设计', '3084')).toBe('exam');
      expect(subjectiveExamScope(11, '系统电源抗干扰与看门狗监控电路设计', '0872')).toBe('extension');
      const byKey = (course: '0872' | '3084', key: string) =>
        EXAM_WEIGHTS[course].find((row) => row.key === key)!;
      expect(byKey('3084', 'ch10').stars).toBe(3);
      expect(byKey('3084', 'ch11').stars).toBe(1);
      expect(byKey('0872', 'ch3').stars).toBe(3);
      expect(byKey('0872', 'ch8').stars).toBe(3);
      expect(byKey('0872', 'ch5').stars).toBe(2);
      expect(byKey('0872', 'ch56').stars).toBe(2);
      expect(byKey('0872', 'ch7').stars).toBe(2);
      expect(byKey('0872', 'ch9').stars).toBe(2);
      expect(byKey('0872', 'ch1').stars).toBe(1);
      expect(byKey('0872', 'ch2').stars).toBe(1);
      expect(byKey('0872', 'ch4').stars).toBe(1);
    });

    it('试卷骨架合计 100 分', () => {
      expect(EXAM_SKELETON.reduce((sum, item) => sum + item.total, 0)).toBe(100);
      expect(EXAM_SKELETON.map((item) => item.label)).toEqual([
        '单项选择题', '简答题', '写出汇编指令', '综合应用题', '作图题',
      ]);
      // 2026-12-11 政策:原则上不出判断题,3084 单选为 15×2=30 分
      expect(EXAM_SKELETON.some((item) => (item.label as string) === '判断题')).toBe(false);
      expect(EXAM_SKELETON.find((item) => item.label === '单项选择题')!.total).toBe(30);
    });

    it('CLASS_EMPHASIS 两班 drill/作图 id 保留,开关默认关闭防画题感', () => {
      // 教师决策(2026-12):本班高频标记画题感过重,默认关闭,数据结构保留以备课后分析用
      expect(SHOW_CLASS_EMPHASIS).toBe(false);
      expect(CLASS_EMPHASIS['0872'].drills).toEqual([]);
      expect(CLASS_EMPHASIS['3084'].drills).toEqual([]);
    });
  });

  describe('EXAM_OUT_PATTERN', () => {
    it('覆盖电机/并行扩展/非考纲芯片等拓展词', () => {
      for (const word of ['步进电机', '并行扩展', '6264', 'MAX232', '74HC595', '8KB RAM', 'PWM']) {
        expect(EXAM_OUT_PATTERN.test(word)).toBe(true);
      }
      for (const word of ['CD4051', 'ADC0809', 'DAC0832', '定时器', '中断']) {
        expect(EXAM_OUT_PATTERN.test(word)).toBe(false);
      }
    });
  });
});
