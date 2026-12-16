import { selectComprehensiveQuestions } from '@/lib/comprehensive-sample';
import { selectFinalObjectivePaper } from '@/lib/final-objective-sample';

export type QuestionSource = {
  kind?: 'slide';
  title: string;
  page: number; // 合并课件 PDF 的物理页码，从 1 开始
  url: string;
} | {
  kind: 'guide';
  title: string;
  experimentId: string;
  section: string; // 现有网页指导中的准确章节标题
  url: string;
  page?: never;
};

/** Accept only the two implemented, local teaching-source routes. */
export function isQuestionSource(value: unknown): value is QuestionSource {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const source = value as Record<string, unknown>;
  if (typeof source.title !== 'string' || !source.title.trim()) return false;
  if (source.kind === 'guide') {
    return typeof source.experimentId === 'string'
      && /^(exp0[1-9]|proj0[1-4])$/.test(source.experimentId)
      && typeof source.section === 'string' && Boolean(source.section.trim())
      && source.page === undefined
      && source.url === `/simulation?experiment=${source.experimentId}&view=guide`;
  }
  return (source.kind === undefined || source.kind === 'slide')
    && typeof source.page === 'number' && Number.isInteger(source.page)
    && source.page >= 1 && source.page <= 167
    && source.url === `/resources/course/course-slides.pdf#page=${source.page}`;
}

type QuestionSupplement = {
  explanation?: string;
  source?: QuestionSource;
};

export type MultipleChoiceQuestion = QuestionSupplement & {
  id: number;
  type: 'multiple-choice';
  questionText: string;
  options: string[];
  correctAnswer: string;
  ka: string; // Knowledge Atom
  chapter: number;
};

export type CodeCompletionQuestion = QuestionSupplement & {
  id: number;
  type: 'code-completion';
  questionText: string;
  code: string; // Contains a placeholder like '___'
  correctAnswer: string;
  ka: string;
  chapter: number;
};

export type Question = MultipleChoiceQuestion | CodeCompletionQuestion;
export type PublicQuestion =
  | Omit<MultipleChoiceQuestion, 'correctAnswer' | 'explanation'>
  | Omit<CodeCompletionQuestion, 'correctAnswer' | 'explanation'>;

export function toPublicQuestion(question: Question): PublicQuestion {
  const { correctAnswer: _correctAnswer, explanation: _explanation, ...publicQuestion } = question;
  void _correctAnswer;
  void _explanation;
  return publicQuestion;
}

export const quizQuestions: Question[] = [
  {
    id: 1,
    type: 'multiple-choice',
    questionText: '标准的8051微控制器采用的是什么结构？',
    options: ['冯·诺依曼结构', '哈佛结构', '普林斯顿结构', '混合结构'],
    correctAnswer: '哈佛结构',
    ka: '2.2',
    chapter: 2,
    explanation: '8051采用哈佛结构，因为程序存储器和数据存储器是两个独立的物理空间，通过不同的总线访问。冯·诺依曼结构将程序和数据存储在同一存储空间，普林斯顿结构是冯·诺依曼的别称，混合结构不符合8051的架构特点。哈佛结构允许同时访问指令和数据，提高了执行效率，这是8051的重要特征。',
  },
  {
    id: 2,
    type: 'multiple-choice',
    questionText: '在8051中，哪个寄存器用于存放下一条要执行指令的地址？',
    options: ['A (累加器)', 'DPTR (数据指针)', 'PC (程序计数器)', 'PSW (程序状态字)'],
    correctAnswer: 'PC (程序计数器)',
    ka: '2.1',
    chapter: 2,
    explanation: 'PC(程序计数器)用于存放下一条要执行指令的地址，这是CPU自动取指的关键寄存器。PC始终指向下一条指令的存储单元地址，每执行一条指令后，PC会自动增加指向下一条指令。累加器A用于暂存操作数和中间结果，DPTR用于16位数据地址指针，PSW则记录程序运行状态，它们都不具备存储指令地址的功能。',
  },
  {
    id: 3,
    type: 'multiple-choice',
    questionText: '哪个I/O端口是纯粹的准双向口，没有第二功能？',
    options: ['P0', 'P1', 'P2', 'P3'],
    correctAnswer: 'P1',
    ka: '2.3',
    chapter: 2,
    explanation: 'P1口是纯粹的准双向口，没有第二功能，而P0、P2、P3口都具有第二功能。P0口作为低8位地址/数据总线，P2口作为高8位地址总线，P3口则具有串口、中断、定时器等多种第二功能。P1口作为通用I/O口，没有额外的复用功能，因此是纯粹的准双向口。',
  },
  {
    id: 4,
    type: 'multiple-choice',
    questionText: '指令 `MOV A, #30H` 采用的是哪种寻址方式？',
    options: ['直接寻址', '寄存器寻址', '立即寻址', '寄存器间接寻址'],
    correctAnswer: '立即寻址',
    ka: '3.1.1',
    chapter: 3,
    explanation: '立即寻址是指令中直接包含操作数本身，`MOV A, #30H`中的`#30H`就是立即数，直接送入累加器A，因此是立即寻址。直接寻址应使用直接地址如`MOV A, 30H`，寄存器寻址如`MOV A, R0`，寄存器间接寻址如`MOV A, @R0`，这些都不符合本指令格式。',
  },
  {
    id: 5,
    type: 'multiple-choice',
    questionText: '为了生成精确的串口波特率，通常使用定时器的哪种工作模式？',
    options: ['模式0 (13位定时器)', '模式1 (16位定时器)', '模式2 (8位自动重装)', '模式3 (双8位定时器)'],
    correctAnswer: '模式2 (8位自动重装)',
    ka: '6.2',
    chapter: 6,
    explanation: '模式2是8位自动重装定时器模式，在串口通信中能提供精确稳定的波特率，因为其自动重载特性避免了软件重载初值带来的误差和不连续性。模式0的13位定时器和模式1的16位定时器都需要软件重载初值，在波特率生成时会导致定时器计数不连续；模式3将定时器0拆分为两个8位定时器，破坏了定时器的完整性，不适合作为串口波特率发生器。',
  },
  {
    id: 6,
    type: 'multiple-choice',
    questionText: '在8051的中断系统中，哪个中断源的默认优先级最高？',
    options: ['定时器0溢出 (TF0)', '外部中断0 (IE0)', '定时器1溢出 (TF1)', '串行口中断 (TI/RI)'],
    correctAnswer: '外部中断0 (IE0)',
    ka: '5.2',
    chapter: 5,
    explanation: '外部中断0(IE0)的默认优先级最高，因为8051中断系统中，外部中断0优先级为0，定时器0溢出为1，外部中断1为2，定时器1为3，串行口为4。选项A的定时器0溢出优先级次之，选项C的定时器1溢出和选项D的串行口中断优先级更低，这是由8051内部固定的中断优先级顺序决定的，与IE和IP寄存器的初始状态无关。',
  },
  {
    id: 7,
    type: 'multiple-choice',
    questionText: 'LED数码管动态扫描利用了人眼的什么效应？',
    options: ['视觉暂留效应', '近大远小效应', '色彩对比效应', '光圈效应'],
    correctAnswer: '视觉暂留效应',
    ka: '8.1',
    chapter: 8,
    explanation: '视觉暂留效应是指人眼在观察景物时，光信号传入大脑后需经过短暂停留才会消失。LED数码管动态扫描正是利用这一特性，通过快速轮流点亮各个数码管，虽然每个数码管实际上是间歇性发光，但由于人眼的视觉暂留效应，我们感知到的却是稳定连续的显示效果。其他选项与动态扫描显示原理无关，近大远小效应是空间视觉现象，色彩对比效应涉及颜色感知，光圈效应则是摄影术语。',
  },
  {
    id: 8,
    type: 'multiple-choice',
    questionText: '当中断服务程序执行完毕后，应该使用哪条指令返回？',
    options: ['RET', 'RETI', 'SJMP', 'LJMP'],
    correctAnswer: 'RETI',
    ka: '5.4',
    chapter: 5,
    explanation: 'RETI指令是中断服务程序的正确返回指令，它不仅将程序计数器PC恢复为中断断点地址，还会自动清除对应的中断标志位，确保中断系统正确工作。RET指令仅用于普通子程序返回，不会处理中断标志，若用于中断返回可能导致中断系统状态异常。SJMP和LJMP是无条件跳转指令，与中断返回机制完全无关。',
  },
  {
    id: 9,
    type: 'multiple-choice',
    questionText: '哪个SFR（特殊功能寄存器）用于配置定时器的工作模式？',
    options: ['TCON', 'SCON', 'TMOD', 'PCON'],
    correctAnswer: 'TMOD',
    ka: '6.2',
    chapter: 6,
    explanation: 'TMOD用于配置定时器工作模式，它包含T1和T0两组控制位，每组4位分别设置定时器的工作方式(0-3)和功能。TCON控制定时器启停和中断标志，SCON控制串口通信，PCON主要控制波特率倍增位SMOD。TMOD不可位寻址，需整体写入设置。',
  },
  {
    id: 10,
    type: 'multiple-choice',
    questionText: '在8051的内部RAM中，哪片区域的每一位都可以被单独操作？',
    options: ['工作寄存器区 (00H-1FH)', '可位寻址区 (20H-2FH)', '通用RAM区 (30H-7FH)', '特殊功能寄存器区 (80H-FFH)'],
    correctAnswer: '可位寻址区 (20H-2FH)',
    ka: '2.2',
    chapter: 2,
    explanation: '可位寻址区(20H-2FH)的每一位都有独立的位地址，可通过位操作指令直接访问。工作寄存器区(00H-1FH)只能按字节操作，不能单独访问某一位。通用RAM区(30H-7FH)同样只能按字节操作。特殊功能寄存器区(80H-FFH)中只有部分SFR可位寻址，并非所有位都能单独操作。',
  },
  {
    id: 11,
    type: 'multiple-choice',
    questionText: '当P0端口用作通用I/O口输出高电平时，为什么通常需要外接上拉电阻？',
    options: ['因为P0是漏极开路结构', '因为P0内部有强下拉电阻', '为了提高响应速度', '为了兼容TTL电平'],
    correctAnswer: '因为P0是漏极开路结构',
    ka: '2.3',
    chapter: 2,
    explanation: 'P0端口作为通用I/O口输出高电平时需要外接上拉电阻，因为P0采用漏极开路结构，内部没有上拉电阻。当输出高电平时，实际上处于高阻态，必须通过外部上拉电阻才能提供高电平输出。选项B错误，P0内部没有强下拉电阻；选项C错误，上拉电阻不会提高响应速度；选项D错误，兼容TTL电平不是主要原因，而是结构特性决定的。',
  },
  {
    id: 12,
    type: 'multiple-choice',
    questionText: '数据指针（DPTR）是一个多少位的寄存器？',
    options: ['8位', '16位', '32位', '4位'],
    correctAnswer: '16位',
    ka: '2.1',
    chapter: 2,
    explanation: 'DPTR是16位寄存器，由DPH和DPL两个8位寄存器组成，用于存放16位地址，可寻址64KB外部存储空间。8051架构中DPTR专门用于间接寻址外部存储器，执行MOVC A,@A+DPTR和MOVX A,@DPTR等指令时使用。选项A的8位错误在于忽略了DPTR的双字节结构；选项C的32位超出了8051架构范围；选项D的4位则完全不符合实际。',
  },
  {
    id: 13,
    type: 'multiple-choice',
    questionText: '`DJNZ Rx, label` 指令的功能是什么？',
    options: ['将Rx加1，若结果不为0则跳转', '将Rx减1，若结果不为0则跳转', '将Rx与0比较，若相等则跳转', '将Rx清零并跳转'],
    correctAnswer: '将Rx减1，若结果不为0则跳转',
    ka: '3.5',
    chapter: 3,
    explanation: 'DJNZ Rx, label指令先将Rx寄存器内容减1，然后判断结果是否为0，若不为0则跳转到label处执行。选项A错误在于将加1误作减1操作；选项C错误在于描述的是CJNE指令的功能；选项D错误在于指令并不清零Rx，只是减1判断。这是8051中常用的循环控制指令，常用于实现循环计数。',
  },
  {
    id: 14,
    type: 'multiple-choice',
    questionText: '在串行通信中，写入SBUF寄存器的数据会进入哪个缓冲器？',
    options: ['接收缓冲器', '发送缓冲器', '通用缓冲器', '标志寄存器'],
    correctAnswer: '发送缓冲器',
    ka: '7.2',
    chapter: 7,
    explanation: 'SBUF是8051串行通信的特殊功能寄存器，具有物理上独立的发送和接收缓冲器。写入SBUF的数据进入发送缓冲器，准备通过TXD引脚发送出去；而读取SBUF则是从接收缓冲器获取数据。选项A错误是因为接收缓冲器是读取操作的来源；选项C错误因为SBUF不是通用缓冲器；选项D错误因为标志位如TI和RI位于SCON寄存器中，而非SBUF。',
  },
  {
    id: 15,
    type: 'multiple-choice',
    questionText: '哪个寄存器用于设置中断源的优先级？',
    options: ['IE', 'IP', 'TCON', 'SCON'],
    correctAnswer: 'IP',
    ka: '5.2',
    chapter: 5,
    explanation: 'IP寄存器用于设置中断源的优先级，其中PS、PT1、PX1、PT0、PX0分别对应串口、定时器1、外部中断1、定时器0和外部中断0的优先级控制位。IE寄存器用于控制中断的允许与禁止，而非优先级设置；TCON包含定时器控制和中断标志位；SCON主要用于串口通信控制。',
  },
  {
    id: 16,
    type: 'code-completion',
    questionText: '补全以下代码，使能定时器0的中断。',
    code: `MOV TMOD, #01H
MOV TH0, #0FCH
MOV TL0, #18H
___       ; 使能定时器0中断
SETB EA
SETB TR0`,
    correctAnswer: 'SETB ET0',
    ka: '5.2',
    chapter: 5,
    explanation: 'SETB ET0正确，因为ET0是IE寄存器的位1(IE.1)，专门用于控制定时器0中断允许。该指令将ET0位置1，允许定时器0中断请求被CPU响应。若错误使用SETB EX0(外部0中断允许位)则无法使能定时器中断，而SETB ET1则是控制定时器1中断，与本题无关。',
  },
  {
    id: 17,
    type: 'code-completion',
    questionText: '补全以下代码，为定时器1的模式2（自动重装）设置9600波特率的初值（11.0592MHz晶振）。',
    code: `MOV TMOD, #20H  ; T1, 模式2
MOV SCON, #50H
___         ; 设置波特率初值
SETB TR1`,
    correctAnswer: 'MOV TH1, #0FDH',
    ka: '6.2',
    chapter: 6,
    explanation: '模式2为8位自动重装模式，初值计算为256-计数值。11.0592MHz晶振下，SMOD=0时，波特率=(2^0/32)×(11.0592MHz/12)/(256-TH1)=9600bps，解得TH1=253(0FDH)。因此MOV TH1,#0FDH正确设置定时器1初值，确保串口通信准确。',
  },
  {
    id: 18,
    type: 'code-completion',
    questionText: '补全以下简单的延时循环。',
    code: `DELAY:
    MOV R7, #250
LOOP_HERE:
    ___  ; 循环250次
    RET`,
    correctAnswer: 'DJNZ R7, LOOP_HERE',
    ka: '3.5',
    chapter: 3,
    explanation: 'DJNZ指令先对R7减1再判断是否为零，当R7减到零时才会退出循环，因此设置初值为250正好能循环250次。这是8051中实现精确延时的标准方法，利用寄存器计数和条件转移组合，形成固定次数的循环结构。',
  },
  {
    id: 19,
    type: 'multiple-choice',
    questionText: '访问外部数据存储器（External RAM）应该使用哪条指令？',
    options: ['MOV', 'MOVC', 'MOVX', 'PUSH'],
    correctAnswer: 'MOVX',
    ka: '2.2',
    chapter: 2,
    explanation: 'MOVX指令专门用于访问外部数据存储器，通过累加器A与外部RAM交换数据，这是8051架构中唯一能直接操作外部存储空间的指令。MOV用于内部RAM，MOVC用于读取程序存储器中的常数表，PUSH用于将内部数据压入堆栈，三者都无法访问外部RAM空间。',
  },
  {
    id: 20,
    type: 'code-completion',
    questionText: '补全代码，使能串行口中断。',
    code: `INIT_SERIAL:
    MOV TMOD, #20H
    MOV SCON, #50H
    MOV TH1, #0FDH
    SETB TR1
    SETB EA   ; 总中断
    ___     ; 使能串口中断
    RET`,
    correctAnswer: 'SETB ES',
    ka: '5.2',
    chapter: 5,
    explanation: 'ES是串行口中断允许位，位于IE寄存器的第4位。设置ES=1才能允许CPU响应串行口中断，这是串行口中断使能的必要条件。代码中已经设置了总中断允许EA=1，但还需要单独设置串口中断允许位ES才能使串口中断正常工作。',
  },
  {
    id: 21,
    type: 'multiple-choice',
    questionText: '程序状态字（PSW）中的哪个标志位用于指示运算结果是否溢出？',
    options: ['CY (进位标志)', 'AC (辅助进位标志)', 'OV (溢出标志)', 'P (奇偶标志)'],
    correctAnswer: 'OV (溢出标志)',
    ka: '2.1',
    chapter: 2,
    explanation: 'OV标志位专门用于指示有符号数运算结果是否超出8位表示范围，当结果超出-128~127范围时OV置1。CY标志反映无符号数运算是否产生进位，AC反映低4位向高4位的进位，P反映累加器A中1的个数奇偶性，三者均不直接表示有符号数溢出。',
  },
  {
    id: 22,
    type: 'multiple-choice',
    questionText: 'P3.1引脚的第二功能是什么？',
    options: ['外部中断1 (INT1)', '定时器0输入 (T0)', '串行数据发送 (TXD)', '写外部存储器 (/WR)'],
    correctAnswer: '串行数据发送 (TXD)',
    ka: '2.3',
    chapter: 2,
    explanation: 'P3.1的第二功能是串行数据发送(TXD)，这是8051单片机串行通信的关键引脚。选项A错误，因为外部中断1(INT1)对应的是P3.3引脚；选项B错误，定时器0输入(T0)对应的是P3.4引脚；选项D错误，写外部存储器(/WR)对应的是P3.6引脚。P3口的每个引脚都有第二功能，正确识别这些功能对设计外接电路和编写程序至关重要。',
  },
  {
    id: 23,
    type: 'multiple-choice',
    questionText: '指令 `MOVC A, @A+DPTR` 主要用于什么场合？',
    options: ['访问内部RAM', '访问外部RAM', '从程序存储器查表', '访问特殊功能寄存器'],
    correctAnswer: '从程序存储器查表',
    ka: '3.1.5',
    chapter: 3,
    explanation: '`MOVC A, @A+DPTR` 是专门用于从程序存储器读取数据的指令，它将累加器A的内容与数据指针DPTR相加形成地址，然后从该地址读取程序存储器中的数据到累加器A。这种指令主要用于查表操作，如查找字形码、计算表值等。选项A错误，因为访问内部RAM应使用MOV指令；选项B错误，访问外部RAM需使用MOVX指令；选项D错误，访问特殊功能寄存器应使用MOV指令。',
  },
  {
    id: 24,
    type: 'code-completion',
    questionText: '补全代码，使用寄存器间接寻址，将R0指向的内部RAM单元内容送到A。',
    code: `MOV R0, #40H
___`,
    correctAnswer: 'MOV A, @R0',
    ka: '3.1.4',
    chapter: 3,
    explanation: 'MOV A,@R0使用寄存器间接寻址，将R0中地址40H对应单元内容送入A。这是标准的8051间接寻址指令格式，@R0表示访问R0指向的存储单元内容，而非R0本身的值。若误用MOV A,R0则会直接将40H送入A，而非40H地址单元的内容。',
  },
  {
    id: 25,
    type: 'multiple-choice',
    questionText: '在数码管动态扫描程序中，“消隐”操作的主要目的是什么？',
    options: ['节省功耗', '提高亮度', '防止切换时产生“鬼影”', '简化代码'],
    correctAnswer: '防止切换时产生“鬼影”',
    ka: '8.1',
    chapter: 8,
    explanation: '消隐操作在数码管动态扫描中至关重要，当切换显示位时，若前一位的数据未及时清除，会在新位上残留短暂显示，形成"鬼影"。这并非为了节省功耗或简化代码，提高亮度也不是主要目的。通过在位选切换前先将段码清零，确保每位只在其被选中时显示对应内容，从而避免视觉残留现象，保证显示清晰准确。',
  },
  {
    id: 26,
    type: 'multiple-choice',
    questionText: '为了让动态扫描的显示看起来稳定无闪烁，扫描频率通常需要高于多少？',
    options: ['10Hz', '24Hz', '50Hz', '1000Hz'],
    correctAnswer: '50Hz',
    ka: '8.1',
    chapter: 8,
    explanation: '正确答案是50Hz。人眼视觉暂留效应要求刷新频率至少达到50Hz以上才能避免闪烁，低于此值时人眼会感知到明显的闪烁现象。选项A的10Hz和B的24Hz都远低于人眼感知阈值，会导致明显闪烁；选项D的1000Hz虽然足够高但远超实际需求，增加不必要的系统负担。动态扫描显示系统通常采用1kHz左右的扫描频率，分时驱动多位数码管，确保每位数码管每秒刷新50次以上，实现稳定显示。',
  },
  {
    id: 27,
    type: 'multiple-choice',
    questionText: '`ACALL` 和 `LCALL` 指令的主要区别是什么？',
    options: ['目标地址的跳转范围不同', '执行速度不同', '消耗的机器周期数相同', '对堆栈的影响不同'],
    correctAnswer: '目标地址的跳转范围不同',
    ka: '3.5',
    chapter: 3,
    explanation: 'ACALL是2字节指令,跳转范围局限于2KB内;LCALL是3字节指令,可跳转到64KB程序存储器的任何位置,这是两者的主要区别。两者调用时都把完整的16位返回地址压入堆栈,对堆栈的影响相同,且都消耗2个机器周期,执行速度相同,因此选项B、C、D错误。',
  },
  {
    id: 28,
    type: 'multiple-choice',
    questionText: '在串行通信中，当SCON寄存器中的TI标志位被硬件置1时，表示什么？',
    options: ['已成功接收一个字节', '已成功发送一个字节', '接收发生错误', '发送发生错误'],
    correctAnswer: '已成功发送一个字节',
    ka: '7.3',
    chapter: 7,
    explanation: 'TI是SCON寄存器中的发送中断标志位，当串行口完成一个字节的发送后，硬件会自动将TI位置1，表示发送已完成。选项A错误是因为接收完成标志是RI，不是TI；选项C和D错误是因为TI置1只表示发送成功，不涉及错误状态。串行通信中，发送完成后需要软件将TI清零，才能进行下一次发送。',
  },
  {
    id: 29,
    type: 'multiple-choice',
    questionText: '8051微控制器的CPU是多少位的？',
    options: ['4位', '8位', '16位', '32位'],
    correctAnswer: '8位',
    ka: '2.1',
    chapter: 2,
    explanation: '8051微控制器是经典的8位单片机，其CPU架构设计为8位数据总线，一次可处理8位二进制数据。这是8051系列最基本和核心的特征，决定了其数据处理能力和指令集的设计。选项中的4位、16位和32位都是错误的，因为8051自1976年Intel推出以来，一直定位为8位微控制器，广泛应用于各种嵌入式系统中。',
  },
  {
    id: 30,
    type: 'multiple-choice',
    questionText: '下列哪个不是8051微控制器的内部组件？',
    options: ['ALU', 'RAM', 'ROM', 'DMA控制器'],
    correctAnswer: 'DMA控制器',
    ka: '2.1',
    chapter: 2,
    explanation: 'DMA控制器不是8051微控制器的内部组件。8051内部包含ALU(算术逻辑单元)用于数据处理、RAM(随机存取存储器)作为数据存储区、ROM(只读存储器)存放程序代码，但8051架构中没有DMA控制器功能，其数据传输主要通过CPU执行指令完成，而非DMA直接内存访问机制。',
  },
  {
    id: 31,
    type: 'multiple-choice',
    questionText: '8051的引脚EA的作用是什么？',
    options: ['允许/禁止中断', '选择内部或外部程序存储器', '提供地址锁存信号', '接收外部事件'],
    correctAnswer: '选择内部或外部程序存储器',
    ka: '2.2',
    chapter: 2,
    explanation: 'EA是8051外部访问引脚，当EA接高电平时，CPU从内部程序存储器开始执行程序，地址超过内部容量后自动转向外部存储器；当EA接低电平时，CPU强制从外部程序存储器读取程序。选项A错误是因为中断允许控制由IE寄存器决定；选项C错误是因为地址锁存信号由ALE引脚提供；选项D错误是因为外部事件由INT0/INT1引脚接收。',
  },
  {
    id: 32,
    type: 'multiple-choice',
    questionText: '8051的堆栈指针SP在复位后的初始值是多少？',
    options: ['00H', '07H', '08H', 'FFH'],
    correctAnswer: '07H',
    ka: '2.2',
    chapter: 2,
    explanation: '复位后SP初始值为07H，这是8051的标准复位状态。堆栈从08H单元开始使用，工作寄存器区00H~1FH位于SP初始值之前，避免了堆栈操作与寄存器区的冲突。选项00H是程序计数器PC的复位值，08H是堆栈实际开始使用的地址，FFH是P0~P3口的复位状态值，均不正确。',
  },
  {
    id: 33,
    type: 'multiple-choice',
    questionText: '`PUSH`指令会使堆栈指针SP如何变化？',
    options: ['先加1，后存数据', '先存数据，后加1', '先减1，后存数据', '先存数据，后减1'],
    correctAnswer: '先加1，后存数据',
    ka: '3.2',
    chapter: 3,
    explanation: 'PUSH指令执行时,堆栈指针SP先加1,然后将数据存入SP指向的新单元。8051的堆栈是向上(高地址方向)生长的,SP复位值为07H,首次入栈数据存到08H单元,先入栈的数据在低地址、后入栈的在高地址。选项B顺序颠倒,若先存数据再加1会把数据存进当前SP单元,破坏原有内容;选项C、D关于方向的描述错误。',
  },
  {
    id: 34,
    type: 'code-completion',
    questionText: '补全代码，将累加器A的内容压入堆栈以进行保护。',
    code: `; 子程序调用前保护现场
___
ACALL SOME_SUBROUTINE
POP ACC`,
    correctAnswer: 'PUSH ACC',
    ka: '3.2',
    chapter: 3,
    explanation: 'PUSH ACC指令将累加器A的内容压入堆栈，堆栈指针SP自动加1。堆栈操作遵循"后进先出"原则，保护现场时先保存数据，使用时再通过POP指令取出。PUSH指令使用直接地址ACC而非A，因为PUSH/POP指令只接受直接地址作为操作数，这是8051指令系统的特殊规定。',
  },
  {
    id: 35,
    type: 'multiple-choice',
    questionText: '访问地址为90H的SFR，实际上是访问哪个端口？',
    options: ['P0', 'P1', 'P2', 'P3'],
    correctAnswer: 'P1',
    ka: '2.3',
    chapter: 2,
    explanation: 'P1端口的SFR地址为90H，这是8051单片机固定的端口映射关系。P0口地址80H，P2口地址A0H，P3口地址B0H，因此访问90H实际是操作P1端口。此题容易混淆P2口地址，因P2口常作为高8位地址线使用，但其SFR地址确实是A0H而非90H。',
  },
  {
    id: 36,
    type: 'multiple-choice',
    questionText: '在8051中，DPH和DPL分别代表数据指针DPTR的哪部分？',
    options: ['都是高8位', '都是低8位', '高8位和低8位', '低8位和高8位'],
    correctAnswer: '高8位和低8位',
    ka: '2.1',
    chapter: 2,
    explanation: 'DPTR是16位数据指针，DPH是其高8位，DPL是其低8位，共同组成完整的16位地址。选项A和B错误在于将DPH和DPL都视为相同的高位或低位；选项D颠倒了高低位的顺序，只有选项C正确描述了DPH和DPL的组成关系。',
  },
  {
    id: 37,
    type: 'code-completion',
    questionText: '补全代码，将堆栈顶的数据弹出到直接地址为05H的单元（即R5）。',
    code: `...
; 恢复R5之前保存的值
___
...`,
    correctAnswer: 'POP 05H',
    ka: '3.2',
    chapter: 3,
    explanation: 'POP 05H将栈顶数据弹出到直接地址05H单元(寄存器组0的R5),同时SP减1,与PUSH方向相反。堆栈遵循后进先出原则:PUSH是SP先加1再存入数据,POP则是先取出数据再将SP减1,二者配合保证现场保护的正确恢复。',
  },
  {
    id: 38,
    type: 'multiple-choice',
    questionText: '8051执行读-修改-写指令（如 ANL P1,#0FH、CPL P1.0）时，读取的是端口的哪一部分？',
    options: ['引脚上的外部电平', '端口锁存器的内容', '累加器A的内容', 'SBUF缓冲器'],
    correctAnswer: '端口锁存器的内容',
    ka: '2.3',
    chapter: 2,
    explanation: '读-修改-写指令先读端口锁存器、修改后再写回锁存器，不读引脚，可避免引脚被外部负载钳位时把错误电平写回；只有 MOV A,P1 这类读端口指令才读引脚。',
  },
  {
    id: 39,
    type: 'code-completion',
    questionText: '补全代码：P3为带内部上拉的准双向口，作输入前须先向锁存器写1（引脚由上拉保持高电平、可被外部拉低），以便读取外部信号。',
    code: `INIT_P3:
    ___
    RET`,
    correctAnswer: 'MOV P3, #0FFH',
    ka: '2.3',
    chapter: 2,
    explanation: 'MOV P3, #0FFH将P3口锁存器全部置1，使P3口处于高电平输入状态。P3口作为准双向口，内部有上拉电阻，当锁存器为1时，引脚被上拉至高电平，此时可被外部电路拉低以检测输入信号。若不先写1，锁存器原状态可能为0，导致引脚被钳位在低电平，无法正确读取外部输入。',
  },
  {
    id: 40,
    type: 'multiple-choice',
    questionText: 'P3口的哪个引脚用作外部中断1 (INT1)？',
    options: ['P3.0', 'P3.1', 'P3.2', 'P3.3'],
    correctAnswer: 'P3.3',
    ka: '2.3',
    chapter: 2,
    explanation: 'P3.3引脚用作外部中断1(INT1)，这是P3口的第二功能之一。P3口每个引脚都有第二功能，其中P3.2对应外部中断0(INT0)，P3.3对应外部中断1(INT1)。选项A和B分别是串口的接收(RXD)和发送(TXD)功能，选项C错误地对应了INT0而非INT1。',
  },
  {
    id: 41,
    type: 'multiple-choice',
    questionText: '使用P0口作为地址/数据复用总线时，需要配合哪个信号来分离地址和数据？',
    options: ['PSEN', 'EA', 'ALE', 'RST'],
    correctAnswer: 'ALE',
    ka: '2.6',
    chapter: 2,
    explanation: 'ALE(地址锁存允许)信号用于分离P0口输出的地址和数据。当ALE有效时，P0口输出地址信息，通过外部锁存器(如74HC373)将地址锁存；ALE无效后，P0口转而传输数据信息。PSEN是外部程序存储器读信号，EA是访问外部存储器选择信号，RST是复位信号，均无地址/数据分离功能。',
  },
  {
    id: 42,
    type: 'code-completion',
    questionText: '补全代码，将P2口的低4位清零，高4位保持不变。',
    code: `...
; 只操作P2的高四位，屏蔽低四位
___
...`,
    correctAnswer: 'ANL P2, #0F0H',
    ka: '3.4',
    chapter: 3,
    explanation: '此题要求清零P2口低4位、保持高4位不变。ANL P2,#0F0H中0F0H的二进制为11110000,高4位为1、低4位为0,相与后P2高4位保持原值、低4位被清零,正好满足要求。若误用ORL P2,#0F0H会把高4位置1,若用ANL P2,#0FH则会把高4位清零,均与题意相反。',
  },
  {
    id: 43,
    type: 'multiple-choice',
    questionText: '指令 `XRL A, #0FFH` 等效于什么操作？',
    options: ['SETB A', 'CLR A', 'CPL A', 'NOP'],
    correctAnswer: 'CPL A',
    ka: '3.4',
    chapter: 3,
    explanation: 'XRL A,#0FFH将A的每一位与1进行异或操作，异或1相当于取反，因此结果等同于CPL A指令。SETB A是置A为全1，CLR A是清零A，NOP是空操作，均与异或0FFH的效果不同。异或操作的特点是相同为0，不同为1，与1异或必然翻转所有位，这正是取反操作的本质。',
  },
  {
    id: 44,
    type: 'code-completion',
    questionText: '补全代码，实现将A寄存器的内容乘以B寄存器的内容。',
    code: `MOV A, #10
MOV B, #20
___ ; A*B -> 结果低8位在A,高8位在B`,
    correctAnswer: 'MUL AB',
    ka: '3.3',
    chapter: 3,
    explanation: 'MUL AB指令是8051中唯一实现乘法操作的指令，执行时将A和B寄存器的内容相乘，结果低8位存回A，高8位存入B。题目中A=10，B=20，相乘结果为200，二进制为11001000，低8位11001000(0xC8)存入A，高8位00000000存入B，正确完成乘法运算。',
  },
  {
    id: 45,
    type: 'multiple-choice',
    questionText: '`CJNE A, #data, rel` 指令执行时，如果A不等于#data，会发生什么？',
    options: ['程序跳转到rel指定的地址', 'A的值被修改为#data', 'CY标志位置位', '程序停止'],
    correctAnswer: '程序跳转到rel指定的地址',
    ka: '3.5',
    chapter: 3,
    explanation: 'CJNE是比较不相等转移指令，当A不等于立即数data时，程序会跳转到rel指定的地址继续执行。这是该指令的核心功能，用于条件分支。选项B错误，因为CJNE不会修改A的值；选项C错误，CY标志位仅在A小于data时置位；选项D错误，程序不会停止而是继续执行。',
  },
  {
    id: 46,
    type: 'multiple-choice',
    questionText: '`DA A` 指令的作用是什么？',
    options: ['对A进行逻辑与操作', '对A进行十进制调整', '将A右移一位', '将A除以2'],
    correctAnswer: '对A进行十进制调整',
    ka: '3.3',
    chapter: 3,
    explanation: '`DA A`指令专门用于对累加器A进行十进制调整，将二进制数调整为BCD码格式。当执行ADD或ADDC指令后，若结果需要以十进制形式显示或计算，此指令会根据辅助进位位AC和进位位CY的值对A进行修正，确保结果正确。选项A错误，因为逻辑与操作由ANL指令完成；选项C和D错误，因为右移和除法操作由RR或RRC指令以及DIV指令实现，与十进制调整无关。',
  },
  {
    id: 47,
    type: 'multiple-choice',
    questionText: '`RR A` 和 `RRC A` 指令的主要区别是什么？',
    options: ['旋转方向不同', '旋转速度不同', '是否包含进位位CY一起旋转', '操作的寄存器不同'],
    correctAnswer: '是否包含进位位CY一起旋转',
    ka: '3.4',
    chapter: 3,
    explanation: 'RR A 是将累加器A的内容循环右移一位，最高位移至最低位，不涉及进位位；而RRC A是将累加器A的内容带进位位循环右移，最高位移至进位位CY，同时原CY值移入A的最低位。选项A错误，两者旋转方向相同；选项B错误，两者执行速度相同；选项D错误，两者操作的都是累加器A。',
  },
  {
    id: 48,
    type: 'code-completion',
    questionText: '补全代码，无条件跳转到名为 "LOOP_START" 的标签处。',
    code: `...
; 完成初始化,进入主循环
___
LOOP_START:
    ...`,
    correctAnswer: 'SJMP LOOP_START',
    ka: '3.5',
    chapter: 3,
    explanation: 'SJMP是短跳转指令，可实现2字节范围内的无条件跳转，直接跳转到LOOP_START标签处形成循环。虽然LJMP也能实现无条件跳转，但SJMP更节省空间，且在此场景下跳转距离完全满足SJMP的范围要求，是最优选择。',
  },
  {
    id: 49,
    type: 'multiple-choice',
    questionText: '访问内部RAM地址为60H的单元，属于哪种寻址方式？',
    options: ['立即寻址', '直接寻址', '寄存器寻址', '间接寻址'],
    correctAnswer: '直接寻址',
    ka: '3.1.2',
    chapter: 3,
    explanation: '直接寻址是通过指令直接给出操作数地址的寻址方式，访问内部RAM地址60H单元时，指令中直接包含60H这个地址，因此属于直接寻址。立即寻址是直接给出操作数本身，寄存器寻址是使用寄存器作为操作数，间接寻址则是通过寄存器指向地址，这些都与直接给出地址60H的方式不同。',
  },
  {
    id: 50,
    type: 'code-completion',
    questionText: '补全代码，启动定时器1。',
    code: `...
; 定时器1已配置完成
___ ; 开始计时
...`,
    correctAnswer: 'SETB TR1',
    ka: '6.2',
    chapter: 6,
    explanation: 'SETB TR1指令将TCON寄存器的TR1位置1，启动定时器1开始计数。TR1是定时器1的运行控制位，当其为1时定时器开始工作，为0时定时器停止。定时器1配置完成后必须通过此指令才能启动，否则定时器保持配置状态但不工作。',
  },
  {
    id: 51,
    type: 'multiple-choice',
    questionText: '假设晶振为12MHz，在定时器模式1下，若要定时50ms，THx和TLx的初值应为多少？',
    options: ['B8H, 3EH', '3CH, B0H', 'FCH, 18H', 'FFH, FFH'],
    correctAnswer: '3CH, B0H',
    ka: '6.2',
    chapter: 6,
    explanation: '正确答案为B选项3CH和B0H。在12MHz晶振下，机器周期为1μs，模式1为16位定时器，最大计数值65536。要定时50ms即50000个机器周期，初值=65536-50000=15536，转换为十六进制为3CB0H，因此THx=3CH，TLx=B0H。A选项B8H 3EH对应计数值为47808，定时47.808ms；C选项FCH 18H对应计数值为64024，定时64.024ms；D选项FFFFH对应定时最小值约65.536ms。',
  },
  {
    id: 52,
    type: 'multiple-choice',
    questionText: 'TMOD寄存器的GATE位的作用是什么？',
    options: ['选择定时器或计数器模式', '控制定时器是否受外部引脚INTx控制启动', '启动或停止定时器', '设置定时器工作模式'],
    correctAnswer: '控制定时器是否受外部引脚INTx控制启动',
    ka: '6.2',
    chapter: 6,
    explanation: '正确答案为B。GATE位用于控制定时器是否受外部引脚INTx的控制启动。当GATE=1时，定时器启动条件是TRx=1且INTx=1；当GATE=0时，定时器启动条件仅为TRx=1。选项A描述的是定时器/计数器模式的选择，由M1和M0位决定；选项C描述的是启动或停止定时器，这由TRx位控制；选项D描述的是设置定时器工作模式，同样由M1和M0位决定。因此，B是正确答案。',
  },
  {
    id: 53,
    type: 'code-completion',
    questionText: '补全代码，使用查询法等待定时器0的溢出标志TF0，直到其置位。',
    code: `WAIT_TF0:
    ___  ; 如果TF0为0，则在此处循环
    CLR TF0
    RET`,
    correctAnswer: 'JNB TF0, WAIT_TF0',
    ka: '6.2',
    chapter: 6,
    explanation: '此代码正确地使用查询法等待定时器0的溢出标志TF0。JNB指令用于检查TF0位是否为0（未置位），如果为0，则跳转回WAIT_TF0标签继续循环等待。一旦TF0被置位（表示定时器0溢出），程序将执行CLR TF0清除TF0标志，然后RET指令返回。关键',
  },
  {
    id: 54,
    type: 'multiple-choice',
    questionText: '将定时器用作计数器模式时，TMOD寄存器的C/T位应设置为？',
    options: ['0', '1', '不关心', '由GATE位决定'],
    correctAnswer: '1',
    ka: '6.2',
    chapter: 6,
    explanation: '正确答案为B.1。在8051微控制器中，将定时器用作计数器模式时，需要将TMOD寄存器的C/T位设置为1。这是因为C/T位控制定时器/计数器的功能选择，当C/T=1时，定时器/计数器功能由外部引脚T0或T1上的信号控制，从而实现计数功能。若设置为0，则定时器/计数器功能由系统时钟控制，用于定时功能。选项A错误，因为0是定时模式；选项C错误，因为C/T位必须设置；选项D错误，因为GATE位控制定时器/计数器的启动条件，而非功能选择。',
  },
  {
    id: 55,
    type: 'multiple-choice',
    questionText: '中断响应后，CPU会自动将哪个寄存器的内容压入堆栈？',
    options: ['A', 'PSW', 'PC', 'SP'],
    correctAnswer: 'PC',
    ka: '5.4',
    chapter: 5,
    explanation: '中断响应后，CPU自动将程序计数器（PC）的内容压入堆栈。这是因为中断发生时，CPU需要保存当前执行的程序位置，以便中断处理完成后能正确返回。选项A的A寄存器、选项B的PSW寄存器（程序状态字）和选项D的SP寄存器（堆栈指针）在此过程中不涉及。选项C的PC寄存器是正确答案，因为它保存了中断前的程序地址。干扰项A、B、D的错误在于它们不是中断响应过程中自动压入堆栈的寄存器。',
  },
  {
    id: 56,
    type: 'code-completion',
    questionText: '补全代码，设置外部中断0为电平触发方式。',
    code: `; 设置INT0为电平触发
___
SETB EX0
SETB EA`,
    correctAnswer: 'CLR IT0',
    ka: '5.3',
    chapter: 5,
    explanation: '外部中断0的触发方式由TCON寄存器中的IT0位控制。IT0=1为边沿触发，IT0=0为电平触发。题目要求设置为电平触发，因此应将IT0清零，即执行CLR IT0指令。SETB EX0用于开启外部中断0，SETB EA用于开启全局中断，但这两条指令与触发方式设置无关。因此，正确补全的代码是：CLR IT0; 设置INT0为电平触发方式。',
  },
  {
    id: 57,
    type: 'multiple-choice',
    questionText: '当一个低优先级中断正在服务时，如果一个高优先级中断请求到来，会发生什么？',
    options: ['高优先级中断被忽略', '低优先级中断被暂停，CPU响应高优先级中断', '系统复位', '两个中断轮流执行'],
    correctAnswer: '低优先级中断被暂停，CPU响应高优先级中断',
    ka: '5.2',
    chapter: 5,
    explanation: '正确答案为B。当低优先级中断正在服务时，高优先级中断请求到来，CPU会暂停当前低优先级中断服务，转而响应高优先级中断。这是因为8051微控制器中断系统设计使得高优先级中断可以打断低优先级中断。选项A错误，因为高优先级中断不会直接被忽略；选项C错误，因为没有触发系统复位；选项D错误，因为中断不是轮流执行，而是高优先级中断优先处理。',
  },
  {
    id: 58,
    type: 'multiple-choice',
    questionText: '串行口中断的向量地址是多少？',
    options: ['0003H', '000BH', '001BH', '0023H'],
    correctAnswer: '0023H',
    ka: '5.3',
    chapter: 5,
    explanation: '串行口中断的向量地址固定为0023H,这是8051硬件规定的中断向量表:外部中断0为0003H、定时器0为000BH、外部中断1为0013H、定时器1为001BH、串行口为0023H。响应串行中断时,PC被硬件自动装入0023H,通常在该处放一条跳转指令转向真正的中断服务程序。向量地址是固定不变的,与IP优先级寄存器无关,IP只决定响应先后,不改变入口地址。',
  },
  {
    id: 59,
    type: 'code-completion',
    questionText: '补全代码，在IE寄存器中，屏蔽（禁止）除总开关EA外的所有中断。',
    code: `; 关断所有中断源，仅保留总开关开启
___`,
    correctAnswer: 'MOV IE, #80H',
    ka: '5.2',
    chapter: 5,
    explanation: '此代码正确，因为IE寄存器的EA位是总中断允许位，而其他位（EX1, EX0, ET1, ET0, ES）控制各自的中断源。将IE寄存器设置为#80H，即EA=1，其他位均为0，从而屏蔽了除总开关EA外的所有中断。',
  },
  {
    id: 60,
    type: 'multiple-choice',
    questionText: '共阳极数码管的公共端应连接到什么电平？',
    options: ['VCC (高电平)', 'GND (低电平)', '数据线', '悬空'],
    correctAnswer: 'VCC (高电平)',
    ka: '8.1',
    chapter: 8,
    explanation: '共阳极数码管的所有段阳极连在一起作为公共端,公共端必须接VCC(高电平);此时某段的驱动引脚输出低电平,该段两端形成压差而点亮,输出高电平则熄灭,所以共阳数码管段码是共阴段码的反码。若公共端接GND,无论段驱动如何都无法点亮;悬空则显示不稳定。',
  },
  {
    id: 61,
    type: 'multiple-choice',
    questionText: '在矩阵键盘扫描中，判断是否有键按下的基本方法是？',
    options: ['先输出行线高电平，再检测列线电平', '先输出行线低电平，再检测列线电平', '同时检测行列电平', '测量端口电阻'],
    correctAnswer: '先输出行线低电平，再检测列线电平',
    ka: '8.2',
    chapter: 8,
    explanation: '正确答案为B，因为先输出行线低电平，再检测列线电平可以确保行线被拉低，从而在列线上形成稳定的电平状态，便于检测是否有键被按下。若选择A，输出行线高电平可能导致列线电平不稳定，难以准确判断。C选项同时检测行列电平虽然可行，但效率较低。D选项测量端口电阻不是矩阵键盘扫描的常规方法。',
  },
  {
    id: 62,
    type: 'code-completion',
    questionText: '补全代码，获取数字\'8\'的共阴极七段码（gfedcba=01111111b=7FH），并送到P0口。',
    code: `MOV P0, ___`,
    correctAnswer: '#7FH',
    ka: '8.1',
    chapter: 8,
    explanation: '数字\'8\'的共阴极七段码为01111111b，即十六进制的7FH。在8051微控制器中，直接将立即数#7FH赋值给P0口，即可实现将\'8\'的七段码输出到P0口。此题的关键在于理解立即数的使用，以及如何将数据正确地写入端口。',
  },
  {
    id: 63,
    type: 'multiple-choice',
    questionText: '数码管动态扫描显示中，决定每位数码管平均亮度的主要因素是什么？',
    options: ['刷新频率越高亮度越高', '每位点亮时间占比（占空比）与段驱动电流', '段码数值的大小', '晶振频率'],
    correctAnswer: '每位点亮时间占比（占空比）与段驱动电流',
    ka: '8.1',
    chapter: 8,
    explanation: '动态扫描中每位平均电流≈峰值电流×占空比(1/N)，与刷新频率无关；提高刷新频率的作用是消除闪烁，换位消隐开销增大时亮度还会略降。',
  },
  {
    id: 64,
    type: 'multiple-choice',
    questionText: '驱动一个4x4的矩阵键盘，最少需要多少个I/O口？',
    options: ['4', '8', '16', '1'],
    correctAnswer: '8',
    ka: '8.2',
    chapter: 8,
    explanation: '正确答案为B.8。驱动一个4x4的矩阵键盘，需要8个I/O口。这是因为矩阵键盘通过行和列的交叉连接来检测按键状态，每行和每列都需要一个I/O口。4行4列共需要4个行控制口和4个列控制口，总计8个I/O口。选项A、C和D都不符合矩阵键盘的驱动需求。选项A的4个I/O口只能控制2x2的矩阵键盘，选项C的16个I/O口是多余的，而选项D的1个I/O口显然不足以控制4x4矩阵键盘。',
  },
  {
    id: 65,
    type: 'multiple-choice',
    questionText: 'ADC0804的分辨率是多少位？',
    options: ['4位', '8位', '10位', '12位'],
    correctAnswer: '8位',
    ka: '8.3',
    chapter: 8,
    explanation: '正确答案为8位，因为ADC0804是8位模数转换器，其分辨率直接由其转换位数决定。选项A的4位分辨率对应的是较低精度的转换器，选项C和D的10位和12位分辨率则对应更高精度的转换器，这些选项超出了ADC0804的实际分辨率。干扰项A、C和D的错误在于它们没有正确反映ADC0804的实际转换位数。',
  },
  {
    id: 66,
    type: 'multiple-choice',
    questionText: '在与ADC0804通信时，哪个信号的下降沿表示转换结束？',
    options: ['WR', 'RD', 'CS', 'INTR'],
    correctAnswer: 'INTR',
    ka: '8.3',
    chapter: 8,
    explanation: '答案为INTR，因为INTR（中断请求）信号的下降沿表示ADC0804的转换结束。WR（写）和RD（读）信号用于数据传输，而CS（片选）信号用于选择设备。这些信号并不直接指示转换结束。选项A、B、C均与转换结束无关，故错误。',
  },
  {
    id: 67,
    type: 'code-completion',
    questionText: '要启动ADC0804进行转换，需要给它的WR引脚一个负脉冲。补全以下代码的第一步。',
    code: `START_CONV:
    ___       ; 产生下降沿
    SETB P3.6 ; 产生上升沿，完成脉冲
    RET`,
    correctAnswer: 'CLR P3.6',
    ka: '8.3',
    chapter: 8,
    explanation: '要启动ADC0804进行转换，需要给它的WR引脚一个负脉冲。首先，需要将WR引脚置为低电平，即清零（CLR P3.6），以产生一个下降沿，这是启动转换的必要条件。然后，再将WR引脚置为高电平（SETB P3.6），以产生一个上升沿，完成脉冲。因此，第一步是CLR P3.6。干扰项可能是SETB P3.6，这会导致直接产生上升沿，而不是所需的负脉冲。',
  },
  {
    id: 68,
    type: 'multiple-choice',
    questionText: '如果ADC的参考电压是5V，8位ADC读出的数字量是80H (十进制128)，那么输入的模拟电压大约是多少？',
    options: ['5V', '0V', '2.5V', '1.25V'],
    correctAnswer: '2.5V',
    ka: '8.3',
    chapter: 8,
    explanation: '正确答案为2.5V。因为ADC是8位，所以最大数字量对应的最大模拟电压为5V。80H（十进制128）是最大数字量的一半，所以输入的模拟电压是5V的一半，即2.5V。选项A的5V是最大值，B的0V是数字量为0时的电压，D的1.25V是数字量为64时的电压，均不符合题意。',
  },
  {
    id: 69,
    type: 'multiple-choice',
    questionText: 'ADC转换过程中的“量化误差”是指什么？',
    options: ['由温度变化引起的误差', '模拟电压被近似为最接近的数字等级所产生的误差', '电源噪声干扰', '参考电压不稳'],
    correctAnswer: '模拟电压被近似为最接近的数字等级所产生的误差',
    ka: '8.3',
    chapter: 8,
    explanation: '正确答案为B，因为量化误差是指模拟电压信号在转换为数字信号时，由于只能表示有限的数字等级，而实际模拟电压值可能处于两个数字等级之间，导致最终转换结果只能近似表示原始模拟值，从而产生的误差。选项A、C和D分别指的是温度变化引起的误差、电源噪声干扰和参考电压不稳，这些都属于其他类型的误差，与量化误差的定义不符。',
  },
  {
    id: 70,
    type: 'multiple-choice',
    questionText: '在SCON寄存器中，REN位的作用是什么？',
    options: ['允许串行发送', '允许串行接收', '复位串口', '选择串口模式'],
    correctAnswer: '允许串行接收',
    ka: '7.2',
    chapter: 7,
    explanation: 'SCON寄存器中的REN位（接收允许位）的作用是允许串行接收。选项A“允许串行发送”错误，因为串行发送由TI（发送中断标志）控制；选项C“复位串口”错误，因为复位串口通常是通过软件重置或硬件复位实现；选项D“选择串口模式”错误，因为SCON寄存器中的SM0和SM1位用于选择串口模式。因此，正确答案是B“允许串行接收”。',
  },
  {
    id: 71,
    type: 'code-completion',
    questionText: '在接收到数据后，应由软件清除接收中断标志RI。补全该操作。',
    code: `READ_CHAR:
    JNB RI, READ_CHAR ; 等待接收完成
    MOV A, SBUF
    ___               ; 清除接收标志`,
    correctAnswer: 'CLR RI',
    ka: '7.3',
    chapter: 7,
    explanation: '答案正确，因为清除接收中断标志RI是确保串口通信正常进行的关键步骤。在接收到数据后，使用CLR RI指令将RI位清零，这样CPU就不会重复响应同一个中断。干扰项可能是其他不涉及清除RI位的指令，如MOV A, RI，这不会改变RI的状态，从而无法清除中断标志。正确操作聚焦于清除RI位，确保后续接收操作不受干扰。',
  },
  {
    id: 72,
    type: 'multiple-choice',
    questionText: '波特率的单位是什么？',
    options: ['Hz', 'ms', 'bps', 'B/s'],
    correctAnswer: 'bps',
    ka: '7.1',
    chapter: 7,
    explanation: '波特率是每秒传送的二进制位数，单位 bps（位/秒）；B/s 是字节/秒，Hz 是频率单位。',
  },
  {
    id: 73,
    type: 'multiple-choice',
    questionText: '使用11.0592MHz晶振而不是12MHz晶振进行串行通信，主要是为了什么？',
    options: ['功耗更低', '价格更便宜', '可以无误差地生成标准波特率', '速度更快'],
    correctAnswer: '可以无误差地生成标准波特率',
    ka: '7.1',
    chapter: 7,
    explanation: '使用11.0592MHz晶振而不是12MHz晶振进行串行通信，主要是为了可以无误差地生成标准波特率。这是因为11.0592MHz晶振与8051的定时器/计数器配合，可以精确地产生所需的波特率，而12MHz晶振在计算时会产生微小的误差，导致波特率不准确。选项A和B与波特率生成无直接关系，选项D错误，因为11.0592MHz晶振的频率低于12MHz，不会使通信速度更快。',
  },
  {
    id: 74,
    type: 'multiple-choice',
    questionText: 'SBUF寄存器在物理上是几个寄存器？',
    options: ['1个', '2个', '4个', '8个'],
    correctAnswer: '2个',
    ka: '7.2',
    chapter: 7,
    explanation: 'SBUF在物理上是两个独立的寄存器:发送缓冲器和接收缓冲器,它们共用一个地址99H。写入SBUF时数据进入发送缓冲器并启动发送,读取SBUF时则从接收缓冲器取出收到的数据,两者互不干扰,因此全双工通信可以同时进行收发。正因为共用一个口地址,发送和接收不会混淆,这是8051串口设计的精巧之处。',
  },
  {
    id: 75,
    type: 'multiple-choice',
    questionText: '8051复位后，默认使用的工作寄存器组是哪一组？',
    options: ['Bank 0', 'Bank 1', 'Bank 2', 'Bank 3'],
    correctAnswer: 'Bank 0',
    ka: '2.5',
    chapter: 2,
    explanation: '8051复位后，默认使用的工作寄存器组是Bank 0。这是因为Bank 0是系统默认的工作寄存器组，其对应的寄存器为R0~R7。选项B、C、D分别代表Bank 1、Bank 2、Bank 3，它们在程序运行过程中可以通过RS1和RS0位进行切换，但复位后不自动选择。干扰项B、C、D的错误在于它们不是复位后的默认设置。',
  },
  {
    id: 76,
    type: 'code-completion',
    questionText: '补全代码，将P1.7引脚置为高电平。',
    code: `...
; 点亮连接在P1.7的某个指示灯
___
...`,
    correctAnswer: 'SETB P1.7',
    ka: '3.6',
    chapter: 3,
    explanation: '此题要求将P1.7引脚置为高电平，使用SETB指令可以完成这一操作。SETB指令直接对指定的位进行置1操作，因此SETB P1.7将P1寄存器的第7位（即P1.7）设置为1，从而将P1.7引脚置为高电平。',
  },
  {
    id: 77,
    type: 'multiple-choice',
    questionText: '`SUBB A, R1` 指令执行的是什么运算？',
    options: ['A = A - R1', 'A = A - R1 - CY', 'R1 = A - R1', 'A = R1 - A'],
    correctAnswer: 'A = A - R1 - CY',
    ka: '3.3',
    chapter: 3,
    explanation: 'SUBB A,R1执行带进位减法:A减去R1的内容,再减去进位标志CY的当前值,结果存回A。CY在此既是输入也是输出——运算前的CY要参与减法,运算后CY反映新的借位状态,因此多步减法(如16位减16位)中低字节先用SUBB高字节继续用SUBB即可串联借位。若忘记CY参与运算,结果会差1。',
  },
  {
    id: 78,
    type: 'multiple-choice',
    questionText: '在定时器模式2中，当TLx溢出后，从哪里自动重装初值？',
    options: ['TLx自身', 'THx', 'ROM', '一个固定的内部寄存器'],
    correctAnswer: 'THx',
    ka: '6.2',
    chapter: 6,
    explanation: '正确答案为THx，因为8051微控制器在定时器模式2下，TLx溢出后会自动从THx中重装初值。这种机制保证了定时器能够连续计数，而不会因为TLx的溢出而中断计数过程。错误选项A.TLx自身，因为TLx溢出后不会从自身重装初值；选项C.ROM和D.一个固定的内部寄存器，均不符合8051定时器的工作原理。',
  },
  {
    id: 79,
    type: 'multiple-choice',
    questionText: '`RETI` 指令除了返回主程序，还执行了什么关键操作？',
    options: ['清除所有中断标志', '恢复中断优先级逻辑状态', '将SP指针清零', '使能所有中断'],
    correctAnswer: '恢复中断优先级逻辑状态',
    ka: '5.4',
    chapter: 5,
    explanation: '`RETI` 指令在执行返回主程序的同时，关键操作是恢复中断优先级逻辑状态。这是因为`RETI`是中断服务程序结束的指令，它确保中断系统返回到中断发生前的状态，包括中断优先级的设置。选项A错误，因为`RETI`不会清除所有中断标志；选项C错误，因为`RETI`不会将SP指针清零；选项D错误，因为`RETI`不会使能所有中断，只是结束当前的中断服务程序。',
  },
  {
    id: 80,
    type: 'multiple-choice',
    questionText: '在一个标准的UART数据帧中，起始位是什么电平？',
    options: ['高电平', '低电平', '高阻态', '不确定'],
    correctAnswer: '低电平',
    ka: '7.1',
    chapter: 7,
    explanation: '在UART数据帧中，起始位是低电平，这是因为UART通信协议规定起始位用于指示数据传输的开始。低电平的起始位使得接收器能够从静默状态中检测到数据传输的开始。选项A的高电平、选项C的高阻态和选项D的不确定均不符合UART通信的规范。因此，正确答案是B.低电平。干扰项A的高电平可能是由于对其他通信协议（如RS-232）的误解，而选项C的高阻态和选项D的不确定则与UART通信的基本规则相悖。',
  },
  {
    id: 81,
    type: 'multiple-choice',
    questionText: '“冯·诺依曼”结构的主要特点是什么？',
    options: ['程序和数据有独立的存储空间和总线', '程序和数据共享同一存储空间和总线', '只有数据存储器', '只能执行预设程序'],
    correctAnswer: '程序和数据共享同一存储空间和总线',
    ka: '2.2',
    chapter: 2,
    explanation: '正确答案为B。冯·诺依曼结构的主要特点是程序和数据存储在同一存储空间，通过统一的地址总线访问。选项A描述的是现代计算机的特点，而非冯·诺依曼结构；选项C和D分别描述了过于简化的计算机结构，不符合冯·诺依曼结构的多功能特点。',
  },
  {
    id: 82,
    type: 'code-completion',
    questionText: '补全代码，设置堆栈指针SP为60H，让堆栈从61H开始。',
    code: `...
; 初始化堆栈
___
...`,
    correctAnswer: 'MOV SP, #60H',
    ka: '3.2',
    chapter: 3,
    explanation: '答案正确，因为8051微控制器中，堆栈指针SP用于指示栈顶的地址。将SP设置为60H，意味着栈顶将从61H地址开始，这是合法的内存地址。关键干扰项可能是设置SP为超出内存范围的值，如FFH，这会导致程序错误。正确设置SP聚焦于确保栈操作不会超出内存限制。',
  },
  {
    id: 83,
    type: 'multiple-choice',
    questionText: 'P3.7引脚的第二功能是什么？',
    options: ['/INT1', '/T0', 'TXD', '/RD'],
    correctAnswer: '/RD',
    ka: '2.3',
    chapter: 2,
    explanation: 'P3.7引脚的第二功能是/RD，即读控制信号。选项A的/INT1是外部中断1，选项B的/T0是定时器0的计数输入，选项C的TXD是串行通信的发送数据线。这些选项与P3.7的第二功能不符。因此，正确答案是D./RD。干扰项的错误在于它们分别代表不同的功能，而P3.7的第二功能是/RD，用于CPU从存储器或I/O端口读取数据。',
  },
  {
    id: 84,
    type: 'multiple-choice',
    questionText: '指令 `LJMP` 的跳转范围是多少？',
    options: ['2K', '4K', '32K', '64K'],
    correctAnswer: '64K',
    ka: '3.5',
    chapter: 3,
    explanation: '`LJMP` 指令的跳转范围是64K，因为8051微控制器的程序存储器空间为64KB。选项A、B和C的值分别表示2K、4K和32K，均小于8051的实际程序存储器空间。因此，正确答案是D.64K。干扰项A、B和C的错误在于它们没有正确反映8051的程序存储器大小。',
  },
  {
    id: 85,
    type: 'code-completion',
    questionText: '补全代码，将定时器0设置为计数器模式（模式1）。',
    code: `; 设置T0为16位计数器模式
___`,
    correctAnswer: 'MOV TMOD, #05H',
    ka: '6.2',
    chapter: 6,
    explanation: '此题正确答案为MOV TMOD, #05H，因为8051微控制器中，定时器/计数器0和1的模式控制位位于TMOD寄存器的低四位。将TMOD寄存器设置为05H，意味着T0工作在模式1（16位计数器模式），而T1则默认工作在模式0（13位计数器模式）。',
  },
  {
    id: 86,
    type: 'multiple-choice',
    questionText: '如果IP寄存器的值为00001001B，哪个中断的优先级最高？',
    options: ['外部中断0 (IE0)', '定时器0 (TF0)', '外部中断1 (IE1)', '定时器1 (TF1)'],
    correctAnswer: '外部中断0 (IE0)',
    ka: '5.2',
    chapter: 5,
    explanation: 'IP=00001001B表示bit0(PX0)=1、bit3(PT1)=1,即外部中断0和定时器1被设为高优先级,其余为低优先级。同为高优先级时按硬件自然顺序排队:外部中断0排最前,定时器1在外部中断1之后,因此外部中断0最先被响应。注意IP置1只是提升优先级,同优先级内谁先谁后由固定的自然顺序决定,不能再用软件改变。',
  },
  {
    id: 87,
    type: 'multiple-choice',
    questionText: '在共阴极数码管中，要显示数字\'1\'(段码06H)，应该让哪些段点亮？',
    options: ['a, b', 'b, c', 'e, d', 'f, g'],
    correctAnswer: 'b, c',
    ka: '8.1',
    chapter: 8,
    explanation: '正确答案为b, c。在共阴极数码管中，显示数字\'1\'时，需要点亮b和c段。这是因为共阴极数码管的段码06H表示b和c段为高电平，其余段为低电平。选项A中的a段和选项D中的f, g段在显示\'1\'时是不需要点亮的。选项C中的e, d段与显示\'1\'的段码不符。',
  },
  {
    id: 88,
    type: 'multiple-choice',
    questionText: 'ADC的“转换时间”是指什么？',
    options: ['CPU读取一次数据的时间', '从启动转换到获得稳定数字输出所需的时间', '两次转换之间的最小间隔', 'ADC的预热时间'],
    correctAnswer: '从启动转换到获得稳定数字输出所需的时间',
    ka: '8.3',
    chapter: 8,
    explanation: '正确答案为B，因为“转换时间”特指ADC从启动转换信号开始，到输出稳定数字信号所需要的时间。选项A描述的是CPU读取数据的时间，与ADC转换过程无关；选项C提到的是两次转换之间的间隔，不是单次转换的时间；选项D涉及的是ADC的预热时间，通常是指ADC在开始转换前需要达到稳定状态的时间，与转换时间不同。因此，B选项准确描述了“转换时间”的定义。',
  },
  {
    id: 89,
    type: 'code-completion',
    questionText: '补全代码，将累加器中的字符\'X\'通过串口发送出去（假设SEND_CHAR子程序已定义）。',
    code: `___
ACALL SEND_CHAR`,
    correctAnswer: `MOV A, #'X'`,
    ka: '7.3',
    chapter: 7,
    explanation: '正确答案解析：累加器A用于存放要发送的数据。由于要发送字符\'X\'，需要将其ASCII码（0x58）加载到累加器A中。这里使用立即数指令MOV A, #0x58，将\'X\'的ASCII码直接赋值给累加器A。然后调用已定义的SEND_CHAR子程序发送字符。错误选项可能是直接使用字符\'X\'，但字符在内存中是以ASCII码的形式存储的，需要将其转换成相应的数值形式才能正确发送。',
  },
  {
    id: 90,
    type: 'multiple-choice',
    questionText: '8051的特殊功能寄存器(SFR)地址范围是多少？',
    options: ['00H - 7FH', '80H - FFH', 'F0H - FFH', '00H - FFH'],
    correctAnswer: '80H - FFH',
    ka: '2.2',
    chapter: 2,
    explanation: '正确答案为80H - FFH，因为8051的特殊功能寄存器(SFR)位于80H到FFH的地址范围内。选项A（00H - 7FH）是8051内部RAM的地址范围，选项C（F0H - FFH）是位寻址区，而选项D（00H - FFH）包括了内部RAM和SFR，但不是SFR的专有地址范围。因此，选项B是错误的，因为它错误地包含了8051的内部RAM地址范围。正确答案聚焦于SFR的专有地址范围，而干扰项则因包含其他地址范围而错误。',
  },
  {
    id: 91,
    type: 'multiple-choice',
    questionText: '`XCH A, R3` 指令的作用是什么？',
    options: ['将A和R3的内容相加', '将R3的内容复制到A', '将A和R3的内容交换', '将A和R3清零'],
    correctAnswer: '将A和R3的内容交换',
    ka: '3.2',
    chapter: 3,
    explanation: '此指令通过交换寄存器A和R3的值，实现两个寄存器内容的互换。选项A错误，因为指令没有涉及加法操作；选项B错误，因为它只是复制而非交换；选项D错误，因为指令没有清零操作。',
  },
  {
    id: 92,
    type: 'multiple-choice',
    questionText: '如果一个定时器的溢出标志TFx被置1，但对应的中断没有被允许（ETx=0），会发生什么？',
    options: ['什么都不会发生', '仅标志位置位，不会产生中断', '系统复位', 'CPU进入空闲状态'],
    correctAnswer: '仅标志位置位，不会产生中断',
    ka: '6.2',
    chapter: 6,
    explanation: '正确答案为B。因为即使定时器的溢出标志TFx被置1，如果对应的中断没有被允许（即ETx=0），则CPU不会响应中断请求。此时，TFx标志位仅表示定时器已溢出，但不会触发中断服务程序。其他选项A、C和D均不符合8051微控制器的行为。选项A错误，因为标志位的变化本身是有意义的；选项C错误，因为TFx置1不会导致系统复位；选项D错误，因为TFx置1不会使CPU进入空闲状态。',
  },
  {
    id: 93,
    type: 'multiple-choice',
    questionText: '中断向量表位于哪个存储器空间？',
    options: ['内部RAM', '外部RAM', '程序存储器ROM', 'SFR区'],
    correctAnswer: '程序存储器ROM',
    ka: '5.3',
    chapter: 5,
    explanation: '正确答案为C，程序存储器ROM。中断向量表存储在程序存储器ROM中，用于存放中断服务程序的入口地址。选项A内部RAM、B外部RAM和D SFR区均不符合中断向量表的存储位置。选项A内部RAM通常用于临时数据存储，B外部RAM用于扩展存储空间，D SFR区用于特殊功能寄存器，它们都不用于存储中断向量表。',
  },
  {
    id: 94,
    type: 'multiple-choice',
    questionText: '在串行通信中，奇偶校验位的作用是什么？',
    options: ['标记数据结束', '标记数据开始', '用于简单的差错检测', '提高传输速度'],
    correctAnswer: '用于简单的差错检测',
    ka: '7.1',
    chapter: 7,
    explanation: '奇偶校验位的作用是用于简单的差错检测。选项A和B错误，因为奇偶校验位不是用来标记数据开始或结束的。选项D错误，因为奇偶校验并不直接提高传输速度，而是作为一种错误检测手段。奇偶校验通过在数据位后添加一个额外的位（奇校验或偶校验），使得整个数据包中1的个数为奇数或偶数，从而在接收端可以检测到是否发生了单比特错误。',
  },
  {
    id: 95,
    type: 'multiple-choice',
    questionText: '指令 `MOV A, R3` 中源操作数采用的寻址方式是？',
    options: ['立即寻址', '直接寻址', '寄存器寻址', '寄存器间接寻址'],
    correctAnswer: '寄存器寻址',
    ka: '3.1.3',
    chapter: 3,
    explanation: '正确答案为寄存器寻址，因为指令`MOV A, R3`中的源操作数R3是一个寄存器，直接将寄存器R3的内容传送到累加器A。选项A立即寻址指的是操作数是常数，B直接寻址指的是操作数是存储器地址，D寄存器间接寻址指的是操作数是寄存器中的地址。这些选项都不符合题意。关键干扰项是B直接寻址，它错误地暗示了操作数是存储器地址，而实际上操作数是寄存器R3。',
  },
  {
    id: 96,
    type: 'code-completion',
    questionText: '补全代码，将累加器A的内容循环左移一位（不通过进位位）。',
    code: `MOV A, #81H ; A = 10000001B
___       ; 执行后 A = 00000011B`,
    correctAnswer: 'RL A',
    ka: '3.4',
    chapter: 3,
    explanation: 'RL A把累加器A的8位循环左移一位:最高位D7移到最低位D0,其余各位依次左移,不经过CY也没有位被清零。A=81H(10000001B)执行一次RL A后为03H(00000011B),再执行一次为06H。它与RLC A的区别就在于是否让进位位CY参与循环。',
  },
  {
    id: 97,
    type: 'multiple-choice',
    questionText: 'TCON寄存器中的IT1位用于设置什么？',
    options: ['定时器1的工作模式', '外部中断1的触发方式', '启动定时器1', '定时器1的溢出标志'],
    correctAnswer: '外部中断1的触发方式',
    ka: '5.3',
    chapter: 5,
    explanation: '正确答案为B，外部中断1的触发方式。IT1位位于TCON寄存器的第2位，用于配置外部中断1（INT1）的触发方式。当IT1=0时，外部中断1为低电平触发；当IT1=1时，外部中断1为边沿触发。选项A错误，因为定时器1的工作模式由TMOD寄存器控制；选项C错误，启动定时器1是通过设置TCON寄存器中的TR1位实现的；选项D错误，定时器1的溢出标志由TF1位表示。',
  },
  {
    id: 98,
    type: 'multiple-choice',
    questionText: '中断服务程序的入口地址称为？',
    options: ['中断向量', '中断标志', '中断请求', '中断优先级'],
    correctAnswer: '中断向量',
    ka: '5.3',
    chapter: 5,
    explanation: '中断服务程序的入口地址称为中断向量，因为它是中断系统用来定位中断服务程序起始地址的。选项B的中断标志表示中断是否发生，C的中断请求是指请求中断的信号，D的中断优先级是指中断的优先顺序。这些选项都不直接指向中断服务程序的入口地址。因此，正确答案是A。关键干扰项是B、C和D，它们分别与中断的检测、请求和优先级相关，而非入口地址。',
  },
  {
    id: 99,
    type: 'code-completion',
    questionText: '补全代码，将位地址 20H 对应的位清零。',
    code: `; 使用位操作指令清除位地址20H
___`,
    correctAnswer: 'CLR 20H',
    ka: '3.1.7',
    chapter: 3,
    explanation: '正确答案为 CLR 20H。此指令通过直接操作位地址20H，将对应的位清零。选择此答案是因为CLR指令专门用于清除位地址中的指定位，而其他位操作指令如SETB和ANL等不符合题意。此题聚焦于CLR指令的特定功能，即清除位地址中的位。',
  },
  {
    id: 100,
    type: 'multiple-choice',
    questionText: 'SCON寄存器中的SM2位在什么模式下起作用，主要用于什么场景？',
    options: ['模式1，提高波特率精度', '模式0，兼容老设备', '模式2和3，用于多机通信', '所有模式，用于错误检测'],
    correctAnswer: '模式2和3，用于多机通信',
    ka: '7.2',
    chapter: 7,
    explanation: 'SCON寄存器中的SM2位在模式2和3下起作用。这是因为在这两种模式下，串口通信支持多机通信，SM2位用于设定串口是否作为从机接收数据。当SM2=1时，只有当接收到的第9位（即RB8）为1时，才将数据从SBUF移至寄存器，从而实现多机通信。其他模式下，SM2位不起作用。因此，选项C正确，选项A、B、D均不正确。选项A中的“提高波特率精度”与SM2位无关；选项B的“模式0”是8位异步通信，不支持多机通信；选项D的“所有模式”错误，因为SM2位只在模式2和3中起作用。',
  },

  // === 矩阵键盘扫描 (补充8题) ===
  {
    id: 101,
    type: 'multiple-choice',
    questionText: '4x4矩阵键盘通常需要多少根I/O线？',
    options: ['4根', '6根', '8根', '16根'],
    correctAnswer: '8根',
    ka: '8.2',
    chapter: 8,
    explanation: '正确答案为8根，因为4x4矩阵键盘需要4行和4列，每行和每列都需要一个I/O线进行控制，共计8根I/O线。选项A、B、D均不符合矩阵键盘的连接需求。选项A仅对应4x1键盘，选项B和D则分别对应16x1和4x16键盘，均不适用于4x4矩阵键盘。',
  },
  {
    id: 102,
    type: 'code-completion',
    questionText: '补全代码，扫描矩阵键盘的第1行（设定该行为低电平，其他行为高电平）。',
    code: `; 扫描矩阵键盘第1行
MOV P1, #___  ; P1.7-P1.4控制行，P1.3-P1.0读取列`,
    correctAnswer: '0EFH',
    ka: '8.2',
    chapter: 8,
    explanation: '0EFH=11101111B。高4位是行线输出:1110使P1.4=0,即第1行被拉低,其余三行(P1.7~P1.5)保持高电平,满足\'该行为低、其他行为高\';低4位1111把列线P1.3~P1.0全部置1,利用准双向口特性配置为输入,等待读取列值。若某列读到0,说明该行该列交叉处的按键被按下。',
  },
  {
    id: 103,
    type: 'multiple-choice',
    questionText: '矩阵键盘扫描中（行线接P1.7–P1.4、第1行接P1.4；列线接P1.3–P1.0、第1列接P1.0），若扫描第1行时读到P1口为0EEH（11101110B），表示什么？',
    options: ['第1行第2列按键被按下', '第1行第1列按键被按下', '第2行第2列按键被按下', '没有按键按下'],
    correctAnswer: '第1行第1列按键被按下',
    ka: '8.2',
    chapter: 8,
    explanation: '0EEH=1110 1110B，P1.4=0 表示当前扫描的是第1行，P1.0=0 表示第1列被拉低，即第1行第1列按键按下。',
  },
  {
    id: 104,
    type: 'code-completion',
    questionText: '补全代码，消除按键抖动的延时子程序（约10ms，12MHz晶振）。',
    code: `DELAY_10MS:
    MOV R6, #10    ; 外层循环
D1: MOV R7, #___   ; 内层循环，约1ms
D2: NOP
    NOP
    DJNZ R7, D2    ; NOP+NOP+DJNZ 共4个机器周期=4μs
    DJNZ R6, D1
    RET`,
    correctAnswer: '250',
    ka: '8.2',
    chapter: 8,
    explanation: '12MHz 下 1 机器周期=1μs，内层每轮 NOP(1)+NOP(1)+DJNZ(2)=4μs，250×4μs=1ms，外层10次约10ms。',
  },
  {
    id: 105,
    type: 'multiple-choice',
    questionText: '键盘扫描中的"去抖动"处理通常采用什么方法？',
    options: ['硬件滤波', '软件延时', '中断处理', '硬件滤波和软件延时'],
    correctAnswer: '硬件滤波和软件延时',
    ka: '8.2',
    chapter: 8,
    explanation: '硬件滤波和软件延时是键盘扫描中常用的去抖动方法。硬件滤波通过RC电路等物理元件滤除噪声，而软件延时则通过程序等待一段时间后再次检测按键状态，以确认按键动作是否稳定。选项A和B分别只涉及一种方法，而选项C的中断处理虽然能快速响应，但不是专门针对去抖动设计的。因此，正确答案D结合了两种方法，更全面地解决了去抖动问题。选项A和B作为干扰项，未能涵盖去抖动的全面解决方案。',
  },
  {
    id: 106,
    type: 'code-completion',
    questionText: '补全代码，等待按键释放的检测循环。',
    code: `WAIT_RELEASE:
    MOV P1, #0FH     ; 行线(P1.7-P1.4)全输出低电平，列线(P1.3-P1.0)置1准备读入
    MOV A, P1        ; 读取按键状态
    ANL A, #0FH      ; 只保留列信息
    CJNE A, #___, WAIT_RELEASE  ; 等待所有按键释放
    RET`,
    correctAnswer: '0FH',
    ka: '8.2',
    chapter: 8,
    explanation: '准双向口读引脚前须先写1；列线全为1即 0FH 表示无键按下，按键释放后退出循环。',
  },
  {
    id: 107,
    type: 'multiple-choice',
    questionText: '4x4矩阵键盘的扫描频率一般设置为多少比较合适？',
    options: ['1Hz', '10Hz', '100Hz', '1kHz'],
    correctAnswer: '100Hz',
    ka: '8.2',
    chapter: 8,
    explanation: '100Hz是扫描频率的合理选择，因为该频率既能保证及时检测到按键状态，又不会因为扫描过于频繁导致资源浪费。选项A的1Hz扫描频率太低，可能导致按键响应延迟；选项B的10Hz虽然比1Hz好，但仍然可能导致用户操作体验不佳；选项D的1kHz则过高，会占用过多CPU资源，影响系统性能。因此，100Hz平衡了按键响应速度和资源消耗。',
  },
  {
    id: 108,
    type: 'code-completion',
    questionText: '补全代码，计算矩阵键盘的键值（行号*4+列号）。',
    code: `; R2=行号(0-3), R3=列号(0-3)
; 计算键值 = 行号*4 + 列号
CALC_KEY:
    MOV A, R2       ; A = 行号
    RL A            ; A = 行号 * 2
    ___             ; A = 行号 * 4
    ADD A, R3       ; A = 行号*4 + 列号
    MOV R4, A       ; 保存键值到R4
    RET`,
    correctAnswer: 'RL A',
    ka: '8.2',
    chapter: 8,
    explanation: '答案正确，因为需要将行号乘以4。在8051汇编中，RL A指令用于将累加器A中的内容左移一位，相当于乘以2。为了得到行号乘以4的结果，需要连续执行两次RL A指令。因此，在空缺处应填入RL A，以完成行号乘以4的操作。关键干扰项可能是ADD A, #04H，这虽然也能得到行号乘以4的结果，但不如使用RL A指令直接且高效。补全题聚焦答案本身的机制是通过左移操作直接实现乘法，避免了额外的数据操作。',
  },

  // === ADC应用 (补充6题) ===
  {
    id: 109,
    type: 'multiple-choice',
    questionText: '8位ADC的量化精度是多少？',
    options: ['1/128', '1/255', '1/256', '1/512'],
    correctAnswer: '1/256',
    ka: '8.3',
    chapter: 8,
    explanation: '正确答案为C.1/256。因为8位ADC可以表示256个不同的数字值，从0到255。每个数字值代表输入电压的一个量化单位，所以量化精度是输入电压范围除以可表示的数值，即满量程电压/256。其他选项的数值不符合8位ADC的量化特性。',
  },
  {
    id: 110,
    type: 'code-completion',
    questionText: '补全代码，启动ADC0809的模拟通道0转换。',
    code: `; ADC0809控制信号连接：
; P2.0-P2.2: 地址线A/B/C
; P2.3: START
; P2.4: EOC
MOV P2, #___    ; 选择通道0并启动转换
SETB P2.3       ; 启动转换脉冲
CLR P2.3`,
    correctAnswer: '08H',
    ka: '8.3',
    chapter: 8,
    explanation: '正确答案为08H，因为要选择ADC0809的通道0，需要将P2.0-P2.2设置为000，即P2.0-P2.2对应位为0。因此，P2寄存器应设置为08H。错误选项可能是将P2寄存器设置为其他值，如0FH（选择通道7）或00H（选择通道0，但未启动转换）。正确代码确保了通道0的选择和转换启动脉冲的发送。',
  },
  {
    id: 111,
    type: 'multiple-choice',
    questionText: 'ADC0809的转换时间大约是多少？',
    options: ['10μs', '100μs', '1ms', '10ms'],
    correctAnswer: '100μs',
    ka: '8.3',
    chapter: 8,
    explanation: '正确答案为B. 100μs。ADC0809的转换时间大约为100μs，这是由其逐次逼近的过程决定的。选项A的10μs过短，选项C和D的1ms和10ms过长，不符合ADC0809的实际转换时间。',
  },
  {
    id: 112,
    type: 'code-completion',
    questionText: '补全代码，等待ADC转换完成的检测循环。',
    code: `; P0: 接ADC0809的OE（高电平有效）
WAIT_ADC:
    JNB P2.4, WAIT_ADC  ; 等待EOC变高（转换结束）
    MOV P0, #___        ; OE=1，允许输出
    MOV A, P1           ; 读取转换结果
    MOV P0, #00H        ; OE=0，输出高阻
    RET`,
    correctAnswer: '0FFH',
    ka: '8.3',
    chapter: 8,
    explanation: 'ADC0809 的 OE 为高电平有效：OE=1 时输出锁存器数据送到 D0–D7，读完后拉低 OE 使数据线回到高阻。',
  },
  {
    id: 113,
    type: 'multiple-choice',
    questionText: '如果ADC的参考电压是5V，8位ADC读到的数值是128，实际电压是多少？',
    options: ['1.25V', '2.5V', '3.75V', '5V'],
    correctAnswer: '2.5V',
    ka: '8.3',
    chapter: 8,
    explanation: '正确答案为2.5V。因为8位ADC的数值范围是0到255，对应参考电压0到5V。数值128表示占满量程的一半，所以实际电压为5V的一半，即2.5V。干扰项A、C、D分别对应1/8、3/8和满量程的电压，与实际电压不符。',
  },
  {
    id: 114,
    type: 'code-completion',
    questionText: '补全代码，将ADC读取的8位数据转换为3位BCD码显示（0-255转换为000-255）。',
    code: `; A寄存器中存放ADC结果(0-255)
ADC_TO_BCD:
    MOV B, #100
    DIV AB          ; A=百位，B=余数
    MOV R2, A       ; 保存百位
    MOV A, B
    MOV B, #___     ; 继续分解十位和个位
    DIV AB
    MOV R3, A       ; 保存十位
    MOV R4, B       ; 保存个位
    RET`,
    correctAnswer: '10',
    ka: '8.3',
    chapter: 8,
    explanation: '在代码中，首先将A寄存器中的值除以100，得到百位，余数存储在B寄存器中。然后，将A寄存器清零，并将余数B寄存器的值赋给A，再次除以10，得到十位，余数存储在B寄存器中。此时，A寄存器中为十位，B寄存器中为个位。因此，需要将B寄存器的值赋给A，以便继续分解十位和个位。所以，空缺处应填入10，以便完成十位和个位的分解。关键干扰项可能是填入100，这会导致再次除以100，而不是继续分解十位和个位。',
  },

  // === 寻址方式 (补充5题) ===
  {
    id: 115,
    type: 'multiple-choice',
    questionText: '`SJMP LOOP` 的目标地址由当前PC与偏移量共同形成，这属于哪种寻址方式？',
    options: ['立即寻址', '直接寻址', '相对寻址', '位寻址'],
    correctAnswer: '相对寻址',
    ka: '3.1.6',
    chapter: 3,
    explanation: '相对寻址方式通过PC当前值与指令中的偏移量相加来确定目标地址，适用于短距离跳转。`SJMP LOOP`中的LOOP是标号，表示相对跳转，因此正确答案是C.相对寻址。干扰项A.立即寻址涉及立即数直接作为操作数，B.直接寻址涉及直接地址，D.位寻址涉及位地址表，均与题意不符。',
  },
  {
    id: 116,
    type: 'code-completion',
    questionText: '补全代码，将P1.0置1，要求使用位寻址指令。',
    code: `; 使用位操作指令将P1.0置1
___`,
    correctAnswer: 'SETB P1.0',
    ka: '3.1.7',
    chapter: 3,
    explanation: '正确答案解析：使用位操作指令SETB将P1.0置1是正确的，因为SETB指令专门用于设置某位为1。P1.0是P1寄存器的第0位，通过直接指定P1.0，指令能够直接将该位设置为1。其他可能的干扰项可能是错误的位地址或使用不当的指令，如CLRB（用于清零位）或错误的寄存器名称。正确答案聚焦于位地址表中的P1寄存器，确保了指令的正确性。',
  },
  {
    id: 117,
    type: 'multiple-choice',
    questionText: '指令"MOV A, #20H"使用的是什么寻址方式？',
    options: ['直接寻址', '立即寻址', '寄存器寻址', '间接寻址'],
    correctAnswer: '立即寻址',
    ka: '3.1.1',
    chapter: 3,
    explanation: '答案为立即寻址，因为立即寻址方式直接将数据（20H）放入累加器A中。选项A直接寻址用于操作数在存储器中，B立即寻址用于操作数是常数直接放在指令中，C寄存器寻址使用寄存器作为操作数，D间接寻址通过寄存器间接访问存储器。此题中，操作数20H直接嵌入指令中，故选B。干扰项A、C、D均不符合题意，因为它们分别涉及存储器、寄存器或间接寻址，而非直接将数据放入累加器。',
  },
  {
    id: 118,
    type: 'code-completion',
    questionText: '补全短跳转指令，使程序以相对寻址方式跳回 LOOP。',
    code: `LOOP:
    INC A
    ___`,
    correctAnswer: 'SJMP LOOP',
    ka: '3.1.6',
    chapter: 3,
    explanation: '短跳转指令SJMP用于相对寻址，允许程序在当前指令地址的基础上加上一个8位的有符号偏移量来跳转到目标地址。在此代码中，为了使程序跳回LOOP标签处，需要使用SJMP LOOP指令。其他选项如AJMP、LJMP等，虽然也是跳转指令，但它们不支持相对寻址，因此不适用于此场景。AJMP和LJMP通常用于长距离跳转，需要使用绝对或长地址。',
  },
  {
    id: 119,
    type: 'multiple-choice',
    questionText: '指令 `ADD A, R6` 中的 R6 采用什么寻址方式？',
    options: ['直接寻址', '寄存器寻址', '寄存器间接寻址', '相对寻址'],
    correctAnswer: '寄存器寻址',
    ka: '3.1.3',
    chapter: 3,
    explanation: '因为指令 `ADD A, R6` 中的操作数 R6 是直接使用寄存器名作为操作数，这是寄存器寻址方式的特点。其他选项中，直接寻址使用操作数地址，寄存器间接寻址使用寄存器内容作为操作数地址，相对寻址使用地址偏移量，均不符合此指令的寻址方式。关键干扰项为直接寻址，它涉及操作数地址而非寄存器名。',
  },

  // === CPU结构 (补充代码题) ===
  {
    id: 120,
    type: 'code-completion',
    questionText: '补全代码，保存现场（将累加器和PSW压入堆栈）。',
    code: `; 保存现场
PUSH ___
PUSH PSW`,
    correctAnswer: 'ACC',
    ka: '3.2',
    chapter: 3,
    explanation: '在8051微控制器中，累加器ACC的位地址是E0H。因此，要保存累加器ACC的值，应使用指令PUSH E0H。题目中给出的代码片段缺少了累加器的位地址，正确补全应为PUSH E0H。此外，PUSH PSW指令用于保存程序状态字PSW的值。关键干扰项可能是直接使用PUSH A，但这是错误的，因为A不是累加器的位地址。',
  },
  {
    id: 121,
    type: 'code-completion',
    questionText: '补全代码，设置PSW寄存器选择第2组工作寄存器（内部RAM 10H–17H）。',
    code: `; 选择第2组工作寄存器
MOV PSW, #___   ; RS1=1, RS0=0`,
    correctAnswer: '10H',
    ka: '2.1',
    chapter: 2,
    explanation: 'PSW中的RS1(bit4)和RS0(bit3)两位选择工作寄存器组:00选第0组、01选第1组、10选第2组、11选第3组。选第2组需RS1=1、RS0=0,即bit4=1、bit3=0,所以PSW=00010000B=10H。00H对应复位默认的第0组,18H对应第3组,注意区分两位的高低顺序。',
  },

  // === 存储器结构 (补充题) ===
  {
    id: 122,
    type: 'multiple-choice',
    questionText: '8051内部RAM中，20H-2FH区域被称为什么？',
    options: ['工作寄存器区', '位寻址区', '用户RAM区', '特殊功能寄存器区'],
    correctAnswer: '位寻址区',
    ka: '2.2',
    chapter: 2,
    explanation: '正确答案为位寻址区。这是因为20H-2FH区域专门用于位寻址，允许直接操作单个位，而不是字节。选项A的工作寄存器区是00H-1FH，选项C的用户RAM区通常指未特别分配的RAM区域，选项D的特殊功能寄存器区则包含在00H-FFH范围内，但具体位置不局限于20H-2FH。因此，位寻址区是唯一符合20H-2FH区域定义的选项。干扰项的错误在于它们没有准确描述该地址范围的功能。',
  },
  {
    id: 123,
    type: 'code-completion',
    questionText: '补全代码，用位操作指令将内部RAM字节地址24H单元的bit3置1（提示：位地址=(24H−20H)×8+3）。',
    code: `; 设置24H单元的bit3为1
SETB ___`,
    correctAnswer: '23H',
    ka: '3.6',
    chapter: 3,
    explanation: '位寻址区 20H–2FH 每字节8个位地址，字节24H 对应位地址20H–27H，bit3 即 23H。',
  },

  // === I/O端口 (补充题) ===
  {
    id: 124,
    type: 'code-completion',
    questionText: '补全代码，将P1口配置为输入口（所有位设为高电平）。',
    code: `; 配置P1口为输入
MOV P1, #___`,
    correctAnswer: '0FFH',
    ka: '2.3',
    chapter: 2,
    explanation: '正确答案为0FFH，因为将P1口的所有位设置为高电平，即所有位都置为1。在8051微控制器中，使用#号后跟十六进制数来设置寄存器的值。0FFH表示二进制的11111111，确保P1口的每一位都为高电平，从而将其配置为输入口。干扰项可能是其他非全1的十六进制数，如0FEH或0FF0H，这些值将导致某些P1口引脚被配置为低电平输出，不符合题目要求。',
  },
  {
    id: 125,
    type: 'multiple-choice',
    questionText: 'P0口作为地址/数据复用总线时，需要外接什么器件？',
    options: ['上拉电阻', '锁存器', '缓冲器', '锁存器和上拉电阻'],
    correctAnswer: '锁存器',
    ka: '2.6',
    chapter: 2,
    explanation: 'P0 作地址/数据复用总线时输出级为推挽，不需外接上拉电阻，只需地址锁存器（如74LS373）在 ALE 下降沿锁存低8位地址；作通用 I/O 时因漏极开路才需上拉。',
  },

  // === 指令系统 (补充代码题) ===
  {
    id: 126,
    type: 'code-completion',
    questionText: '补全代码，实现两个16位数相加（高字节在R1、R3，低字节在R0、R2）。',
    code: `; 16位加法: (R1R0) + (R3R2) -> (R1R0)
    MOV A, R0       ; 低字节相加
    ADD A, R2
    MOV R0, A
    MOV A, R1       ; 高字节相加（含进位）
    ___
    MOV R1, A`,
    correctAnswer: 'ADDC A, R3',
    ka: '3.3',
    chapter: 3,
    explanation: '低字节相加产生的进位必须传递到高字节,因此高字节相加要用ADDC(带进位加法)而不是ADD:ADDC A,R3把A中的低字节和、R3的高字节以及低字节产生的进位CY三者相加,结果在A中,再转存到高字节单元即完成16位加法。若误用ADD,低字节的进位被丢弃,结果会差256。',
  },

  // === 定时器/计数器 (补充题) ===
  {
    id: 127,
    type: 'multiple-choice',
    questionText: '定时器工作在模式2时的特点是什么？',
    options: ['13位定时器', '16位定时器', '8位自动重装定时器', '分频定时器'],
    correctAnswer: '8位自动重装定时器',
    ka: '6.2',
    chapter: 6,
    explanation: '模式2下,8051的定时器是8位自动重装定时器:TMOD中对应定时器的M1M0=10,TLx作为8位计数器,THx存放重装初值,溢出时硬件自动把THx的值重新装入TLx,无需软件干预,定时精度高。选项A的13位定时器是模式0,选项B的16位定时器是模式1,选项D的分频定时器不是8051定时器的工作模式。',
  },
  {
    id: 128,
    type: 'code-completion',
    questionText: '补全代码，设置定时器1工作在模式2，定时250微秒（12MHz晶振）。',
    code: `; T1模式2，定时250us
    MOV TMOD, #20H   ; T1模式2
    MOV TH1, #06H    ; 重装载值(256-250=6)
    MOV TL1, #___    ; 初值与重装载值相同
    SETB TR1         ; 启动T1`,
    correctAnswer: '06H',
    ka: '6.2',
    chapter: 6,
    explanation: '正确答案为06H。在模式2下，定时器1使用8位计数器，TH1用于存放重装载值，而TL1用于计数。由于机器周期为12个振荡周期，12MHz晶振下，一个机器周期为1us。因此，250us需要计数250个机器周期。由于TH1已经设置为重装载值06H，TL1也应设置为06H，以确保定时器从06H开始计数至FFH，再从06H重新开始，从而实现250us的定时。干扰项可能是未设置TL1为06H，导致定时器计数不准确。',
  },

  // === 中断系统 (补充题) ===
  {
    id: 129,
    type: 'code-completion',
    questionText: '补全代码，设置外部中断0为边沿触发方式。',
    code: `; 设置INT0为边沿触发
    SETB ___        ; IT0=1`,
    correctAnswer: 'IT0',
    ka: '5.3',
    chapter: 5,
    explanation: '在8051微控制器中，外部中断0的触发方式由TCON寄存器中的IT0位控制。将IT0设置为1，即IT0=1，表示外部中断0为边沿触发方式。错误选项可能是直接设置TCON寄存器，但这样会同时改变其他位，而正确做法是只修改IT0位。其他',
  },

  // === LED动态扫描 (补充题) ===
  {
    id: 130,
    type: 'code-completion',
    questionText: '补全代码，显示8位数码管的第4位（从左数），其他位熄灭。',
    code: `; 显示第4位数码管
    MOV P2, #___     ; 位选信号，第4位选通
    MOV P0, #3FH     ; 段选信号，显示"0"`,
    correctAnswer: '0F7H',
    ka: '8.1',
    chapter: 8,
    explanation: '0F7H=11110111B:8条位选线中只有P2.3=0,其余全为1。位选低电平有效时,唯一为低的P2.3恰好选通从左数第4位数码管,其余位全部熄灭;同时P0口输出3FH(\'0\'的段码),于是只有第4位显示0。位选与段选配合是静态/动态显示的基本功,注意本板位选是低电平有效,选通码恰好是反码形态。',
  },

  // === 串行通信 (补充综合应用题) ===
  {
    id: 131,
    type: 'code-completion',
    questionText: '补全代码，设置串口工作在模式1，波特率9600（11.0592MHz晶振）。',
    code: `; 串口模式1，9600bps
    MOV SCON, #50H   ; 模式1，允许接收
    MOV TMOD, #20H   ; T1模式2
    MOV TH1, #___    ; 波特率9600的重装值
    MOV TL1, #0FDH
    SETB TR1         ; 启动T1`,
    correctAnswer: '0FDH',
    ka: '7.2',
    chapter: 7,
    explanation: '11.0592MHz晶振、SMOD=0时,波特率=(1/32)×(fosc/12)/(256-TH1)。fosc/12=921600Hz,除以32得28800,要得到9600bps需256-TH1=3,即TH1=253=FDH,故填#0FDH。11.0592MHz正是为常用波特率整除而选的经典晶振,若TH1取值偏差,实际波特率误差增大将导致通信出错。',
  },

  // === 综合应用题 ===
  {
    id: 132,
    type: 'multiple-choice',
    questionText: '在设计一个数字温度计系统时，需要用到哪些8051的功能模块？',
    options: ['ADC + 数码管显示', 'ADC + 数码管显示 + 定时器', 'ADC + 数码管显示 + 定时器 + 串口', '所有功能模块'],
    correctAnswer: 'ADC + 数码管显示 + 定时器 + 串口',
    ka: '9.1',
    chapter: 9,
  },
  {
    id: 133,
    type: 'code-completion',
    questionText: '补全代码，实现电子密码锁的密码比较功能（4位密码存储在30H-33H）。',
    code: `; 比较输入密码（40H-43H）与存储密码（30H-33H）
CHECK_PASSWORD:
    MOV R0, #30H     ; 存储密码地址
    MOV R1, #40H     ; 输入密码地址
    MOV R2, #4       ; 比较4位
LOOP:
    MOV A, @R0
    ___              ; 比较当前位，不相等则跳转WRONG
    INC R0
    INC R1
    DJNZ R2, LOOP
    ; 密码正确处理
    RET
WRONG:
    ; 密码错误处理
    RET`,
    correctAnswer: 'CJNE A, @R1, WRONG',
    ka: '8.2',
    chapter: 8,
    explanation: 'CJNE A,@R1,rel 直接比较并在不相等时转移，无需再用 JNZ；若用 XRL A,@R1 做比较则相等时A=0，才配 JNZ。',
  },
  {
    id: 134,
    type: 'multiple-choice',
    questionText: '在多任务系统中，使用定时器中断进行任务切换的主要优点是什么？',
    options: ['节省存储空间', '提高运行速度', '实现实时性', '降低功耗'],
    correctAnswer: '实现实时性',
    ka: '6.3',
    chapter: 6,
    explanation: '使用定时器中断进行任务切换的主要优点是实现实时性。这是因为定时器中断可以确保在预定的时间间隔内进行任务切换，从而保证系统对实时事件的响应不受其他任务执行时间的影响。选项A节省存储空间、B提高运行速度和D降低功耗虽然也是多任务系统设计时考虑的因素，但它们不是使用定时器中断进行任务切换的主要优点。选项A节省存储空间，定时器中断并不直接节省存储空间；选项B提高运行速度，定时器中断并不直接提高运行速度；选项D降低功耗，定时器中断与降低功耗无直接关系。因此，正确答案是C实现实时性。',
  },
  {
    id: 135,
    type: 'code-completion',
    questionText: '补全代码，实现简单的任务调度器（3个任务轮流执行）。',
    code: `; 任务调度器
SCHEDULER:
    PUSH ACC
    PUSH PSW
    INC TASK_ID      ; 任务号递增
    MOV A, TASK_ID
    CJNE A, #3, SKIP
    MOV TASK_ID, #___; 重置任务号
SKIP:
    ; 调用相应任务
    POP PSW
    POP ACC
    RETI`,
    correctAnswer: '0',
    // 由定时中断驱动的轮询调度，归入“定时器应用”，不误标为系统调试。
    ka: '6.3',
    chapter: 6,
    explanation: '在代码中，任务号递增后，通过CJNE指令与3进行比较，如果任务号不等于3，则跳过重置任务号的步骤。因此，当任务号达到3时，需要将任务号重置为0以实现轮询。在跳过重置步骤后，代码执行POP PSW和POP ACC指令恢复现场，然后执行RETI指令返回中断服务程序。因此，在CJNE指令后的跳转标签处应填写0，以将任务号重置为0。关键干扰项可能是将任务号重置为其他值，如1或2，但这将破坏轮询机制。',
  },

  // === 扩展题目 (136-200) ===
  // === CPU结构进阶题 ===
  {
    id: 136,
    type: 'multiple-choice',
    questionText: '8051的ALU（算术逻辑单元）可以进行哪些运算？',
    options: ['只能进行加法运算', '加法、减法、逻辑运算', '加法、减法、乘法、除法', '加法、减法、逻辑运算、乘法、除法'],
    correctAnswer: '加法、减法、逻辑运算、乘法、除法',
    ka: '2.1',
    chapter: 2,
    explanation: '8051的ALU除加法、减法和与或非等逻辑运算外,还配有硬件乘除法能力:MUL AB和DIV AB两条指令在4个机器周期内完成8位乘法和除法,这在同期8位单片机中是突出的配置。因此加减、逻辑、乘、除全都正确。注意乘除法必须使用A和B两个寄存器,不能像加法那样对任意寄存器直接运算。',
  },
  {
    id: 137,
    type: 'code-completion',
    questionText: '补全代码，使用B寄存器进行8位乘法运算。',
    code: `; 计算 5 × 6
MOV A, #5
MOV B, #6
___          ; 执行乘法
; 结果：A=低8位，B=高8位`,
    correctAnswer: 'MUL AB',
    ka: '3.3',
    chapter: 3,
    explanation: 'MUL AB把累加器A与寄存器B中的两个8位无符号数相乘,16位结果的低8位存回A、高8位存入B。5×6=30,积小于256,所以A=30(1EH)、B=00H。若乘积超过255,B中才会有非零值,例如20×20=400,则A=90H、B=01H。乘除法是8051指令中唯一的一对四字周期指令。',
  },
  {
    id: 138,
    type: 'multiple-choice',
    questionText: '8051的堆栈指针SP初始值是多少？',
    options: ['06H', '07H', '08H', '09H'],
    correctAnswer: '07H',
    ka: '2.2',
    chapter: 2,
    explanation: '正确答案为07H，因为根据8051的存储结构，复位后SP的初始值为07H。其他选项如06H、08H、09H均不符合8051的初始设置。这些选项的错误在于未遵循8051的默认初始值设定。',
  },
  {
    id: 139,
    type: 'code-completion',
    questionText: '补全代码，将累加器A的内容压入堆栈。',
    code: `; 保存A寄存器到堆栈
___  ACC`,
    correctAnswer: 'PUSH',
    ka: '3.2',
    chapter: 3,
    explanation: 'PUSH direct 只接受直接地址，累加器作直接地址须写 ACC（地址E0H），PUSH A 不是合法写法。',
  },
  {
    id: 140,
    type: 'multiple-choice',
    questionText: 'PSW寄存器中的CY位表示什么？',
    options: ['奇偶校验位', '进位标志位', '辅助进位位', '溢出标志位'],
    correctAnswer: '进位标志位',
    ka: '2.1',
    chapter: 2,
    explanation: 'PSW寄存器中的CY位表示进位标志位。选项A的奇偶校验位在PSW中由P位表示；选项C的辅助进位位在PSW中由AC位表示；选项D的溢出标志位在PSW中由OV位表示。因此，正确答案是B，进位标志位。干扰项的错误在于混淆了PSW寄存器中不同位的含义。',
  },

  // === 存储器结构进阶题 ===
  {
    id: 141,
    type: 'multiple-choice',
    questionText: '8051外部数据存储器的最大容量是多少？',
    options: ['64KB', '128KB', '256KB', '512KB'],
    correctAnswer: '64KB',
    ka: '2.2',
    chapter: 2,
    explanation: '正确答案为64KB，因为8051微控制器的外部数据存储器通过外部数据指针DPTR寻址，其最大寻址空间为64KB。选项B、C、D的容量均超过了8051的寻址能力，因此错误。选项A正确反映了8051外部数据存储器的最大容量。干扰项B、C、D的错误在于超出了8051的寻址范围，而选项A直接对应了8051的寻址能力。',
  },
  {
    id: 142,
    type: 'code-completion',
    questionText: '补全代码，访问外部数据存储器地址1000H的内容。',
    code: `; 读取外部RAM 1000H的内容到A
MOV DPTR, #1000H
___`,
    correctAnswer: 'MOVX A, @DPTR',
    ka: '2.2',
    chapter: 2,
    explanation: '此题考查对8051指令系统的理解。MOVX A, @DPTR指令用于从外部数据存储器读取数据到累加器A。DPTR已设置为1000H，因此直接使用MOVX A, @DPTR即可将外部数据存储器地址1000H的内容读取到累加器A。干扰项可能是直接使用MOV A, @DPTR，但这是错误的，因为MOV A, @DPTR只能访问内部RAM。',
  },
  {
    id: 143,
    type: 'multiple-choice',
    questionText: '8051的程序存储器地址空间范围是？',
    options: ['0000H-0FFFH', '0000H-1FFFH', '0000H-7FFFH', '0000H-FFFFH'],
    correctAnswer: '0000H-FFFFH',
    ka: '2.2',
    chapter: 2,
    explanation: '正确答案为D. 0000H-FFFFH。这是因为8051的程序存储器地址空间覆盖了从0000H到FFFFH的16位地址范围。选项A、B、C都未涵盖完整的16位地址空间，因此不正确。选项D正确地表示了8051程序存储器的完整地址范围。干扰项可能涉及对存储器范围的误解，如A选项的0FFFH，这通常与64KB的存储器限制相关，但8051支持更大的地址空间。',
  },
  {
    id: 144,
    type: 'code-completion',
    questionText: '补全代码，将立即数55H写入外部数据存储器2000H地址。',
    code: `; 写55H到外部RAM 2000H
MOV DPTR, #2000H
MOV A, #55H
___`,
    correctAnswer: 'MOVX @DPTR, A',
    ka: '2.2',
    chapter: 2,
    explanation: '答案正确，因为需要将立即数55H写入外部数据存储器2000H地址。关键在于使用MOVX指令来访问外部存储器。干扰项可能是直接使用MOV指令，但MOV指令只能用于内部RAM。正确答案中，MOV DPTR, #2000H设置数据指针到2000H，MOV A, #55H将立即数55H加载到累加器A，最后MOVX @DPTR, A将累加器A的内容写入由DPTR指向的外部RAM地址。',
  },
  {
    id: 145,
    type: 'multiple-choice',
    questionText: '位地址00H对应的字节地址是？',
    options: ['20H', '21H', '22H', '23H'],
    correctAnswer: '20H',
    ka: '2.2',
    chapter: 2,
    explanation: '位地址00H是位寻址区的第一个位,对应字节地址20H的第0位,因此答案为20H。位寻址区20H~2FH共16字节、128位,位地址00H~7FH按顺序逐位排列:字节20H的8位对应位地址00H~07H,字节21H对应08H~0FH,依此类推。21H~23H不是位地址00H所在的字节,故排除。',
  },

  // === I/O端口进阶题 ===
  {
    id: 146,
    type: 'multiple-choice',
    questionText: 'P3口的第二功能中，P3.0和P3.1分别是什么？',
    options: ['TXD和RXD', 'RXD和TXD', 'INT0和INT1', 'T0和T1'],
    correctAnswer: 'RXD和TXD',
    ka: '2.3',
    chapter: 2,
    explanation: '正确答案为RXD和TXD，这是因为P3口的第二功能中，P3.0被定义为串行通信的接收数据引脚RXD，而P3.1被定义为发送数据引脚TXD。选项A正确地反映了这一点。干扰项B将接收和发送引脚顺序颠倒，C和D分别错误地将P3.0和P3.1与外部中断INT0/INT1和定时器T0/T1关联，这与P3口的功能不符。',
  },
  {
    id: 147,
    type: 'code-completion',
    questionText: '补全代码，只改变P1.3的状态，其他位保持不变。',
    code: `; 将P1.3置1，其他位不变
___  P1.3`,
    correctAnswer: 'SETB',
    ka: '3.6',
    chapter: 3,
    explanation: 'SETB指令用于将指定位设置为1。在此题中，只要求改变P1.3的状态，其他位保持不变，因此使用SETB P1.3即可实现。干扰项可能是其他位操作指令，如CLR P1.3（将P1.3清零）或CPL P1.3（取反P1.3），这些指令会改变P1.3以外的位，不符合题目要求。正确答案聚焦于只改变P1.3位的状态。',
  },
  {
    id: 148,
    type: 'multiple-choice',
    questionText: '当P0口用作地址总线时，输出的是什么？',
    options: ['数据总线', '低8位地址', '高8位地址', '控制信号'],
    correctAnswer: '低8位地址',
    ka: '2.6',
    chapter: 2,
    explanation: 'P0口用作地址总线时输出低8位地址，因为P0口兼作低8位地址/数据总线。选项A数据总线错误，因为此时P0口不用于数据传输；选项C高8位地址错误，因为8051的高8位地址由其他总线提供；选项D控制信号错误，因为P0口在此情况下不用于控制信号输出。故正确答案为低8位地址。',
  },
  {
    id: 149,
    type: 'code-completion',
    questionText: '补全代码，检测P1.0是否为低电平。',
    code: `; 检测P1.0状态
___  P1.0, HIGH_LEVEL  ; 如果P1.0=1则跳转`,
    correctAnswer: 'JB',
    ka: '3.6',
    chapter: 3,
    explanation: '此代码段用于检测P1.0是否为低电平。JB指令是位跳转指令，用于检查SFR中指定位的值。如果P1.0位为1（即高电平），则跳转到标号HIGH_LEVEL处执行。如果P1.0位为0（即低电平），则继续执行后续指令。关键干扰项可能是JNB（跳转如果位不为1），这会错误地导致在P1.0为高电平时跳转，而不是低电平。代码聚焦于答案本身，即使用JB指令检查P1.0位。',
  },
  {
    id: 150,
    type: 'multiple-choice',
    questionText: 'P2口在访问外部存储器时输出什么信号？',
    options: ['数据信号', '低8位地址', '高8位地址', '控制信号'],
    correctAnswer: '高8位地址',
    ka: '2.6',
    chapter: 2,
    explanation: 'P2口在访问外部存储器时输出高8位地址。这是因为P2口作为地址总线的一部分，用于输出16位地址中的高8位。选项A的数据信号由P0口提供，选项B的低8位地址由P0口输出，选项D的控制信号通常由P3口或其他控制寄存器提供。因此，正确答案是C，高8位地址。',
  },

  // === 指令系统进阶题 ===
  {
    id: 151,
    type: 'multiple-choice',
    questionText: '指令CJNE A, #50H, NEXT的功能是什么？',
    options: ['比较A与50H，相等则跳转', '比较A与50H，不相等则跳转', '将50H送入A', '将A与50H相加'],
    correctAnswer: '比较A与50H，不相等则跳转',
    ka: '3.5',
    chapter: 3,
    explanation: 'CJNE A, #50H, NEXT指令的功能是进行A与立即数50H的比较。如果A不等于50H，则程序将跳转到标签NEXT指定的地址执行。选项A错误，因为它是相等时跳转；选项C错误，因为它是将立即数送入A；选项D错误，因为它是执行加法操作。正确答案B准确描述了指令的行为，即比较后不相等则跳转。干扰项可能在于对指令功能理解不够准确，导致误选。',
  },
  {
    id: 152,
    type: 'code-completion',
    questionText: '补全代码，实现累加器A的内容左移一位。',
    code: `; A寄存器左移一位
___  A`,
    correctAnswer: 'RL',
    ka: '3.4',
    chapter: 3,
    explanation: 'RL A把累加器A的8位循环左移一位:每位依次左移,最高位D7移回最低位D0,形成闭环,不经过进位位CY,也没有任何位被清零。例如A=81H(10000001B)执行后为03H。需要CY参与循环时用RLC A,需要纯移位且低位补0时8051没有专门指令,只能用RL A或加减法变通。',
  },
  {
    id: 153,
    type: 'multiple-choice',
    questionText: '指令SWAP A的功能是什么？',
    options: ['A的高4位和低4位交换', 'A与B寄存器交换', 'A的内容取反', 'A的内容清零'],
    correctAnswer: 'A的高4位和低4位交换',
    ka: '3.2',
    chapter: 3,
    explanation: 'SWAP A指令的功能是交换累加器A的高4位和低4位，因此正确答案是A。该指令不会影响累加器A的其他位。干扰项B的A与B寄存器交换是XCH指令的功能；C的A的内容取反是CPL指令的功能；D的A的内容清零是CLR指令的功能。这些选项与SWAP A指令的实际功能不符。',
  },
  {
    id: 154,
    type: 'code-completion',
    questionText: '补全代码，实现BCD码调整。',
    code: `; BCD加法调整
ADD A, R0    ; 两个BCD数相加
___          ; BCD调整`,
    correctAnswer: 'DA A',
    ka: '3.3',
    chapter: 3,
    explanation: 'DA A对BCD加法结果作十进制调整:若低4位大于9或AC=1,则加06H;若高4位大于9或CY=1,则再加60H,使结果恢复为合法BCD码。两个BCD数用普通ADD相加后必须紧跟DA A修正,否则结果按十六进制理解是错的。注意DA A只对加法有效,不能用于减法结果的修正。',
  },
  {
    id: 155,
    type: 'multiple-choice',
    questionText: '相对跳转指令的跳转范围是？',
    options: ['-128到+127字节', '-256到+255字节', '-64到+63字节', '-32到+31字节'],
    correctAnswer: '-128到+127字节',
    ka: '3.5',
    chapter: 3,
    explanation: '相对跳转指令的跳转范围是-128到+127字节，因为8051的相对跳转指令使用的是8位偏移量，可以表示从-128到+127的数值范围。选项A正确。干扰项分析：B. -256到+255字节：这个范围超出了8位立即数的表示范围，因此不正确。C. -64到+63字节：这个范围太小，不能覆盖8051程序中的所有跳转需求。D. -32到+31字节：这个范围同样太小，无法满足更广泛的跳转需求。',
  },

  // === 定时器/计数器进阶题 ===
  {
    id: 156,
    type: 'multiple-choice',
    questionText: '定时器工作在模式3时，定时器0被分成几个独立的定时器？',
    options: ['1个', '2个', '3个', '4个'],
    correctAnswer: '2个',
    ka: '6.2',
    chapter: 6,
    explanation: '模式3把定时器0拆成两个独立的8位定时器:TL0和TH0各自独立计数溢出,其中TL0沿用T0原有的控制位,TH0则借用定时器1的TR1和TF1,因此模式3下定时器1的运行控制被占用,通常只用作不需中断的波特率发生器。这是模式3的特殊价值:T0拆成两个,加上T1,相当于获得三个定时器。',
  },
  {
    id: 157,
    type: 'code-completion',
    questionText: '补全代码，设置定时器0工作在计数器模式。',
    code: `; T0工作在计数器模式
MOV TMOD, #___   ; 设置T0为计数器模式1`,
    correctAnswer: '05H',
    ka: '6.2',
    chapter: 6,
    explanation: 'TMOD低4位控制T0:GATE、C/T、M1、M0。计数器模式要求C/T=1,模式1要求M1M0=01,故低4位为0101,整个字节取05H(高4位T1保持0000)。注意01H与05H的差别就在C/T位:01H是定时器模式1(计机器周期),05H才是计数器模式1(计T0引脚外部脉冲),一字之差功能完全不同。',
  },
  {
    id: 158,
    type: 'multiple-choice',
    questionText: '定时器的计数脉冲来源可以是？',
    options: ['只能是内部时钟', '只能是外部脉冲', '内部时钟或外部脉冲', '只能是晶振'],
    correctAnswer: '内部时钟或外部脉冲',
    ka: '6.1',
    chapter: 6,
    explanation: '正确答案为C，内部时钟或外部脉冲。这是因为8051微控制器的定时器可以通过内部振荡器产生时钟信号，也可以通过外部引脚接收外部脉冲信号作为计数脉冲。选项A和B都过于绝对，而选项D提到的晶振是振荡器的一种，不能单独作为定时器的计数脉冲来源。',
  },
  {
    id: 159,
    type: 'code-completion',
    questionText: '补全代码，检查定时器1是否溢出。',
    code: `; 检查T1溢出标志
___  TF1, T1_OVERFLOW  ; 如果TF1=1则跳转`,
    correctAnswer: 'JB',
    ka: '6.2',
    chapter: 6,
    explanation: '此题中，JB指令用于判断位是否为1，如果TF1（TCON.7）为1，表示定时器1溢出，则跳转到标签T1_OVERFLOW。TF1是定时器1的溢出标志，而非TCON，因此选择JB TF1, T1_OVERFLOW是正确的。干扰项可能是使用错误的跳转指令或错误的标志位。',
  },
  {
    id: 160,
    type: 'multiple-choice',
    questionText: '在12MHz晶振下，定时器的计数频率是多少？',
    options: ['12MHz', '6MHz', '1MHz', '500KHz'],
    correctAnswer: '1MHz',
    ka: '6.1',
    chapter: 6,
    explanation: '正确答案为1MHz。在12MHz晶振下，8051的机器周期为12个振荡周期，因此计数频率为12MHz/12=1MHz。选项A、B、D均不符合8051的计数频率计算方式。选项A的12MHz是晶振频率，不是计数频率；选项B的6MHz与机器周期计算不符；选项D的500KHz是串口通信的波特率计算相关，与定时器计数频率无关。',
  },

  // === 中断系统进阶题 ===
  {
    id: 161,
    type: 'multiple-choice',
    questionText: '8051共有几个中断源？',
    options: ['3个', '4个', '5个', '6个'],
    correctAnswer: '5个',
    ka: '5.2.1',
    chapter: 5,
    explanation: '8051共有5个中断源:外部中断0、定时器0溢出、外部中断1、定时器1溢出和串行口中断(发送TI与接收RI合用一个中断源)。与之对应,IE中有5个中断允许位,IP中有5个优先级控制位,中断向量表有5个入口地址0003H~0023H。计数时特别注意串口的收发两个标志算同一个中断源,不要数成6个。',
  },
  {
    id: 162,
    type: 'code-completion',
    questionText: '补全代码，禁止所有中断。',
    code: `; 禁止所有中断
___  EA`,
    correctAnswer: 'CLR',
    ka: '5.2',
    chapter: 5,
    explanation: 'CLR EA把总中断允许位清零,一步禁止所有中断响应。EA是IE寄存器的最高位(IE.7),相当于中断系统的总开关:无论各中断源的允许位如何设置,只要EA=0,CPU一律不响应。注意CLR是位操作指令,操作数是EA这个位,不能写成CLR IE;若要恢复,用SETB EA重新打开总开关。',
  },
  {
    id: 163,
    type: 'multiple-choice',
    questionText: '中断服务程序的入口地址是固定的吗？',
    options: ['是，由硬件决定', '否，可以任意设置', '部分固定，部分可设置', '由软件完全决定'],
    correctAnswer: '是，由硬件决定',
    ka: '5.3',
    chapter: 5,
    explanation: '中断服务程序入口地址由硬件固定,这就是中断向量表:外部中断0为0003H、定时器0为000BH、外部中断1为0013H、定时器1为001BH、串行口为0023H,不能由软件更改。各入口之间只隔8字节,放不下完整服务程序,所以通常在入口放一条LJMP跳转到真正的服务程序。记住\'外0、定0、外1、定1、串口\'的顺序加3、加8的规律即可。',
  },
  {
    id: 164,
    type: 'code-completion',
    questionText: '补全代码，设置串口中断为高优先级。',
    code: `; 设置串口中断优先级
___  PS`,
    correctAnswer: 'SETB',
    ka: '5.2',
    chapter: 5,
    explanation: '串口中断优先级由IP寄存器的PS位控制，PS=1表示高优先级，PS=0表示低优先级。在代码中，使用SETB指令将PS位置1，从而设置串口中断为高优先级。',
  },
  {
    id: 165,
    type: 'multiple-choice',
    questionText: '当同时有多个同优先级中断请求时，CPU如何处理？',
    options: ['随机选择', '按中断号顺序', '按默认优先级顺序', '拒绝所有中断'],
    correctAnswer: '按默认优先级顺序',
    ka: '5.2',
    chapter: 5,
    explanation: '正确答案为C，按默认优先级顺序。这是因为8051微控制器在处理同优先级中断时，会根据中断向量表中定义的优先级顺序来响应，而不是随机选择或按中断号顺序。选项A和B描述的处理方式不符合8051的中断处理机制。选项D拒绝所有中断也不是8051的处理方式，它只会忽略当前优先级以下的中断。',
  },

  // === LED动态扫描进阶题 ===
  {
    id: 166,
    type: 'multiple-choice',
    questionText: 'LED数码管动态扫描的扫描频率通常应该大于多少？',
    options: ['10Hz', '25Hz', '50Hz', '100Hz'],
    correctAnswer: '50Hz',
    ka: '8.1',
    chapter: 8,
    explanation: '正确答案为50Hz，因为动态扫描的目的是为了减少LED数码管的功耗，同时避免人眼看到闪烁。扫描频率过高或过低都会影响显示效果。频率过低会导致闪烁，而频率过高虽然不会闪烁，但可能会因为人眼视觉暂留效应而无法分辨。50Hz是常见的标准频率，能有效平衡显示效果和功耗。干扰项A、B、D的频率要么过低要么过高，不适合动态扫描的需求。',
  },
  {
    id: 167,
    type: 'code-completion',
    questionText: '补全代码，显示数字"8"的段码。',
    code: `; 显示数字8
MOV P0, #___H   ; 7段数码管段码`,
    correctAnswer: '7F',
    ka: '8.1',
    chapter: 8,
    explanation: '共阴数码管显示8需要点亮全部七段,段码为7FH(01111111B,不含小数点)。对比记忆:3FH是0(亮a~f六段)、06H是1、5BH是2、6DH是5。若用共阳数码管则取反码80H。段码表要记牢,注意区分共阴共阳两套。',
  },
  {
    id: 168,
    type: 'multiple-choice',
    questionText: '共阴极数码管和共阳极数码管的主要区别是什么？',
    options: ['显示亮度不同', '段码定义相反', '功耗不同', '响应速度不同'],
    correctAnswer: '段码定义相反',
    ka: '8.1',
    chapter: 8,
    explanation: '两种数码管的公共端相反,因此驱动电平和段码都互为反码:共阴极公共端接地,段线加高电平点亮,段码\'1\'为有效;共阳极公共端接VCC,段线加低电平点亮,段码\'0\'为有效,所以同一段形在两种管子上的段码正好按位取反。亮度、功耗、响应速度差异不是本质区别。',
  },
  {
    id: 169,
    type: 'code-completion',
    questionText: '补全代码，实现8位数码管全部熄灭。',
    code: `; 熄灭所有数码管（共阴极，位选低电平有效，与第4位选通0F7H的约定一致）
MOV P2, #___H   ; 位选全部关闭`,
    correctAnswer: 'FF',
    ka: '8.1',
    chapter: 8,
    explanation: '共阴极数码管位选低电平有效，全部置1即全部熄灭；若经反相驱动则极性相反，题目已注明直接驱动。',
  },
  {
    id: 170,
    type: 'multiple-choice',
    questionText: '在LED点阵显示中，行扫描和列扫描的作用是什么？',
    options: ['都是选择显示位置', '行选择，列控制亮灭', '列选择，行控制亮灭', '行列都控制亮灭'],
    correctAnswer: '行选择，列控制亮灭',
    ka: '8.1',
    chapter: 8,
  },

  // === 矩阵键盘扫描进阶题 ===
  {
    id: 171,
    type: 'multiple-choice',
    questionText: '4×4矩阵键盘需要占用多少个I/O口线？',
    options: ['4根', '6根', '8根', '16根'],
    correctAnswer: '8根',
    ka: '8.2',
    chapter: 8,
    explanation: '正确答案为8根。因为4×4矩阵键盘需要4行和4列，每行和每列都需要一个I/O口线进行控制。所以总共需要4行+4列=8根I/O口线。选项A、B、D均不符合矩阵键盘的连接需求。',
  },
  {
    id: 172,
    type: 'code-completion',
    questionText: '补全代码，扫描矩阵键盘的第一行。',
    code: `; 扫描第一行
MOV P1, #___H   ; 第一行输出低电平，其他行高电平`,
    correctAnswer: 'FE',
    ka: '8.2',
    chapter: 8,
    explanation: '正确答案为FE。这是因为扫描矩阵键盘的第一行需要输出低电平，而P1口的其他位应输出高电平。在P1口，低电平对应二进制的0，高电平对应1。因此，要使第一行输出低电平，其他行输出高电平，应将P1口设置为1111 1110，即十六进制的FE。干扰项可能是FF（所有位都为高电平）或00（所有位都为低电平），这些选项不符合扫描矩阵键盘的行扫描逻辑。',
  },
  {
    id: 173,
    type: 'multiple-choice',
    questionText: '矩阵键盘扫描中，为什么要进行按键消抖？',
    options: ['提高扫描速度', '消除机械抖动', '节省功耗', '增加按键寿命'],
    correctAnswer: '消除机械抖动',
    ka: '8.2',
    chapter: 8,
    explanation: '按键消抖的目的是消除机械抖动，因为当按键被按下或释放时，由于机械结构的原因，会产生一系列的快速振动，导致电平信号不稳定。这种不稳定信号会被微控制器错误地识别为多次按键动作。因此，通过消抖处理，可以确保每次按键动作只被识别一次，从而提高系统的稳定性和可靠性。选项A提高扫描速度、C节省功耗和D增加按键寿命虽然与键盘操作有关，但不是按键消抖的直接原因。选项B“消除机械抖动”是进行按键消抖的根本目的。干扰项A、C、D的错误在于它们没有直接指出消抖的根本原因，而是涉及了其他可能的副作用或效果。',
  },
  {
    id: 174,
    type: 'code-completion',
    questionText: '补全代码，检测矩阵键盘是否有按键按下。',
    code: `; 检测是否有按键按下
MOV P1, #0F0H   ; 行线(P1.3-P1.0)输出0，列线(P1.7-P1.4)置1输入
MOV A, P1
___  A, #0F0H, KEY_DOWN   ; 列线不全为1则有键按下
; 无键按下
RET
KEY_DOWN:`,
    correctAnswer: 'CJNE',
    ka: '8.2',
    chapter: 8,
    explanation: 'CJNE A,#data,rel 为三操作数指令，A≠0F0H 说明有列线被拉低，即有键按下。',
  },
  {
    id: 175,
    type: 'multiple-choice',
    questionText: '键盘扫描程序中，延时消抖的时间通常是多少？',
    options: ['1-5ms', '10-20ms', '50-100ms', '200-500ms'],
    correctAnswer: '10-20ms',
    ka: '8.2',
    chapter: 8,
    explanation: '正确答案为B. 10-20ms。这是因为键盘扫描程序中的延时消抖时间需要足够长以消除按键抖动，但又不能过长以免影响用户体验。1-5ms的时间太短，可能无法完全消除抖动；50-100ms和200-500ms的时间过长，会导致按键响应迟缓。因此，10-20ms是较为合适的消抖时间。干扰项A、C、D的时间长度要么过短，要么过长，不符合实际需求。',
  },

  // === 串行通信进阶题 ===
  {
    id: 176,
    type: 'multiple-choice',
    questionText: '8051串口工作在模式0时的特点是什么？',
    options: ['异步通信', '同步通信', '9位数据', '可变波特率'],
    correctAnswer: '同步通信',
    ka: '7.2',
    chapter: 7,
    explanation: '模式0下，8051串口工作特点为同步通信，即数据传输时，发送和接收双方使用同一个时钟信号。选项A异步通信错误，因为异步通信不需要共同的时钟信号；选项C 9位数据错误，因为模式0下数据为8位；选项D可变波特率错误，因为模式0的波特率是固定的。正确答案为同步通信，这是模式0的核心特点。',
  },
  {
    id: 177,
    type: 'code-completion',
    questionText: '补全代码，等待串口发送完成。',
    code: `; 等待发送完成
WAIT_SEND:
___  TI, SEND_OK   ; 检查发送中断标志
SJMP WAIT_SEND
SEND_OK:
CLR TI`,
    correctAnswer: 'JB',
    ka: '7.3',
    chapter: 7,
    explanation: '该代码段用于等待串口发送完成。使用JB（Jump if Bit）指令检查TI（发送中断标志）位，如果TI为1，则表示发送完成，程序跳转到SEND_OK标签处执行。如果TI为0，则程序继续循环等待。因此，正确答案是JB，它是一个位跳转指令，用于检查TI位是否为1。干扰项可能是JNB（Jump if Not Bit），它会在TI为0时跳转，这与题意不符。补全题聚焦于答案本身的机制，即使用JB指令检查TI位。',
  },
  {
    id: 178,
    type: 'multiple-choice',
    questionText: '串口模式2和模式3的数据位数分别是多少？',
    options: ['8位和8位', '9位和9位', '8位和9位', '9位和8位'],
    correctAnswer: '9位和9位',
    ka: '7.2',
    chapter: 7,
    explanation: '模式2和模式3的数据位都是9位:8个数据位加1个可编程第9位(TB8发送/RB8接收,常用于奇偶校验或多机通信地址标志)。加上起始位和停止位,一帧共11位。模式1则是8位数据、一帧10位。第9位数据位是模式2/3区别于模式1的关键,波特率方面模式2固定、模式3可变。',
  },
  {
    id: 179,
    type: 'code-completion',
    questionText: '补全代码，设置串口工作在模式3。',
    code: `; 串口模式3设置（多机通信从机，允许接收）
MOV SCON, #___H   ; SM0=1, SM1=1, SM2=1, REN=1，其余位为0`,
    correctAnswer: 'F0',
    ka: '7.2',
    chapter: 7,
    explanation: 'SCON 位序 SM0 SM1 SM2 REN TB8 RB8 TI RI，1111 0000B=F0H。',
  },
  {
    id: 180,
    type: 'multiple-choice',
    questionText: '在串行通信中，校验位的作用是什么？',
    options: ['提高传输速度', '检测传输错误', '同步数据', '控制流量'],
    correctAnswer: '检测传输错误',
    ka: '7.1',
    chapter: 7,
    explanation: '校验位的作用是检测传输错误。选项A提高传输速度与校验位无关，校验位并不直接影响数据传输速率；选项C同步数据是时钟的作用，而非校验位；选项D控制流量通常由流量控制协议如XON/XOFF实现，而非校验位。因此，正确答案为B。干扰项A、C、D的错误在于它们描述的功能并非校验位的主要作用。',
  },

  // === ADC应用进阶题 ===
  {
    id: 181,
    type: 'multiple-choice',
    questionText: '8位ADC的分辨率是多少？',
    options: ['1/128', '1/256', '1/512', '1/1024'],
    correctAnswer: '1/256',
    ka: '8.3',
    chapter: 8,
    explanation: '正确答案为1/256，因为ADC0809是8位模数转换器，意味着它可以将模拟信号转换为8位二进制数。8位二进制数可以表示256个不同的值，因此其分辨率是输入范围除以256。选项A、C、D分别对应的是1/128、1/512、1/1024，这些选项的分辨率都低于8位ADC的实际分辨率。干扰项A、C、D的错误在于它们未能正确反映8位ADC的分辨率。',
  },
  {
    id: 182,
    type: 'code-completion',
    questionText: '补全代码，启动ADC0809的转换。',
    code: `; 启动ADC转换
SETB ALE     ; 地址锁存
CLR ALE
___  START   ; 启动转换
CLR START`,
    correctAnswer: 'SETB',
    ka: '8.3',
    chapter: 8,
    explanation: '启动ADC0809转换时，首先需要通过START引脚发送一个上升沿信号。在代码中，已经通过SETB ALE设置了地址锁存使能，然后CLR ALE释放地址锁存。接下来，应该通过SETB START来产生一个上升沿信号，从而启动ADC转换。因此，空缺处应填入SETB START。干扰项可能是CLR START，但CLR START会产生一个下降沿，这与启动转换所需的上升沿信号相反。',
  },
  {
    id: 183,
    type: 'multiple-choice',
    questionText: 'ADC转换时间主要取决于什么？',
    options: ['输入电压', '参考电压', '时钟频率', '温度'],
    correctAnswer: '时钟频率',
    ka: '8.3',
    chapter: 8,
    explanation: '正确答案为时钟频率，因为ADC转换时间与CPU的时钟频率直接相关。时钟频率越高，转换速度越快。输入电压、参考电压和温度虽然影响ADC的精度，但不是决定转换时间的主要因素。选项A、B和D作为干扰项，它们与转换速度无直接关系，因此是错误的。',
  },
  {
    id: 184,
    type: 'code-completion',
    questionText: '补全代码，等待ADC转换完成。',
    code: `; 等待转换完成
WAIT_EOC:
___  EOC, READ_data   ; 检查转换结束信号
SJMP WAIT_EOC`,
    correctAnswer: 'JB',
    ka: '8.3',
    chapter: 8,
    explanation: '此代码段用于等待ADC转换完成。在8051微控制器中，ADC转换完成时，EOC（End of Conversion）标志位会被置位。使用JB（Jump if Bit is Set）指令可以检查EOC标志位是否被置位。如果EOC标志位被置位（即转换完成），则跳转到标签“READ_data”处执行后续操作。关键干扰项可能是使用JNB（Jump if Bit is Not Set）指令，它会检查EOC标志位是否未被置位，这与题目要求相反。因此，正确答案是使用JB指令来等待EOC标志位被置位。',
  },
  {
    id: 185,
    type: 'multiple-choice',
    questionText: '在温度测量系统中，通常需要进行什么处理？',
    options: ['只需ADC转换', 'ADC转换+线性化', 'ADC转换+滤波', 'ADC转换+线性化+滤波'],
    correctAnswer: 'ADC转换+线性化+滤波',
    ka: '8.4',
    chapter: 8,
    explanation: '正确答案为D，因为温度测量系统不仅需要将温度传感器的模拟信号通过ADC转换成数字信号，还需要进行线性化处理以消除传感器响应的非线性误差，最后通过滤波处理去除测量过程中的噪声，确保测量结果的准确性和稳定性。选项A仅考虑了转换过程，而选项B和C分别缺少了线性化或滤波步骤，不足以满足实际应用中对测量精度和稳定性的要求。',
  },

  // === 综合应用题 ===
  {
    id: 186,
    type: 'multiple-choice',
    questionText: '设计一个数字时钟系统，主要需要哪些功能模块？',
    options: ['定时器+数码管', '定时器+数码管+键盘', '定时器+数码管+键盘+存储器', '所有功能模块'],
    correctAnswer: '定时器+数码管+键盘+存储器',
    ka: '9.1',
    chapter: 9,
  },
  {
    id: 187,
    type: 'code-completion',
    questionText: '经典8051片内没有看门狗，需外接看门狗芯片（如MAX813L，WDI接WDT_PIN）。补全代码，输出一个喂狗脉冲。',
    code: `; 外部看门狗喂狗
WATCHDOG_FEED:
___  WDT_PIN   ; 输出脉冲喂狗
CALL DELAY_1MS
CLR WDT_PIN
RET`,
    correctAnswer: 'SETB',
    ka: '2.5.3',
    chapter: 2,
    explanation: '在喂狗脉冲的生成过程中，首先需要将WDT_PIN置高，即使用SETB指令来设置WDT_PIN为高电平，产生一个脉冲。然后调用一个延时函数DELAY_1MS来维持这个高电平状态一段时间，确保看门狗芯片能够检测到这个脉冲。之后，使用CLR指令将WDT_PIN清零，结束喂狗脉冲。因此，正确答案是SETB WDT_PIN。干扰项可能是直接使用MOV指令，但MOV指令不会改变WDT_PIN的状态，无法实现喂狗功能。',
  },
  {
    id: 188,
    type: 'multiple-choice',
    questionText: '系统方案设计阶段，为提高多传感器采集的可靠性，应优先采取哪项措施？',
    options: ['只提高采样频率', '定义校验、异常值处理和冗余策略', '只增加存储容量', '取消传感器状态检查'],
    correctAnswer: '定义校验、异常值处理和冗余策略',
    ka: '9.1.2',
    chapter: 9,
  },
  {
    id: 189,
    type: 'code-completion',
    questionText: '8051复位后PC=0000H。补全复位入口的伪指令地址，使复位后先跳过中断向量区再进入主程序。',
    code: `ORG ___H        ; 复位入口
    LJMP MAIN
ORG 0030H       ; 主程序避开 0003H–0023H 中断向量区
MAIN:`,
    correctAnswer: '0000',
    ka: '2.5',
    chapter: 2,
    explanation: '复位使PC=0000H、SP=07H、各SFR回到初值。注意：在程序里执行 LJMP 0000H 并不等同于硬件复位——SFR不会恢复初值，若在中断服务程序中跳转，中断优先级状态也不会被清除。',
  },
  {
    id: 190,
    type: 'multiple-choice',
    questionText: '对具有明确截止时间的实时控制系统，性能测试时首先要核对哪项指标？',
    options: ['处理速度', '存储容量', '响应时间', '功耗'],
    correctAnswer: '响应时间',
    ka: '9.3.4',
    chapter: 9,
  },

  // === 高级应用题 ===
  {
    id: 191,
    type: 'multiple-choice',
    questionText: '系统软件按“采集—判断—执行”拆分为独立模块，主要工程目的是什么？',
    options: ['降低模块耦合，便于独立测试与联调', '提高晶振频率', '增加存储器容量', '取消软硬件接口定义'],
    correctAnswer: '降低模块耦合，便于独立测试与联调',
    ka: '9.1.4',
    chapter: 9,
  },
  {
    id: 192,
    type: 'code-completion',
    questionText: '补全主循环代码，按模块顺序调用采集、控制和显示任务。',
    code: `; 模块化主循环
MAIN_LOOP:
LCALL SAMPLE_TASK
LCALL CONTROL_TASK
___ DISPLAY_TASK
SJMP MAIN_LOOP`,
    correctAnswer: 'LCALL',
    ka: '9.1.4',
    chapter: 9,
  },
  {
    id: 193,
    type: 'multiple-choice',
    questionText: '在通信协议设计中，帧头的主要作用是什么？',
    options: ['数据校验', '帧同步', '错误纠正', '流量控制'],
    correctAnswer: '帧同步',
    ka: '7.4',
    chapter: 7,
    explanation: '帧头的主要作用是帧同步，确保接收端能够正确识别数据帧的开始和结束。选项A数据校验、C错误纠正和D流量控制虽然也是通信协议中的重要功能，但它们不是帧头的主要作用。数据校验通常由校验和或CRC实现，错误纠正可能涉及更复杂的协议，而流量控制则与数据传输速率的管理相关。因此，帧头的主要功能是B帧同步。',
  },
  {
    id: 194,
    type: 'code-completion',
    questionText: '补全代码，实现CRC校验计算。',
    code: `; CRC校验计算
CRC_CALC:
MOV A, DATA
XRL A, CRC_REG    ; 异或运算
___  A            ; 循环左移
MOV CRC_REG, A
RET`,
    correctAnswer: 'RL',
    ka: '7.4',
    chapter: 7,
    explanation: 'RL A把累加器循环左移一位:各位依次左移,最高位D7绕回最低位D0,不经过进位位CY,也没有位被丢弃。CRC计算中常用移位加异或逐步处理各位,此处用RL A实现逐位推进。注意区分RL A与RLC A:后者才经过CY循环,若CRC算法要求补0移位,需先CLR C再用RLC A,或配合使用ANL等指令掩掉高位。',
  },
  {
    id: 195,
    type: 'multiple-choice',
    questionText: '在8051应用中，降低运行功耗并在空闲时节能的方法有哪些？',
    options: ['降低时钟频率', '进入空闲或掉电模式', '减少无效轮询', '以上都是'],
    correctAnswer: '以上都是',
    ka: '2.7',
    chapter: 2,
    explanation: '正确答案为“以上都是”。降低时钟频率可以减少功耗，进入空闲或掉电模式可以进一步降低功耗，减少无效轮询可以避免不必要的操作，从而节能。这些方法都是8051应用中降低运行功耗并在空闲时节能的有效手段。干扰项中，单独的A、B、C选项虽然也是降低功耗的方法，但它们没有涵盖所有可能的方法，因此不是最全面的答案。',
  },
  {
    id: 196,
    type: 'code-completion',
    questionText: '补全代码，进入低功耗模式。',
    code: `; 进入空闲模式
MOV PCON, #___H   ; 设置IDL位`,
    correctAnswer: '01',
    ka: '2.7',
    chapter: 2,
    explanation: '进入空闲模式要把PCON寄存器的IDL位(bit0)置1,即写入01H。PCON地址87H,但它不可位寻址,只能字节操作,所以用MOV PCON,#01H整体写入,且与串口的SMOD位(bit7)无关、互不影响。空闲模式下CPU停止取指但中断系统保持工作,任何中断均可唤醒,适合等待事件时节能;掉电模式则用PD位(bit1)。注意IDL与PSW毫无关系。',
  },
  {
    id: 197,
    type: 'multiple-choice',
    questionText: '在多任务系统中，任务调度的基本原则是什么？',
    options: ['先来先服务', '优先级调度', '时间片轮转', '根据系统需求选择'],
    correctAnswer: '根据系统需求选择',
    ka: '9.1.4',
    chapter: 9,
  },
  {
    id: 198,
    type: 'code-completion',
    questionText: '补全代码，实现任务状态切换。',
    code: `; 任务状态切换
TASK_SWITCH:
PUSH ACC
PUSH PSW
; 保存当前任务状态
___  SCHEDULER     ; 长调用任务调度器
POP PSW
POP ACC
RET`,
    correctAnswer: 'LCALL',
    ka: '9.1.4',
    chapter: 9,
    explanation: '8051 子程序调用只有 ACALL（2KB页内）和 LCALL（64KB全程），CALL 不是指令集中的指令。',
  },
  {
    id: 199,
    type: 'multiple-choice',
    questionText: '在系统调试中，最有效的调试方法是什么？',
    options: ['单步执行', '断点调试', '逻辑分析仪', '综合使用多种方法'],
    correctAnswer: '综合使用多种方法',
    ka: '9.3.3',
    chapter: 9,
  },
  {
    id: 200,
    type: 'code-completion',
    questionText: '补全代码，实现系统自检功能。',
    code: `; 系统自检（约定：各测试子程序通过时 SETB C，失败时 CLR C）
SELF_TEST:
LCALL RAM_TEST     ; RAM测试
JNC TEST_FAIL
LCALL ROM_TEST     ; ROM测试
JNC TEST_FAIL
LCALL IO_TEST      ; I/O测试
___  TEST_OK       ; C=1 说明最后一项也通过
TEST_FAIL:
MOV A, #0FFH       ; 测试失败标志
RET
TEST_OK:
MOV A, #00H        ; 测试成功标志
RET`,
    correctAnswer: 'JC',
    ka: '9.3.5',
    chapter: 9,
    explanation: '按约定子程序通过时 C=1，JC rel 在 CY=1 时转移到 TEST_OK。',
  },

  // ---- CH7 串行通信 (扩充) ----------------------------------------------
  // 每题的 ka 字段对应 src/lib/knowledge-points.ts 中的节点 id；
  // 题面与答案均直接基于该节点 description 字段所述事实。
  {
    id: 201,
    type: 'multiple-choice',
    questionText: '相比并行通信，串行通信最主要的优势是什么？',
    options: ['传输速度更快', '传输距离更远、连线更少', '抗噪声能力更强', '硬件电路最简单'],
    correctAnswer: '传输距离更远、连线更少',
    ka: '7.1',
    chapter: 7,
    explanation: '串行通信相比并行通信的主要优势在于传输距离更远、连线更少。这是因为串行通信只需要一对线即可完成数据传输，而并行通信则需要多条线来同时传输多个数据位，导致连线复杂且成本高。虽然并行通信在传输速度上可能更快，但题目中强调的是“最主要的优势”，因此选项A不正确。抗噪声能力和硬件电路的复杂性并不是串行通信的主要优势，因此选项C和D也不正确。关键干扰项是A，因为虽然串行通信的传输速度可能不如并行通信，但题目问的是“最主要的优势”，串行通信在连线上的优势更为显著。',
  },
  {
    id: 202,
    type: 'multiple-choice',
    questionText: '异步通信的数据帧中，下列哪一项不是必须的？',
    options: ['起始位', '数据位', '停止位', '同步时钟线'],
    correctAnswer: '同步时钟线',
    ka: '7.1',
    chapter: 7,
    explanation: '同步时钟线不是异步通信数据帧中必须的。在异步通信中，数据帧通常包含起始位、数据位和停止位，这些用于同步数据传输。同步时钟线则是用于同步通信，它不是异步通信的组成部分。选项A、B和C都是异步通信数据帧的必要元素，而选项D的同步时钟线则属于同步通信的范畴。',
  },
  {
    id: 203,
    type: 'multiple-choice',
    questionText: '波特率的定义是什么？',
    options: ['每秒传输的字节数', '每秒传输的位数（包括起止位）', '每秒传输的字符数', '每秒传输的有效数据位数'],
    correctAnswer: '每秒传输的位数（包括起止位）',
    ka: '7.1',
    chapter: 7,
    explanation: '波特率是指每秒传输的位数，包括起始位、数据位和停止位。选项A描述的是每秒传输的字节数，这通常指的是比特率；选项C描述的是每秒传输的字符数，而字符数通常小于或等于波特率，因为每个字符可能包含多个位（如起始位、数据位和停止位）。选项D描述的是每秒传输的有效数据位数，这通常指的是数据传输速率，但不包括起止位。因此，正确答案是B，每秒传输的位数（包括起止位）。干扰项A、C和D的错误在于它们没有包含起止位，而波特率定义中明确包括了这些位。',
  },
  {
    id: 204,
    type: 'multiple-choice',
    questionText: '通信双方可以同时收发数据的工作模式称为？',
    options: ['单工', '半双工', '全双工', '广播'],
    correctAnswer: '全双工',
    ka: '7.1',
    chapter: 7,
    explanation: '全双工模式允许通信双方同时进行数据的发送和接收，因此正确答案是C.全双工。选项A单工仅允许数据在一个方向上传输，选项B半双工允许数据在两个方向上传输，但同一时间只能在一个方向上传输，选项D广播则是指向多个接收者的单工通信。全双工模式的关键在于同时双向传输数据的能力，这是与单工和半双工模式的主要区别。',
  },
  {
    id: 205,
    type: 'multiple-choice',
    questionText: '89C51串口控制寄存器 SCON 中，REN 位的作用是？',
    options: ['选择串口工作模式', '允许串口接收使能', '发送中断请求标志', '接收中断请求标志'],
    correctAnswer: '允许串口接收使能',
    ka: '7.2',
    chapter: 7,
    explanation: '正确答案为B，允许串口接收使能。SCON寄存器中的REN位用于控制串口接收功能。当REN位被置1时，允许串口接收数据；当REN位被清0时，禁止接收数据。其他选项中，A选项错误，因为SCON寄存器中的SM0和SM1位用于选择串口工作模式；C和D选项错误，因为串口发送中断请求标志和接收中断请求标志分别由TI和RI位表示。',
  },
  {
    id: 206,
    type: 'multiple-choice',
    questionText: '关于 SBUF 寄存器的描述，正确的是？',
    options: ['只能用于发送数据', '只能用于接收数据', '物理上是同一寄存器，发送和接收共用', '物理上是两个独立寄存器，分别用于发送和接收'],
    correctAnswer: '物理上是两个独立寄存器，分别用于发送和接收',
    ka: '7.2',
    chapter: 7,
    explanation: '正确答案为D。SBUF寄存器在物理上是两个独立的寄存器，一个用于串口发送，另一个用于串口接收。选项A和B错误，因为SBUF并非仅用于发送或接收。选项C错误，因为SBUF并非同一物理寄存器，而是两个不同的寄存器。',
  },
  {
    id: 207,
    type: 'multiple-choice',
    questionText: '89C51 串口的标准波特率通常使用哪个定时器、哪种工作模式产生？',
    options: ['T0 模式 0', 'T0 模式 1', 'T1 模式 2（自动重装）', 'T1 模式 3'],
    correctAnswer: 'T1 模式 2（自动重装）',
    ka: '7.2',
    chapter: 7,
    explanation: '串口波特率发生器固定使用定时器1的模式2(8位自动重装):溢出时TH1的初值自动装回TL1,无需软件干预,波特率稳定无累积误差,初值按256-fosc/(384×波特率)(SMOD=0)计算,11.0592MHz晶振下常用波特率均能整除。模式0/1需软件重装,中断延迟会造成波特率抖动;模式3是T0的拆分模式,与T1无关,T1在方式3下只是停止计数。',
  },
  {
    id: 208,
    type: 'multiple-choice',
    questionText: '采用查询方式发送一字节数据后，软件应做什么处理？',
    options: ['等待 RI 置 1 后清零', '等待 TI 置 1 后清零', '直接写下一字节即可', '禁止串口中断'],
    correctAnswer: '等待 TI 置 1 后清零',
    ka: '7.3',
    chapter: 7,
    explanation: '正确答案为B，等待TI置1后清零。这是因为TI（发送中断标志）在发送数据完成时由硬件自动置1，表示发送完成。若不清零，TI将一直保持为1，导致无法检测到下一次发送中断。选项A错误，因为RI（接收中断标志）与发送无关；选项C错误，因为直接写下一字节会导致未完成的数据发送；选项D错误，因为禁止串口中断会阻止所有串口操作的中断，而不仅仅是发送操作。',
  },
  {
    id: 209,
    type: 'multiple-choice',
    questionText: 'RS-232 通信中，常用 MAX232 芯片的主要作用是？',
    options: ['提高波特率', '电平转换（TTL ↔ RS-232）', '增强抗干扰', '实现全双工'],
    correctAnswer: '电平转换（TTL ↔ RS-232）',
    ka: '7.4',
    chapter: 7,
  },
  {
    id: 210,
    type: 'multiple-choice',
    questionText: 'RS-485 相比 RS-232 最主要的特点是？',
    options: ['传输距离更短', '使用差分信号传输，抗干扰强、距离远，支持多机通信', '只支持单工通信', '完全替代 SPI 协议'],
    correctAnswer: '使用差分信号传输，抗干扰强、距离远，支持多机通信',
    ka: '7.4',
    chapter: 7,
  },
  {
    id: 211,
    type: 'multiple-choice',
    questionText: 'SPI 协议的四根标准信号线是？',
    options: ['SDA / SCL / VCC / GND', 'TX / RX / CTS / RTS', 'MOSI / MISO / SCK / CS', 'D+ / D- / VBUS / GND'],
    correctAnswer: 'MOSI / MISO / SCK / CS',
    ka: '7.4',
    chapter: 7,
    explanation: '正确答案为C.MOSI / MISO / SCK / CS。SPI协议使用MOSI（主设备输出，从设备输入）和MISO（主设备输入，从设备输出）进行数据双向传输，SCK（时钟信号）同步数据传输，CS（片选信号）用于选择从设备。选项A中的SDA/SCL是I2C协议的信号线，选项B中的TX/RX/CTS/RTS是串口通信的信号线，选项D中的D+/D-是USB协议的信号线。',
  },
  {
    id: 212,
    type: 'multiple-choice',
    questionText: 'I2C 总线只用两根信号线，分别是？',
    options: ['MOSI 和 MISO', 'TX 和 RX', 'SDA 和 SCL', 'D+ 和 D-'],
    correctAnswer: 'SDA 和 SCL',
    ka: '7.4',
    chapter: 7,
    explanation: '正确答案为SDA和SCL。这是因为I2C总线是一种串行通信协议，使用两根信号线进行数据传输。SDA（Serial Data）用于数据传输，SCL（Serial Clock）用于同步时钟。选项A和B中的MOSI、MISO、TX和RX是SPI总线的信号线，而选项D中的D+和D-是USB总线的信号线，因此它们都不符合I2C总线的信号线配置。',
  },

  // ---- CH10 前沿应用 (扩充) --------------------------------------------
  {
    id: 213,
    type: 'multiple-choice',
    questionText: 'ESP8266 模块通常通过什么接口与单片机通信？',
    options: ['SPI', 'I2C', '串口（UART）+ AT 指令', '直接连 P0 口并行总线'],
    correctAnswer: '串口（UART）+ AT 指令',
    ka: '10.1',
    chapter: 10,
  },
  {
    id: 214,
    type: 'multiple-choice',
    questionText: 'HC-05 蓝牙模块的"透传"含义是？',
    options: ['加密透明的数据传输', '不修改数据内容，串口数据直接通过蓝牙转发', '只能透传 ASCII 字符', '仅在主从配对成功后能传'],
    correctAnswer: '不修改数据内容，串口数据直接通过蓝牙转发',
    ka: '10.1',
    chapter: 10,
  },
  {
    id: 215,
    type: 'multiple-choice',
    questionText: 'LoRa 通信技术最突出的特点是？',
    options: ['超高速率短距离传输', '低功耗、远距离、低速率', '高功耗大带宽', '需要持续电源不能电池供电'],
    correctAnswer: '低功耗、远距离、低速率',
    ka: '10.1',
    chapter: 10,
  },
  {
    id: 216,
    type: 'multiple-choice',
    questionText: 'MQTT 协议采用的通信模型是？',
    options: ['客户端/服务器请求-响应', '点对点直连', '发布 / 订阅（Publish/Subscribe）', '广播'],
    correctAnswer: '发布 / 订阅（Publish/Subscribe）',
    ka: '10.1',
    chapter: 10,
  },
  {
    id: 217,
    type: 'multiple-choice',
    questionText: 'NB-IoT 属于哪一类无线技术？',
    options: ['短距离高速通信', '低功耗广域网（LPWAN）', '工业以太网', '可见光通信'],
    correctAnswer: '低功耗广域网（LPWAN）',
    ka: '10.1',
    chapter: 10,
  },
  {
    id: 218,
    type: 'multiple-choice',
    questionText: 'TinyML 主要解决的问题是？',
    options: ['在云端服务器训练大模型', '在资源受限的微控制器上部署机器学习推理', '替代所有传统算法', '降低 PC 的算力需求'],
    correctAnswer: '在资源受限的微控制器上部署机器学习推理',
    ka: '10.2',
    chapter: 10,
  },
  {
    id: 219,
    type: 'multiple-choice',
    questionText: '边缘计算相比把数据全部上传云端处理，主要优势是？',
    options: ['完全替代云端', '降低传输延迟、节约带宽、保护本地数据隐私', '硬件成本更高', '只适合视频处理'],
    correctAnswer: '降低传输延迟、节约带宽、保护本地数据隐私',
    ka: '10.2',
    chapter: 10,
  },
  {
    id: 220,
    type: 'multiple-choice',
    questionText: 'RISC-V 指令集架构的核心特点是？',
    options: ['闭源商业架构，需付授权费', '开源、模块化、精简指令集', '仅适用于桌面 CPU', '不能用于 MCU'],
    correctAnswer: '开源、模块化、精简指令集',
    ka: '10.3',
    chapter: 10,
  },
  {
    id: 221,
    type: 'multiple-choice',
    questionText: '下列哪款是国产基于 RISC-V 架构的微控制器？',
    options: ['STM32F103', 'AT89C51', '兆易 GD32V 系列', 'ATmega328'],
    correctAnswer: '兆易 GD32V 系列',
    ka: '10.3',
    chapter: 10,
  },
  {
    id: 222,
    type: 'multiple-choice',
    questionText: '相比 8051，RISC-V 在架构上的主要差异是？',
    options: ['8051 是 RISC，RISC-V 是 CISC', '两者完全相同', 'RISC-V 是开源精简指令集，寄存器更多、扩展性更强', 'RISC-V 不支持中断'],
    correctAnswer: 'RISC-V 是开源精简指令集，寄存器更多、扩展性更强',
    ka: '10.3',
    chapter: 10,
  },
  {
    id: 223,
    type: 'multiple-choice',
    questionText: '智慧农业系统中，单片机最常承担的角色是？',
    options: ['仅做云端数据可视化', '采集温湿度等传感数据并控制执行机构（如灌溉阀）', '替代农作物', '不参与数据采集'],
    correctAnswer: '采集温湿度等传感数据并控制执行机构（如灌溉阀）',
    ka: '10.4',
    chapter: 10,
  },
  {
    id: 224,
    type: 'multiple-choice',
    questionText: '可穿戴健康监测设备对所选 MCU 的最关键要求是？',
    options: ['超大主频', '低功耗以延长电池续航', '大尺寸封装', '不需要无线通信'],
    correctAnswer: '低功耗以延长电池续航',
    ka: '10.4',
    chapter: 10,
  },

  // ---- CH1 单片机概述（扩充）------------------------------------------
  // ka 字段对应 src/lib/knowledge-points.ts 中节点 id；题面与答案均依据
  // 该节点 description 字段。
  {
    id: 225,
    type: 'multiple-choice',
    questionText: '历史上第一款被广泛认可的微处理器是哪款？',
    options: ['Intel 4004', 'Intel 8051', 'Motorola 68000', 'Zilog Z80'],
    correctAnswer: 'Intel 4004',
    ka: '1.1',
    chapter: 1,
    explanation: 'Intel 4004是历史上第一款被广泛认可的微处理器，正确。选项B的Intel 8051是后续发展出来的微控制器，而非首款；选项C的Motorola 68000和选项D的Zilog Z80虽然也是早期重要的微处理器，但均晚于4004推出。4004的推出标志着微处理器时代的开始。【第2章】8051微控制器中的中断允许位位于哪个SFR中？选项: A.TCON B.IE C.PSW D.PCON正确答案: B.IE中断允许位位于IE（中断使能寄存器）中，正确。选项A的TCON是定时器/计数器控制寄存器，选项C的PSW是程序状态字寄存器，选项D的PCON是电源控制寄存器，它们都不包含中断允许位。【第3章】8051微控制器中，如何设置定时器1为方式1？选项: A.TMOD.1=1, TMOD.0=1 B.TMOD.1=0, TMOD.0=0 C.TMOD.1=1, TMOD.0=0 D.TMOD.1=0, TMOD.0=1正确答案: C.TMOD.1=1, TMOD.0=0设置定时器1为方式1，TMOD寄存器的第1位和第0位应分别为1和0，即C选项。选项A和D将定时器1设置为方式2，选项B将定时器1设置为方式0。【第4章】8051微控制器中，P0口作为地址/数据总线时，其状态应为？选项: A.高阻态 B.输出低电平 C.输出高电平 D.输入正确答案: A.高阻态P0口作为地址/数据总线时',
  },
  {
    id: 226,
    type: 'multiple-choice',
    questionText: '下列哪个国产单片机厂商不属于 1.1.3 节描述的国产 MCU 阵营？',
    options: ['STC（宏晶）', 'GD（兆易）', 'WCH（沁恒）CH32', 'Atmel'],
    correctAnswer: 'Atmel',
    ka: '1.1',
    chapter: 1,
    explanation: '正确答案为D. Atmel。Atmel并非国产单片机厂商，而是国际知名的半导体公司。其他选项中的STC（宏晶）、GD（兆易）和WCH（沁恒）CH32均为中国的单片机厂商，符合1.1.3节描述的国产MCU阵营。干扰项A、B、C的错误在于它们都是中国的厂商，而正确答案D的错误在于它是一个国际公司，不属于国产MCU阵营。',
  },
  {
    id: 227,
    type: 'multiple-choice',
    questionText: '在按字长分类的体系中，AT89C51 属于哪一类？',
    options: ['4 位', '8 位', '16 位', '32 位'],
    correctAnswer: '8 位',
    ka: '1.2',
    chapter: 1,
    explanation: 'AT89C51属于8位微控制器。正确答案为B。选项A、C和D分别代表4位、16位和32位，这些都不符合AT89C51的实际字长。AT89C51的内部结构设计决定了它是一个8位处理器，因此选项B是正确的。干扰项分析：- A.4位：AT89C51的内部处理单元和寄存器都是8位的，不是4位。- C.16位：虽然AT89C51具有一些16位的功能，如定时器，但整体上它是一个8位微控制器。- D.32位：AT89C51没有32位的处理能力，其内部结构不支持32位操作。',
  },
  {
    id: 228,
    type: 'multiple-choice',
    questionText: '下列哪个不是 8051 最小系统的必备组成？',
    options: ['晶振电路', '电源去耦', '复位电路', '以太网控制器'],
    correctAnswer: '以太网控制器',
    ka: '1.4',
    chapter: 1,
    explanation: '以太网控制器不是8051最小系统的必备组成。晶振电路、电源去耦和复位电路是构成8051最小系统的基础，确保微控制器正常运行。而以太网控制器属于网络接口组件，并非8051最小系统的基础部分。干扰项A、B、C均与8051最小系统直接相关，故排除。D项以太网控制器与8051最小系统无关，因此为正确答案。',
  },
  {
    id: 229,
    type: 'multiple-choice',
    questionText: '8051 单片机典型 40 引脚 DIP 封装的主电源 VCC 和 GND 引脚分别是？',
    options: ['Pin 20 / Pin 40', 'Pin 40 / Pin 20', 'Pin 1 / Pin 20', 'Pin 18 / Pin 19'],
    correctAnswer: 'Pin 40 / Pin 20',
    ka: '1.4',
    chapter: 1,
    explanation: '正确答案为 Pin 40 / Pin 20，因为8051单片机的电源引脚VCC和GND分别位于封装的40号和20号引脚。选项B正确地指出了这两个引脚的位置。干扰项A、C和D分别错误地将VCC和GND引脚的位置描述为Pin 20 / Pin 40、Pin 1 / Pin 20和Pin 18 / Pin 19，这些描述与实际引脚位置不符。正确理解8051的引脚排列是关键。',
  },
  {
    id: 230,
    type: 'multiple-choice',
    questionText: 'Keil uVision 的主要作用是什么？',
    options: ['绘制原理图', '集成开发：编辑、编译、调试 8051 程序', '物理仿真电路', '烧录 STC 单片机'],
    correctAnswer: '集成开发：编辑、编译、调试 8051 程序',
    ka: '1.5',
    chapter: 1,
    explanation: 'Keil uVision 的主要作用是集成开发：编辑、编译、调试 8051 程序。选项A的绘制原理图是EDA软件的功能，选项C的物理仿真电路是SPICE等仿真软件的用途，选项D的烧录STC单片机是编程器或烧录器的功能。Keil uVision专注于代码的编写、编译和调试，是8051程序开发的核心工具。关键干扰项错误在于将开发工具的功能与电路设计或编程工具的功能混淆。',
  },
  {
    id: 231,
    type: 'multiple-choice',
    questionText: 'Proteus 软件最突出的能力是？',
    options: ['只能编辑 PCB', '电路仿真 + 单片机程序联合仿真', '编译 C 代码', '生成 BOM 表'],
    correctAnswer: '电路仿真 + 单片机程序联合仿真',
    ka: '1.5',
    chapter: 1,
    explanation: 'Proteus软件最突出的能力是电路仿真与单片机程序联合仿真，因为它不仅支持电路的仿真，还能与单片机程序结合，实现程序的实时调试和执行，这对于学习和开发嵌入式系统非常有用。选项A错误，因为Proteus不仅能编辑PCB，还能仿真电路；选项C错误，Proteus不直接编译C代码，而是通过其编程语言编辑器编写程序；选项D错误，生成BOM表是PCB设计的一部分，而非Proteus的主要功能。因此，正确答案是B。关键干扰项在于混淆了Proteus的功能范围，实际上它更侧重于仿真而非PCB编辑或BOM表生成。',
  },

  // ---- CH3 指令系统（扩充）-------------------------------------------
  {
    id: 232,
    type: 'multiple-choice',
    questionText: '指令 `MOV A, 30H` 中操作数 30H 采用的寻址方式是？',
    options: ['立即寻址', '直接寻址', '寄存器寻址', '寄存器间接寻址'],
    correctAnswer: '直接寻址',
    ka: '3.1.2',
    chapter: 3,
    explanation: '答案为直接寻址，因为30H是操作数直接给出的地址，无需通过寄存器间接访问。干扰项A立即寻址通常用于立即数，B寄存器寻址涉及寄存器而非地址，D寄存器间接寻址需要通过寄存器来间接访问地址。直接寻址直接将地址作为操作数，符合题意。',
  },
  {
    id: 233,
    type: 'multiple-choice',
    questionText: '指令 `MOV A, @R0` 中 @R0 表示？',
    options: ['立即数', '直接地址', 'R0 中存放的是操作数地址（间接寻址）', '寄存器 R0 本身的内容'],
    correctAnswer: 'R0 中存放的是操作数地址（间接寻址）',
    ka: '3.1.4',
    chapter: 3,
    explanation: '正确答案为C。@R0表示间接寻址，其中R0寄存器中存放的是操作数的地址。选项A立即数是直接提供的数据，B直接地址通常指寄存器或存储单元的地址，D寄存器R0本身的内容则是指R0寄存器中的值。因此，只有C选项正确描述了@R0的含义。干扰项A、B、D的错误在于它们没有正确解释@R0在指令中的作用。',
  },
  {
    id: 234,
    type: 'multiple-choice',
    questionText: '查 ROM 表时常用 `MOVC A, @A+DPTR`，这种寻址方式称为？',
    options: ['寄存器寻址', '相对寻址', '变址寻址（基址 + 变址）', '位寻址'],
    correctAnswer: '变址寻址（基址 + 变址）',
    ka: '3.1.5',
    chapter: 3,
    explanation: '正确答案为C.变址寻址（基址 + 变址）。这是因为`MOVC A, @A+DPTR`指令中，DPTR作为基址寄存器，A寄存器的内容作为变址偏移量，两者相加后形成操作数的有效地址。选项A寄存器寻址和选项B相对寻址都不涉及DPTR的使用，而选项D位寻址则与位地址表相关，不适用于此指令。',
  },
  {
    id: 235,
    type: 'multiple-choice',
    questionText: '访问外部数据存储器使用哪条指令？',
    options: ['MOV', 'MOVC', 'MOVX', 'PUSH'],
    correctAnswer: 'MOVX',
    ka: '3.2',
    chapter: 3,
    explanation: 'MOVX指令用于访问外部数据存储器，因为它允许将外部数据存储器的内容传送到累加器A。其他选项的错误原因如下：A. MOV用于内部数据存储器操作；B. MOVC用于代码存储器间接寻址；D. PUSH用于堆栈操作。因此，MOVX是访问外部数据存储器的正确指令。',
  },
  {
    id: 236,
    type: 'multiple-choice',
    questionText: '`SWAP A` 指令的功能是？',
    options: ['交换 A 和 B 的内容', '交换 A 中高 4 位与低 4 位', '交换 A 与栈顶', 'A 取反'],
    correctAnswer: '交换 A 中高 4 位与低 4 位',
    ka: '3.2',
    chapter: 3,
    explanation: 'SWAP A把累加器A的高4位与低4位互换,例如A=3FH执行后变为F3H,不涉及其他寄存器。它常用于BCD码或十六进制显示时交换高低位半字节,与XCH(两操作数整体交换)不同。干扰项中,A取反是CPL A的功能,A与栈顶交换要用PUSH/POP配合实现,XRL是异或逻辑运算指令,均与本题无关。',
  },
  {
    id: 237,
    type: 'multiple-choice',
    questionText: '关于堆栈指针 SP 的描述正确的是？',
    options: ['8051 复位后 SP 为 0', '8051 复位后 SP 默认指向 07H，PUSH 操作先 SP+1 再写入', 'SP 是 16 位寄存器', 'PUSH 操作先写入再 SP+1'],
    correctAnswer: '8051 复位后 SP 默认指向 07H，PUSH 操作先 SP+1 再写入',
    ka: '3.2',
    chapter: 3,
    explanation: '选项A错误，因为8051复位后SP默认指向07H，而非0。选项B正确，因为PUSH操作确实先增加SP的值，然后再将数据写入SP指向的地址。选项C错误，SP是8位寄存器。选项D错误，PUSH操作是先SP+1再写入数据。正确答案强调的是PUSH操作的具体步骤，即先增加SP的值，然后写入数据。',
  },

  // ---- CH5 中断系统（扩充）------------------------------------------
  {
    id: 238,
    type: 'multiple-choice',
    questionText: '相比轮询方式，中断方式的核心优势是？',
    options: ['代码更简单', 'CPU 不必频繁查询，外设事件能即时响应', '不需要硬件支持', '执行速度更快'],
    correctAnswer: 'CPU 不必频繁查询，外设事件能即时响应',
    ka: '5.1',
    chapter: 5,
    explanation: '中断方式的核心优势在于CPU不必频繁查询外设状态，外设事件能即时响应。这是因为在中断方式下，当外设准备好或发生事件时，会向CPU发送中断请求，CPU在执行完当前指令后，会暂停当前任务，转而处理中断请求，从而实现对外设事件的即时响应。这与轮询方式不同，轮询方式需要CPU不断查询外设状态，效率较低。选项A错误，中断方式代码可能更复杂；选项C错误，中断方式需要硬件支持；选项D错误，中断方式并不一定比轮询方式执行速度更快。',
  },
  {
    id: 239,
    type: 'multiple-choice',
    questionText: '8051 的 5 个中断源中，哪一个的中断请求标志在 CPU 响应后不会被硬件自动清除，必须由服务程序软件清除？',
    options: ['定时器0溢出（TF0）', '定时器1溢出（TF1）', '边沿触发的外部中断0（IE0）', '串行口中断（TI/RI）'],
    correctAnswer: '串行口中断（TI/RI）',
    ka: '5.2',
    chapter: 5,
    explanation: 'TF0、TF1 与边沿触发的 IE0/IE1 在转向中断入口时由硬件清除；TI、RI 共用一个中断入口，硬件无法判断是哪个事件，必须由软件判别并清除，否则退出后会再次进入中断。',
  },
  {
    id: 240,
    type: 'multiple-choice',
    questionText: 'IE 寄存器中 EA 位的作用是？',
    options: ['控制定时器 0 中断', '控制串口中断', '总中断使能', '设置中断优先级'],
    correctAnswer: '总中断使能',
    ka: '5.2',
    chapter: 5,
    explanation: 'EA位在IE寄存器中负责总中断使能。选择C正确，因为EA=1时，允许中断系统响应中断请求，而EA=0则禁止所有中断。选项A错误，因为定时器0的中断由ET0控制；选项B错误，因为串口中断由ES控制；选项D错误，因为中断优先级由IP寄存器设置，而非EA位。EA位不直接控制中断优先级，而是控制中断系统的整体启用状态。',
  },
  {
    id: 241,
    type: 'multiple-choice',
    questionText: '8051 中断向量表里，外部中断 0（INT0）的入口地址是？',
    options: ['0000H', '0003H', '000BH', '0013H'],
    correctAnswer: '0003H',
    ka: '5.3',
    chapter: 5,
    explanation: '正确答案为0003H，因为外部中断0（INT0）的中断向量地址是固定的，位于中断向量表的起始位置。在8051中断向量表中，外部中断0的入口地址是0003H。干扰项A.0000H是程序开始执行的地址，C.000BH和D.0013H不是外部中断0的入口地址。解析聚焦于中断向量表的结构和外部中断0的固定地址。',
  },
  {
    id: 242,
    type: 'multiple-choice',
    questionText: '外部中断采用下降沿触发时，要把 TCON 中对应的 IT 位设置为？',
    options: ['0（电平触发）', '1（边沿触发）', 'X（任意）', '不需要设置'],
    correctAnswer: '1（边沿触发）',
    ka: '5.3',
    chapter: 5,
    explanation: '正确答案为1（边沿触发），因为TCON寄存器中的IT0和IT1位用于设置外部中断0和1的触发方式。将IT0或IT1设置为1，表示对应的外部中断采用下降沿触发。选项A错误，因为0表示电平触发；选项C错误，因为IT位不能设置为X；选项D错误，因为需要设置IT位以确定触发方式。',
  },
  {
    id: 243,
    type: 'multiple-choice',
    questionText: '中断服务程序 ISR 的标准结尾指令是？',
    options: ['RET', 'RETI', 'SJMP $', 'NOP'],
    correctAnswer: 'RETI',
    ka: '5.4',
    chapter: 5,
    explanation: '正确答案为 RETI，因为 RETI 是中断服务程序的标准结尾指令，用于从中断返回，并恢复中断允许位。选项 A 的 RET 是普通返回指令，用于从子程序返回，不适用于中断服务程序。选项 C 的 SJMP $ 是短跳转指令，用于跳转至同一代码段的当前位置，不涉及中断处理。选项 D 的 NOP 是空操作指令，不涉及中断处理。因此，RET 和 SJMP $ 以及 NOP 都不是中断服务程序的标准结尾指令。',
  },

  // ---- CH8 接口技术（扩充：AD/DA + 传感器 + 电机）-----------------
  {
    id: 244,
    type: 'multiple-choice',
    questionText: 'ADC0809 一次可采集的模拟通道数是？',
    options: ['1', '4', '8', '16'],
    correctAnswer: '8',
    ka: '8.3',
    chapter: 8,
    explanation: '正确答案为8，因为ADC0809是一款8通道的模数转换器，其设计允许同时采集8个不同的模拟信号通道。选项A、B、D均不符合ADC0809的实际通道数。选项A的1通道表示只能采集一个信号，选项B的4通道和选项D的16通道分别对应其他型号的模数转换器。因此，正确答案为C，8通道。',
  },
  {
    id: 245,
    type: 'multiple-choice',
    questionText: 'DAC0832 之所以被称为"双缓冲"，是因为？',
    options: ['有两个 ADC', '内含输入寄存器和 DAC 寄存器两级数据缓冲', '使用双电源', '能并联两片增加分辨率'],
    correctAnswer: '内含输入寄存器和 DAC 寄存器两级数据缓冲',
    ka: '8.3',
    chapter: 8,
    explanation: '正确答案为B，因为DAC0832被称为“双缓冲”是因为它内部包含输入寄存器和DAC寄存器两级数据缓冲。选项A错误，因为DAC0832不包含ADC；选项C错误，因为双缓冲与电源无关；选项D错误，因为双缓冲与增加分辨率无关，而是关于数据缓冲的功能。',
  },
  {
    id: 246,
    type: 'multiple-choice',
    questionText: 'DS18B20 与单片机通信采用的协议是？',
    options: ['I2C', 'SPI', '单总线（1-Wire）', 'UART'],
    correctAnswer: '单总线（1-Wire）',
    ka: '8.4',
    chapter: 8,
    explanation: 'DS18B20与单片机通信采用的协议是单总线（1-Wire），因为DS18B20是一款单总线数字温度传感器，它通过单总线与单片机进行数据交换，无需额外的电源或数据线，只需一根数据线即可实现通信。选项A的I2C和B的SPI都是多线通信协议，而D的UART是串行通信协议，这些都不符合DS18B20的通信特性。因此，正确答案是C。干扰项A、B和D的错误在于它们不是DS18B20所使用的通信协议。',
  },
  {
    id: 247,
    type: 'multiple-choice',
    questionText: 'HC-SR04 超声波模块测距时，单片机给的 Trig 触发脉冲宽度典型值是？',
    options: ['不少于 10us', '至少 100us', '1ms', '与回波同时长'],
    correctAnswer: '不少于 10us',
    ka: '8.4',
    chapter: 8,
    explanation: '正确答案为A，不少于10us。这是因为HC-SR04超声波模块需要至少10us的触发脉冲宽度来启动测距。如果脉冲宽度不足，模块可能无法正确启动测距过程。选项B的100us虽然也能启动，但不是最小要求。选项C的1ms远超过实际需求，而选项D的与回波同时长则不符合超声波测距的原理。',
  },
  {
    id: 248,
    type: 'multiple-choice',
    questionText: 'L298N 芯片的核心电路结构是？',
    options: ['单边驱动', 'H 桥', '推挽放大', '光耦隔离'],
    correctAnswer: 'H 桥',
    ka: '8.5',
    chapter: 8,
    explanation: 'L298N芯片的核心电路结构是H桥，因为它能够实现双向驱动，适用于电机控制。选项A的单边驱动只能实现单向控制，选项C的推挽放大主要用于放大信号，选项D的光耦隔离用于隔离电路，但它们都不是L298N芯片的核心电路结构。H桥结构允许电流在两个方向上流动，因此是正确答案。干扰项A、C、D的错误在于它们不能实现L298N芯片的双向驱动功能。',
  },
  {
    id: 249,
    type: 'multiple-choice',
    questionText: 'SG90 舵机控制信号的周期一般是？',
    options: ['1ms', '20ms', '100ms', '1s'],
    correctAnswer: '20ms',
    ka: '8.5',
    chapter: 8,
    explanation: '正确答案为20ms，因为SG90舵机控制信号的标准周期是20ms。选项A的1ms太短，不足以满足舵机控制的需求；选项C的100ms过长，会导致舵机响应缓慢；选项D的1s更是不切实际，根本无法控制舵机。因此，20ms是正确且符合SG90舵机控制信号周期的标准值。干扰项A、C、D的错误在于它们未能准确反映SG90舵机控制信号的实际周期要求。',
  },
  // ============================================================
  // 补充题 id 250-298：补齐各二级知识点 ≥3 题（2026 备赛重建）
  // ============================================================
  {
    id: 250,
    type: 'multiple-choice',
    questionText: '单片机(MCU)与通用微处理器(MPU)最本质的区别是什么？',
    options: ['字长一定不同', '把CPU、存储器、I/O等集成在一块芯片上', 'MPU不能做运算', 'MCU只能用汇编编程'],
    correctAnswer: '把CPU、存储器、I/O等集成在一块芯片上',
    ka: '1.1',
    chapter: 1,
    explanation: '正确答案之所以正确，是因为单片机（MCU）将中央处理器（CPU）、存储器和输入输出（I/O）接口等核心组件集成在一个芯片上，形成一个完整的微型计算机系统。而通用微处理器（MPU）通常仅指CPU部分，需要外接存储器和I/O设备才能构成完整的系统。选项A错误，因为MPU和MCU的字长可以相同；选项C错误，MPU和MCU都能进行运算；选项D错误，MPU和MCU都可以使用汇编和高级语言编程。',
  },
  {
    id: 251,
    type: 'multiple-choice',
    questionText: '为单片机应用系统选型时，下列哪一项通常不是主要考虑因素？',
    options: ['所需I/O口数量', '片内存储器容量', '芯片外壳的颜色', '运行速度与功耗'],
    correctAnswer: '芯片外壳的颜色',
    ka: '1.2',
    chapter: 1,
    explanation: '芯片外壳颜色通常不是单片机应用系统选型的主要考虑因素，因为它不影响单片机的性能或功能。关键因素包括所需I/O口数量（A），片内存储器容量（B）和运行速度与功耗（D），这些直接关系到系统的功能和效率。干扰项C的错误在于，它混淆了外观特征与实际技术要求。',
  },
  {
    id: 252,
    type: 'multiple-choice',
    questionText: '下列哪种属于按“用途”对单片机进行的分类？',
    options: ['通用型与专用型', '4位与8位', 'CMOS型与HMOS型', 'DIP与QFP封装'],
    correctAnswer: '通用型与专用型',
    ka: '1.2',
    chapter: 1,
    explanation: '正确答案为A.通用型与专用型，因为这种分类是根据单片机的应用领域来区分的，通用型单片机适用于多种场合，而专用型单片机则针对特定应用设计。选项B是按字长分类，C是按工艺分类，D是按封装形式分类，这些分类方式与题目要求的“用途”分类不符。',
  },
  {
    id: 253,
    type: 'multiple-choice',
    questionText: '下列哪个领域通常不是单片机的典型应用？',
    options: ['智能家电控制', '汽车电子', '大型数据中心服务器主CPU', '工业过程控制'],
    correctAnswer: '大型数据中心服务器主CPU',
    ka: '1.3',
    chapter: 1,
    explanation: '正确答案为C。大型数据中心服务器主CPU通常使用高性能的多核处理器，而非单片机。单片机适用于A、B、D选项中的智能家电控制、汽车电子和工业过程控制，这些领域对成本、功耗和集成度有较高要求，单片机正好满足这些条件。干扰项A、B、D的应用领域与单片机的特点相符，而C选项的大型数据中心服务器主CPU不符合单片机的应用场景。',
  },
  {
    id: 254,
    type: 'multiple-choice',
    questionText: '单片机在智能仪表中主要承担什么作用？',
    options: ['仅提供电源', '数据采集、处理与控制', '机械支撑', '散热'],
    correctAnswer: '数据采集、处理与控制',
    ka: '1.3',
    chapter: 1,
    explanation: '正确答案为B，单片机在智能仪表中主要承担数据采集、处理与控制的作用。选项A提供电源是电源模块的功能，C机械支撑和D散热则是机械结构或散热模块的功能，与单片机的主要作用不符。单片机通过其内置的A/D转换器、CPU和D/A转换器等，实现对仪表数据的采集、处理和输出控制。',
  },
  {
    id: 255,
    type: 'multiple-choice',
    questionText: '下列家用电器中，内部通常含有单片机的是？',
    options: ['全自动洗衣机', '普通白炽灯', '机械闹钟', '普通保温杯'],
    correctAnswer: '全自动洗衣机',
    ka: '1.3',
    chapter: 1,
    explanation: '全自动洗衣机内部含有单片机，因为它需要执行复杂的控制程序，如水位控制、洗涤模式选择、定时等。单片机可以精确控制这些功能，而普通白炽灯、机械闹钟和普通保温杯通常不需要这样的控制，因此它们不含有单片机。选项B、C、D中的设备不需要复杂的电子控制，故不包含单片机。正确答案为A，全自动洗衣机。干扰项B、C、D的错误在于它们不具备单片机所需的复杂控制功能。',
  },
  {
    id: 256,
    type: 'multiple-choice',
    questionText: '89C51单片机内部不包含下列哪一部分？',
    options: ['CPU', 'RAM/ROM', '定时器/计数器', '机械硬盘'],
    correctAnswer: '机械硬盘',
    ka: '1.4',
    chapter: 1,
    explanation: '机械硬盘不是89C51单片机内部组成部分，因为单片机内部包含CPU、RAM/ROM和定时器/计数器等，但不包含存储大量数据的机械硬盘。选项D机械硬盘是外部存储设备，不是单片机内部结构的一部分。其他选项A、B、C都是89C51单片机内部的核心组件。干扰项A、B、C的错误在于它们都是单片机内部实际存在的部分。',
  },
  {
    id: 257,
    type: 'multiple-choice',
    questionText: '将C51源程序编译后、用于烧录到单片机的目标文件，标准格式是？',
    options: ['.hex', '.docx', '.mp3', '.bmp'],
    correctAnswer: '.hex',
    ka: '1.5',
    chapter: 1,
    explanation: '正确答案为.hex。.hex文件是C51源程序编译后生成的目标文件的标准格式，用于烧录到单片机中。其他选项.docx、.mp3、.bmp分别是文档、音频和图像文件格式，与单片机编程无关。.hex文件包含了机器码和调试信息，是单片机编程中常用的文件格式。干扰项分析：B. .docx：这是Microsoft Word文档的格式，用于文本编辑，与单片机编程无关。C. .mp3：这是音频文件格式，用于存储音乐或其他声音数据，与单片机编程无关。D. .bmp：这是位图文件格式，用于图像存储，与单片机编程无关。',
  },
  {
    id: 258,
    type: 'multiple-choice',
    questionText: '89C51在12MHz晶振下，一个机器周期的时间约为？',
    options: ['1μs', '6μs', '12μs', '0.5μs'],
    correctAnswer: '1μs',
    ka: '2.4',
    chapter: 2,
    explanation: '正确答案为1μs，因为8051微控制器在12MHz晶振下，每个机器周期由12个振荡周期组成。所以，一个机器周期的时间为12个振荡周期的时间，即12×(1/12MHz) = 1μs。干扰项B、C、D分别对应6μs、12μs和0.5μs，这些选项不符合8051的机器周期计算公式。',
  },
  {
    id: 259,
    type: 'multiple-choice',
    questionText: '89C51正常工作时，ALE引脚输出信号的频率是振荡频率的？',
    options: ['1/6', '1/2', '1/12', '与振荡频率相同'],
    correctAnswer: '1/6',
    ka: '2.4',
    chapter: 2,
    explanation: '正确答案为A，即ALE引脚输出信号的频率是振荡频率的1/6。这是因为89C51的ALE（Address Latch Enable）引脚在每一个机器周期中产生两个下降沿，而一个机器周期包含12个振荡周期。因此，ALE的频率是振荡频率的1/6。干扰项B、C、D均不符合89C51的工作原理。B选项1/2频率过高，C选项1/12频率过低，D选项与振荡频率相同则意味着ALE每12个振荡周期才产生一个下降沿，这与实际不符。',
  },
  {
    id: 260,
    type: 'multiple-choice',
    questionText: '时钟电路中，与晶振并联的两个微调电容的典型取值约为？',
    options: ['30pF', '30μF', '30Ω', '30mF'],
    correctAnswer: '30pF',
    ka: '2.4',
    chapter: 2,
    explanation: '正确答案为30pF，因为时钟电路中与晶振并联的微调电容用于调整晶振的谐振频率，其典型取值通常在几十皮法拉（pF）范围内。选项B的30μF和D的30mF分别是微法和毫法，对于晶振来说电容值过大，会影响谐振频率。选项C的30Ω是电阻单位，与电容无关。因此，30pF是正确答案。干扰项B、C、D的错误在于电容值过大或单位错误。',
  },
  {
    id: 261,
    type: 'multiple-choice',
    questionText: '89C51要可靠复位，应在RST引脚施加？',
    options: ['至少2个机器周期的高电平', '持续低电平', '一个下降沿', '一个负脉冲'],
    correctAnswer: '至少2个机器周期的高电平',
    ka: '2.5',
    chapter: 2,
    explanation: '正确答案为“至少2个机器周期的高电平”。这是因为89C51微控制器要求在RST引脚上施加至少2个机器周期的高电平才能完成可靠的复位操作。若施加时间不足，可能导致复位不完全。选项B的持续低电平、选项C的一个下降沿和选项D的一个负脉冲均不符合89C51的复位要求。选项B和D通常用于其他类型的复位，而选项C虽然涉及下降沿，但未满足时间要求。',
  },
  {
    id: 262,
    type: 'multiple-choice',
    questionText: '89C51复位后，程序计数器PC的值为？',
    options: ['0000H', '0003H', 'FFFFH', '随机值'],
    correctAnswer: '0000H',
    ka: '2.5',
    chapter: 2,
    explanation: '复位后PC=0000H,CPU从程序存储器0000H单元开始取指执行,因此用户程序的第一条指令必须放在0000H处。0003H是外部中断0的中断向量入口,不是复位起始地址;FFFFH是64KB空间的末尾。通常0000H处放一条LJMP跳转到主程序,以避开紧跟着的中断向量区。',
  },
  {
    id: 263,
    type: 'multiple-choice',
    questionText: '在Keil μVision中新建工程后，必须完成的关键设置是？',
    options: ['选择目标单片机型号', '更换界面主题', '关闭自动保存', '调整字体大小'],
    correctAnswer: '选择目标单片机型号',
    ka: '4.1',
    chapter: 4,
  },
  {
    id: 264,
    type: 'multiple-choice',
    questionText: '在Keil中要生成可烧录的HEX文件，需在Options中勾选？',
    options: ['Create HEX File', 'Browse Information', '仅Warnings', 'Use Simulator'],
    correctAnswer: 'Create HEX File',
    ka: '4.1',
    chapter: 4,
  },
  {
    id: 265,
    type: 'multiple-choice',
    questionText: 'Keil中用于单步执行、观察寄存器与变量变化的是？',
    options: ['Debug(调试)模式', 'Build', 'Find in Files', 'Print'],
    correctAnswer: 'Debug(调试)模式',
    ka: '4.1',
    chapter: 4,
  },
  {
    id: 266,
    type: 'multiple-choice',
    questionText: 'C51中，unsigned char 类型的取值范围是？',
    options: ['0~255', '-128~127', '0~65535', '0~9'],
    correctAnswer: '0~255',
    ka: '4.2',
    chapter: 4,
  },
  {
    id: 267,
    type: 'multiple-choice',
    questionText: 'C51中用于声明可位寻址位变量的特有数据类型是？',
    options: ['bit', 'float', 'long', 'double'],
    correctAnswer: 'bit',
    ka: '4.2',
    chapter: 4,
  },
  {
    id: 268,
    type: 'multiple-choice',
    questionText: 'C51中 unsigned int 类型通常占用多少字节？',
    options: ['2', '1', '4', '8'],
    correctAnswer: '2',
    ka: '4.2',
    chapter: 4,
  },
  {
    id: 269,
    type: 'multiple-choice',
    questionText: '下列C51语句中，不属于循环结构的是？',
    options: ['switch', 'for', 'while', 'do-while'],
    correctAnswer: 'switch',
    ka: '4.3',
    chapter: 4,
  },
  {
    id: 270,
    type: 'multiple-choice',
    questionText: 'C51中执行 for(i=0; i<8; i++) 时，循环体共执行多少次？',
    options: ['8', '7', '9', '无限次'],
    correctAnswer: '8',
    ka: '4.3',
    chapter: 4,
  },
  {
    id: 271,
    type: 'multiple-choice',
    questionText: 'C51中 break 语句的作用是？',
    options: ['跳出当前循环或switch', '结束整个程序', '产生延时', '复位单片机'],
    correctAnswer: '跳出当前循环或switch',
    ka: '4.3',
    chapter: 4,
  },
  {
    id: 272,
    type: 'multiple-choice',
    questionText: 'C51中定义可独立寻址的特殊功能位(如P1^0)，使用关键字？',
    options: ['sbit', 'bit', 'char', 'void'],
    correctAnswer: 'sbit',
    ka: '4.4',
    chapter: 4,
  },
  {
    id: 273,
    type: 'multiple-choice',
    questionText: 'C51中编写中断服务函数时用 interrupt 后接中断号，外部中断0的中断号是？',
    options: ['0', '1', '2', '4'],
    correctAnswer: '0',
    ka: '4.4',
    chapter: 4,
  },
  {
    id: 274,
    type: 'multiple-choice',
    questionText: 'C51中定时器0(T0)中断服务函数，interrupt 后应填写的中断号是？',
    options: ['1', '0', '2', '3'],
    correctAnswer: '1',
    ka: '4.4',
    chapter: 4,
  },
  {
    id: 275,
    type: 'multiple-choice',
    questionText: 'C51中要使用循环移位函数 _crol_，应包含哪个头文件？',
    options: ['<intrins.h>', '<stdio.h>', '<math.h>', '<string.h>'],
    correctAnswer: '<intrins.h>',
    ka: '4.5',
    chapter: 4,
  },
  {
    id: 276,
    type: 'multiple-choice',
    questionText: 'C51库函数 _nop_() 的作用是？',
    options: ['产生一个机器周期的空操作(延时)', '复位单片机', '关闭中断', '清屏'],
    correctAnswer: '产生一个机器周期的空操作(延时)',
    ka: '4.5',
    chapter: 4,
  },
  {
    id: 277,
    type: 'multiple-choice',
    questionText: 'C51中字符串复制函数 strcpy() 声明在哪个头文件中？',
    options: ['<string.h>', '<math.h>', '<reg51.h>', '<intrins.h>'],
    correctAnswer: '<string.h>',
    ka: '4.5',
    chapter: 4,
  },
  {
    id: 278,
    type: 'multiple-choice',
    questionText: '下列哪一项不符合良好的C51编程规范？',
    options: ['使用有意义的变量名', '适当添加注释', '把所有功能堆在一个函数里、不分模块', '统一的缩进风格'],
    correctAnswer: '把所有功能堆在一个函数里、不分模块',
    ka: '4.6',
    chapter: 4,
  },
  {
    id: 279,
    type: 'multiple-choice',
    questionText: '对于程序中反复出现的“幻数”(magic number)，推荐做法是？',
    options: ['用#define定义为有意义的符号常量', '直接散布在代码各处', '越多越好', '用随机数代替'],
    correctAnswer: '用#define定义为有意义的符号常量',
    ka: '4.6',
    chapter: 4,
  },
  {
    id: 280,
    type: 'multiple-choice',
    questionText: '模块化编程的主要好处是？',
    options: ['提高可读性、可维护性与复用性', '让程序运行更慢', '增加芯片功耗', '减少必要注释'],
    correctAnswer: '提高可读性、可维护性与复用性',
    ka: '4.6',
    chapter: 4,
  },
  {
    id: 281,
    type: 'multiple-choice',
    questionText: '相比查询方式，采用中断方式处理外设的最大优点是？',
    options: ['CPU无需一直轮询，效率高、实时性好', '程序代码更长', '完全不需要硬件', '功耗更高'],
    correctAnswer: 'CPU无需一直轮询，效率高、实时性好',
    ka: '5.1',
    chapter: 5,
    explanation: '中断方式处理外设的最大优点是CPU无需一直轮询，效率高、实时性好。这是因为中断允许CPU在等待外设准备就绪时执行其他任务，从而避免了不必要的CPU空转，提高了系统整体效率。选项B错误，因为中断方式通常代码更短；选项C错误，因为中断系统本身需要硬件支持；选项D错误，因为中断方式通常功耗更低。',
  },
  {
    id: 282,
    type: 'multiple-choice',
    questionText: '8051发生中断嵌套的条件是？',
    options: ['高优先级中断可打断正在执行的低优先级中断服务', '任意中断都能相互打断', '同级中断可互相嵌套', '中断之间不能嵌套'],
    correctAnswer: '高优先级中断可打断正在执行的低优先级中断服务',
    ka: '5.5',
    chapter: 5,
    explanation: '正确答案为A。因为8051的中断系统允许高优先级中断打断低优先级中断，实现中断嵌套。选项B错误，因为并非任意中断都能相互打断，优先级高的中断才能打断优先级低的中断。选项C错误，同级中断不能互相嵌套。选项D错误，因为中断之间是可以嵌套的，只是需要满足优先级条件。',
  },
  {
    id: 283,
    type: 'multiple-choice',
    questionText: '8051(基本型)的中断优先级由IP寄存器设置，共分为几级？',
    options: ['2级(高/低)', '3级', '4级', '8级'],
    correctAnswer: '2级(高/低)',
    ka: '5.5',
    chapter: 5,
    explanation: '8051的中断优先级分为高、低两级,由IP寄存器的5个位分别设置:PX0(外部中断0)、PT0(定时器0)、PX1(外部中断1)、PT1(定时器1)、PS(串行口),置1为高优先级、清0为低优先级。高优先级中断可以打断低优先级中断形成两级嵌套,同优先级之间则不能嵌套,按自然顺序排队。8051没有更多优先级层次,这是它与更高级单片机的中断系统的一个差别。',
  },
  {
    id: 284,
    type: 'multiple-choice',
    questionText: '8051中，两个同优先级的中断之间？',
    options: ['不能互相嵌套，按自然优先级排队响应', '可以随意嵌套', '请求都被丢弃', '随机执行'],
    correctAnswer: '不能互相嵌套，按自然优先级排队响应',
    ka: '5.5',
    chapter: 5,
    explanation: '正确答案为A，因为8051中断系统中，两个同优先级的中断不能互相嵌套，它们会按照自然优先级排队响应。选项B错误，因为同优先级中断不能嵌套；选项C错误，因为请求不会直接被丢弃，而是排队等待；选项D错误，因为执行不是随机的，而是按照优先级顺序。',
  },
  {
    id: 285,
    type: 'multiple-choice',
    questionText: '用外部中断检测按键，应把按键信号接到哪个引脚？',
    options: ['INT0(P3.2)或INT1(P3.3)', 'VCC', 'XTAL1', 'ALE'],
    correctAnswer: 'INT0(P3.2)或INT1(P3.3)',
    ka: '5.6',
    chapter: 5,
    explanation: '正确答案为INT0(P3.2)或INT1(P3.3)。这是因为外部中断0和外部中断1分别由P3.2和P3.3引脚提供，可以用于检测按键信号。选项B的VCC是电源引脚，C的XTAL1是晶振输入引脚，D的ALE是地址锁存允许引脚，这些引脚不用于外部中断信号的输入。因此，选择A是正确的。干扰项B、C、D的错误在于它们不是用于外部中断信号输入的引脚。',
  },
  {
    id: 286,
    type: 'multiple-choice',
    questionText: '要开放外部中断0，需要置位IE寄存器中的哪两位？',
    options: ['EA 和 EX0', 'EA 和 ES', 'ET0 和 EX1', 'PX0 和 PT0'],
    correctAnswer: 'EA 和 EX0',
    ka: '5.6',
    chapter: 5,
    explanation: '正确答案为 EA 和 EX0，因为 EA 是全局中断允许位，EX0 是外部中断0允许位。选择 B、C、D 错误的原因在于：B 中的 ES 是串口中断允许位，与外部中断0无关；C 中的 ET0 和 EX1 分别是定时器0和定时器1中断允许位，与外部中断0无关；D 中的 PX0 和 PT0 分别是外部中断0和定时器0中断优先级位，而非允许位。正确答案聚焦于开放外部中断0所需的允许位设置。',
  },
  {
    id: 287,
    type: 'multiple-choice',
    questionText: '中断服务程序(ISR)设计的一般原则是？',
    options: ['尽量短小、快进快出', '越长越好', '在ISR里做大量延时', '关闭所有现场保护'],
    correctAnswer: '尽量短小、快进快出',
    ka: '5.6',
    chapter: 5,
    explanation: '正确答案为A，因为中断服务程序(ISR)设计时应尽量短小、快进快出。这是为了确保中断响应的及时性，避免ISR执行时间过长而影响主程序的正常运行。选项B“越长越好”和C“在ISR里做大量延时”都会导致中断响应延迟，影响系统性能。选项D“关闭所有现场保护”虽然可以减少ISR的执行时间，但会破坏中断前的现场状态，导致程序出错。因此，A是最佳选择。',
  },
  {
    id: 288,
    type: 'multiple-choice',
    questionText: '8051定时器/计数器作“定时”使用时，是对什么进行计数？',
    options: ['内部机器周期', '外部引脚脉冲', '中断次数', '电源电压'],
    correctAnswer: '内部机器周期',
    ka: '6.1',
    chapter: 6,
    explanation: '8051定时器/计数器作“定时”使用时，是对内部机器周期进行计数。这是因为8051的定时器/计数器是基于机器周期工作的，每个机器周期由12个振荡周期组成。选项B外部引脚脉冲用于计数器作为“计数”功能时。选项C中断次数与定时器/计数器的计数无关，而是与中断系统相关。选项D电源电压与定时器/计数器的计数功能无关。因此，正确答案是A内部机器周期。干扰项B、C、D的错误在于它们与定时器/计数器的实际计数机制不符。',
  },
  {
    id: 289,
    type: 'multiple-choice',
    questionText: '用定时器实现1秒长定时，常用的方法是？',
    options: ['定时50ms并用中断累计20次', '一次性定时1秒', '用软件延时循环', '无法实现'],
    correctAnswer: '定时50ms并用中断累计20次',
    ka: '6.3',
    chapter: 6,
    explanation: '正确答案A是正确的，因为8051的定时器在1秒内无法直接实现1秒的定时，所以采用定时50ms并通过中断服务程序累计20次的方法来达到1秒的延时。选项B一次性定时1秒在8051中是不可行的，因为8051的定时器最大只能计数到65536。选项C的软件延时循环虽然可以实现，但效率较低，且容易受到其他中断的影响。选项D“无法实现”显然是错误的，因为通过中断累计的方法是可以实现的。关键干扰项是B，它忽略了8051定时器的计数限制。',
  },
  {
    id: 290,
    type: 'multiple-choice',
    questionText: '用定时器在引脚输出方波，改变方波频率的方法是？',
    options: ['改变定时器的定时初值/周期', '改变晶振颜色', '改变电源电压', '无法改变'],
    correctAnswer: '改变定时器的定时初值/周期',
    ka: '6.3',
    chapter: 6,
    explanation: '正确答案为A，改变定时器的定时初值/周期。这是因为定时器的工作原理是通过计数器计数来产生定时中断，从而控制方波的输出频率。改变定时初值或周期会改变计数器的计数值，进而影响中断发生的频率，从而改变方波的频率。选项B晶振颜色和选项C电源电压与定时器输出方波频率无关。选项D无法改变是错误的，因为通过调整定时初值或周期，我们可以有效改变方波频率。',
  },
  {
    id: 291,
    type: 'multiple-choice',
    questionText: '8051定时器工作于“计数”模式时，计数脉冲来自？',
    options: ['外部引脚T0(P3.4)/T1(P3.5)', '内部振荡器', 'ALE信号', 'RST引脚'],
    correctAnswer: '外部引脚T0(P3.4)/T1(P3.5)',
    ka: '6.4',
    chapter: 6,
    explanation: '正确答案为外部引脚T0(P3.4)/T1(P3.5)。这是因为8051定时器在计数模式下，计数脉冲来源于外部引脚T0或T1，而不是内部振荡器、ALE信号或RST引脚。选项B、C和D均错误，因为内部振荡器提供时钟信号，ALE信号用于地址锁存，RST引脚用于复位，它们不是计数脉冲的来源。',
  },
  {
    id: 292,
    type: 'multiple-choice',
    questionText: '8051中，选择“计数器”还是“定时器”模式，由TMOD中的哪一位决定？',
    options: ['C/T位', 'GATE位', 'M1位', 'TR0位'],
    correctAnswer: 'C/T位',
    ka: '6.4',
    chapter: 6,
    explanation: '正确答案为C/T位，因为C/T位（Timer/Counter Mode Select）位于TMOD寄存器中，用于选择计数器或定时器模式。当C/T位为0时，T0或T1工作在定时器模式，根据机器周期计数；当C/T位为1时，T0或T1工作在计数器模式，根据外部输入信号计数。其他选项中，GATE位用于控制定时器是否由外部中断触发，M1位和TR0位分别用于设置定时器的工作状态和启动定时器。',
  },
  {
    id: 293,
    type: 'multiple-choice',
    questionText: '8051计数器对外部脉冲计数时，可靠计数的最高频率约为振荡频率的？',
    options: ['1/24', '1/2', '与振荡频率相同', '2倍'],
    correctAnswer: '1/24',
    ka: '6.4',
    chapter: 6,
    explanation: '外部计数脉冲的最高频率为晶振的1/24。原因在于计数器识别一次有效计数,需要在引脚上检测到一个完整的\'高电平→低电平\'跳变,而每个机器周期只对引脚采样一次,因此高、低电平各至少维持一个机器周期,一个计数脉冲至少占2个机器周期,即24个振荡周期。超过此频率,脉冲边沿可能被漏采,计数不可靠。',
  },
  {
    id: 294,
    type: 'multiple-choice',
    questionText: '用单片机PWM控制直流电机调速时，实际调节的是？',
    options: ['PWM占空比(等效平均电压)', '电源极性', '晶振频率', '电机外壳颜色'],
    correctAnswer: 'PWM占空比(等效平均电压)',
    ka: '8.5',
    chapter: 8,
  },
  {
    id: 295,
    type: 'multiple-choice',
    questionText: '单片机应用系统开发的一般流程，正确顺序是？',
    options: ['需求分析→硬件设计→软件设计→联调测试', '先量产再设计', '先调试再做需求', '只写代码即可'],
    correctAnswer: '需求分析→硬件设计→软件设计→联调测试',
    ka: '9.1',
    chapter: 9,
  },
  {
    id: 296,
    type: 'multiple-choice',
    questionText: '单片机PCB设计中，为提高抗干扰，晶振电路应如何布局？',
    options: ['尽量靠近单片机引脚、走线尽量短', '离单片机越远越好', '走线越长越好', '放在大电流器件旁'],
    correctAnswer: '尽量靠近单片机引脚、走线尽量短',
    ka: '9.2',
    chapter: 9,
  },
  {
    id: 297,
    type: 'multiple-choice',
    questionText: '在“AI+单片机”的边缘智能中，TinyML指的是？',
    options: ['在资源受限的微控制器上运行的轻量机器学习', '大型云端AI模型', '一种晶振', '一种电机'],
    correctAnswer: '在资源受限的微控制器上运行的轻量机器学习',
    ka: '10.2',
    chapter: 10,
  },
  {
    id: 298,
    type: 'multiple-choice',
    questionText: 'AIoT 是指？',
    options: ['人工智能与物联网的融合', '一种单片机型号', '一种编程语言', '一种焊接工艺'],
    correctAnswer: '人工智能与物联网的融合',
    ka: '10.4',
    chapter: 10,
  },
  {
    id: 299,
    type: 'multiple-choice',
    questionText: 'AI助教给出一个8051寄存器结论时，最合适的处理是？',
    options: ['直接复制进报告', '用教材或数据手册核对，并通过仿真验证关键结果', '只看回答是否流畅', '让AI再次回答相同问题即可'],
    correctAnswer: '用教材或数据手册核对，并通过仿真验证关键结果',
    ka: '10.5.1',
    chapter: 10,
  },
  {
    id: 300,
    type: 'multiple-choice',
    questionText: '下列哪项不应提交给外部AI服务？',
    options: ['公开的8051指令名称', '已脱敏的示例代码', '平台登录令牌和学生身份信息', '教材中的公开概念'],
    correctAnswer: '平台登录令牌和学生身份信息',
    ka: '10.5.2',
    chapter: 10,
  },
  {
    id: 301,
    type: 'multiple-choice',
    questionText: '为了让AI辅助分析更可控，提示中最应包含什么？',
    options: ['明确对象、输入输出、约束和验收条件', '只写“帮我做好”', '要求模型保证百分之百正确', '省略课程和硬件条件'],
    correctAnswer: '明确对象、输入输出、约束和验收条件',
    ka: '10.5.3',
    chapter: 10,
  },
  {
    id: 302,
    type: 'multiple-choice',
    questionText: 'AI解释一段程序“没有错误”，最终应以什么作为正确性依据？',
    options: ['AI的语气是否肯定', '编译、仿真、测试记录和教师评价', '代码行数', '生成速度'],
    correctAnswer: '编译、仿真、测试记录和教师评价',
    ka: '10.5.4',
    chapter: 10,
  },
  {
    id: 303,
    type: 'multiple-choice',
    questionText: '在课程项目中使用AI辅助后，符合学术诚信的做法是？',
    options: ['隐去AI参与并直接提交', '保留个人推理、核验记录并说明AI辅助范围', '让AI代替全部实验', '删除所有版本记录'],
    correctAnswer: '保留个人推理、核验记录并说明AI辅助范围',
    ka: '10.5.5',
    chapter: 10,
  },

  // === 2026 备赛覆盖补题：53 个二级知识点每个至少 3 题 ===
  {
    id: 304,
    type: 'multiple-choice',
    questionText: '标准8051进入空闲模式后，下列哪项描述正确？',
    options: ['CPU停止执行而中断等外设可继续工作', '内部RAM立即丢失数据', '所有外设时钟都被关闭', '只能断电后才能退出'],
    correctAnswer: 'CPU停止执行而中断等外设可继续工作',
    ka: '2.7',
    chapter: 2,
    explanation: '正确答案A描述正确，因为在8051微控制器进入空闲模式（IDLE）后，CPU停止执行指令，但中断和某些外设如定时器仍然可以工作。选项B错误，因为进入空闲模式时内部RAM的数据不会丢失；选项C错误，因为并非所有外设的时钟都被关闭，只有CPU的时钟被关闭；选项D错误，因为可以通过设置特定的中断来退出空闲模式，不一定需要断电。',
  },
  {
    id: 305,
    type: 'multiple-choice',
    questionText: '用8051控制无源蜂鸣器演奏不同音高时，程序应主要改变哪个参数？',
    options: ['输出方波的频率', '单片机的复位时间', '蜂鸣器的安装方向', '程序存储器容量'],
    correctAnswer: '输出方波的频率',
    ka: '8.6',
    chapter: 8,
  },
  {
    id: 306,
    type: 'multiple-choice',
    questionText: '下列哪项最准确地区分有源蜂鸣器和无源蜂鸣器的控制方式？',
    options: ['有源型通断控制即可发声，无源型需外部方波激励', '两者都只能输出固定音高', '有源型必须使用ADC驱动', '无源型加直流电平即可持续发出指定音高'],
    correctAnswer: '有源型通断控制即可发声，无源型需外部方波激励',
    ka: '8.6',
    chapter: 8,
  },
  {
    id: 307,
    type: 'multiple-choice',
    questionText: '蜂鸣器所需电流超过8051 I/O口安全驱动能力时，较合理的接口方案是？',
    options: ['用带限流电阻的三极管或MOS管做开关驱动', '直接并联多个I/O口提供电流', '去掉所有限流元件', '将蜂鸣器接到晶振引脚'],
    correctAnswer: '用带限流电阻的三极管或MOS管做开关驱动',
    ka: '8.6',
    chapter: 8,
  },
  {
    id: 308,
    type: 'multiple-choice',
    questionText: '在生成Gerber文件前执行PCB设计规则检查（DRC），其主要目的是？',
    options: ['检查线宽、间距、未连接网络等是否违反制造规则', '自动证明所有软件功能正确', '替代原理图的电气设计', '确定程序的执行时间'],
    correctAnswer: '检查线宽、间距、未连接网络等是否违反制造规则',
    ka: '9.2',
    chapter: 9,
  },
  {
    id: 309,
    type: 'multiple-choice',
    questionText: '在8051最小系统PCB布局中，0.1 μF去耦电容应优先如何放置？',
    options: ['紧靠芯片电源与地引脚，使回路尽量短', '统一放在PCB边缘', '与晶振走线并行走长线', '放在大电流电机驱动器旁'],
    correctAnswer: '紧靠芯片电源与地引脚，使回路尽量短',
    ka: '9.2',
    chapter: 9,
  },
  {
    id: 310,
    type: 'multiple-choice',
    questionText: '为使单片机项目测试结果可复核，技术报告至少应同时记录什么？',
    options: ['软硬件版本、测试条件、步骤、期望与实际结果', '只记录最终结论', '只放置成功截图', '删除与预期不一致的记录'],
    correctAnswer: '软硬件版本、测试条件、步骤、期望与实际结果',
    ka: '9.4',
    chapter: 9,
  },
  {
    id: 311,
    type: 'multiple-choice',
    questionText: '团队协作开发中，哪种版本记录最有利于追溯问题？',
    options: ['每次提交聚焦一项变更，写明原因并关联测试结果', '所有成员长期直接覆盖同一文件', '只在答辩前一次性备份', '发现失败即删除对应历史'],
    correctAnswer: '每次提交聚焦一项变更，写明原因并关联测试结果',
    ka: '9.4',
    chapter: 9,
  },
  {
    id: 312,
    type: 'multiple-choice',
    questionText: '项目答辩时现场演示出现与预期不一致的现象，较规范的处理方式是？',
    options: ['说明当前现象、展示原始测试记录并给出已验证的备用演示', '隐藏问题并声称功能正常', '临时修改数据使画面符合预期', '删除报告中的相关验证条件'],
    correctAnswer: '说明当前现象、展示原始测试记录并给出已验证的备用演示',
    ka: '9.4',
    chapter: 9,
  },
  {
    id: 313,
    type: 'multiple-choice',
    questionText: '按中断请求的来源分类，8051定时器溢出中断属于哪一类？',
    options: ['内部中断', '外部中断', '不可屏蔽中断', '软件复位'],
    correctAnswer: '内部中断',
    ka: '5.1.2',
    chapter: 5,
    explanation: '8051定时器溢出中断属于内部中断，因为它是由于内部硬件事件（定时器溢出）触发的。选项A正确。外部中断通常由外部引脚上的信号触发，如选项B所述，而选项C的不可屏蔽中断和选项D的软件复位都不涉及定时器溢出这一内部硬件事件。',
  },

  // 基于第6章、第10章课件编写的补充练习；页码指向合并PDF物理页。
  {
    id: 314,
    type: "multiple-choice",
    questionText: "只统计从甲设备到乙设备的数据线，不计地线与控制线。一次传送8位数据时，8位并行传输与逐位串行传输分别至少使用几根数据线？",
    options: ["1根、8根", "8根、1根", "8根、8根", "1根、1根"],
    correctAnswer: "8根、1根",
    ka: "7.1.1",
    chapter: 7,
    explanation: "8位并行传输让8位同时占用8根数据线；单方向串行传输让各位依次复用1根数据线。这里的数据线数量不包括信号地和握手线。",
    source: {
      title: "第6章 串行口（课件第4页）",
      page: 4,
      url: "/resources/course/course-slides.pdf#page=4",
    },
  },
  {
    id: 315,
    type: "multiple-choice",
    questionText: "假设每根数据线传送一位均需2 μs，忽略帧头、校验和握手开销。传送同一字节，单线串行与8位并行分别需要多久？",
    options: ["2 μs、2 μs", "16 μs、16 μs", "2 μs、16 μs", "16 μs、2 μs"],
    correctAnswer: "16 μs、2 μs",
    ka: "7.1.1",
    chapter: 7,
    explanation: "一字节为8位，串行依次发送需8×2=16 μs；8位并行同时发送只需一个2 μs时段。结论只适用于题设的相同单线速率与无额外开销条件。",
    source: {
      title: "第6章 串行口（课件第4页）",
      page: 4,
      url: "/resources/course/course-slides.pdf#page=4",
    },
  },
  {
    id: 316,
    type: "multiple-choice",
    questionText: "某采集节点的数据量很小，但需要减少设备之间的电缆芯数。仅从串行与并行的数据线组织方式比较，串行传输的哪项特点直接符合需求？",
    options: ["多位数据依次复用数据线", "每个数据位占用一根独立数据线", "不需要任何信号参考地", "在所有实现中都比并行传输更快"],
    correctAnswer: "多位数据依次复用数据线",
    ka: "7.1.1",
    chapter: 7,
    explanation: "串行传输让不同位依次使用数据线，因此通常可减少数据线数量。它并不自动免除参考地，也不能据此断言任何串行接口都更快。",
    source: {
      title: "第6章 串行口（课件第5页）",
      page: 5,
      url: "/resources/course/course-slides.pdf#page=5",
    },
  },
  {
    id: 317,
    type: "multiple-choice",
    questionText: "两个设备使用各自的时钟，按“起始位—数据位—停止位”逐帧传输字符。这最符合哪种通信方式？",
    options: ["8位并行通信", "同步字符块传输", "异步串行通信", "仅能单向传输的通信"],
    correctAnswer: "异步串行通信",
    ka: "7.1.2",
    chapter: 7,
    explanation: "课件中的异步串行通信由双方独立计时，并通过字符帧中的起始位识别接收起点；是否可双向通信是另一个分类维度。",
    source: {
      title: "第6章 串行口（课件第7页）",
      page: 7,
      url: "/resources/course/course-slides.pdf#page=7",
    },
  },
  {
    id: 318,
    type: "multiple-choice",
    questionText: "按课件给出的同步字符块格式，一批字符连续发送时，哪种组织方式符合该格式？",
    options: ["每个字符前后都必须附加独立的起始位和停止位", "同步字符后连续安排数据字符及校验字符", "仅发送数据，接收端不需要任何同步信息", "相邻两个数据字符之间必须空闲一个字符时间"],
    correctAnswer: "同步字符后连续安排数据字符及校验字符",
    ka: "7.1.2",
    chapter: 7,
    explanation: "该页以同步字符开头，随后连续传送数据和校验字符。它与每个字符均采用起始位、停止位的异步帧不同。",
    source: {
      title: "第6章 串行口（课件第9页）",
      page: 9,
      url: "/resources/course/course-slides.pdf#page=9",
    },
  },
  {
    id: 319,
    type: "multiple-choice",
    questionText: "异步串口的两帧之间存在不定长空闲。接收下一帧时，哪一事件用于确定本帧开始，而无需把上一帧后的空闲时长预先约定为固定值？",
    options: ["检测新的起始位", "等待固定数量的空闲字符", "等待每一位都附带的同步字符", "根据上一帧数据值直接推算"],
    correctAnswer: "检测新的起始位",
    ka: "7.1.2",
    chapter: 7,
    explanation: "异步帧包含起始位。接收端识别新帧的起始位后，按已约定的波特率采样本帧；空闲间隔不必固定，但双方仍须约定波特率和帧格式。",
    source: {
      title: "第6章 串行口（课件第7页）",
      page: 7,
      url: "/resources/course/course-slides.pdf#page=7",
    },
  },
  {
    id: 320,
    type: "multiple-choice",
    questionText: "二进制异步串口每个字符含1位起始位、8位数据和1位停止位。若连续发送1920个字符/秒，且无帧间空闲，所需波特率是多少？",
    options: ["15360 Baud", "1920 Baud", "38400 Baud", "19200 Baud"],
    correctAnswer: "19200 Baud",
    ka: "7.1.3",
    chapter: 7,
    explanation: "每字符共10位，1920×10=19200 bit/s。题设为每个码元携带1位的二进制串口，因此码元速率为19200 Baud。",
    source: {
      title: "第6章 串行口（课件第11页）",
      page: 11,
      url: "/resources/course/course-slides.pdf#page=11",
    },
  },
  {
    id: 321,
    type: "multiple-choice",
    questionText: "二进制串口每个码元携带1位，以4800 Baud发送时，一个数据位的持续时间约为多少？",
    options: ["20.83 μs", "208.33 μs", "4800 μs", "2.083 ms"],
    correctAnswer: "208.33 μs",
    ka: "7.1.3",
    chapter: 7,
    explanation: "位时间为1/4800 s≈0.00020833 s，即208.33 μs。题设的一位一码元条件使波特率与比特率数值相同。",
    source: {
      title: "第6章 串行口（课件第11页）",
      page: 11,
      url: "/resources/course/course-slides.pdf#page=11",
    },
  },
  {
    id: 322,
    type: "multiple-choice",
    questionText: "二进制串口采用9600 Baud和8N1格式，即8位数据、无校验、1位停止位，另有1位起始位。连续发送240字节且无帧间空闲，线路传输时间是多少？",
    options: ["0.20 s", "2.50 s", "0.25 s", "0.025 s"],
    correctAnswer: "0.25 s",
    ka: "7.1.3",
    chapter: 7,
    explanation: "每字节占10个位时间，总共240×10=2400位；2400/9600=0.25 s。结果不包括软件准备时间或额外协议开销。",
    source: {
      title: "第6章 串行口（课件第11页）",
      page: 11,
      url: "/resources/course/course-slides.pdf#page=11",
    },
  },
  {
    id: 323,
    type: "multiple-choice",
    questionText: "按8051异步串口低位先发的规则，发送96H时，仅观察8个数据位，线路上的先后顺序是？",
    options: ["0、1、1、0、1、0、0、1", "1、0、0、1、0、1、1、0", "0、1、0、1、1、0、0、1", "1、0、1、0、0、1、1、0"],
    correctAnswer: "0、1、1、0、1、0、0、1",
    ka: "7.1.4",
    chapter: 7,
    explanation: "96H写成D7到D0为10010110；按D0到D7发送得到0、1、1、0、1、0、0、1。题目不包含起始位和停止位。",
    source: {
      title: "第6章 串行口（课件第7页）",
      page: 7,
      url: "/resources/course/course-slides.pdf#page=7",
    },
  },
  {
    id: 324,
    type: "multiple-choice",
    questionText: "8051串口方式1发送8位数据，帧中还有1位起始位和1位停止位。若所有数据位均为有效载荷且无帧间空闲，有效数据位占总传输位数的比例是多少？",
    options: ["100%", "87.5%", "72.7%", "80%"],
    correctAnswer: "80%",
    ka: "7.1.4",
    chapter: 7,
    explanation: "方式1一帧共10位，其中8位为题设有效数据，比例为8/10=80%。额外的上层协议字段会进一步改变实际应用的有效载荷比例。",
    source: {
      title: "第6章 串行口（课件第32页）",
      page: 32,
      url: "/resources/course/course-slides.pdf#page=32",
    },
  },
  {
    id: 325,
    type: "multiple-choice",
    questionText: "课件用串口方式1发送7位ASCII码，并由软件把奇校验位写入ACC.7。此时一个完整串口帧包含多少位？",
    options: ["9位", "10位", "11位", "12位"],
    correctAnswer: "10位",
    ka: "7.1.4",
    chapter: 7,
    explanation: "方式1的数据字段固定为8位：其中7位放ASCII码，D7放软件生成的校验位；再加起始位和停止位，共1+8+1=10位。校验位没有额外增加在方式1帧之外。",
    source: {
      title: "第6章 串行口（课件第56页）",
      page: 56,
      url: "/resources/course/course-slides.pdf#page=56",
    },
  },
  {
    id: 326,
    type: "multiple-choice",
    questionText: "单向广播装置只允许主机向显示终端发送内容，终端没有向主机发送数据的通道。按传输方向分类，这属于？",
    options: ["全双工", "半双工", "单工", "同步"],
    correctAnswer: "单工",
    ka: "7.1.5",
    chapter: 7,
    explanation: "单工通信只允许固定方向的数据传送。同步与异步描述同步方式，不是单向或双向的分类。",
    source: {
      title: "第6章 串行口（课件第6页）",
      page: 6,
      url: "/resources/course/course-slides.pdf#page=6",
    },
  },
  {
    id: 327,
    type: "multiple-choice",
    questionText: "两台设备共用一条传输通道，双方均能发送，但必须轮流占用通道，不能同时发送。这属于？",
    options: ["半双工", "单工", "全双工", "仅接收模式"],
    correctAnswer: "半双工",
    ka: "7.1.5",
    chapter: 7,
    explanation: "半双工允许双向传输，但两个方向不能同时进行。题设的轮流占用通道正是这一限制。",
    source: {
      title: "第6章 串行口（课件第6页）",
      page: 6,
      url: "/resources/course/course-slides.pdf#page=6",
    },
  },
  {
    id: 328,
    type: "multiple-choice",
    questionText: "两个串行终端使用各自的发送和接收通道，甲向乙发送时，乙也能同时向甲发送。这属于？",
    options: ["单工", "半双工", "单向广播", "全双工"],
    correctAnswer: "全双工",
    ka: "7.1.5",
    chapter: 7,
    explanation: "全双工允许两个方向同时传送数据；能双向但必须轮流传输才是半双工。",
    source: {
      title: "第6章 串行口（课件第6页）",
      page: 6,
      url: "/resources/course/course-slides.pdf#page=6",
    },
  },
  {
    id: 329,
    type: "multiple-choice",
    questionText: "标准8051执行MOV SCON,#90H后，SM0、SM1和REN分别为1、0、1。串口处于什么状态？",
    options: ["方式1，允许接收", "方式2，允许接收", "方式3，禁止接收", "方式0，禁止接收"],
    correctAnswer: "方式2，允许接收",
    ka: "7.2.1",
    chapter: 7,
    explanation: "90H=10010000B，SM0/SM1=10选择方式2，D4即REN=1允许接收。能否实际接收到一帧还取决于波特率、输入信号及接收标志状态。",
    source: {
      title: "第6章 串行口（课件第23页）",
      page: 23,
      url: "/resources/course/course-slides.pdf#page=23",
    },
  },
  {
    id: 330,
    type: "multiple-choice",
    questionText: "已正确配置串口方式和波特率，但SCON中的REN仍为0。若要允许串口接收，应修改哪个控制位？",
    options: ["将TI置1", "将TB8置1", "将REN置1", "将RI置1"],
    correctAnswer: "将REN置1",
    ka: "7.2.1",
    chapter: 7,
    explanation: "REN是允许接收位，置1才允许串行接收。TI和RI是收发标志，TB8为方式2、3发送的第9位数据，不能替代REN。",
    source: {
      title: "第6章 串行口（课件第24页）",
      page: 24,
      url: "/resources/course/course-slides.pdf#page=24",
    },
  },
  {
    id: 331,
    type: "multiple-choice",
    questionText: "需要读取SCON后仅保留TI、RI两个标志位，其他位清零。应对读出的字节与哪个立即数进行按位与？",
    options: ["03H", "30H", "C0H", "0CH"],
    correctAnswer: "03H",
    ka: "7.2.1",
    chapter: 7,
    explanation: "TI位于D1、RI位于D0，掩码为00000011B，即03H。本题是对读出的副本进行掩码，不要求改写SCON。",
    source: {
      title: "第6章 串行口（课件第23页）",
      page: 23,
      url: "/resources/course/course-slides.pdf#page=23",
    },
  },
  {
    id: 332,
    type: "multiple-choice",
    questionText: "程序执行MOV SBUF,A后，又执行MOV A,SBUF。后一条指令读取的对象是？",
    options: ["刚写入的发送缓冲器", "SCON控制寄存器", "发送移位寄存器的最高位", "接收缓冲器"],
    correctAnswer: "接收缓冲器",
    ka: "7.2.2",
    chapter: 7,
    explanation: "SBUF的收发缓冲器物理独立、共用符号和字节地址。写SBUF访问发送缓冲器，读SBUF访问接收缓冲器，因此不能把后一条指令当作读取刚写入的发送数据。",
    source: {
      title: "第6章 串行口（课件第22页）",
      page: 22,
      url: "/resources/course/course-slides.pdf#page=22",
    },
  },
  {
    id: 333,
    type: "multiple-choice",
    questionText: "8051的发送缓冲器与接收缓冲器使用同一SBUF地址，CPU如何区分访问哪一个？",
    options: ["用DPTR最高位区分", "由读指令或写指令区分", "每次先改变SBUF地址", "只能通过SMOD区分"],
    correctAnswer: "由读指令或写指令区分",
    ka: "7.2.2",
    chapter: 7,
    explanation: "SBUF的写访问送往发送缓冲器，读访问来自接收缓冲器。两个物理缓冲器共享地址，由访问方向区分。",
    source: {
      title: "第6章 串行口（课件第22页）",
      page: 22,
      url: "/resources/course/course-slides.pdf#page=22",
    },
  },
  {
    id: 334,
    type: "multiple-choice",
    questionText: "调试8051时，要检查SBUF的字节地址。应在特殊功能寄存器区查看哪个地址？",
    options: ["98H", "87H", "99H", "89H"],
    correctAnswer: "99H",
    ka: "7.2.2",
    chapter: 7,
    explanation: "SBUF的字节地址为99H。98H是SCON，87H是PCON；不要把SCON中TI位的位地址99H与SBUF的字节地址含义混淆。",
    source: {
      title: "第6章 串行口（课件第22页）",
      page: 22,
      url: "/resources/course/course-slides.pdf#page=22",
    },
  },
  {
    id: 335,
    type: "multiple-choice",
    questionText: "每机器周期含12个晶振周期的8051使用11.0592 MHz晶振，串口方式1、SMOD=0，T1作定时器并采用方式2。若目标为4800 Baud，TH1应装入什么值？",
    options: ["FAH", "FDH", "F4H", "E8H"],
    correctAnswer: "FAH",
    ka: "7.2.3",
    chapter: 7,
    explanation: "波特率=fosc/[384×(256−TH1)]。256−TH1=11059200/(384×4800)=6，所以TH1=250=FAH；初始化时TL1也应装入相同初值。",
    source: {
      title: "第6章 串行口（课件第43页）",
      page: 43,
      url: "/resources/course/course-slides.pdf#page=43",
    },
  },
  {
    id: 336,
    type: "multiple-choice",
    questionText: "每机器周期含12个晶振周期的8051在11.0592 MHz晶振下，用T1方式2、TH1=FDH产生串口方式1波特率。原SMOD=0时为9600 Baud，仅将SMOD改为1后是多少？",
    options: ["4800 Baud", "9600 Baud", "38400 Baud", "19200 Baud"],
    correctAnswer: "19200 Baud",
    ka: "7.2.3",
    chapter: 7,
    explanation: "在方式1且T1溢出率不变时，SMOD从0变1使波特率乘2，9600×2=19200 Baud。",
    source: {
      title: "第6章 串行口（课件第26页）",
      page: 26,
      url: "/resources/course/course-slides.pdf#page=26",
    },
  },
  {
    id: 337,
    type: "multiple-choice",
    questionText: "每机器周期含12个晶振周期的8051误把晶振换为12 MHz，仍用串口方式1、SMOD=0，T1以内部时钟采用定时方式2且TH1=FDH。相对目标9600 Baud，实际波特率和相对误差约为？",
    options: ["9600 Baud，0%", "10416.67 Baud，+8.51%", "10416.67 Baud，−8.51%", "9216 Baud，−4.00%"],
    correctAnswer: "10416.67 Baud，+8.51%",
    ka: "7.2.3",
    chapter: 7,
    explanation: "256−FDH=3，实际值=12000000/(384×3)≈10416.67 Baud。相对误差=(10416.67−9600)/9600×100%≈+8.51%，不能把该配置视为12 MHz下的精确9600 Baud。",
    source: {
      title: "第6章 串行口（课件第45页）",
      page: 45,
      url: "/resources/course/course-slides.pdf#page=45",
    },
  },
  {
    id: 338,
    type: "multiple-choice",
    questionText: "每机器周期含12个晶振周期的8051串口方式0使用6 MHz振荡时钟。按方式0的时钟关系，其移位速率是多少？",
    options: ["93750 bit/s", "187500 bit/s", "500000 bit/s", "6000000 bit/s"],
    correctAnswer: "500000 bit/s",
    ka: "7.2.4",
    chapter: 7,
    explanation: "方式0的移位速率为fosc/12，6000000/12=500000 bit/s；它不由T1重装值决定，也不受SMOD影响。",
    source: {
      title: "第6章 串行口（课件第29页）",
      page: 29,
      url: "/resources/course/course-slides.pdf#page=29",
    },
  },
  {
    id: 339,
    type: "multiple-choice",
    questionText: "8051串口方式2需要发送8位数据和TB8中的附加数据位。一帧连同起始位、停止位共多少位？",
    options: ["11位", "8位", "9位", "10位"],
    correctAnswer: "11位",
    ka: "7.2.4",
    chapter: 7,
    explanation: "方式2采用9位数据字段，即D0—D7及TB8，再加1位起始位、1位停止位，共11位。",
    source: {
      title: "第6章 串行口（课件第36页）",
      page: 36,
      url: "/resources/course/course-slides.pdf#page=36",
    },
  },
  {
    id: 340,
    type: "multiple-choice",
    questionText: "某应用要求保留第9位数据，同时用定时器T1调整串口波特率。应选择8051串口的哪种方式？",
    options: ["方式0", "方式1", "方式2", "方式3"],
    correctAnswer: "方式3",
    ka: "7.2.4",
    chapter: 7,
    explanation: "方式2和方式3都提供9位数据；方式2由振荡频率及SMOD决定固定波特率，方式3可由T1提供可调波特率。",
    source: {
      title: "第6章 串行口（课件第23页）",
      page: 23,
      url: "/resources/course/course-slides.pdf#page=23",
    },
  },
  {
    id: 341,
    type: "multiple-choice",
    questionText: "T1用方式2为串口提供波特率。希望启动后的第一次计数与后续自动重装周期一致，初始化时应如何设置TH1、TL1？",
    options: ["只给TH1赋重装值，TL1任意", "TH1和TL1都装入计算得到的重装值", "只给TL1赋值，TH1清零", "TH1、TL1必须分别装入高低两个字节"],
    correctAnswer: "TH1和TL1都装入计算得到的重装值",
    ka: "7.3.1",
    chapter: 7,
    explanation: "方式2中TL1负责计数，溢出后由TH1重装。初始TL1若与TH1相同，第一周期与后续周期一致；它不是16位高低字节拼接的方式1。",
    source: {
      title: "第6章 串行口（课件第48页）",
      page: 48,
      url: "/resources/course/course-slides.pdf#page=48",
    },
  },
  {
    id: 342,
    type: "multiple-choice",
    questionText: "已设置TMOD、TH1、TL1、SCON和SMOD，但为串口提供时钟的T1尚未运行。应执行哪项操作启动T1？",
    options: ["SETB TI", "SETB RI", "SETB TR1", "SETB TF1"],
    correctAnswer: "SETB TR1",
    ka: "7.3.1",
    chapter: 7,
    explanation: "TR1是T1运行控制位，SETB TR1启动计数。TI、RI是串口标志；软件置TF1并不等于启动定时器。",
    source: {
      title: "第6章 串行口（课件第48页）",
      page: 48,
      url: "/resources/course/course-slides.pdf#page=48",
    },
  },
  {
    id: 343,
    type: "multiple-choice",
    questionText: "初始化串口时，需要清除PCON的SMOD位并保持其余7位原值。考虑PCON不可位寻址，应使用哪条指令？",
    options: ["ANL PCON,#7FH", "CLR PCON.7", "MOV PCON,#00H", "ORL PCON,#80H"],
    correctAnswer: "ANL PCON,#7FH",
    ka: "7.3.1",
    chapter: 7,
    explanation: "SMOD位于PCON的D7。按字节与7FH可仅清D7并保留其余位；PCON不能用位寻址清位，直接写00H会同时改动其他位。",
    source: {
      title: "第6章 串行口（课件第26页）",
      page: 26,
      url: "/resources/course/course-slides.pdf#page=26",
    },
  },
  {
    id: 344,
    type: "multiple-choice",
    questionText: "查询发送程序执行MOV SBUF,A之后，使用JBC TI,NEXT配合循环等待。TI为1时，JBC TI,NEXT会执行什么操作？",
    options: ["仅跳转，TI保持1", "清除RI后跳转", "只清除TI，不跳转", "清除TI并跳转到NEXT"],
    correctAnswer: "清除TI并跳转到NEXT",
    ka: "7.3.2",
    chapter: 7,
    explanation: "JBC是位为1则转移并清位的指令。该发送例程用它在检测到TI后同时清除TI，再处理后续字节，避免旧标志影响下一次查询。",
    source: {
      title: "第6章 串行口（课件第57页）",
      page: 57,
      url: "/resources/course/course-slides.pdf#page=57",
    },
  },
  {
    id: 345,
    type: "multiple-choice",
    questionText: "用C51查询方式逐字节发送：SBUF=data; while(!TI); 随后还需执行哪一步，才能避免下一次查询误用旧标志？",
    options: ["RI=1;", "TI=0;", "REN=0;", "SMOD=1;"],
    correctAnswer: "TI=0;",
    ka: "7.3.2",
    chapter: 7,
    explanation: "TI由硬件置位，必须由软件清零。若保留TI=1，下一次while(!TI)将直接结束，不能正确等待新的发送标志。",
    source: {
      title: "第6章 串行口（课件第59页）",
      page: 59,
      url: "/resources/course/course-slides.pdf#page=59",
    },
  },
  {
    id: 346,
    type: "multiple-choice",
    questionText: "示波器观察8051串口方式1发送时序。TI置1发生在本帧的哪个时刻？",
    options: ["起始位开始时", "D0发送开始时", "停止位开始时", "停止位完全结束之后"],
    correctAnswer: "停止位开始时",
    ka: "7.3.2",
    chapter: 7,
    explanation: "课件方式1发送时序将TI置位时刻标在停止位开始处。因此检测到TI不能用于断言停止位已全部发送完毕，例如控制外部半双工驱动器方向时还需考虑剩余停止位时间。",
    source: {
      title: "第6章 串行口（课件第33页）",
      page: 33,
      url: "/resources/course/course-slides.pdf#page=33",
    },
  },
  {
    id: 347,
    type: "multiple-choice",
    questionText: "查询到RI=1后，要把收到的字节存入R0指向的内部RAM单元。哪组数据传送指令方向正确？",
    options: ["MOV A,SBUF；MOV @R0,A", "MOV A,@R0；MOV SBUF,A", "MOV SBUF,R0；MOV A,@R0", "MOV R0,SBUF；MOV A,R0"],
    correctAnswer: "MOV A,SBUF；MOV @R0,A",
    ka: "7.3.3",
    chapter: 7,
    explanation: "读SBUF取得接收缓冲器中的字节，再通过MOV @R0,A写入内部RAM。标志RI还应由软件清零；课件例程使用JBC RI在转入读取分支时清零。",
    source: {
      title: "第6章 串行口（课件第58页）",
      page: 58,
      url: "/resources/course/course-slides.pdf#page=58",
    },
  },
  {
    id: 348,
    type: "multiple-choice",
    questionText: "串口方式1已接收一个字节并令RI=1。软件读走SBUF后一直不清RI，即使REN仍为1，也不能满足下一帧写入接收缓冲器的哪项条件？",
    options: ["SMOD必须为1", "TR1必须为0", "TI必须为1", "RI必须为0"],
    correctAnswer: "RI必须为0",
    ka: "7.3.3",
    chapter: 7,
    explanation: "方式1把新帧交给接收缓冲器的条件包含RI=0。读SBUF不会自动清RI，程序需要软件清零，以免后续帧无法被正常接收。",
    source: {
      title: "第6章 串行口（课件第34页）",
      page: 34,
      url: "/resources/course/course-slides.pdf#page=34",
    },
  },
  {
    id: 349,
    type: "multiple-choice",
    questionText: "8051串口方式1接收时，REN=1、RI=0、SM2=1，但采样到的停止位为0。按课件给出的接收条件，该帧会怎样？",
    options: ["照常写入SBUF并置RI=1", "不满足接收条件，不置RI为1", "自动改为方式0接收", "自动把SMOD清零后重收"],
    correctAnswer: "不满足接收条件，不置RI为1",
    ka: "7.3.3",
    chapter: 7,
    explanation: "方式1要求RI=0，并且停止位为1或SM2=0。题设SM2=1且停止位为0，不满足后一条件，接收数据不会据此更新SBUF并置RI。",
    source: {
      title: "第6章 串行口（课件第34页）",
      page: 34,
      url: "/resources/course/course-slides.pdf#page=34",
    },
  },
  {
    id: 350,
    type: "multiple-choice",
    questionText: "标准8051的串口中断入口应在程序存储器哪个地址放置入口指令？",
    options: ["0003H", "000BH", "0023H", "001BH"],
    correctAnswer: "0023H",
    ka: "7.3.4",
    chapter: 7,
    explanation: "课件串口中断例程在ORG 0023H处放置跳转指令。TI和RI共用这个串口中断向量，进入服务程序后再区分来源。",
    source: {
      title: "第6章 串行口（课件第54页）",
      page: 54,
      url: "/resources/course/course-slides.pdf#page=54",
    },
  },
  {
    id: 351,
    type: "multiple-choice",
    questionText: "已经完成串口与T1配置。要允许CPU响应串口中断，还必须同时满足哪两个中断允许位为1？",
    options: ["ES和EA", "ET1和EA", "EX0和ES", "TR1和TI"],
    correctAnswer: "ES和EA",
    ka: "7.3.4",
    chapter: 7,
    explanation: "ES允许串口中断，EA为总中断允许。T1用于产生波特率时，不需要以ET1作为串口中断的使能条件。",
    source: {
      title: "第6章 串行口（课件第64页）",
      page: 64,
      url: "/resources/course/course-slides.pdf#page=64",
    },
  },
  {
    id: 352,
    type: "multiple-choice",
    questionText: "进入串口中断服务程序时，发现TI=1且RI=1。为在本次服务中处理两个已发生的事件，哪种写法合理？",
    options: ["只检查TI，认为它会自动清RI", "只检查RI，返回时硬件会自动清TI", "把两个标志都当作同一个接收事件", "分别检查TI和RI，处理对应事件并软件清除各自标志"],
    correctAnswer: "分别检查TI和RI，处理对应事件并软件清除各自标志",
    ka: "7.3.4",
    chapter: 7,
    explanation: "收发共用中断向量，但TI与RI表示不同事件，且都需要软件清零。若要求本次服务处理两者，应分别判断，避免互斥分支使其中一个事件被忽略。",
    source: {
      title: "第6章 串行口（课件第25页）",
      page: 25,
      url: "/resources/course/course-slides.pdf#page=25",
    },
  },
  {
    id: 353,
    type: "multiple-choice",
    questionText: "测得RS-232接收线上相对信号地的电压为−8 V。按课件的数据电平约定，它表示哪个逻辑值？",
    options: ["逻辑0", "逻辑1", "电压处于未定义区间", "可直接作为8051的0 V输入"],
    correctAnswer: "逻辑1",
    ka: "7.4.1",
    chapter: 7,
    explanation: "RS-232数据采用负逻辑：−15 V至−3 V表示逻辑1，+3 V至+15 V表示逻辑0。−8 V在逻辑1的有效区间内，且不是8051可直接接受的TTL电平。",
    source: {
      title: "第6章 串行口（课件第12页）",
      page: 12,
      url: "/resources/course/course-slides.pdf#page=12",
    },
  },
  {
    id: 354,
    type: "multiple-choice",
    questionText: "把8051的TTL串口接到真正的RS-232接口时，除交叉连接收发方向，还需要什么接口处理？",
    options: ["只交换TXD和RXD即可", "只把波特率提高一倍", "使用RS-232电平转换电路", "把8051输入脚直接接到负电压"],
    correctAnswer: "使用RS-232电平转换电路",
    ka: "7.4.1",
    chapter: 7,
    explanation: "8051侧与RS-232侧的电压范围、逻辑极性不同，应使用合适的电平转换电路。仅交换收发线不能解决电气标准不兼容。",
    source: {
      title: "第6章 串行口（课件第12页）",
      page: 12,
      url: "/resources/course/course-slides.pdf#page=12",
    },
  },
  {
    id: 355,
    type: "multiple-choice",
    questionText: "两台设备采用最简三线方式进行双向串口连接，且各自的接口电平均已匹配。按信号方向，应怎样连接？",
    options: ["甲TXD接乙RXD，甲RXD接乙TXD，并连接信号地", "两端TXD相连、两端RXD相连，不接地", "两端TXD相连，RXD均悬空", "只连接两端信号地即可传输"],
    correctAnswer: "甲TXD接乙RXD，甲RXD接乙TXD，并连接信号地",
    ka: "7.4.1",
    chapter: 7,
    explanation: "发送端TXD应接对方的接收端RXD，另一方向同理，并提供信号参考地。题设已排除电平不匹配问题；具体连接器针号还需核对设备定义。",
    source: {
      title: "第6章 串行口（课件第14页）",
      page: 14,
      url: "/resources/course/course-slides.pdf#page=14",
    },
  },
  {
    id: 356,
    type: "multiple-choice",
    questionText: "在课件的一对差分线RS-485半双工总线上，主机请求后从机再应答。为什么需要安排发送时段？",
    options: ["因为只能永久固定一端发送", "因为发送一次后必须重新上电", "因为每个字节必须走不同线对", "因为双方共用线对，不能同时驱动发送"],
    correctAnswer: "因为双方共用线对，不能同时驱动发送",
    ka: "7.4.2",
    chapter: 7,
    explanation: "这一RS-485连接采用一对差分线进行半双工传输，需要协调各设备的发送使能和占用时段，避免多个发送器同时驱动总线。",
    source: {
      title: "第6章 串行口（课件第16页）",
      page: 16,
      url: "/resources/course/course-slides.pdf#page=16",
    },
  },
  {
    id: 357,
    type: "multiple-choice",
    questionText: "比较课件中的标准RS-232与RS-485连接形式，多个采集节点共用总线时，哪项是RS-485更契合该拓扑的特征？",
    options: ["单端传输且仅支持点对点", "采用差分传输，可组织多点总线", "无需任何设备寻址或发送协调", "无论线长和负载如何，速率都不受限制"],
    correctAnswer: "采用差分传输，可组织多点总线",
    ka: "7.4.2",
    chapter: 7,
    explanation: "课件比较了RS-232的单端点对点连接与RS-485的差分多点连接。多点总线仍需上层协议协调，设备数、距离和速率也受具体电气条件限制。",
    source: {
      title: "第6章 串行口（课件第17页）",
      page: 17,
      url: "/resources/course/course-slides.pdf#page=17",
    },
  },
  {
    id: 358,
    type: "multiple-choice",
    questionText: "用两根线之间的电压差理解RS-485差分传输。若某时刻V1−V2=2 V，两根线上同时叠加相同的+0.4 V干扰，理想情况下新的电压差是多少？",
    options: ["2.8 V", "2.4 V", "2.0 V", "1.6 V"],
    correctAnswer: "2.0 V",
    ka: "7.4.2",
    chapter: 7,
    explanation: "两线电压同增0.4 V，差值为(V1+0.4)−(V2+0.4)=V1−V2=2 V。这只说明理想同幅共模干扰在差分量中抵消；实际接收器仍有共模范围与不平衡限制。",
    source: {
      title: "第6章 串行口（课件第16页）",
      page: 16,
      url: "/resources/course/course-slides.pdf#page=16",
    },
  },
  {
    id: 359,
    type: "multiple-choice",
    questionText: "按课件图10-22的开关编号，SW1与SW4闭合时电机正转。若其他开关均断开，要反转应闭合哪一对？",
    options: ["SW2与SW3", "SW1与SW2", "SW3与SW4", "SW2与SW4"],
    correctAnswer: "SW2与SW3",
    ka: "8.5.1",
    chapter: 8,
    explanation: "图10-22以对角开关组控制电机两端的电压方向：SW1、SW4为正转，SW2、SW3为反转。本题只采用该H桥编号，不对应某一L298N模块的引脚编号。",
    source: {
      title: "第10章 常用外部电路控制程序的设计（课件第41页）",
      page: 118,
      url: "/resources/course/course-slides.pdf#page=118",
    },
  },
  {
    id: 360,
    type: "multiple-choice",
    questionText: "按课件H桥的开关编号，哪种误操作会使同一桥臂上下开关同时导通，造成电源短路？",
    options: ["仅SW1与SW4同时闭合", "仅SW2与SW3同时闭合", "四个开关全部断开", "SW1与SW2同时闭合"],
    correctAnswer: "SW1与SW2同时闭合",
    ka: "8.5.1",
    chapter: 8,
    explanation: "课件明确指出SW1与SW2或SW3与SW4同时闭合会形成同一桥臂直通。对角导通用于驱动电机，全部断开对应滑行状态。",
    source: {
      title: "第10章 常用外部电路控制程序的设计（课件第42页）",
      page: 119,
      url: "/resources/course/course-slides.pdf#page=119",
    },
  },
  {
    id: 361,
    type: "multiple-choice",
    questionText: "直流电机的脉宽调制（PWM）控制信号周期为2 ms，每周期有效导通时间为0.6 ms。其占空比是多少？",
    options: ["3%", "30%", "60%", "70%"],
    correctAnswer: "30%",
    ka: "8.5.1",
    chapter: 8,
    explanation: "占空比=有效导通时间/周期=0.6/2=0.30，即30%。占空比可改变电机端的平均施加电压，但不能据此直接断言实际转速恰为满速的30%。",
    source: {
      title: "第10章 常用外部电路控制程序的设计（课件第36页）",
      page: 113,
      url: "/resources/course/course-slides.pdf#page=113",
    },
  },
  {
    id: 362,
    type: "multiple-choice",
    questionText: "按课件给出的反应式步进电机公式，转子齿数Z=40，采用六拍工作方式N=6。每拍的步距角为多少？",
    options: ["9°", "3°", "1.5°", "0.15°"],
    correctAnswer: "1.5°",
    ka: "8.5.2",
    chapter: 8,
    explanation: "步距角=360°/(Z×N)=360°/(40×6)=1.5°。这里采用课件指定的电机结构与工作拍数，不把该公式直接套到含减速器的其他型号。",
    source: {
      title: "第10章 常用外部电路控制程序的设计（课件第56页）",
      page: 133,
      url: "/resources/course/course-slides.pdf#page=133",
    },
  },
  {
    id: 363,
    type: "multiple-choice",
    questionText: "三相步进电机按A→B→C→A循环通电时正转。保持相同工作方式和步进频率，要反转应采用哪种顺序？",
    options: ["A→C→B→A", "A→B→C→A，但只提高频率", "A→A→A→A", "A、B、C三相一直同时通电"],
    correctAnswer: "A→C→B→A",
    ka: "8.5.2",
    chapter: 8,
    explanation: "逆转相序即可改变旋转方向：A→C→B→A。仅改变频率并未改变相序，持续给同一相或全部相通电也不等同于连续反向步进。",
    source: {
      title: "第10章 常用外部电路控制程序的设计（课件第61页）",
      page: 138,
      url: "/resources/course/course-slides.pdf#page=138",
    },
  },
  {
    id: 364,
    type: "multiple-choice",
    questionText: "课件拓展中的四线双极型步进电机需要改变两个绕组内的电流方向。与这一要求匹配的驱动结构是？",
    options: ["只用一个单向开关控制全部绕组", "把四根线直接接到8051端口", "只需单向灌电流阵列即可完成电流反向", "每个绕组配置一个H桥，共两个H桥"],
    correctAnswer: "每个绕组配置一个H桥，共两个H桥",
    ka: "8.5.2",
    chapter: 8,
    explanation: "四线双极型电机的两个绕组都需要电流反向，因此课件采用两个H桥。这不能与带公共端、可用单向开关换相的单极型电机驱动混用。",
    source: {
      title: "第10章 常用外部电路控制程序的设计（课件第68页）",
      page: 145,
      url: "/resources/course/course-slides.pdf#page=145",
    },
  },
  {
    id: 365,
    type: "multiple-choice",
    questionText: "在课件采用三极管驱动的蜂鸣器报警接口中，单片机I/O承担的主要职责是什么？",
    options: ["直接承担蜂鸣器的全部负载电流", "向驱动级提供控制信号", "代替蜂鸣器把电能转换为声音", "通过改变晶振连接来接通报警"],
    correctAnswer: "向驱动级提供控制信号",
    ka: "8.6.1",
    chapter: 8,
    explanation: "I/O输出控制信号，三极管驱动级根据该信号通断蜂鸣器的负载支路。控制端负责发出指令，驱动级承担负载驱动，不能把两者承担的电流混为一谈。",
    source: {
      title: "第10章 常用外部电路控制程序的设计（课件第28页）",
      page: 105,
      url: "/resources/course/course-slides.pdf#page=105",
    },
  },

  // 现有实验网页指导补充题；每题保留具体正文标题，既有题号和专项试卷不变。
  {
    "id": 366,
    "type": "multiple-choice",
    "questionText": "在项目1给出的40引脚DIP封装AT89C51图中，电源与地分别接哪两个引脚？",
    "options": [
      "20脚VCC、40脚GND",
      "9脚VCC、31脚GND",
      "40脚VCC、20脚GND",
      "18脚VCC、19脚GND"
    ],
    "correctAnswer": "40脚VCC、20脚GND",
    "ka": "1.4.1",
    "chapter": 1,
    "explanation": "本题限定项目1所示40引脚DIP封装。图中40脚标为VCC、20脚标为GND，不能将其他封装的脚号直接套用。",
    "source": {
      "kind": "guide",
      "title": "项目1网页指导",
      "experimentId": "proj01",
      "section": "AT89C51 芯片引脚功能",
      "url": "/simulation?experiment=proj01&view=guide"
    }
  },
  {
    "id": 367,
    "type": "multiple-choice",
    "questionText": "项目1把P3.0和P3.1分别标为RXD和TXD，这说明什么？",
    "options": [
      "P3.0和P3.1只能作为电源引脚",
      "P3.0和P3.1分别是晶振的两个引脚",
      "P3口只有地址总线功能",
      "这两个端口引脚兼有串口接收与发送功能"
    ],
    "correctAnswer": "这两个端口引脚兼有串口接收与发送功能",
    "ka": "1.4.1",
    "chapter": 1,
    "explanation": "RXD表示串行接收，TXD表示串行发送。引脚图把这两个第二功能与P3.0、P3.1并列标出，连接外设前应核对复用用途。",
    "source": {
      "kind": "guide",
      "title": "项目1网页指导",
      "experimentId": "proj01",
      "section": "AT89C51 芯片引脚功能",
      "url": "/simulation?experiment=proj01&view=guide"
    }
  },
  {
    "id": 368,
    "type": "multiple-choice",
    "questionText": "连接AT89C51外部地址锁存器时，项目1引脚图中哪个信号用于地址锁存？",
    "options": [
      "ALE",
      "RST",
      "TXD",
      "GND"
    ],
    "correctAnswer": "ALE",
    "ka": "1.4.1",
    "chapter": 1,
    "explanation": "项目1把ALE标为地址锁存信号；RST是复位输入，TXD为串行发送，GND是参考地，各信号不能互相替代。",
    "source": {
      "kind": "guide",
      "title": "项目1网页指导",
      "experimentId": "proj01",
      "section": "AT89C51 芯片引脚功能",
      "url": "/simulation?experiment=proj01&view=guide"
    }
  },
  {
    "id": 369,
    "type": "multiple-choice",
    "questionText": "项目1的最小系统示例把晶振连接在哪里？",
    "options": [
      "P1.0与P1.1之间",
      "XTAL1与XTAL2之间",
      "RXD与TXD之间",
      "ALE与PSEN之间"
    ],
    "correctAnswer": "XTAL1与XTAL2之间",
    "ka": "1.4.3",
    "chapter": 1,
    "explanation": "指导中的晶振电路接在XTAL1和XTAL2之间，用于提供时钟；P1和串口引脚在该示例中不是晶振连接端。",
    "source": {
      "kind": "guide",
      "title": "项目1网页指导",
      "experimentId": "proj01",
      "section": "最小系统电路",
      "url": "/simulation?experiment=proj01&view=guide"
    }
  },
  {
    "id": 370,
    "type": "multiple-choice",
    "questionText": "按项目1示例，RST节点用于哪项功能？",
    "options": [
      "存放流水灯段码",
      "持续输出串口数据",
      "上电或手动触发复位",
      "替代程序存储器"
    ],
    "correctAnswer": "上电或手动触发复位",
    "ka": "1.4.3",
    "chapter": 1,
    "explanation": "项目1列出RST上的上电复位电路及可选手动按钮。复位电路负责使控制器进入规定初始状态，不承担程序存储。",
    "source": {
      "kind": "guide",
      "title": "项目1网页指导",
      "experimentId": "proj01",
      "section": "最小系统电路",
      "url": "/simulation?experiment=proj01&view=guide"
    }
  },
  {
    "id": 371,
    "type": "multiple-choice",
    "questionText": "复用项目1的12MHz晶振示例到另一款兼容芯片时，哪个做法合理？",
    "options": [
      "所有兼容芯片都必须使用30pF电容",
      "忽略目标芯片的时钟要求",
      "用任意I/O引脚代替XTAL引脚",
      "依据目标芯片手册重新核对晶振与负载电容"
    ],
    "correctAnswer": "依据目标芯片手册重新核对晶振与负载电容",
    "ka": "1.4.3",
    "chapter": 1,
    "explanation": "指导中的12MHz和30pF属于该示例电路取值，不能据此推断所有兼容芯片的推荐参数相同；实际连接须结合目标器件要求。",
    "source": {
      "kind": "guide",
      "title": "项目1网页指导",
      "experimentId": "proj01",
      "section": "最小系统电路",
      "url": "/simulation?experiment=proj01&view=guide"
    }
  },
  {
    "id": 372,
    "type": "multiple-choice",
    "questionText": "项目1在片内程序地址范围使用AT89C51内部Flash时，EA引脚应如何连接？",
    "options": [
      "接VCC",
      "接GND",
      "接蜂鸣器输出",
      "接收发数据线"
    ],
    "correctAnswer": "接VCC",
    "ka": "1.4.4",
    "chapter": 1,
    "explanation": "项目1用EA接VCC选择片内程序存储器。本题限定片内程序地址范围；EA接地则要求从外部程序存储器取指。",
    "source": {
      "kind": "guide",
      "title": "项目1网页指导",
      "experimentId": "proj01",
      "section": "最小系统电路",
      "url": "/simulation?experiment=proj01&view=guide"
    }
  },
  {
    "id": 373,
    "type": "multiple-choice",
    "questionText": "项目1中EA接GND时，程序应从哪里取得？",
    "options": [
      "内部数据RAM",
      "外部程序存储器",
      "串口接收缓冲器",
      "端口P1锁存器"
    ],
    "correctAnswer": "外部程序存储器",
    "ka": "1.4.4",
    "chapter": 1,
    "explanation": "指导把EA接GND对应到外部ROM。程序存储器和数据RAM的用途不同，不能把选择程序来源理解为选择数据缓冲器。",
    "source": {
      "kind": "guide",
      "title": "项目1网页指导",
      "experimentId": "proj01",
      "section": "最小系统电路",
      "url": "/simulation?experiment=proj01&view=guide"
    }
  },
  {
    "id": 374,
    "type": "multiple-choice",
    "questionText": "项目1列出的最小系统四部分中，哪一组完整对应指导内容？",
    "options": [
      "数码管、蜂鸣器、蓝牙和电机",
      "LCD、键盘、ADC和DAC",
      "电源、晶振、复位和EA连接",
      "串口、网口、USB和无线模块"
    ],
    "correctAnswer": "电源、晶振、复位和EA连接",
    "ka": "1.4.4",
    "chapter": 1,
    "explanation": "指导按电源、晶振、复位及EA连接组织最小系统；显示、传感器和电机是应用外设，不是该示例列出的四个基础部分。",
    "source": {
      "kind": "guide",
      "title": "项目1网页指导",
      "experimentId": "proj01",
      "section": "最小系统电路",
      "url": "/simulation?experiment=proj01&view=guide"
    }
  },
  {
    "id": 375,
    "type": "multiple-choice",
    "questionText": "经典8051的P0口作普通数字输出、需要获得稳定高电平时，应注意什么？",
    "options": [
      "P0内部上拉始终与P1完全相同",
      "P0不能输出低电平",
      "把P0所有引脚短接到地即可",
      "开漏结构需要按电路配置外接上拉电阻"
    ],
    "correctAnswer": "开漏结构需要按电路配置外接上拉电阻",
    "ka": "2.3.1",
    "chapter": 2,
    "explanation": "实验1说明P0为开漏输出。作为普通I/O使用时，高电平能力依赖相应上拉电路，不能套用P1内部上拉的描述。",
    "source": {
      "kind": "guide",
      "title": "实验1网页指导",
      "experimentId": "exp01",
      "section": "8051 并行 I/O 口结构",
      "url": "/simulation?experiment=exp01&view=guide"
    }
  },
  {
    "id": 376,
    "type": "multiple-choice",
    "questionText": "在外部存储器总线功能下，P0口复用承担什么？",
    "options": [
      "低8位地址与8位数据",
      "仅高8位地址",
      "仅复位信号",
      "仅串口时钟"
    ],
    "correctAnswer": "低8位地址与8位数据",
    "ka": "2.3.1",
    "chapter": 2,
    "explanation": "实验1把P0说明为低8位地址和数据的复用端口。P2才承担高8位地址，区分两者才能理解地址锁存的用途。",
    "source": {
      "kind": "guide",
      "title": "实验1网页指导",
      "experimentId": "exp01",
      "section": "8051 并行 I/O 口结构",
      "url": "/simulation?experiment=exp01&view=guide"
    }
  },
  {
    "id": 377,
    "type": "multiple-choice",
    "questionText": "有人把AT89C51手册中的P0整口26mA限值当作每个引脚可用电流，判断是否正确？",
    "options": [
      "正确，8个引脚均可同时灌入26mA",
      "不正确，整口上限不能当成单引脚额定驱动能力",
      "正确，而且无需限流电阻",
      "只要程序运行就不必检查电流"
    ],
    "correctAnswer": "不正确，整口上限不能当成单引脚额定驱动能力",
    "ka": "2.3.1",
    "chapter": 2,
    "explanation": "实验1明确26mA为P0整口灌电流上限，并要求按手册测试条件校核；单脚能力、整口总电流和低电平电压保证是不同约束。",
    "source": {
      "kind": "guide",
      "title": "实验1网页指导",
      "experimentId": "exp01",
      "section": "8051 并行 I/O 口结构",
      "url": "/simulation?experiment=exp01&view=guide"
    }
  },
  {
    "id": 378,
    "type": "multiple-choice",
    "questionText": "实验1中P1被描述为哪种端口？",
    "options": [
      "没有上拉的纯模拟输入口",
      "专用高压电机功率端口",
      "带内部上拉的准双向口",
      "只能发送串行数据的端口"
    ],
    "correctAnswer": "带内部上拉的准双向口",
    "ka": "2.3.2",
    "chapter": 2,
    "explanation": "实验1的P1说明包含准双向结构和内部上拉。它仍受数字I/O电气规格约束，不能直接视为电机功率输出端。",
    "source": {
      "kind": "guide",
      "title": "实验1网页指导",
      "experimentId": "exp01",
      "section": "8051 并行 I/O 口结构",
      "url": "/simulation?experiment=exp01&view=guide"
    }
  },
  {
    "id": 379,
    "type": "multiple-choice",
    "questionText": "按实验1的经典8051复位说明，P1端口锁存器的初始值是什么？",
    "options": [
      "00H",
      "55H",
      "80H",
      "FFH"
    ],
    "correctAnswer": "FFH",
    "ka": "2.3.2",
    "chapter": 2,
    "explanation": "指导说明P1复位后默认各位为高，即8位全1，十六进制为FFH。锁存器初态与外部负载下实测引脚电压还应区分。",
    "source": {
      "kind": "guide",
      "title": "实验1网页指导",
      "experimentId": "exp01",
      "section": "8051 并行 I/O 口结构",
      "url": "/simulation?experiment=exp01&view=guide"
    }
  },
  {
    "id": 380,
    "type": "multiple-choice",
    "questionText": "仅控制P1.0而希望保持P1其他位的锁存状态，哪类操作更合适？",
    "options": [
      "对P1.0执行位操作",
      "每次给P1写入00H",
      "每次给P1写入FFH",
      "只修改串口SBUF"
    ],
    "correctAnswer": "对P1.0执行位操作",
    "ka": "2.3.2",
    "chapter": 2,
    "explanation": "实验1说明P1可逐位操作。位操作可选择目标位，整字节写00H或FFH会同时改变多个位，SBUF则不控制P1.0。",
    "source": {
      "kind": "guide",
      "title": "实验1网页指导",
      "experimentId": "exp01",
      "section": "8051 并行 I/O 口结构",
      "url": "/simulation?experiment=exp01&view=guide"
    }
  },
  {
    "id": 381,
    "type": "multiple-choice",
    "questionText": "外部存储器扩展使用16位地址时，P2负责哪一部分？",
    "options": [
      "低8位地址和数据复用",
      "高8位地址",
      "串口帧中的停止位",
      "中断向量中的全部指令"
    ],
    "correctAnswer": "高8位地址",
    "ka": "2.3.3",
    "chapter": 2,
    "explanation": "实验1把P2的第二功能说明为地址总线高8位；低8位地址与数据复用由P0承担，不能交换这两组端口用途。",
    "source": {
      "kind": "guide",
      "title": "实验1网页指导",
      "experimentId": "exp01",
      "section": "8051 并行 I/O 口结构",
      "url": "/simulation?experiment=exp01&view=guide"
    }
  },
  {
    "id": 382,
    "type": "multiple-choice",
    "questionText": "项目使用外部存储器高位地址后，又将同一组P2引脚直接作为独立LED控制口，有什么问题？",
    "options": [
      "P2会自动提供两套互不影响的引脚",
      "只要LED数量少就绝无冲突",
      "存在引脚功能冲突，需要重新分配接口",
      "修改LED颜色即可解决总线冲突"
    ],
    "correctAnswer": "存在引脚功能冲突，需要重新分配接口",
    "ka": "2.3.3",
    "chapter": 2,
    "explanation": "P2普通I/O与高8位地址功能使用同一组物理引脚。对同一时段的不同用途必须安排接口，不能认为复用等于并行独立使用。",
    "source": {
      "kind": "guide",
      "title": "实验1网页指导",
      "experimentId": "exp01",
      "section": "8051 并行 I/O 口结构",
      "url": "/simulation?experiment=exp01&view=guide"
    }
  },
  {
    "id": 383,
    "type": "multiple-choice",
    "questionText": "比较实验1中的P0与P2结构，哪项符合指导？",
    "options": [
      "P0与P2都没有第二功能",
      "P0承担高8位地址而P2承担低8位数据",
      "P2是专用模拟输入端口",
      "P0为开漏口，P2为准双向口"
    ],
    "correctAnswer": "P0为开漏口，P2为准双向口",
    "ka": "2.3.3",
    "chapter": 2,
    "explanation": "指导分别给出P0开漏结构与P2准双向结构，并列出各自总线功能；结构差异会影响普通I/O电路的连接方法。",
    "source": {
      "kind": "guide",
      "title": "实验1网页指导",
      "experimentId": "exp01",
      "section": "8051 并行 I/O 口结构",
      "url": "/simulation?experiment=exp01&view=guide"
    }
  },
  {
    "id": 384,
    "type": "multiple-choice",
    "questionText": "按项目1引脚图，外部中断0信号INT0对应哪个端口位？",
    "options": [
      "P3.2",
      "P3.0",
      "P1.2",
      "P2.0"
    ],
    "correctAnswer": "P3.2",
    "ka": "2.3.4",
    "chapter": 2,
    "explanation": "项目1将INT0与P3.2标在同一引脚位置；P3.0的第二功能是RXD。连接外部中断按键前必须核对该映射。",
    "source": {
      "kind": "guide",
      "title": "项目1网页指导",
      "experimentId": "proj01",
      "section": "AT89C51 芯片引脚功能",
      "url": "/simulation?experiment=proj01&view=guide"
    }
  },
  {
    "id": 385,
    "type": "multiple-choice",
    "questionText": "按项目1引脚图，计数器T1的外部输入对应哪个端口位？",
    "options": [
      "P3.1",
      "P3.5",
      "P2.5",
      "P1.5"
    ],
    "correctAnswer": "P3.5",
    "ka": "2.3.4",
    "chapter": 2,
    "explanation": "引脚图中T0对应P3.4、T1对应P3.5。它们是外部计数输入，不应与定时器软件编号或普通端口序号混淆。",
    "source": {
      "kind": "guide",
      "title": "项目1网页指导",
      "experimentId": "proj01",
      "section": "AT89C51 芯片引脚功能",
      "url": "/simulation?experiment=proj01&view=guide"
    }
  },
  {
    "id": 386,
    "type": "multiple-choice",
    "questionText": "项目1将P3.6和P3.7分别标为WR和RD，这两个第二功能用于什么？",
    "options": [
      "晶振输入和输出",
      "芯片电源与地",
      "外部数据存储器的写与读控制",
      "数码管段码的个位和十位"
    ],
    "correctAnswer": "外部数据存储器的写与读控制",
    "ka": "2.3.4",
    "chapter": 2,
    "explanation": "引脚图给出WR和RD控制信号，分别承担外部数据存储器写、读选通；这与P3.0、P3.1的串口功能不同。",
    "source": {
      "kind": "guide",
      "title": "项目1网页指导",
      "experimentId": "proj01",
      "section": "AT89C51 芯片引脚功能",
      "url": "/simulation?experiment=proj01&view=guide"
    }
  },
  {
    "id": 387,
    "type": "multiple-choice",
    "questionText": "实验1采用LED阳极接VCC、阴极经电阻接P1的灌电流接法，P1.x为何值时LED点亮？",
    "options": [
      "1",
      "只有交替写入0和1才可能亮",
      "与端口电平无关",
      "0"
    ],
    "correctAnswer": "0",
    "ka": "2.3.5",
    "chapter": 2,
    "explanation": "该接法在P1.x输出低电平时形成从VCC经LED和电阻流入端口的电流路径，因此实验1的LED控制为低有效。",
    "source": {
      "kind": "guide",
      "title": "实验1网页指导",
      "experimentId": "exp01",
      "section": "LED 驱动原理",
      "url": "/simulation?experiment=exp01&view=guide"
    }
  },
  {
    "id": 388,
    "type": "multiple-choice",
    "questionText": "按实验1示例，VCC=5V、LED压降2V、忽略VOL、目标电流不超过1.5mA时，限流电阻至少应为多少？",
    "options": [
      "2kΩ",
      "200Ω",
      "20Ω",
      "20kΩ才是最小值"
    ],
    "correctAnswer": "2kΩ",
    "ka": "2.3.5",
    "chapter": 2,
    "explanation": "按R≥(5−2)/0.0015计算得2000Ω。这里采用题设示例条件，实物还须核对供电、LED压降、电阻公差和端口总电流。",
    "source": {
      "kind": "guide",
      "title": "实验1网页指导",
      "experimentId": "exp01",
      "section": "LED 驱动原理",
      "url": "/simulation?experiment=exp01&view=guide"
    }
  },
  {
    "id": 389,
    "type": "multiple-choice",
    "questionText": "希望把实验1LED电流增大到端口规格不能保证的范围，正确的下一步是什么？",
    "options": [
      "仅把延时循环写得更长",
      "采用外置驱动器并校核器件与总电流",
      "去掉限流电阻",
      "把软件运行速度调快即可提高额定电流"
    ],
    "correctAnswer": "采用外置驱动器并校核器件与总电流",
    "ka": "2.3.5",
    "chapter": 2,
    "explanation": "实验1要求较大负载电流使用外置驱动器。程序延时或仿真速度不会改变芯片的电气额定能力，也不能替代限流措施。",
    "source": {
      "kind": "guide",
      "title": "实验1网页指导",
      "experimentId": "exp01",
      "section": "LED 驱动原理",
      "url": "/simulation?experiment=exp01&view=guide"
    }
  },
  {
    "id": 390,
    "type": "multiple-choice",
    "questionText": "若内部RAM[55H]=A6H，执行MOV A,#55H后A是什么？",
    "options": [
      "A6H",
      "00H",
      "55H",
      "由RAM[55H]决定"
    ],
    "correctAnswer": "55H",
    "ka": "3.1.1",
    "chapter": 3,
    "explanation": "#表示立即数，操作数55H包含在指令中；本条指令不读取55H地址的RAM，因此不会取得其中的A6H。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "8051 寻址方式",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 391,
    "type": "multiple-choice",
    "questionText": "若RAM[30H]=72H，执行MOV A,30H后A是什么？",
    "options": [
      "30H",
      "00H",
      "直接地址不能用于MOV",
      "72H"
    ],
    "correctAnswer": "72H",
    "ka": "3.1.2",
    "chapter": 3,
    "explanation": "指令没有#号，30H是内部RAM直接地址。MOV把该地址中的72H送入A，不能把地址值误当作操作数。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "8051 寻址方式",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 392,
    "type": "multiple-choice",
    "questionText": "当前寄存器组R3=28H，执行MOV A,R3时使用哪个数据？",
    "options": [
      "当前寄存器组R3中的28H",
      "RAM[28H]中的内容",
      "立即数03H",
      "程序存储器地址0003H中的内容"
    ],
    "correctAnswer": "当前寄存器组R3中的28H",
    "ka": "3.1.3",
    "chapter": 3,
    "explanation": "寄存器寻址直接使用指定工作寄存器的内容；本例读当前组R3，不把28H再次解释为间接地址。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "8051 寻址方式",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 393,
    "type": "multiple-choice",
    "questionText": "R0=40H且RAM[40H]=9AH，执行MOV A,@R0后A是什么？",
    "options": [
      "40H",
      "9AH",
      "00H",
      "R0的编号0"
    ],
    "correctAnswer": "9AH",
    "ka": "3.1.4",
    "chapter": 3,
    "explanation": "@R0表示把R0作为地址指针，先取得地址40H，再读取该RAM单元中的9AH，和MOV A,R0的结果不同。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "8051 寻址方式",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 394,
    "type": "multiple-choice",
    "questionText": "DPTR=1200H且A=03H时，MOVC A,@A+DPTR读取哪个程序存储器地址？",
    "options": [
      "0003H",
      "1200H",
      "1203H",
      "内部RAM的03H"
    ],
    "correctAnswer": "1203H",
    "ka": "3.1.5",
    "chapter": 3,
    "explanation": "变址寻址将表基址DPTR与A中的偏移相加，1200H+03H=1203H；MOVC读取代码空间，不能换成内部RAM访问。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "8051 寻址方式",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 395,
    "type": "multiple-choice",
    "questionText": "SJMP指令位于0100H，指令长度2字节，相对偏移为+5时目标地址是什么？",
    "options": [
      "0105H",
      "0102H",
      "0005H",
      "0107H"
    ],
    "correctAnswer": "0107H",
    "ka": "3.1.6",
    "chapter": 3,
    "explanation": "实验2给出PC←PC+2+偏移。相对位移以这条两字节指令之后的0102H为基准，加5后到0107H。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "8051 寻址方式",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 396,
    "type": "multiple-choice",
    "questionText": "执行SETB P1.0，目标对象是什么？",
    "options": [
      "P1端口的第0位",
      "整个P1端口的全部8位",
      "内部RAM地址01H的整个字节",
      "程序计数器的第0位"
    ],
    "correctAnswer": "P1端口的第0位",
    "ka": "3.1.7",
    "chapter": 3,
    "explanation": "位寻址把P1.0作为单个位目标，SETB将该位置1；这不同于给整个端口写入一个字节。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "8051 寻址方式",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 397,
    "type": "multiple-choice",
    "questionText": "执行MOV 30H,#6CH时，数据流向是什么？",
    "options": [
      "把30H写入RAM[6CH]",
      "把立即数6CH写入内部RAM的30H单元",
      "把A写入代码地址306CH",
      "把RAM[30H]写入A"
    ],
    "correctAnswer": "把立即数6CH写入内部RAM的30H单元",
    "ka": "3.2.1",
    "chapter": 3,
    "explanation": "MOV的第一个操作数为目的，第二个为源。本题30H是直接目的地址，#6CH为立即数，因此写入RAM[30H]。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "数据传送指令详解",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 398,
    "type": "multiple-choice",
    "questionText": "MOV A,#01H与MOV A,#03H执行后，奇偶标志P分别是多少？",
    "options": [
      "先0，后1",
      "两次都保持旧P",
      "先1，后0",
      "两次都为1"
    ],
    "correctAnswer": "先1，后0",
    "ka": "3.2.1",
    "chapter": 3,
    "explanation": "指导说明硬件按A中1的数量更新奇偶标志：01H含一个1，03H含两个1，因此P依次为1和0。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "数据传送指令详解",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 399,
    "type": "multiple-choice",
    "questionText": "把“所有MOV指令都不改变PSW”作为规则是否正确？",
    "options": [
      "正确，包括直接写PSW的MOV",
      "正确，因为MOV不会访问任何寄存器",
      "只要使用立即数就绝不改变P",
      "不正确，写A可改变P，MOV C,bit可改变CY"
    ],
    "correctAnswer": "不正确，写A可改变P，MOV C,bit可改变CY",
    "ka": "3.2.1",
    "chapter": 3,
    "explanation": "指导明确普通传送不按算术结果更新CY、AC、OV，但A的奇偶性会影响P，且MOV C,bit或直接写PSW可改变状态位。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "数据传送指令详解",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 400,
    "type": "multiple-choice",
    "questionText": "TAB定义为DB 3FH,06H,5BH，DPTR指向TAB且A=02H，MOVC A,@A+DPTR后A是什么？",
    "options": [
      "5BH",
      "3FH",
      "06H",
      "02H"
    ],
    "correctAnswer": "5BH",
    "ka": "3.2.3",
    "chapter": 3,
    "explanation": "查表索引从0开始：0对应3FH、1对应06H、2对应5BH。MOVC用基址加索引读取代码空间，并以表值替换A。",
    "source": {
      "kind": "guide",
      "title": "实验4网页指导",
      "experimentId": "exp04",
      "section": "MOVC 查表指令",
      "url": "/simulation?experiment=exp04&view=guide"
    }
  },
  {
    "id": 401,
    "type": "multiple-choice",
    "questionText": "实验4用DB定义数码管段码表，MOVC从哪个空间读取这张表？",
    "options": [
      "外部数据RAM空间",
      "程序存储器空间",
      "P0端口引脚",
      "串口接收缓冲器"
    ],
    "correctAnswer": "程序存储器空间",
    "ka": "3.2.3",
    "chapter": 3,
    "explanation": "指导明确DB在代码空间定义常数表，MOVC读取程序存储器；内部MOV和外部数据MOVX不能代替这条查表指令。",
    "source": {
      "kind": "guide",
      "title": "实验4网页指导",
      "experimentId": "exp04",
      "section": "MOVC 查表指令",
      "url": "/simulation?experiment=exp04&view=guide"
    }
  },
  {
    "id": 402,
    "type": "multiple-choice",
    "questionText": "连续查表时为什么不能把上一次MOVC执行后的A直接当作下一个索引？",
    "options": [
      "MOVC会永久清零DPTR",
      "MOVC会自动停止程序",
      "A已被替换为表中数据，需重新设置所需索引",
      "A始终保持原索引，不需要处理"
    ],
    "correctAnswer": "A已被替换为表中数据，需重新设置所需索引",
    "ka": "3.2.3",
    "chapter": 3,
    "explanation": "MOVC的结果写回A，原索引不再保留。下一次访问应依据需要重新装入索引，避免把段码误当成偏移。",
    "source": {
      "kind": "guide",
      "title": "实验4网页指导",
      "experimentId": "exp04",
      "section": "MOVC 查表指令",
      "url": "/simulation?experiment=exp04&view=guide"
    }
  },
  {
    "id": 403,
    "type": "multiple-choice",
    "questionText": "实验5延时入口先保存R6再保存R7，返回前应按什么顺序恢复？",
    "options": [
      "先恢复R6，再恢复R7",
      "只恢复R6",
      "恢复顺序与保存顺序完全无关",
      "先恢复R7，再恢复R6"
    ],
    "correctAnswer": "先恢复R7，再恢复R6",
    "ka": "3.2.4",
    "chapter": 3,
    "explanation": "堆栈按后进先出工作。指导要求入口保存、出口按相反顺序恢复，因此最后压入的R7必须先弹出。",
    "source": {
      "kind": "guide",
      "title": "实验5网页指导",
      "experimentId": "exp05",
      "section": "消抖延时的条件与寄存器保护",
      "url": "/simulation?experiment=exp05&view=guide"
    }
  },
  {
    "id": 404,
    "type": "multiple-choice",
    "questionText": "实验5把SP初始化为2FH，首个压栈字节从哪里开始存放？",
    "options": [
      "30H",
      "2FH",
      "20H",
      "00H"
    ],
    "correctAnswer": "30H",
    "ka": "3.2.4",
    "chapter": 3,
    "explanation": "8051压栈时先增加SP再存数据。SP设为2FH后首个字节进入30H，从而避开该程序20H—22H的变量区域。",
    "source": {
      "kind": "guide",
      "title": "实验5网页指导",
      "experimentId": "exp05",
      "section": "消抖延时的条件与寄存器保护",
      "url": "/simulation?experiment=exp05&view=guide"
    }
  },
  {
    "id": 405,
    "type": "multiple-choice",
    "questionText": "实验5延时程序使用寄存器组0，PUSH 06H保存的是什么？",
    "options": [
      "无论当前组如何都自动选择当前R6",
      "组0的R6对应的直接地址单元",
      "立即数06H",
      "第6条程序指令"
    ],
    "correctAnswer": "组0的R6对应的直接地址单元",
    "ka": "3.2.4",
    "chapter": 3,
    "explanation": "PUSH采用直接地址，06H是寄存器组0中R6的地址。程序明确选择组0后，这条指令才与保存所用R6的目标一致。",
    "source": {
      "kind": "guide",
      "title": "实验5网页指导",
      "experimentId": "exp05",
      "section": "消抖延时的条件与寄存器保护",
      "url": "/simulation?experiment=exp05&view=guide"
    }
  },
  {
    "id": 406,
    "type": "multiple-choice",
    "questionText": "多字节无符号加法在低字节ADD之后，高字节为什么使用ADDC？",
    "options": [
      "自动跳过高字节",
      "把高字节移到外部RAM",
      "把低字节产生的进位加入高字节运算",
      "将二进制数自动转成ASCII"
    ],
    "correctAnswer": "把低字节产生的进位加入高字节运算",
    "ka": "3.3.1",
    "chapter": 3,
    "explanation": "ADDC执行带进位加法，将CY纳入当前字节计算。因此低字节进位才能继续传到高字节，形成多字节加法。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 407,
    "type": "multiple-choice",
    "questionText": "A=FFH，执行ADD A,#01H后，8位结果A及CY是什么？",
    "options": [
      "A=00H，CY=0",
      "A=FFH，CY=1",
      "A=01H，CY=0",
      "A=00H，CY=1"
    ],
    "correctAnswer": "A=00H，CY=1",
    "ka": "3.3.1",
    "chapter": 3,
    "explanation": "FFH+01H=100H，低8位保存在A中为00H，超出的第9位形成CY=1；不能只看A而漏掉进位。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 408,
    "type": "multiple-choice",
    "questionText": "高字节运算前A=12H、CY=1，执行ADDC A,#20H后A是什么？",
    "options": [
      "33H",
      "32H",
      "21H",
      "13H"
    ],
    "correctAnswer": "33H",
    "ka": "3.3.1",
    "chapter": 3,
    "explanation": "带进位加法计算12H+20H+1=33H。若改用ADD将得到32H，丢失来自前一字节的进位。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 409,
    "type": "multiple-choice",
    "questionText": "要用SUBB完成不含前次借位的单字节减法，开始前通常应做什么？",
    "options": [
      "SETB C",
      "CLR C",
      "CLR A",
      "只增加SP"
    ],
    "correctAnswer": "CLR C",
    "ka": "3.3.2",
    "chapter": 3,
    "explanation": "SUBB计算A减源操作数再减CY。单字节独立减法需先清除旧CY，避免把前次借位带入当前运算。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 410,
    "type": "multiple-choice",
    "questionText": "A=10H、CY=1，执行SUBB A,#03H后的A是什么？",
    "options": [
      "0DH",
      "0EH",
      "0CH",
      "13H"
    ],
    "correctAnswer": "0CH",
    "ka": "3.3.2",
    "chapter": 3,
    "explanation": "SUBB会计入入口CY，本例计算10H−03H−1=0CH；0DH是忽略借位时的结果。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 411,
    "type": "multiple-choice",
    "questionText": "先CLR C，A=20H，再执行SUBB A,#30H，结果和借位如何？",
    "options": [
      "A=10H，CY=0",
      "A=F0H，CY=0",
      "A=00H，CY=1",
      "A=F0H，CY=1"
    ],
    "correctAnswer": "A=F0H，CY=1",
    "ka": "3.3.2",
    "chapter": 3,
    "explanation": "20H−30H为−16，8位结果按模256保存为F0H。无符号数不够减，借位标志CY因此置1。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 412,
    "type": "multiple-choice",
    "questionText": "MUL AB完成乘法后，16位积的低字节和高字节分别存在哪里？",
    "options": [
      "低字节在A，高字节在B",
      "低字节在B，高字节在A",
      "全部存入DPTR",
      "只保留A中的低4位"
    ],
    "correctAnswer": "低字节在A，高字节在B",
    "ka": "3.3.3",
    "chapter": 3,
    "explanation": "指导说明MUL AB用两个8位无符号操作数相乘，低字节返回A、高字节返回B，读取完整乘积时要同时检查两者。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 413,
    "type": "multiple-choice",
    "questionText": "A=20H、B=10H，执行MUL AB后A与B是什么？",
    "options": [
      "A=02H，B=00H",
      "A=00H，B=02H",
      "A=30H，B=00H",
      "A=10H，B=20H"
    ],
    "correctAnswer": "A=00H，B=02H",
    "ka": "3.3.3",
    "chapter": 3,
    "explanation": "20H×10H=0200H，即32×16=512。低字节00H放A，高字节02H放B，而不是按加法得到30H。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 414,
    "type": "multiple-choice",
    "questionText": "按实验2说明，MUL AB的无符号乘积大于255时，OV表示什么？",
    "options": [
      "发生有符号加法借位",
      "电源电压超限",
      "乘积超出单个8位字节，OV=1",
      "定时器T0已经溢出"
    ],
    "correctAnswer": "乘积超出单个8位字节，OV=1",
    "ka": "3.3.3",
    "chapter": 3,
    "explanation": "MUL的OV在乘积不能仅由A的8位容纳时置1，完整积仍在B:A中；它不表示定时器或电源状态。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 415,
    "type": "multiple-choice",
    "questionText": "DIV AB执行合法的无符号除法后，商和余数分别放在哪里？",
    "options": [
      "商在B，余数在A",
      "都放入CY",
      "都放入DPTR",
      "商在A，余数在B"
    ],
    "correctAnswer": "商在A，余数在B",
    "ka": "3.3.4",
    "chapter": 3,
    "explanation": "实验2明确DIV AB以A为被除数、B为除数，结果商回到A、余数回到B，后续显示应据此读取。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 416,
    "type": "multiple-choice",
    "questionText": "A=29、B=10，执行DIV AB后A和B的十进制值分别是什么？",
    "options": [
      "A=2，B=9",
      "A=9，B=2",
      "A=19，B=0",
      "A=3，B=1"
    ],
    "correctAnswer": "A=2，B=9",
    "ka": "3.3.4",
    "chapter": 3,
    "explanation": "29除以10得到商2、余数9，因此A=2、B=9。这种分解可用于把两位十进制数分成十位和个位。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 417,
    "type": "multiple-choice",
    "questionText": "在用DIV AB把小时23拆成十位和个位时，B应先装入哪个十进制数？",
    "options": [
      "2",
      "10",
      "16",
      "23"
    ],
    "correctAnswer": "10",
    "ka": "3.3.4",
    "chapter": 3,
    "explanation": "按十进制位数分解应除以10。商是十位、余数是个位，若除以16得到的是十六进制半字节分解。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 418,
    "type": "multiple-choice",
    "questionText": "DA A十进制调整应配合哪类运算使用？",
    "options": [
      "任意SUBB减法后均可套用",
      "MOVC读取字符串后",
      "压缩BCD数的ADD或ADDC加法",
      "定时器溢出后无需检查A"
    ],
    "correctAnswer": "压缩BCD数的ADD或ADDC加法",
    "ka": "3.3.5",
    "chapter": 3,
    "explanation": "实验2把DA A限定在ADD或ADDC之后，用于把BCD加法的二进制结果调整为合法十进制数字，不能当作通用数制转换。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 419,
    "type": "multiple-choice",
    "questionText": "压缩BCD数09H与01H相加后执行DA A，A应是什么？",
    "options": [
      "0AH",
      "01H",
      "90H",
      "10H"
    ],
    "correctAnswer": "10H",
    "ka": "3.3.5",
    "chapter": 3,
    "explanation": "09H+01H先得到0AH，低半字节超出BCD数字0—9，十进制调整补6后得到10H，表示十进制10。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 420,
    "type": "multiple-choice",
    "questionText": "实验2中压缩BCD数87H和95H相加并调整后A=82H、CY=1，完整十进制结果是什么？",
    "options": [
      "182",
      "82",
      "130",
      "282"
    ],
    "correctAnswer": "182",
    "ka": "3.3.5",
    "chapter": 3,
    "explanation": "调整后的82H表示低两位十进制82，CY提供百位进位1，合起来是182；不能把82H直接按普通十六进制解释。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "算术运算与标志位（第二段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 421,
    "type": "multiple-choice",
    "questionText": "要保留A的低4位并清除高4位，应使用哪条指令？",
    "options": [
      "ORL A,#0FH",
      "ANL A,#0FH",
      "XRL A,#0FH",
      "ANL A,#F0H"
    ],
    "correctAnswer": "ANL A,#0FH",
    "ka": "3.4.1",
    "chapter": 3,
    "explanation": "与掩码0FH相与时，低4位与1相与保留，高4位与0相与清除；F0H会反过来保留高4位。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 422,
    "type": "multiple-choice",
    "questionText": "A=A5H，执行ANL A,#3CH后A是什么？",
    "options": [
      "BDH",
      "99H",
      "24H",
      "3CH"
    ],
    "correctAnswer": "24H",
    "ka": "3.4.1",
    "chapter": 3,
    "explanation": "A5H为10100101B，3CH为00111100B；逐位与只保留两数同时为1的位，结果00100100B即24H。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 423,
    "type": "multiple-choice",
    "questionText": "对A执行ANL A,#00H后结果是什么？",
    "options": [
      "保持原值",
      "FFH",
      "只清除最低位",
      "00H"
    ],
    "correctAnswer": "00H",
    "ka": "3.4.1",
    "chapter": 3,
    "explanation": "任意位与0相与都得到0，因此全零掩码会清除整个A，而不是仅清除最低位或保留原数据。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 424,
    "type": "multiple-choice",
    "questionText": "希望将A的第3位置1、其余位保持，应选择什么？",
    "options": [
      "ORL A,#08H",
      "ANL A,#08H",
      "XRL A,#08H",
      "MOV A,#08H"
    ],
    "correctAnswer": "ORL A,#08H",
    "ka": "3.4.2",
    "chapter": 3,
    "explanation": "或运算遇1置1、遇0保留原位。08H只有第3位为1，因而可实现指定位置1而保留其余位。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 425,
    "type": "multiple-choice",
    "questionText": "A=40H，执行ORL A,#05H后A是什么？",
    "options": [
      "00H",
      "45H",
      "05H",
      "35H"
    ],
    "correctAnswer": "45H",
    "ka": "3.4.2",
    "chapter": 3,
    "explanation": "40H与05H没有重叠的置1位，逐位或后同时保留第6位、第2位和第0位，结果为45H。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 426,
    "type": "multiple-choice",
    "questionText": "对同一个字节连续两次执行ORL A,#08H，第3位如何变化？",
    "options": [
      "每次都翻转",
      "第二次清0",
      "第一次置1，第二次仍为1",
      "第一次不变而第二次清0"
    ],
    "correctAnswer": "第一次置1，第二次仍为1",
    "ka": "3.4.2",
    "chapter": 3,
    "explanation": "ORL用于置位而非翻转；某位一旦与1做或运算就保持1，重复相同置位操作不会把它清零。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 427,
    "type": "multiple-choice",
    "questionText": "A=5AH，执行XRL A,#FFH后A是什么？",
    "options": [
      "5AH",
      "FFH",
      "00H",
      "A5H"
    ],
    "correctAnswer": "A5H",
    "ka": "3.4.3",
    "chapter": 3,
    "explanation": "每一位与1异或都会翻转，因此FFH掩码翻转A的全部8位；5AH的按位反值为A5H。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 428,
    "type": "multiple-choice",
    "questionText": "某段程序连续两次执行XRL A,#08H，最终A与初值有什么关系？",
    "options": [
      "恢复为初值",
      "恒为08H",
      "恒为00H",
      "第3位永久置1"
    ],
    "correctAnswer": "恢复为初值",
    "ka": "3.4.3",
    "chapter": 3,
    "explanation": "同一掩码对同一位连续异或两次会先翻转再翻回，其余位均不变，因此整个A恢复初值。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 429,
    "type": "multiple-choice",
    "questionText": "比较两个字节是否完全相同时，它们逐位异或得到00H说明什么？",
    "options": [
      "两个字节一定互补",
      "两个字节各位都相同",
      "两个字节都必须为00H",
      "只说明最高位相同"
    ],
    "correctAnswer": "两个字节各位都相同",
    "ka": "3.4.3",
    "chapter": 3,
    "explanation": "异或在输入位相同时为0、不同为1。8位结果全0意味着全部对应位相同，不要求原字节本身为0。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 430,
    "type": "multiple-choice",
    "questionText": "A=0FH，执行CPL A后的结果是什么？",
    "options": [
      "10H",
      "00H",
      "F0H",
      "0EH"
    ],
    "correctAnswer": "F0H",
    "ka": "3.4.4",
    "chapter": 3,
    "explanation": "CPL A逐位取反：低4位从1变0，高4位从0变1，所以0FH变成F0H；这不是加1或减1。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 431,
    "type": "multiple-choice",
    "questionText": "CPL A与CLR A的作用有什么区别？",
    "options": [
      "二者对所有输入结果都相同",
      "CPL把A恒置FFH",
      "CLR只翻转最高位",
      "CPL逐位翻转，CLR把A全部清0"
    ],
    "correctAnswer": "CPL逐位翻转，CLR把A全部清0",
    "ka": "3.4.4",
    "chapter": 3,
    "explanation": "取反结果取决于原位状态，清零则不依赖原值。只有特定输入下结果可能相同，不能把这两类操作互换。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 432,
    "type": "multiple-choice",
    "questionText": "A=81H，连续执行两次CPL A，最终A是什么？",
    "options": [
      "81H",
      "7EH",
      "00H",
      "FFH"
    ],
    "correctAnswer": "81H",
    "ka": "3.4.4",
    "chapter": 3,
    "explanation": "每一位经过两次取反恢复原值，所以81H先变为7EH，再变回81H；连续取反不等于清零。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 433,
    "type": "multiple-choice",
    "questionText": "A=80H，执行不带进位的RL A后A是什么？",
    "options": [
      "00H",
      "01H",
      "40H",
      "FFH"
    ],
    "correctAnswer": "01H",
    "ka": "3.4.5",
    "chapter": 3,
    "explanation": "RL是8位循环左移，原bit7移回bit0，因此80H变为01H，而不是把移出的位直接丢弃。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 434,
    "type": "multiple-choice",
    "questionText": "A=80H且CY=0，执行RLC A后A和CY是什么？",
    "options": [
      "A=01H，CY=0",
      "A=40H，CY=0",
      "A=00H，CY=1",
      "A=80H，CY=1"
    ],
    "correctAnswer": "A=00H，CY=1",
    "ka": "3.4.5",
    "chapter": 3,
    "explanation": "RLC把CY纳入9位循环：原bit7进入CY，旧CY进入bit0；本例旧CY为0，因此A为00H而新CY为1。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 435,
    "type": "multiple-choice",
    "questionText": "A=01H，执行RR A后A是什么？",
    "options": [
      "00H",
      "02H",
      "81H",
      "80H"
    ],
    "correctAnswer": "80H",
    "ka": "3.4.5",
    "chapter": 3,
    "explanation": "RR是8位循环右移，原bit0绕回bit7，其余位右移，因此01H变成80H，不能误认为逻辑右移后为0。",
    "source": {
      "kind": "guide",
      "title": "实验2网页指导",
      "experimentId": "exp02",
      "section": "逻辑运算与移位（第三段）",
      "url": "/simulation?experiment=exp02&view=guide"
    }
  },
  {
    "id": 436,
    "type": "multiple-choice",
    "questionText": "仅允许T0溢出中断时，除ET0外还必须使能哪个总开关？",
    "options": [
      "EA",
      "RI",
      "SMOD",
      "TR1"
    ],
    "correctAnswer": "EA",
    "ka": "5.2.2",
    "chapter": 5,
    "explanation": "IE中的EA控制全局中断允许，ET0控制T0这一中断源；只设置分开关而总开关关闭时，仍不能正常响应T0中断。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "中断系统",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 437,
    "type": "multiple-choice",
    "questionText": "经典8051中，将EA清0而保留ET0=1，T0中断允许状态如何？",
    "options": [
      "ET0可绕过EA强制响应",
      "总开关关闭，不能仅凭ET0=1响应中断",
      "只影响串口而不影响T0",
      "自动切换成高优先级"
    ],
    "correctAnswer": "总开关关闭，不能仅凭ET0=1响应中断",
    "ka": "5.2.2",
    "chapter": 5,
    "explanation": "指导把EA定义为总开关、ET0定义为源使能。总开关关闭会禁止中断响应，源使能不会提升优先级或绕过全局控制。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "中断系统",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 438,
    "type": "multiple-choice",
    "questionText": "经典8051的IE.5应如何理解？",
    "options": [
      "所有8051上都是ET2",
      "串口接收标志RI",
      "保留位，不能按8052的ET2使用",
      "定时器运行位TR0"
    ],
    "correctAnswer": "保留位，不能按8052的ET2使用",
    "ka": "5.2.2",
    "chapter": 5,
    "explanation": "本课程限定经典8051的五中断源结构，IE.5为保留位。ET2来自含T2的8052等扩展型号，不能把型号差异混入本题。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "中断系统",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 439,
    "type": "multiple-choice",
    "questionText": "经典8051的T0溢出中断入口地址是什么？",
    "options": [
      "0003H",
      "001BH",
      "0023H",
      "000BH"
    ],
    "correctAnswer": "000BH",
    "ka": "5.2.4",
    "chapter": 5,
    "explanation": "实验3中断表将T0溢出列在000BH；0003H为INT0、001BH为T1、0023H为串口，应按源与入口一一对应。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "中断系统",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 440,
    "type": "multiple-choice",
    "questionText": "串口中断服务程序的入口跳转应放在经典8051哪个中断向量地址？",
    "options": [
      "0023H",
      "0013H",
      "000BH",
      "0000H"
    ],
    "correctAnswer": "0023H",
    "ka": "5.2.4",
    "chapter": 5,
    "explanation": "指导中的UART中断向量是0023H，0013H为INT1、000BH为T0；复位入口0000H不是串口中断向量。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "中断系统",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 441,
    "type": "multiple-choice",
    "questionText": "把T1服务入口误放到000BH而不是001BH，会造成什么对应错误？",
    "options": [
      "两个向量会自动交换",
      "T0向量指向了T1服务代码，T1向量未正确安排",
      "T1时钟频率自动加倍",
      "只是代码字体不同，不影响中断对应"
    ],
    "correctAnswer": "T0向量指向了T1服务代码，T1向量未正确安排",
    "ka": "5.2.4",
    "chapter": 5,
    "explanation": "中断硬件按源进入固定向量地址，不会识别程序员给服务代码取的名字；错误的地址布局会把请求与处理函数错配。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "中断系统",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 442,
    "type": "multiple-choice",
    "questionText": "经典12T内核在12MHz晶振下，定时模式每次计数的理想间隔是多少？",
    "options": [
      "12μs",
      "1ms",
      "1μs",
      "0.1s"
    ],
    "correctAnswer": "1μs",
    "ka": "6.1.1",
    "chapter": 6,
    "explanation": "实验3按每机器周期12个晶振周期计算，12/12MHz=1μs。该结论限定经典12T内核，不可直接套用1T型号。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "8051 定时器/计数器原理",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 443,
    "type": "multiple-choice",
    "questionText": "经典8051选择计数模式时，T0/T1的计数事件来自哪里？",
    "options": [
      "每次读取SBUF",
      "每次执行MOVC",
      "显示页面刷新一次",
      "相应外部引脚的有效下降沿"
    ],
    "correctAnswer": "相应外部引脚的有效下降沿",
    "ka": "6.1.1",
    "chapter": 6,
    "explanation": "指导区分内部定时与外部计数：计数模式依据T0或T1引脚的外部下降沿，不能把浏览器刷新当成硬件事件。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "8051 定时器/计数器原理",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 444,
    "type": "multiple-choice",
    "questionText": "在经典8051的TMOD中，C/T=0与C/T=1分别选择什么？",
    "options": [
      "内部定时与外部计数",
      "串口发送与串口接收",
      "中断开启与中断关闭",
      "高优先级与低优先级"
    ],
    "correctAnswer": "内部定时与外部计数",
    "ka": "6.1.1",
    "chapter": 6,
    "explanation": "C/T选择计时来源，0表示按内部机器周期定时，1表示外部事件计数；中断允许和优先级分别由其他寄存器控制。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "8051 定时器/计数器原理",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 445,
    "type": "multiple-choice",
    "questionText": "经典8051的TMOD低4位控制哪个定时器？",
    "options": [
      "T1",
      "T0",
      "串口SBUF",
      "程序计数器PC"
    ],
    "correctAnswer": "T0",
    "ka": "6.1.2",
    "chapter": 6,
    "explanation": "指导将TMOD分为两个半字节：高4位控制T1，低4位控制T0，配置其中一个时应避免无意覆盖另一个。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "8051 定时器/计数器原理",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 446,
    "type": "multiple-choice",
    "questionText": "已知T1占用TMOD高4位，希望只将T0设为模式1、GATE=0、C/T=0，如何处理TMOD？",
    "options": [
      "无条件写入00H",
      "无条件把高4位清0",
      "保留高4位，低4位改为0001B",
      "只设置串口RI位"
    ],
    "correctAnswer": "保留高4位，低4位改为0001B",
    "ka": "6.1.2",
    "chapter": 6,
    "explanation": "T0配置在低4位，模式1对应M1M0=01；保留高4位可避免破坏T1用途，这比不加判断地重写整个寄存器稳妥。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "8051 定时器/计数器原理",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 447,
    "type": "multiple-choice",
    "questionText": "在TMOD中GATE=1时，定时器运行除TR控制外还受什么条件约束？",
    "options": [
      "A中数据是否为0",
      "PC是否处于0000H",
      "LED颜色是否改变",
      "对应INT引脚电平条件"
    ],
    "correctAnswer": "对应INT引脚电平条件",
    "ka": "6.1.2",
    "chapter": 6,
    "explanation": "实验3将GATE=1定义为TR与对应INT输入共同控制；它不是通过累加器或程序地址决定是否计数。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "8051 定时器/计数器原理",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 448,
    "type": "multiple-choice",
    "questionText": "经典12T、12MHz、T0模式1理想定时1ms，初值应为多少？",
    "options": [
      "FC18H",
      "03E8H",
      "FFFFH",
      "FE0CH"
    ],
    "correctAnswer": "FC18H",
    "ka": "6.1.4",
    "chapter": 6,
    "explanation": "1ms对应1000次计数，16位初值为65536−1000=64536=FC18H。该计算未包含软件重装和中断延迟。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "定时初值计算",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 449,
    "type": "multiple-choice",
    "questionText": "经典12T、12MHz、模式1初值为D8F0H时，理想溢出间隔是多少？",
    "options": [
      "20ms",
      "10ms",
      "50ms",
      "100ms"
    ],
    "correctAnswer": "10ms",
    "ka": "6.1.4",
    "chapter": 6,
    "explanation": "D8F0H=55536，距65536有10000次计数；每次1μs，所以理想间隔10ms，不包含软件开销。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "定时初值计算",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 450,
    "type": "multiple-choice",
    "questionText": "算出16位初值B1E0H后，TH0与TL0应分别装入什么？",
    "options": [
      "TH0=E0H，TL0=B1H",
      "TH0=B1H，TL0=B1H",
      "TH0=B1H，TL0=E0H",
      "TH0=00H，TL0=E0H"
    ],
    "correctAnswer": "TH0=B1H，TL0=E0H",
    "ka": "6.1.4",
    "chapter": 6,
    "explanation": "TH0保存高字节B1H，TL0保存低字节E0H。颠倒高低字节会改变计数起点，使实际间隔与预期不同。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "定时初值计算",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 451,
    "type": "multiple-choice",
    "questionText": "模式1的16位定时器从0000H开始到溢出，一共需要多少次计数？",
    "options": [
      "65535次",
      "256次",
      "8192次",
      "65536次"
    ],
    "correctAnswer": "65536次",
    "ka": "6.2.2",
    "chapter": 6,
    "explanation": "16位状态共有2的16次方即65536个。由0000H计到FFFFH后下一次回到0000H产生溢出，不能少计一次。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "定时初值计算",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 452,
    "type": "multiple-choice",
    "questionText": "经典12T、12MHz的模式1要单次定时100ms，只写一组16位初值是否足够？",
    "options": [
      "不足，100000次计数超出65536，需要分段累计等办法",
      "足够，只要把初值写成负数",
      "足够，16位可以容纳100000个不同计数值",
      "改写SBUF即可延长定时器位数"
    ],
    "correctAnswer": "不足，100000次计数超出65536，需要分段累计等办法",
    "ka": "6.2.2",
    "chapter": 6,
    "explanation": "在题设条件下100ms需100000次计数，超过单个16位计数周期。应采用软件分段等方案，不能把超范围值强装入寄存器。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "定时初值计算",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 453,
    "type": "multiple-choice",
    "questionText": "模式1溢出后要重复得到按同一非零初值计算的周期，通常需要做什么？",
    "options": [
      "硬件必然从原非零初值自动重装",
      "按方案重新装入TH和TL，并计入软件开销",
      "只改串口波特率",
      "关闭EA后所有定时误差自动消失"
    ],
    "correctAnswer": "按方案重新装入TH和TL，并计入软件开销",
    "ka": "6.2.2",
    "chapter": 6,
    "explanation": "模式1不提供模式2那样的自动重装；重复定时通常需软件重新装入初值，实际周期还要考虑中断响应和重装耗时。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "定时初值计算",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 454,
    "type": "multiple-choice",
    "questionText": "模式2的“8位自动重装”主要解决什么问题？",
    "options": [
      "把定时器扩展成32位",
      "把所有中断自动变为高优先级",
      "溢出后由硬件装回预置值以重复计数",
      "自动把二进制转成十进制"
    ],
    "correctAnswer": "溢出后由硬件装回预置值以重复计数",
    "ka": "6.2.3",
    "chapter": 6,
    "explanation": "模式2在8位计数溢出后自动重装，使周期性短定时无需每次软件写回相同初值；它不改变中断优先级或数制。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "定时初值计算",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 455,
    "type": "multiple-choice",
    "questionText": "经典12T、12MHz下，模式2理想定时200μs，重装初值是多少？",
    "options": [
      "C8H",
      "FFH",
      "00H",
      "38H"
    ],
    "correctAnswer": "38H",
    "ka": "6.2.3",
    "chapter": 6,
    "explanation": "模式2每周期有256个计数状态，题设1μs一次，初值256−200=56=38H。C8H是200本身，不是所需初值。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "定时初值计算",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 456,
    "type": "multiple-choice",
    "questionText": "经典12T、12MHz下，模式2单次计数周期最大约是多少？",
    "options": [
      "256μs",
      "65536μs",
      "256ms",
      "12s"
    ],
    "correctAnswer": "256μs",
    "ka": "6.2.3",
    "chapter": 6,
    "explanation": "8位计数最大256次，题设每次1μs，所以最大周期256μs。65536次是模式1的16位计数范围。",
    "source": {
      "kind": "guide",
      "title": "实验3网页指导",
      "experimentId": "exp03",
      "section": "定时初值计算",
      "url": "/simulation?experiment=exp03&view=guide"
    }
  },
  {
    "id": 457,
    "type": "multiple-choice",
    "questionText": "用定时器每次溢出翻转一次引脚，要生成1kHz对称方波，理想翻转间隔应为多少？",
    "options": [
      "1ms",
      "500μs",
      "2ms",
      "250μs"
    ],
    "correctAnswer": "500μs",
    "ka": "6.3.2",
    "chapter": 6,
    "explanation": "翻转一次只完成半个周期，1kHz周期为1ms，因此每500μs翻转一次。把整周期当翻转间隔会使频率减半。",
    "source": {
      "kind": "guide",
      "title": "实验7网页指导",
      "experimentId": "exp07",
      "section": "音频频率与音调",
      "url": "/simulation?experiment=exp07&view=guide"
    }
  },
  {
    "id": 458,
    "type": "multiple-choice",
    "questionText": "把方波引脚的翻转间隔从1ms改为2ms，输出频率如何变化？",
    "options": [
      "由1kHz升为2kHz",
      "保持500Hz",
      "由500Hz降为250Hz",
      "由250Hz升为500Hz"
    ],
    "correctAnswer": "由500Hz降为250Hz",
    "ka": "6.3.2",
    "chapter": 6,
    "explanation": "对称方波周期是两次翻转间隔之和。2×1ms对应500Hz，2×2ms对应250Hz，间隔加倍使频率减半。",
    "source": {
      "kind": "guide",
      "title": "实验7网页指导",
      "experimentId": "exp07",
      "section": "音频频率与音调",
      "url": "/simulation?experiment=exp07&view=guide"
    }
  },
  {
    "id": 459,
    "type": "multiple-choice",
    "questionText": "实验7把无源蜂鸣器的驱动方波频率加倍，按所述音阶关系属于什么变化？",
    "options": [
      "降低一个八度",
      "只改变发声时长而音调不变",
      "自动变成休止符",
      "提高一个八度"
    ],
    "correctAnswer": "提高一个八度",
    "ka": "6.3.2",
    "chapter": 6,
    "explanation": "实验7给出高音为频率乘2、低音为频率除2；频率决定音调，发声持续多久则由节拍控制。",
    "source": {
      "kind": "guide",
      "title": "实验7网页指导",
      "experimentId": "exp07",
      "section": "音频频率与音调",
      "url": "/simulation?experiment=exp07&view=guide"
    }
  },
  {
    "id": 460,
    "type": "multiple-choice",
    "questionText": "周期4ms、每周期高电平1ms的PWM，占空比是多少？",
    "options": [
      "25%",
      "75%",
      "4%",
      "400%"
    ],
    "correctAnswer": "25%",
    "ka": "6.3.3",
    "chapter": 6,
    "explanation": "占空比定义为高电平时间除以完整周期，1ms/4ms=0.25，即25%；低电平所占的75%不是本题定义的占空比。",
    "source": {
      "kind": "guide",
      "title": "项目2网页指导",
      "experimentId": "proj02",
      "section": "PWM 脉宽调制原理",
      "url": "/simulation?experiment=proj02&view=guide"
    }
  },
  {
    "id": 461,
    "type": "multiple-choice",
    "questionText": "理想0—5V方波占空比为40%，按项目2的平均电压公式，平均值是多少？",
    "options": [
      "5V",
      "2V",
      "3V",
      "0.4V"
    ],
    "correctAnswer": "2V",
    "ka": "6.3.3",
    "chapter": 6,
    "explanation": "按理想平均电压Vavg=Vcc×占空比，5×0.4=2V；该算例不等同于实物LED亮度或电机转速的线性保证。",
    "source": {
      "kind": "guide",
      "title": "项目2网页指导",
      "experimentId": "proj02",
      "section": "PWM 脉宽调制原理",
      "url": "/simulation?experiment=proj02&view=guide"
    }
  },
  {
    "id": 462,
    "type": "multiple-choice",
    "questionText": "项目2以1ms中断、256个计数档位演示PWM，一个完整周期及频率约是多少？",
    "options": [
      "1ms、1kHz",
      "256μs、3.91kHz",
      "256ms、3.91Hz",
      "16ms、62.5Hz"
    ],
    "correctAnswer": "256ms、3.91Hz",
    "ka": "6.3.3",
    "chapter": 6,
    "explanation": "256个1ms时间片构成256ms周期，频率约为1000/256=3.91Hz。指导明确该低频用于观察，会闪烁，不能直接当实物照明设计。",
    "source": {
      "kind": "guide",
      "title": "项目2网页指导",
      "experimentId": "proj02",
      "section": "PWM 脉宽调制原理",
      "url": "/simulation?experiment=proj02&view=guide"
    }
  },
  {
    "id": 463,
    "type": "multiple-choice",
    "questionText": "实验6用50ms基础中断合成1s，需要累计多少次？",
    "options": [
      "2次",
      "10次",
      "50次",
      "20次"
    ],
    "correctAnswer": "20次",
    "ka": "6.3.5",
    "chapter": 6,
    "explanation": "1s=1000ms，1000/50=20，因此累计20次基础中断得到名义1s；实际计时还需考虑重装等软件开销。",
    "source": {
      "kind": "guide",
      "title": "实验6网页指导",
      "experimentId": "exp06",
      "section": "双定时器协同工作",
      "url": "/simulation?experiment=exp06&view=guide"
    }
  },
  {
    "id": 464,
    "type": "multiple-choice",
    "questionText": "若50ms软件计数器从0开始，每次先加1，却在等于19时认作1s，会出现什么？",
    "options": [
      "只累计950ms，少一个50ms周期",
      "准确累计1000ms",
      "累计1050ms",
      "无法发生任何中断"
    ],
    "correctAnswer": "只累计950ms，少一个50ms周期",
    "ka": "6.3.5",
    "chapter": 6,
    "explanation": "先加1再判断等于19意味着经历19次中断，即19×50=950ms。计数起点与判断顺序必须一致，不能只看终值名称。",
    "source": {
      "kind": "guide",
      "title": "实验6网页指导",
      "experimentId": "exp06",
      "section": "双定时器协同工作",
      "url": "/simulation?experiment=exp06&view=guide"
    }
  },
  {
    "id": 465,
    "type": "multiple-choice",
    "questionText": "基础50ms定时每次存在同向0.1ms额外开销，累计20次且未补偿时，名义1s约多出多少时间？",
    "options": [
      "0.1ms",
      "2ms",
      "20ms",
      "200ms"
    ],
    "correctAnswer": "2ms",
    "ka": "6.3.5",
    "chapter": 6,
    "explanation": "同向误差会随累计次数相加，20×0.1ms=2ms。软件累计增加可计时范围，但不会自动消除每段周期误差。",
    "source": {
      "kind": "guide",
      "title": "实验6网页指导",
      "experimentId": "exp06",
      "section": "双定时器协同工作",
      "url": "/simulation?experiment=exp06&view=guide"
    }
  },
  {
    "id": 466,
    "type": "multiple-choice",
    "questionText": "按实验4的共阴段码表，数字1需要点亮哪些段？",
    "options": [
      "a和d",
      "f和g",
      "b和c",
      "全部七段"
    ],
    "correctAnswer": "b和c",
    "ka": "8.1.1",
    "chapter": 8,
    "explanation": "实验4用a—g标注七段结构，数字1的段码06H对应b、c两段点亮；段码含义还依赖该表约定的位序。",
    "source": {
      "kind": "guide",
      "title": "实验4网页指导",
      "experimentId": "exp04",
      "section": "七段数码管原理",
      "url": "/simulation?experiment=exp04&view=guide"
    }
  },
  {
    "id": 467,
    "type": "multiple-choice",
    "questionText": "采用实验4相同段位顺序且dp关闭，共阴数字0段码3FH逐位取反后，共阳段码是多少？",
    "options": [
      "3FH",
      "7FH",
      "00H",
      "C0H"
    ],
    "correctAnswer": "C0H",
    "ka": "8.1.1",
    "chapter": 8,
    "explanation": "共阴高电平点亮，共阳在相同位序下低电平点亮；3FH按8位取反为C0H，其中dp位也保持关闭。",
    "source": {
      "kind": "guide",
      "title": "实验4网页指导",
      "experimentId": "exp04",
      "section": "七段数码管原理",
      "url": "/simulation?experiment=exp04&view=guide"
    }
  },
  {
    "id": 468,
    "type": "multiple-choice",
    "questionText": "把共阴数码管表直接用于同位序的共阳数码管，主要需修正什么？",
    "options": [
      "段输出的有效电平极性",
      "数字的十进制值",
      "程序使用的所有RAM地址",
      "只修改屏幕字体"
    ],
    "correctAnswer": "段输出的有效电平极性",
    "ka": "8.1.1",
    "chapter": 8,
    "explanation": "共阴与共阳的差别在公共端和点亮电平极性；相同段位映射下需反转相应段驱动极性，不能只改显示样式。",
    "source": {
      "kind": "guide",
      "title": "实验4网页指导",
      "experimentId": "exp04",
      "section": "七段数码管原理",
      "url": "/simulation?experiment=exp04&view=guide"
    }
  },
  {
    "id": 469,
    "type": "multiple-choice",
    "questionText": "四位数码管每位显示2ms，忽略切换开销，一轮扫描时间与刷新率分别是多少？",
    "options": [
      "2ms、500Hz",
      "8ms、125Hz",
      "4ms、250Hz",
      "16ms、62.5Hz"
    ],
    "correctAnswer": "8ms、125Hz",
    "ka": "8.1.2",
    "chapter": 8,
    "explanation": "一轮要依次经过四位，4×2ms=8ms，刷新率1/0.008=125Hz；不能把单个位显示时间当成整屏周期。",
    "source": {
      "kind": "guide",
      "title": "实验4网页指导",
      "experimentId": "exp04",
      "section": "动态扫描技术",
      "url": "/simulation?experiment=exp04&view=guide"
    }
  },
  {
    "id": 470,
    "type": "multiple-choice",
    "questionText": "实验4在换段码前先关闭所有位选，主要目的是什么？",
    "options": [
      "把程序存储器清空",
      "改变晶振频率",
      "减少切换时错误段码造成的重影",
      "提高LED允许最大电流"
    ],
    "correctAnswer": "减少切换时错误段码造成的重影",
    "ka": "8.1.2",
    "chapter": 8,
    "explanation": "消隐使所有显示位先关闭，再更新段码并打开新位，避免旧位在段码切换期间显示新位数据形成重影。",
    "source": {
      "kind": "guide",
      "title": "实验4网页指导",
      "experimentId": "exp04",
      "section": "动态扫描技术",
      "url": "/simulation?experiment=exp04&view=guide"
    }
  },
  {
    "id": 471,
    "type": "multiple-choice",
    "questionText": "动态扫描时只维持某一位的位选而不再轮换，会怎样？",
    "options": [
      "四位仍自动独立刷新",
      "硬件自动把数值复制到全部位",
      "只影响串口波特率",
      "其余位无法按预定轮流刷新"
    ],
    "correctAnswer": "其余位无法按预定轮流刷新",
    "ka": "8.1.2",
    "chapter": 8,
    "explanation": "动态显示依靠程序轮流输出每位段码并选择对应显示位。停止轮换会破坏其他位的刷新，不存在自动保持整屏的机制。",
    "source": {
      "kind": "guide",
      "title": "实验4网页指导",
      "experimentId": "exp04",
      "section": "动态扫描技术",
      "url": "/simulation?experiment=exp04&view=guide"
    }
  },
  {
    "id": 472,
    "type": "multiple-choice",
    "questionText": "在项目2的LCD1602阅读指导中，RS=0与RS=1分别表示什么？",
    "options": [
      "指令与字符数据",
      "读与写",
      "第一行与第二行",
      "开电源与断电源"
    ],
    "correctAnswer": "指令与字符数据",
    "ka": "8.1.3",
    "chapter": 8,
    "explanation": "指导把RS定义为寄存器选择：0选择指令、1选择数据；读写方向由RW控制，不能将这两个控制信号混淆。",
    "source": {
      "kind": "guide",
      "title": "项目2网页指导",
      "experimentId": "proj02",
      "section": "LCD1602 液晶显示原理",
      "url": "/simulation?experiment=proj02&view=guide"
    }
  },
  {
    "id": 473,
    "type": "multiple-choice",
    "questionText": "按项目2的LCD1602地址表，设置第二行起始显示位置用哪个指令？",
    "options": [
      "80H",
      "C0H",
      "01H",
      "38H"
    ],
    "correctAnswer": "C0H",
    "ka": "8.1.3",
    "chapter": 8,
    "explanation": "第二行显示RAM起始地址为40H，置DDRAM地址指令带80H标志，因此为C0H。80H对应第一行起始位置。",
    "source": {
      "kind": "guide",
      "title": "项目2网页指导",
      "experimentId": "proj02",
      "section": "LCD1602 液晶显示原理",
      "url": "/simulation?experiment=proj02&view=guide"
    }
  },
  {
    "id": 474,
    "type": "multiple-choice",
    "questionText": "按LCD1602指导，清屏指令01H与字符数据应如何区分发送？",
    "options": [
      "两者均必须RS=1",
      "两者均通过修改晶振发送",
      "清屏时RS=0，字符数据时RS=1",
      "用P3.2电平直接替代指令内容"
    ],
    "correctAnswer": "清屏时RS=0，字符数据时RS=1",
    "ka": "8.1.3",
    "chapter": 8,
    "explanation": "同样的总线字节在指令与数据寄存器中的意义不同。清屏是控制指令、字符是显示数据，应以RS选择正确目标；此处是接口阅读题。",
    "source": {
      "kind": "guide",
      "title": "项目2网页指导",
      "experimentId": "proj02",
      "section": "LCD1602 液晶显示原理",
      "url": "/simulation?experiment=proj02&view=guide"
    }
  },
  {
    "id": 475,
    "type": "multiple-choice",
    "questionText": "实验5读取P3低4位为1101B时，对应哪个独立按键？",
    "options": [
      "键0",
      "键2",
      "全部松开",
      "键1"
    ],
    "correctAnswer": "键1",
    "ka": "8.2.1",
    "chapter": 8,
    "explanation": "实验5按位低有效，1101B仅bit1为0，因此对应键1；1111B才表示四路均松开。",
    "source": {
      "kind": "guide",
      "title": "实验5网页指导",
      "experimentId": "exp05",
      "section": "四路独立按键与同键确认",
      "url": "/simulation?experiment=exp05&view=guide"
    }
  },
  {
    "id": 476,
    "type": "multiple-choice",
    "questionText": "实验5中第一次读到键0、延时后读到键1，应如何处理候选？",
    "options": [
      "拒绝本次候选，等待稳定松开后再检测",
      "把两次读数视为同一有效键",
      "自动累计两次按键",
      "将第二次读数强行改成键0"
    ],
    "correctAnswer": "拒绝本次候选，等待稳定松开后再检测",
    "ka": "8.2.1",
    "chapter": 8,
    "explanation": "指导要求两次采样为同一单键，换键不满足确认条件。拒绝后还需等待稳定全松开，避免候选状态串入下一次操作。",
    "source": {
      "kind": "guide",
      "title": "实验5网页指导",
      "experimentId": "exp05",
      "section": "四路独立按键与同键确认",
      "url": "/simulation?experiment=exp05&view=guide"
    }
  },
  {
    "id": 477,
    "type": "multiple-choice",
    "questionText": "实验5读到0011B，即两路输入同时为低，应如何解释？",
    "options": [
      "一定是键0",
      "同时多键，不作为有效单键",
      "一定是全部松开",
      "自动完成16键矩阵扫描"
    ],
    "correctAnswer": "同时多键，不作为有效单键",
    "ka": "8.2.1",
    "chapter": 8,
    "explanation": "当前程序只接受四种单低位组合，0011B含两位低电平，因此属于多键组合。它不等于矩阵键盘的某个独立键码。",
    "source": {
      "kind": "guide",
      "title": "实验5网页指导",
      "experimentId": "exp05",
      "section": "四路独立按键与同键确认",
      "url": "/simulation?experiment=exp05&view=guide"
    }
  },
  {
    "id": 478,
    "type": "multiple-choice",
    "questionText": "4×4矩阵键盘按4行4列接线，共有多少个按键交点、占用多少条行列线？",
    "options": [
      "8个交点、16条线",
      "4个交点、4条线",
      "16个交点、8条线",
      "16个交点、16条线"
    ],
    "correctAnswer": "16个交点、8条线",
    "ka": "8.2.2",
    "chapter": 8,
    "explanation": "四行与四列两两形成4×4=16个交点，行列信号总数4+4=8；这正是矩阵接法节省端口线的原因。",
    "source": {
      "kind": "guide",
      "title": "实验5网页指导",
      "experimentId": "exp05",
      "section": "实物拓展：4×4矩阵键盘",
      "url": "/simulation?experiment=exp05&view=guide"
    }
  },
  {
    "id": 479,
    "type": "multiple-choice",
    "questionText": "按指导以0起算行列编号，键值=行号×4+列号，第2行第3列的键值是多少？",
    "options": [
      "23",
      "10",
      "6",
      "11"
    ],
    "correctAnswer": "11",
    "ka": "8.2.2",
    "chapter": 8,
    "explanation": "采用题设零起算编码，2×4+3=11。若行列用1起算则必须先转换，不能把两种编号规则混用。",
    "source": {
      "kind": "guide",
      "title": "实验5网页指导",
      "experimentId": "exp05",
      "section": "实物拓展：4×4矩阵键盘",
      "url": "/simulation?experiment=exp05&view=guide"
    }
  },
  {
    "id": 480,
    "type": "multiple-choice",
    "questionText": "用当前实验5的四个独立按钮，能否证明16键矩阵扫描接线已经验证？",
    "options": [
      "不能，当前输入没有行列交点联动模型",
      "能，四个按钮代表所有16个交点",
      "能，只需把按钮名字改成矩阵键",
      "能，任何低电平都能证明矩阵扫描正确"
    ],
    "correctAnswer": "不能，当前输入没有行列交点联动模型",
    "ka": "8.2.2",
    "chapter": 8,
    "explanation": "指导明确当前按钮仅向P3注入独立电平，没有P1行线与交点连通模型。矩阵阅读与当前仿真可验证的范围必须区分。",
    "source": {
      "kind": "guide",
      "title": "实验5网页指导",
      "experimentId": "exp05",
      "section": "实物拓展：4×4矩阵键盘",
      "url": "/simulation?experiment=exp05&view=guide"
    }
  },
  {
    "id": 481,
    "type": "multiple-choice",
    "questionText": "实验5同键确认后仍等待松开，并再次延时检查全高，主要避免什么？",
    "options": [
      "所有中断永远关闭",
      "一次持续按住或释放抖动被多次计数",
      "串口波特率改变",
      "寄存器组自动增加"
    ],
    "correctAnswer": "一次持续按住或释放抖动被多次计数",
    "ka": "8.2.3",
    "chapter": 8,
    "explanation": "确认按下后再检查稳定释放，可把一次按压过程与下一次检测分开；仅重复读取按住电平会把同一次动作计成多次。",
    "source": {
      "kind": "guide",
      "title": "实验5网页指导",
      "experimentId": "exp05",
      "section": "四路独立按键与同键确认",
      "url": "/simulation?experiment=exp05&view=guide"
    }
  },
  {
    "id": 482,
    "type": "multiple-choice",
    "questionText": "实验5的延时按12MHz、12T计算约20.313ms，是否可用可调速仿真画面的墙钟时间直接验证？",
    "options": [
      "可以，任何运行速度都等于实物时间",
      "可以，只要浏览器窗口足够大",
      "不能，仿真按机器周期计时但画面速度可调，墙钟时间不等于模型时间",
      "可以，用截图文件大小换算时间"
    ],
    "correctAnswer": "不能，仿真按机器周期计时但画面速度可调，墙钟时间不等于模型时间",
    "ka": "8.2.3",
    "chapter": 8,
    "explanation": "仿真按机器周期计时（12MHz、12T 下 1 机器周期 = 1μs），可用定时器读数核对这段延时的 20313 个机器周期；但画面运行速度可调，屏幕上的墙钟耗时不能作为实物消抖延时的依据。",
    "source": {
      "kind": "guide",
      "title": "实验5网页指导",
      "experimentId": "exp05",
      "section": "消抖延时的条件与寄存器保护",
      "url": "/simulation?experiment=exp05&view=guide"
    }
  },
  {
    "id": 483,
    "type": "multiple-choice",
    "questionText": "两次采样得到相同按键值，能否据此断定实物触点在两次采样之间完全没有抖动？",
    "options": [
      "能，两个采样已覆盖连续波形",
      "能，延时名称含20ms就足够",
      "能，不需要任何实际测量",
      "不能，只能确认两个采样时刻的状态相同"
    ],
    "correctAnswer": "不能，只能确认两个采样时刻的状态相同",
    "ka": "8.2.3",
    "chapter": 8,
    "explanation": "离散的两次相同读数不包含两次采样之间的完整波形。指导要求实物测量触点抖动并据此调整消抖间隔。",
    "source": {
      "kind": "guide",
      "title": "实验5网页指导",
      "experimentId": "exp05",
      "section": "消抖延时的条件与寄存器保护",
      "url": "/simulation?experiment=exp05&view=guide"
    }
  },
  {
    "id": 484,
    "type": "multiple-choice",
    "questionText": "按项目2指导，ADC0809用哪种转换结构处理模拟量？",
    "options": [
      "8位逐次逼近转换",
      "仅用串口停止位计数",
      "16位浮点乘法转换",
      "液晶字符编码转换"
    ],
    "correctAnswer": "8位逐次逼近转换",
    "ka": "8.3.1",
    "chapter": 8,
    "explanation": "指导将ADC0809说明为8位逐次逼近型模数转换器，并列出比较器、DAC和寄存器组成，不能把它当成其他外设。",
    "source": {
      "kind": "guide",
      "title": "项目2网页指导",
      "experimentId": "proj02",
      "section": "ADC0809 模数转换原理",
      "url": "/simulation?experiment=proj02&view=guide"
    }
  },
  {
    "id": 485,
    "type": "multiple-choice",
    "questionText": "ADC0809的START上升沿与下降沿在指导中分别承担什么？",
    "options": [
      "上升沿读数据，下降沿选通LCD",
      "上升沿复位逐次逼近寄存器，下降沿开始转换",
      "两条边沿都只改变UART波特率",
      "下降沿复位、上升沿固定表示转换完成"
    ],
    "correctAnswer": "上升沿复位逐次逼近寄存器，下降沿开始转换",
    "ka": "8.3.1",
    "chapter": 8,
    "explanation": "项目2按器件时序区分START两条边沿的职责，启动与转换完成是不同事件；完成状态由EOC配合时序判断。",
    "source": {
      "kind": "guide",
      "title": "项目2网页指导",
      "experimentId": "proj02",
      "section": "ADC0809 模数转换原理",
      "url": "/simulation?experiment=proj02&view=guide"
    }
  },
  {
    "id": 486,
    "type": "multiple-choice",
    "questionText": "启动ADC0809后立即看到EOC为高，是否足以证明刚启动的这次转换已完成？",
    "options": [
      "足够，EOC没有任何启动延迟",
      "足够，只要OE一直为1",
      "不足，应确认进入忙状态后再等待完成，并设超时",
      "足够，输入通道号就是转换完成标志"
    ],
    "correctAnswer": "不足，应确认进入忙状态后再等待完成，并设超时",
    "ka": "8.3.1",
    "chapter": 8,
    "explanation": "指导说明EOC不会立即变低，开始时高电平可能属于前一状态。应识别本次忙到完成的过程并设置超时，避免读旧数据。",
    "source": {
      "kind": "guide",
      "title": "项目2网页指导",
      "experimentId": "proj02",
      "section": "ADC0809 模数转换原理",
      "url": "/simulation?experiment=proj02&view=guide"
    }
  },
  {
    "id": 487,
    "type": "multiple-choice",
    "questionText": "ADC0809为8位、参考范围0—5V，按指导q=范围/256计算，量化步长约是多少？",
    "options": [
      "5mV",
      "256mV",
      "0.01953μV",
      "19.53mV"
    ],
    "correctAnswer": "19.53mV",
    "ka": "8.3.4",
    "chapter": 8,
    "explanation": "量化步长为5V/256=0.01953125V，约19.53mV。本题采用指导中的256级定义，不以255作步长分母。",
    "source": {
      "kind": "guide",
      "title": "项目2网页指导",
      "experimentId": "proj02",
      "section": "ADC0809 模数转换原理",
      "url": "/simulation?experiment=proj02&view=guide"
    }
  },
  {
    "id": 488,
    "type": "multiple-choice",
    "questionText": "8位ADC的输出码有效范围是什么？",
    "options": [
      "0—255",
      "0—256",
      "1—256",
      "0—65535"
    ],
    "correctAnswer": "0—255",
    "ka": "8.3.4",
    "chapter": 8,
    "explanation": "8位只能表示256种整数状态，从0起算的最大码为255；即使输入达到参考上端，也不能输出不存在的256码。",
    "source": {
      "kind": "guide",
      "title": "项目2网页指导",
      "experimentId": "proj02",
      "section": "ADC0809 模数转换原理",
      "url": "/simulation?experiment=proj02&view=guide"
    }
  },
  {
    "id": 489,
    "type": "multiple-choice",
    "questionText": "ADC0809在给定时钟条件下典型转换时间100μs，能否直接把它当作所有系统的固定采样周期？",
    "options": [
      "能，任何时钟都固定100μs",
      "不能，需考虑时钟、转换条件、控制开销与输入稳定性",
      "能，界面每次刷新就是一次100μs采样",
      "能，通道数越多转换时间自动归零"
    ],
    "correctAnswer": "不能，需考虑时钟、转换条件、控制开销与输入稳定性",
    "ka": "8.3.4",
    "chapter": 8,
    "explanation": "指导把100μs限定为指定时钟下的典型转换时间，不是通用软件等待值；实际采样周期还包含控制与读数开销。",
    "source": {
      "kind": "guide",
      "title": "项目2网页指导",
      "experimentId": "proj02",
      "section": "ADC0809 模数转换原理",
      "url": "/simulation?experiment=proj02&view=guide"
    }
  },
  {
    "id": 490,
    "type": "multiple-choice",
    "questionText": "按项目4的12位DS18B20温度格式，原始值0191H对应多少摄氏度？",
    "options": [
      "401°C",
      "19.1°C",
      "25.0625°C",
      "1.91°C"
    ],
    "correctAnswer": "25.0625°C",
    "ka": "8.4.1",
    "chapter": 8,
    "explanation": "0191H=401，12位配置的单位为0.0625°C，因此401×0.0625=25.0625°C；不能直接把原始整数当摄氏度。",
    "source": {
      "kind": "guide",
      "title": "项目4网页指导",
      "experimentId": "proj04",
      "section": "DS18B20 单总线温度传感器",
      "url": "/simulation?experiment=proj04&view=guide"
    }
  },
  {
    "id": 491,
    "type": "multiple-choice",
    "questionText": "12位DS18B20读到FF5EH，按16位符号扩展补码应得到什么温度？",
    "options": [
      "4085.875°C",
      "10.125°C",
      "−162°C",
      "−10.125°C"
    ],
    "correctAnswer": "−10.125°C",
    "ka": "8.4.1",
    "chapter": 8,
    "explanation": "FF5EH按无符号为65374，先减65536得−162，再乘0.0625得到−10.125°C。必须先正确解释符号，不能直接乘无符号值。",
    "source": {
      "kind": "guide",
      "title": "项目4网页指导",
      "experimentId": "proj04",
      "section": "DS18B20 单总线温度传感器",
      "url": "/simulation?experiment=proj04&view=guide"
    }
  },
  {
    "id": 492,
    "type": "multiple-choice",
    "questionText": "多个DS18B20同挂一根总线读取某一个器件时，应怎样选择ROM命令策略？",
    "options": [
      "按目标地址选择器件，不能把单器件读ROM命令直接套用",
      "所有器件都用33H同时返回即可无冲突",
      "只改变温度单位就能区分器件",
      "不用器件地址，每次结果必然属于同一只"
    ],
    "correctAnswer": "按目标地址选择器件，不能把单器件读ROM命令直接套用",
    "ka": "8.4.1",
    "chapter": 8,
    "explanation": "指导明确33H读ROM只用于单器件，总线上多器件读取须选择目标地址；否则多个响应可能冲突，无法可靠归属温度数据。",
    "source": {
      "kind": "guide",
      "title": "项目4网页指导",
      "experimentId": "proj04",
      "section": "DS18B20 单总线温度传感器",
      "url": "/simulation?experiment=proj04&view=guide"
    }
  },
  {
    "id": 493,
    "type": "multiple-choice",
    "questionText": "按实验7的蜂鸣器类型说明，只通断直流电源即可按固有频率发声的是哪一种？",
    "options": [
      "无源蜂鸣器一定如此",
      "有源蜂鸣器",
      "任何七段数码管",
      "仅LCD1602"
    ],
    "correctAnswer": "有源蜂鸣器",
    "ka": "8.6.1",
    "chapter": 8,
    "explanation": "有源蜂鸣器内置振荡，外部只需控制通断；无源蜂鸣器要由外部方波驱动。两者都还需按负载要求选择驱动级。",
    "source": {
      "kind": "guide",
      "title": "实验7网页指导",
      "experimentId": "exp07",
      "section": "音频频率与音调",
      "url": "/simulation?experiment=exp07&view=guide"
    }
  },
  {
    "id": 494,
    "type": "multiple-choice",
    "questionText": "希望用蜂鸣器输出不同音高，按实验7应优先采用哪种方式？",
    "options": [
      "仅对有源蜂鸣器延长直流通电时间",
      "修改显示页面字体",
      "以不同频率方波驱动无源蜂鸣器",
      "只改变段码表地址"
    ],
    "correctAnswer": "以不同频率方波驱动无源蜂鸣器",
    "ka": "8.6.1",
    "chapter": 8,
    "explanation": "实验7说明无源蜂鸣器的驱动频率决定音调，持续时间控制节拍；延长有源蜂鸣器通电一般不能据此获得任意音高。",
    "source": {
      "kind": "guide",
      "title": "实验7网页指导",
      "experimentId": "exp07",
      "section": "音频频率与音调",
      "url": "/simulation?experiment=exp07&view=guide"
    }
  },
  {
    "id": 495,
    "type": "multiple-choice",
    "questionText": "在项目4的I2C扩展阅读中，SDA与SCL分别承担什么？",
    "options": [
      "电源与地",
      "串口发送与接收两条独立数据线",
      "高8位地址与低8位地址",
      "双向数据与时钟"
    ],
    "correctAnswer": "双向数据与时钟",
    "ka": "7.4.4",
    "chapter": 7,
    "explanation": "指导把SDA作为双向数据线、SCL作为时钟线；它与UART的TXD/RXD两条异步数据线不同。",
    "source": {
      "kind": "guide",
      "title": "项目4网页指导",
      "experimentId": "proj04",
      "section": "扩展参考｜AT24C02 I2C EEPROM 存储",
      "url": "/simulation?experiment=proj04&view=guide"
    }
  },
  {
    "id": 496,
    "type": "multiple-choice",
    "questionText": "按项目4地址示例，AT24C02的A2=A1=A0=0时，写控制字节和读控制字节分别是什么？",
    "options": [
      "A0H与A1H",
      "50H与51H",
      "00H与01H",
      "A1H与A0H"
    ],
    "correctAnswer": "A0H与A1H",
    "ka": "7.4.4",
    "chapter": 7,
    "explanation": "指导给出8位控制字节1010 A2 A1 A0 R/W；地址脚全0时写为A0H、读为A1H，勿与7位器件地址50H混用。",
    "source": {
      "kind": "guide",
      "title": "项目4网页指导",
      "experimentId": "proj04",
      "section": "扩展参考｜AT24C02 I2C EEPROM 存储",
      "url": "/simulation?experiment=proj04&view=guide"
    }
  },
  {
    "id": 497,
    "type": "multiple-choice",
    "questionText": "项目4列出AT24C02读写时序，是否意味着当前仿真已完成EEPROM持久存储验证？",
    "options": [
      "是，只要页面出现芯片名称",
      "不是，该节为独立扩展阅读，不计入当前完成判定",
      "是，UART上报就等同EEPROM写入",
      "是，不需要断电保持或读回检查"
    ],
    "correctAnswer": "不是，该节为独立扩展阅读，不计入当前完成判定",
    "ka": "7.4.4",
    "chapter": 7,
    "explanation": "该节明确属于扩展参考。掌握总线时序与实际完成器件读写、断电保持验证不同，不能把阅读材料当成已运行结果。",
    "source": {
      "kind": "guide",
      "title": "项目4网页指导",
      "experimentId": "proj04",
      "section": "扩展参考｜AT24C02 I2C EEPROM 存储",
      "url": "/simulation?experiment=proj04&view=guide"
    }
  },


  // 主题级整合题：考查同一主题下各知识单元之间的辨析与联系，直接挂在二级主题上。
  {
    "id": 498,
    "type": "multiple-choice",
    "questionText": "下列四条指令中，操作数直接包含在指令内部、不需要再访问存储器的是哪一条？",
    "options": ["MOV A, #30H", "MOV A, 30H", "MOV A, @R0", "MOVC A, @A+DPTR"],
    "correctAnswer": "MOV A, #30H",
    "ka": "3.1",
    "chapter": 3,
    "explanation": "立即寻址的操作数写在指令里（#30H 就是数据本身）；后三条分别是直接寻址、寄存器间接寻址和变址寻址，都要再去存储器取数。"
  },
  {
    "id": 499,
    "type": "multiple-choice",
    "questionText": "指令 `MOV A, 30H` 与 `MOV A, #30H` 的本质区别是什么？",
    "options": ["前者取片内RAM 30H单元的内容，后者取常数30H", "两条完全等价，写法不同而已", "前者取常数30H，后者取30H单元的内容", "前者访问片外RAM，后者访问片内RAM"],
    "correctAnswer": "前者取片内RAM 30H单元的内容，后者取常数30H",
    "ka": "3.1",
    "chapter": 3,
    "explanation": "一个井号之差就改变了寻址方式：不带#是直接寻址，给的是地址；带#是立即寻址，给的是数据本身。"
  },
  {
    "id": 500,
    "type": "multiple-choice",
    "questionText": "访问片外数据存储器时，89C51 只能采用下列哪一类寻址方式？",
    "options": ["寄存器间接寻址", "直接寻址", "立即寻址", "位寻址"],
    "correctAnswer": "寄存器间接寻址",
    "ka": "3.1",
    "chapter": 3,
    "explanation": "片外RAM只能用 MOVX 配合 @DPTR 或 @Ri 访问，属于寄存器间接寻址；直接寻址只能访问片内RAM与SFR。"
  },
  {
    "id": 501,
    "type": "multiple-choice",
    "questionText": "89C51 响应中断时，硬件自动完成的动作是什么？",
    "options": ["把断点地址（PC）压入堆栈，并转向中断入口地址", "把PC和PSW一起压入堆栈", "把累加器A和工作寄存器全部压栈", "清除堆栈指针SP后再跳转"],
    "correctAnswer": "把断点地址（PC）压入堆栈，并转向中断入口地址",
    "ka": "5.1",
    "chapter": 5,
    "explanation": "89C51 中断响应只由硬件压入断点PC；PSW、累加器等现场需要在中断服务程序里用PUSH自行保护。"
  },
  {
    "id": 502,
    "type": "multiple-choice",
    "questionText": "在默认优先级下，89C51 五个中断源的响应顺序由高到低是？",
    "options": ["外部中断0、定时器0、外部中断1、定时器1、串行口", "串行口、定时器1、外部中断1、定时器0、外部中断0", "定时器0、定时器1、外部中断0、外部中断1、串行口", "五个中断源优先级完全相同，按申请先后响应"],
    "correctAnswer": "外部中断0、定时器0、外部中断1、定时器1、串行口",
    "ka": "5.1",
    "chapter": 5,
    "explanation": "这是89C51固定的自然优先级次序；IP寄存器只能把某个中断源提到高优先级组，组内次序仍按此顺序。"
  },
  {
    "id": 503,
    "type": "multiple-choice",
    "questionText": "中断与子程序调用最本质的区别在于什么？",
    "options": ["中断由随机事件触发，调用由程序预先安排", "中断不需要返回指令，调用需要", "中断不能嵌套，调用可以嵌套", "中断只能由软件发起，调用只能由硬件发起"],
    "correctAnswer": "中断由随机事件触发，调用由程序预先安排",
    "ka": "5.1",
    "chapter": 5,
    "explanation": "两者都保护断点并返回，区别在于发生时机：中断请求何时到来不由程序决定，子程序调用的位置是写死在程序里的。"
  },
  {
    "id": 504,
    "type": "multiple-choice",
    "questionText": "单步执行在排查程序错误时的主要作用是什么？",
    "options": ["逐条观察寄存器与存储单元的变化，定位出错指令", "加快程序运行速度", "自动改正语法错误", "替代编译器完成查错"],
    "correctAnswer": "逐条观察寄存器与存储单元的变化，定位出错指令",
    "ka": "9.3",
    "chapter": 9,
    "explanation": "单步把看不见的内部过程变成可观察的：每执行一条指令就核对一次A、PSW、指针和目标单元，与预期不符处即是出错点。"
  },
  {
    "id": 505,
    "type": "multiple-choice",
    "questionText": "程序运行中出现“跑飞”，下列哪一项是常见原因？",
    "options": ["栈指针未初始化，堆栈区与数据区重叠被覆盖", "把注释写得太长", "使用了过多的立即寻址指令", "程序中定义了过多标号"],
    "correctAnswer": "栈指针未初始化，堆栈区与数据区重叠被覆盖",
    "ka": "9.3",
    "chapter": 9,
    "explanation": "复位后SP默认指向07H，若不重设而又使用30H起的数据区，压栈会覆盖数据或返回地址，程序即跳向不可预期的位置。"
  },
  {
    "id": 506,
    "type": "multiple-choice",
    "questionText": "在仿真环境中设置断点的目的是什么？",
    "options": ["让程序运行到指定位置暂停，检查此刻的现场", "永久删除该行代码", "强制跳过该段程序", "把该行指令改为空操作"],
    "correctAnswer": "让程序运行到指定位置暂停，检查此刻的现场",
    "ka": "9.3",
    "chapter": 9,
    "explanation": "断点用于把长程序切成可核对的片段：运行到断点停下后再看寄存器和内存，比从头单步效率高得多。"
  },
  {
    "id": 507,
    "type": "multiple-choice",
    "questionText": "AI 助手给出“这段程序没有错误”的结论后，应当以什么作为正确性的最终依据？",
    "options": ["编译、仿真、测试记录与教师评价", "AI回答的措辞是否肯定", "AI响应的速度", "同学之间的口头确认"],
    "correctAnswer": "编译、仿真、测试记录与教师评价",
    "ka": "10.5",
    "chapter": 10,
    "explanation": "AI输出属于辅助意见，不构成判定。程序是否正确要由可复现的编译与运行结果、以及教师评价来确认。"
  },
  {
    "id": 508,
    "type": "multiple-choice",
    "questionText": "在课程作业中使用 AI 辅助后，符合学术诚信的做法是什么？",
    "options": ["保留个人推理与核验记录，并说明AI辅助的范围", "直接提交AI输出，不作说明", "隐去AI参与的事实以免影响评分", "把AI输出改几个字后当作原创"],
    "correctAnswer": "保留个人推理与核验记录，并说明AI辅助的范围",
    "ka": "10.5",
    "chapter": 10,
    "explanation": "如实说明辅助范围、保留可核验的推理与验证过程，是区分辅助与代做的关键，也是课程对学术诚信的基本要求。"
  },
  {
    "id": 509,
    "type": "multiple-choice",
    "questionText": "向 AI 助手提问时，下列哪类信息不应当提交？",
    "options": ["账号口令、密钥与未授权的学生身份数据", "课本上的公开例题", "自己编写的实验代码片段", "公开的器件数据手册参数"],
    "correctAnswer": "账号口令、密钥与未授权的学生身份数据",
    "ka": "10.5",
    "chapter": 10,
    "explanation": "涉及身份、凭据和未授权数据的内容一旦提交给外部服务即不可撤回，属于隐私与数据安全红线。"
  },
  // 改造入库 v1：往年作业册20221127单项选择，以及本学期作业5/6/7数值切片。
  {
    "id": 510,
    "type": "multiple-choice",
    "questionText": "十进制数92的BCD码是？",
    "options": [
      "11101001B",
      "00101111B",
      "01100111B",
      "10010010B"
    ],
    "correctAnswer": "10010010B",
    "ka": "1",
    "chapter": 1,
    "explanation": "[source: 往年作业册20221127 作业1 单选#1 · P10]\n92的BCD码高4位为1001、低4位为0010，即10010010B。"
  },
  {
    "id": 511,
    "type": "multiple-choice",
    "questionText": "有符号十进制数-1的补码是？",
    "options": [
      "FFH",
      "FCH",
      "FEH",
      "F8H"
    ],
    "correctAnswer": "FFH",
    "ka": "1",
    "chapter": 1,
    "explanation": "[source: 往年作业册20221127 作业1 单选#2 · P11]\n8位补码中-1由00000001取反加1得到FFH。"
  },
  {
    "id": 512,
    "type": "multiple-choice",
    "questionText": "将十进制数48转换成十六进制数为？",
    "options": [
      "30H",
      "31H",
      "32H",
      "48H"
    ],
    "correctAnswer": "30H",
    "ka": "1",
    "chapter": 1,
    "explanation": "[source: 往年作业册20221127 作业1 单选#3 · P9]\n48=3×16+0，十六进制为30H。"
  },
  {
    "id": 513,
    "type": "multiple-choice",
    "questionText": "在计算机科学发展过程中，提出“程序存储”和“二进制计算”的科学家是？",
    "options": [
      "冯·诺依曼",
      "钱学森",
      "特德·霍夫",
      "比利"
    ],
    "correctAnswer": "冯·诺依曼",
    "ka": "1.1",
    "chapter": 1,
    "explanation": "[source: 往年作业册20221127 作业1 单选#4 · P1]\n存储程序和二进制运算是冯·诺依曼计算机模型的核心思想。"
  },
  {
    "id": 514,
    "type": "multiple-choice",
    "questionText": "十进制数67的BCD码是？",
    "options": [
      "11101001B",
      "00101111B",
      "01100111B",
      "10010010B"
    ],
    "correctAnswer": "01100111B",
    "ka": "1",
    "chapter": 1,
    "explanation": "[source: 往年作业册20221127 作业1 单选#5 · P10]\n67的BCD码高4位为0110、低4位为0111，即01100111B。"
  },
  {
    "id": 515,
    "type": "multiple-choice",
    "questionText": "有符号十进制数-4的补码是？",
    "options": [
      "FFH",
      "FCH",
      "FEH",
      "F8H"
    ],
    "correctAnswer": "FCH",
    "ka": "1",
    "chapter": 1,
    "explanation": "[source: 往年作业册20221127 作业1 单选#6 · P11]\n8位补码中-4等于256-4=252，即FCH。"
  },
  {
    "id": 516,
    "type": "multiple-choice",
    "questionText": "将十进制数127转换成二进制数为？",
    "options": [
      "11101001B",
      "00101111B",
      "01111111B",
      "10010010B"
    ],
    "correctAnswer": "01111111B",
    "ka": "1",
    "chapter": 1,
    "explanation": "[source: 往年作业册20221127 作业1 单选#7 · P9]\n127=64+32+16+8+4+2+1，二进制为01111111B。"
  },
  {
    "id": 517,
    "type": "multiple-choice",
    "questionText": "十进制数93的BCD码是？",
    "options": [
      "01000100B",
      "01000101B",
      "01100111B",
      "10010011B"
    ],
    "correctAnswer": "10010011B",
    "ka": "1",
    "chapter": 1,
    "explanation": "[source: 往年作业册20221127 作业1 单选#8 · P10]\n93的BCD码高4位为1001、低4位为0011，即10010011B。"
  },
  {
    "id": 518,
    "type": "multiple-choice",
    "questionText": "有符号十进制数-64的补码是？",
    "options": [
      "EFH",
      "DFH",
      "C0H",
      "E0H"
    ],
    "correctAnswer": "C0H",
    "ka": "1",
    "chapter": 1,
    "explanation": "[source: 往年作业册20221127 作业1 单选#9 · P11]\n8位补码中-64等于256-64=192，即C0H。"
  },
  {
    "id": 519,
    "type": "multiple-choice",
    "questionText": "将十进制数120转换成十六进制数为？",
    "options": [
      "78H",
      "87H",
      "77H",
      "88H"
    ],
    "correctAnswer": "78H",
    "ka": "1",
    "chapter": 1,
    "explanation": "[source: 往年作业册20221127 作业1 单选#10 · P9]\n120=7×16+8，十六进制为78H。"
  },
  {
    "id": 520,
    "type": "multiple-choice",
    "questionText": "在寄存器间接寻址方式中，指定寄存器中存放的是？",
    "options": [
      "操作数",
      "操作数地址",
      "转移地址",
      "地址偏移量"
    ],
    "correctAnswer": "操作数地址",
    "ka": "2.1",
    "chapter": 2,
    "explanation": "[source: 往年作业册20221127 作业2 单选#1 · P36]\n寄存器间接寻址时，Ri或DPTR里放的是操作数所在的地址，不是操作数本身。"
  },
  {
    "id": 521,
    "type": "multiple-choice",
    "questionText": "单片机复位后，程序状态寄存器PSW的内容是？",
    "options": [
      "00H",
      "07H",
      "FFH",
      "31H"
    ],
    "correctAnswer": "00H",
    "ka": "2.5.4",
    "chapter": 2,
    "explanation": "[source: 往年作业册20221127 作业2 单选#2 · P29]\n80C51复位后PSW被清为00H，工作寄存器组、溢出标志和奇偶标志都回到初始状态。"
  },
  {
    "id": 522,
    "type": "multiple-choice",
    "questionText": "80C51单片机内部RAM的位寻址区范围是？",
    "options": [
      "00H-1FH",
      "20H-2FH",
      "30H-7FH",
      "00H-7FH"
    ],
    "correctAnswer": "20H-2FH",
    "ka": "2.2.4",
    "chapter": 2,
    "explanation": "[source: 往年作业册20221127 作业2 单选#3 · P22]\n片内RAM中只有20H-2FH这16个字节共128位可以按位寻址。"
  },
  {
    "id": 523,
    "type": "multiple-choice",
    "questionText": "PC的值是？",
    "options": [
      "当前指令前一条指令的地址",
      "当前正在执行指令的地址",
      "下一条指令的地址",
      "控制器中指令寄存器的地址"
    ],
    "correctAnswer": "下一条指令的地址",
    "ka": "2.1.3",
    "chapter": 2,
    "explanation": "[source: 往年作业册20221127 作业2 单选#4 · P19]\n程序计数器PC指出的是下一条要取的指令地址，不是当前指令本身。"
  },
  {
    "id": 524,
    "type": "multiple-choice",
    "questionText": "MCS-51单片机在复位过程中RST引脚应为？",
    "options": [
      "高电平",
      "低电平",
      "脉冲输入",
      "高阻态"
    ],
    "correctAnswer": "高电平",
    "ka": "2.5",
    "chapter": 2,
    "explanation": "[source: 往年作业册20221127 作业2 单选#5 · P28]\nRST高电平保持两个机器周期以上，80C51进入复位；平时RST应为低。"
  },
  {
    "id": 525,
    "type": "multiple-choice",
    "questionText": "单片机89C51内部ROM的存储空间为？",
    "options": [
      "2k",
      "4k",
      "8k",
      "64k"
    ],
    "correctAnswer": "4k",
    "ka": "2.2.1",
    "chapter": 2,
    "explanation": "[source: 往年作业册20221127 作业2 单选#6 · P14+P20]\n89C51片内程序存储器为4KB Flash，地址0000H-0FFFH。"
  },
  {
    "id": 526,
    "type": "multiple-choice",
    "questionText": "80C51单片机的累加器是？",
    "options": [
      "SBUF",
      "ACC",
      "TMOD",
      "TCON"
    ],
    "correctAnswer": "ACC",
    "ka": "2.2.3",
    "chapter": 2,
    "explanation": "[source: 往年作业册20221127 作业2 单选#7 · P17]\n累加器A的SFR名称为ACC，字节地址E0H，算术和多数传送都经过它。"
  },
  {
    "id": 527,
    "type": "multiple-choice",
    "questionText": "将十进制数127转换成十六进制数为？",
    "options": [
      "7FH",
      "FFH",
      "7EH",
      "71H"
    ],
    "correctAnswer": "7FH",
    "ka": "2",
    "chapter": 2,
    "explanation": "[source: 往年作业册20221127 作业2 单选#8 · P9]\n127=7×16+15，十六进制为7FH。"
  },
  {
    "id": 528,
    "type": "multiple-choice",
    "questionText": "80C51单片机芯片的引脚个数为？",
    "options": [
      "40个",
      "20个",
      "30个",
      "28个"
    ],
    "correctAnswer": "40个",
    "ka": "2.3",
    "chapter": 2,
    "explanation": "[source: 往年作业册20221127 作业2 单选#9 · P15]\n标准80C51采用40引脚双列直插封装。"
  },
  {
    "id": 529,
    "type": "multiple-choice",
    "questionText": "80C51单片机外部的程序存储器ROM的最大可扩展为？",
    "options": [
      "16KB",
      "32KB",
      "64KB",
      "8KB"
    ],
    "correctAnswer": "64KB",
    "ka": "2.2.5",
    "chapter": 2,
    "explanation": "[source: 往年作业册20221127 作业2 单选#10 · P20]\n程序计数器16位，外部程序存储器最大寻址64KB，即0000H-FFFFH。"
  },
  {
    "id": 530,
    "type": "multiple-choice",
    "questionText": "下列寄存器能够进行位寻址的是？",
    "options": [
      "PSW",
      "DPH",
      "TMOD",
      "SBUF"
    ],
    "correctAnswer": "PSW",
    "ka": "2.2.3",
    "chapter": 2,
    "explanation": "[source: 往年作业册20221127 作业2 单选#11 · P23]\nPSW的字节地址D0H，可以按位访问；DPH、TMOD和SBUF只能按字节访问。"
  },
  {
    "id": 531,
    "type": "multiple-choice",
    "questionText": "80C51单片机的定时/计数器T0的工作方式3为？",
    "options": [
      "13位定时/计数器",
      "16位定时/计数器",
      "8位自动重装定时/计数器",
      "两个独立的8位定时/计数器"
    ],
    "correctAnswer": "两个独立的8位定时/计数器",
    "ka": "2",
    "chapter": 2,
    "explanation": "[source: 往年作业册20221127 作业2 单选#12 · P91]\n方式3把T0拆成两个独立的8位定时/计数器；T1没有方式3。"
  },
  {
    "id": 532,
    "type": "multiple-choice",
    "questionText": "假定设置堆栈指针SP的值为37H，在进行子程序调用时把断点地址进栈保护后，SP的值为？",
    "options": [
      "60H",
      "37H",
      "38H",
      "39H"
    ],
    "correctAnswer": "39H",
    "ka": "3.5.3",
    "chapter": 3,
    "explanation": "[source: 往年作业册20221127 作业3 单选#1 · P41]\n调用时硬件把16位断点PC分两次压栈，SP从37H增加到39H。"
  },
  {
    "id": 533,
    "type": "multiple-choice",
    "questionText": "十进制数34的BCD码是？",
    "options": [
      "11101001B",
      "00101111B",
      "00110100B",
      "10010010B"
    ],
    "correctAnswer": "00110100B",
    "ka": "3",
    "chapter": 3,
    "explanation": "[source: 往年作业册20221127 作业3 单选#2 · P10]\n34的BCD码高4位为0011、低4位为0100，即00110100B。"
  },
  {
    "id": 534,
    "type": "multiple-choice",
    "questionText": "有符号十进制数-2的补码是？",
    "options": [
      "FFH",
      "FCH",
      "FEH",
      "F8H"
    ],
    "correctAnswer": "FEH",
    "ka": "3",
    "chapter": 3,
    "explanation": "[source: 往年作业册20221127 作业3 单选#3 · P11]\n8位补码中-2等于256-2=254，即FEH。"
  },
  {
    "id": 535,
    "type": "multiple-choice",
    "questionText": "将十六进制数2FH转换成十进制数为？",
    "options": [
      "47",
      "23",
      "52",
      "49"
    ],
    "correctAnswer": "47",
    "ka": "3",
    "chapter": 3,
    "explanation": "[source: 往年作业册20221127 作业3 单选#4 · P9]\n2FH=2×16+15=47。"
  },
  {
    "id": 536,
    "type": "multiple-choice",
    "questionText": "MCS-51单片机在访问外部数据存储器时，其地址指针可采用？",
    "options": [
      "DPTR",
      "PC",
      "PSW",
      "SP"
    ],
    "correctAnswer": "DPTR",
    "ka": "3.2.2",
    "chapter": 3,
    "explanation": "[source: 往年作业册20221127 作业3 单选#6 · P39]\n外部RAM用MOVX配合DPTR（或Ri）间接寻址，DPTR提供16位地址。"
  },
  {
    "id": 537,
    "type": "multiple-choice",
    "questionText": "80C51单片机内部的数据存储器RAM的存储容量为？",
    "options": [
      "128B",
      "256B",
      "4KB",
      "8KB"
    ],
    "correctAnswer": "128B",
    "ka": "3",
    "chapter": 3,
    "explanation": "[source: 往年作业册20221127 作业3 单选#7 · P21]\n80C51/89C51片内低128字节RAM地址为00H-7FH；256B是52子系列的片内RAM。"
  },
  {
    "id": 538,
    "type": "multiple-choice",
    "questionText": "MCS-51单片机中最繁忙的寄存器是？",
    "options": [
      "PSW",
      "P0",
      "TMOD",
      "A"
    ],
    "correctAnswer": "A",
    "ka": "3",
    "chapter": 3,
    "explanation": "[source: 往年作业册20221127 作业3 单选#8 · P17]\n累加器A参与传送、运算和布尔进位以外的绝大多数操作，教材称之为最繁忙的寄存器。"
  },
  {
    "id": 539,
    "type": "multiple-choice",
    "questionText": "在80C51单片机的某些串口的工作方式中，需要计算T1的溢出率，此时定时/计数器T1的工作方式0为？",
    "options": [
      "13位定时/计数器",
      "16位定时/计数器",
      "8位自动重装定时/计数器",
      "两个独立的8位定时/计数器"
    ],
    "correctAnswer": "13位定时/计数器",
    "ka": "3",
    "chapter": 3,
    "explanation": "[source: 往年作业册20221127 作业3 单选#9 · P91]\n方式0是13位定时/计数器，由TH的高8位和TL的低5位组成。"
  },
  {
    "id": 540,
    "type": "multiple-choice",
    "questionText": "MCS-51指令系统的位地址赋值伪指令为？",
    "options": [
      "ORG",
      "END",
      "EQU",
      "BIT"
    ],
    "correctAnswer": "BIT",
    "ka": "3.6",
    "chapter": 3,
    "explanation": "[source: 往年作业册20221127 作业3 单选#10 · P65]\nBIT把符号名定义到一个位地址，ORG是定位，END是结束，EQU是等值。"
  },
  {
    "id": 541,
    "type": "multiple-choice",
    "questionText": "单片机复位后，堆栈指针SP的内容是？",
    "options": [
      "00H",
      "07H",
      "FFH",
      "31H"
    ],
    "correctAnswer": "07H",
    "ka": "4",
    "chapter": 4,
    "explanation": "[source: 往年作业册20221127 作业4 单选#1 · P19]\n复位后SP=07H，第一次压栈写入08H。"
  },
  {
    "id": 542,
    "type": "multiple-choice",
    "questionText": "80C51单片机内部RAM的工作寄存器区范围是？",
    "options": [
      "00H-1FH",
      "20H-2FH",
      "30H-7FH",
      "00H-7FH"
    ],
    "correctAnswer": "00H-1FH",
    "ka": "4",
    "chapter": 4,
    "explanation": "[source: 往年作业册20221127 作业4 单选#2 · P21]\n00H-1FH共32字节，分成4组工作寄存器，每组R0-R7。"
  },
  {
    "id": 543,
    "type": "multiple-choice",
    "questionText": "80C51单片机的程序状态字控制寄存器是？",
    "options": [
      "PSW",
      "SBUF",
      "TMOD",
      "TCON"
    ],
    "correctAnswer": "PSW",
    "ka": "4",
    "chapter": 4,
    "explanation": "[source: 往年作业册20221127 作业4 单选#3 · P18]\n程序状态字是PSW，其中含CY、AC、RS1、RS0、OV和P。"
  },
  {
    "id": 544,
    "type": "multiple-choice",
    "questionText": "十进制数32的BCD码是？",
    "options": [
      "11101001B",
      "00101111B",
      "00110010B",
      "10010010B"
    ],
    "correctAnswer": "00110010B",
    "ka": "4",
    "chapter": 4,
    "explanation": "[source: 往年作业册20221127 作业4 单选#4 · P10]\n32的BCD码高4位为0011、低4位为0010，即00110010B。"
  },
  {
    "id": 545,
    "type": "multiple-choice",
    "questionText": "有符号十进制数-5的补码是？",
    "options": [
      "FFH",
      "FCH",
      "FEH",
      "FBH"
    ],
    "correctAnswer": "FBH",
    "ka": "4",
    "chapter": 4,
    "explanation": "[source: 往年作业册20221127 作业4 单选#5 · P11]\n8位补码中-5等于256-5=251，即FBH。"
  },
  {
    "id": 546,
    "type": "multiple-choice",
    "questionText": "将十进制数253转换成二进制数为？",
    "options": [
      "11101001B",
      "01111111B",
      "11111101B",
      "10010010B"
    ],
    "correctAnswer": "11111101B",
    "ka": "4",
    "chapter": 4,
    "explanation": "[source: 往年作业册20221127 作业4 单选#6 · P9]\n253=255-2，二进制为11111101B。"
  },
  {
    "id": 547,
    "type": "multiple-choice",
    "questionText": "80C51单片机串口中断的中断服务程序入口地址是？",
    "options": [
      "0003H",
      "000BH",
      "0023H",
      "001BH"
    ],
    "correctAnswer": "0023H",
    "ka": "4",
    "chapter": 4,
    "explanation": "[source: 往年作业册20221127 作业4 单选#7 · P21]\n串口中断入口为0023H；0003H、000BH、0013H、001BH分别是INT0、T0、INT1、T1。"
  },
  {
    "id": 548,
    "type": "multiple-choice",
    "questionText": "80C51单片机汇编语言，定义字节数据表的伪指令是？",
    "options": [
      "DW",
      "DB",
      "EQU",
      "BIT"
    ],
    "correctAnswer": "DB",
    "ka": "4",
    "chapter": 4,
    "explanation": "[source: 往年作业册20221127 作业4 单选#8 · P63]\nDB按字节定义数据表，DW按字定义，EQU是等值，BIT是位地址赋值。"
  },
  {
    "id": 549,
    "type": "multiple-choice",
    "questionText": "80C51单片机外部中断0的中断服务程序入口地址是？",
    "options": [
      "0003H",
      "000BH",
      "0013H",
      "001BH"
    ],
    "correctAnswer": "0003H",
    "ka": "5.2",
    "chapter": 5,
    "explanation": "[source: 往年作业册20221127 作业5 单选#1 · P21]\n外部中断0的入口是0003H。"
  },
  {
    "id": 550,
    "type": "multiple-choice",
    "questionText": "单片机复位后，并行口P3的内容是？",
    "options": [
      "00H",
      "07H",
      "FFH",
      "31H"
    ],
    "correctAnswer": "FFH",
    "ka": "5",
    "chapter": 5,
    "explanation": "[source: 往年作业册20221127 作业5 单选#2 · P29]\n复位后P0-P3的锁存器均为FFH，准双向口对外呈高电平。"
  },
  {
    "id": 551,
    "type": "multiple-choice",
    "questionText": "80C51单片机内部RAM的数据缓冲区范围是？",
    "options": [
      "00H-1FH",
      "20H-2FH",
      "30H-7FH",
      "00H-7FH"
    ],
    "correctAnswer": "30H-7FH",
    "ka": "5",
    "chapter": 5,
    "explanation": "[source: 往年作业册20221127 作业5 单选#3 · P22]\n30H-7FH是用户RAM，可作数据缓冲和堆栈，不能位寻址。"
  },
  {
    "id": 552,
    "type": "multiple-choice",
    "questionText": "对于单片机AT89S52，并行口P0口所有引脚的吸收电流总和不能超过？",
    "options": [
      "10mA",
      "15mA",
      "26mA",
      "71mA"
    ],
    "correctAnswer": "26mA",
    "ka": "5",
    "chapter": 5,
    "explanation": "[source: 往年作业册20221127 作业5 单选#4 · P27]\n作业册给出的答案是P0口吸收电流总和不超过26mA。"
  },
  {
    "id": 553,
    "type": "multiple-choice",
    "questionText": "单片机89C51内部RAM的存储空间为？",
    "options": [
      "2k",
      "3k",
      "128B",
      "256B"
    ],
    "correctAnswer": "128B",
    "ka": "5",
    "chapter": 5,
    "explanation": "[source: 往年作业册20221127 作业5 单选#5 · P21]\n89C51片内低128字节为数据RAM；256B是52子系列。"
  },
  {
    "id": 554,
    "type": "multiple-choice",
    "questionText": "80C51单片机的堆栈指针是？",
    "options": [
      "SP",
      "SBUF",
      "TMOD",
      "TCON"
    ],
    "correctAnswer": "SP",
    "ka": "5",
    "chapter": 5,
    "explanation": "[source: 往年作业册20221127 作业5 单选#6 · P19]\n堆栈指针是SP，复位值为07H。"
  },
  {
    "id": 555,
    "type": "multiple-choice",
    "questionText": "下列寄存器为16位的是？",
    "options": [
      "DPTR",
      "TCON",
      "TMOD",
      "DPH"
    ],
    "correctAnswer": "DPTR",
    "ka": "5",
    "chapter": 5,
    "explanation": "[source: 往年作业册20221127 作业5 单选#7 · P19]\nDPTR由DPH和DPL组成，共16位；TCON、TMOD和DPH都是8位。"
  },
  {
    "id": 556,
    "type": "multiple-choice",
    "questionText": "80C51单片机的定时/计数器T0的工作方式0为？",
    "options": [
      "13位定时/计数器",
      "16位定时/计数器",
      "8位自动重装定时/计数器",
      "两个独立的8位定时/计数器"
    ],
    "correctAnswer": "13位定时/计数器",
    "ka": "6.2.1",
    "chapter": 6,
    "explanation": "[source: 往年作业册20221127 作业5 单选#8 · P91]\n方式0是13位定时/计数器。"
  },
  {
    "id": 557,
    "type": "multiple-choice",
    "questionText": "80C51单片机外部中断0的中断标志为？",
    "options": [
      "IE0",
      "IE1",
      "TF0",
      "TF1"
    ],
    "correctAnswer": "IE0",
    "ka": "5.3",
    "chapter": 5,
    "explanation": "[source: 往年作业册20221127 作业5 单选#9 · P82]\n外部中断0的请求标志是TCON中的IE0；IE1、TF0、TF1分别对应INT1、T0和T1。"
  },
  {
    "id": 558,
    "type": "multiple-choice",
    "questionText": "MCS-51指令系统的定位伪指令为？",
    "options": [
      "ORG",
      "END",
      "DB",
      "BIT"
    ],
    "correctAnswer": "ORG",
    "ka": "5",
    "chapter": 5,
    "explanation": "[source: 往年作业册20221127 作业5 单选#10 · P63]\nORG指定后续目标代码的起始地址；END结束汇编，DB定义字节，BIT定义位地址。"
  },
  {
    "id": 559,
    "type": "multiple-choice",
    "questionText": "采用C51进行中断函数的定义时，外部中断1的中断号是？",
    "options": [
      "0",
      "1",
      "2",
      "3"
    ],
    "correctAnswer": "2",
    "ka": "5.2",
    "chapter": 5,
    "explanation": "[source: 往年作业册20221127 作业5 单选#12 · P21+213]\nC51中断号：外部中断0为0，定时器0为1，外部中断1为2，定时器1为3。"
  },
  {
    "id": 560,
    "type": "multiple-choice",
    "questionText": "80C51单片机的定时/计数器工作方式寄存器是？",
    "options": [
      "PSW",
      "SBUF",
      "TMOD",
      "TCON"
    ],
    "correctAnswer": "TMOD",
    "ka": "7.2",
    "chapter": 7,
    "explanation": "[source: 往年作业册20221127 作业6 单选#1 · P90]\n工作方式由TMOD配置，启停和溢出标志在TCON。"
  },
  {
    "id": 561,
    "type": "multiple-choice",
    "questionText": "80C51单片机外部中断1的中断服务程序入口地址是？",
    "options": [
      "0003H",
      "000BH",
      "0013H",
      "001BH"
    ],
    "correctAnswer": "0013H",
    "ka": "7.1",
    "chapter": 7,
    "explanation": "[source: 往年作业册20221127 作业6 单选#2 · P21]\n外部中断1的入口是0013H。"
  },
  {
    "id": 562,
    "type": "multiple-choice",
    "questionText": "用MCS-51定时/计数器选用8位自动重装方式，定时/计数器工作方式是？",
    "options": [
      "方式0",
      "方式1",
      "方式2",
      "方式3"
    ],
    "correctAnswer": "方式2",
    "ka": "7.2.3",
    "chapter": 7,
    "explanation": "[source: 往年作业册20221127 作业6 单选#3 · P91]\n8位自动重装是方式2；串口波特率发生器通常就用T1的方式2。"
  },
  {
    "id": 563,
    "type": "multiple-choice",
    "questionText": "80C51单片机的定时/计数器控制寄存器是？",
    "options": [
      "PSW",
      "SBUF",
      "TMOD",
      "TCON"
    ],
    "correctAnswer": "TCON",
    "ka": "7.2",
    "chapter": 7,
    "explanation": "[source: 往年作业册20221127 作业6 单选#4 · P91]\nTCON负责TR0/TR1启停以及TF0/TF1、IE0/IE1标志；TMOD只选方式。"
  },
  {
    "id": 564,
    "type": "multiple-choice",
    "questionText": "80C51单片机定时/计数器0溢出中断的中断服务程序入口地址是？",
    "options": [
      "0003H",
      "000BH",
      "0013H",
      "001BH"
    ],
    "correctAnswer": "000BH",
    "ka": "7.1",
    "chapter": 7,
    "explanation": "[source: 往年作业册20221127 作业6 单选#5 · P21]\n定时器0溢出中断入口是000BH。"
  },
  {
    "id": 565,
    "type": "multiple-choice",
    "questionText": "单片机复位后，程序计数器PC的内容是？",
    "options": [
      "0000H",
      "07H",
      "FFFFH",
      "不确定"
    ],
    "correctAnswer": "0000H",
    "ka": "7.1",
    "chapter": 7,
    "explanation": "[source: 往年作业册20221127 作业6 单选#7 · P29]\n复位后PC=0000H，CPU从0000H取第一条指令；07H是SP的复位值。"
  },
  {
    "id": 566,
    "type": "multiple-choice",
    "questionText": "下列寄存器不能进行位寻址的是？",
    "options": [
      "PSW",
      "P0",
      "TMOD",
      "A"
    ],
    "correctAnswer": "TMOD",
    "ka": "7.2",
    "chapter": 7,
    "explanation": "[source: 往年作业册20221127 作业6 单选#8 · P23]\nPSW、P0和累加器A可以位寻址，TMOD不能。"
  },
  {
    "id": 567,
    "type": "multiple-choice",
    "questionText": "80C51单片机的定时/计数器T0的工作方式1为？",
    "options": [
      "13位定时/计数器",
      "16位定时/计数器",
      "8位自动重装定时/计数器",
      "两个独立的8位定时/计数器"
    ],
    "correctAnswer": "16位定时/计数器",
    "ka": "7.2",
    "chapter": 7,
    "explanation": "[source: 往年作业册20221127 作业6 单选#9 · P91]\n方式1是16位定时/计数器，TH和TL组成16位计数器。"
  },
  {
    "id": 568,
    "type": "multiple-choice",
    "questionText": "80C51单片机外部中断1的中断标志为？",
    "options": [
      "IE0",
      "IE1",
      "TF0",
      "TF1"
    ],
    "correctAnswer": "IE1",
    "ka": "7.1",
    "chapter": 7,
    "explanation": "[source: 往年作业册20221127 作业6 单选#10 · P82]\n外部中断1的请求标志是IE1。"
  },
  {
    "id": 569,
    "type": "multiple-choice",
    "questionText": "MCS-51指令系统的结束伪指令为？",
    "options": [
      "ORG",
      "END",
      "DB",
      "BIT"
    ],
    "correctAnswer": "END",
    "ka": "7.1",
    "chapter": 7,
    "explanation": "[source: 往年作业册20221127 作业6 单选#11 · P65]\nEND通知汇编程序源程序结束；ORG定位，DB定义字节，BIT定义位地址。"
  },
  {
    "id": 570,
    "type": "multiple-choice",
    "questionText": "用MCS-51串行口扩展并行I/O口，串行口工作方式应选择？",
    "options": [
      "方式0",
      "方式1",
      "方式2",
      "方式3"
    ],
    "correctAnswer": "方式0",
    "ka": "8",
    "chapter": 8,
    "explanation": "[source: 往年作业册20221127 作业7 单选#3 · P109]\n方式0是同步移位寄存器方式，可外接串入并出或并入串出器件扩展并行口。适用课号：0872专属。"
  },
  {
    "id": 571,
    "type": "multiple-choice",
    "questionText": "当需要从MCS-51单片机程序存储器取数据时，采用的指令为？",
    "options": [
      "MOV A, @R1",
      "MOVC A, @A+DPTR",
      "MOVX A, @R0",
      "MOVX A, @DPTR"
    ],
    "correctAnswer": "MOVC A, @A+DPTR",
    "ka": "8",
    "chapter": 8,
    "explanation": "[source: 往年作业册20221127 作业7 单选#4 · P40]\n读程序存储器常数用MOVC；MOVX读的是外部数据存储器。册内选项为小写，入库按站点指令大写。适用课号：0872专属。"
  },
  {
    "id": 572,
    "type": "multiple-choice",
    "questionText": "对于单片机AT89S52，并行口每根口线能承受的最大（灌）电流是？",
    "options": [
      "10mA",
      "15mA",
      "26mA",
      "71mA"
    ],
    "correctAnswer": "10mA",
    "ka": "8",
    "chapter": 8,
    "explanation": "[source: 往年作业册20221127 作业7 单选#5 · P24]\n作业册给出的答案是每根口线最大灌电流10mA。适用课号：0872专属。"
  },
  {
    "id": 573,
    "type": "multiple-choice",
    "questionText": "单片机复位后，并行口P0的内容是？",
    "options": [
      "00H",
      "07H",
      "FFH",
      "31H"
    ],
    "correctAnswer": "FFH",
    "ka": "8",
    "chapter": 8,
    "explanation": "[source: 往年作业册20221127 作业7 单选#6 · P29]\n复位后P0锁存器为FFH。适用课号：0872专属。"
  },
  {
    "id": 574,
    "type": "multiple-choice",
    "questionText": "采用C51进行中断函数的定义时，外部中断0的中断号是？",
    "options": [
      "0",
      "1",
      "2",
      "3"
    ],
    "correctAnswer": "0",
    "ka": "8",
    "chapter": 8,
    "explanation": "[source: 往年作业册20221127 作业7 单选#8 · P213]\n册内括号写的是中断号0，对应选项0。C51中外部中断0使用interrupt 0。适用课号：0872专属。"
  },
  {
    "id": 575,
    "type": "multiple-choice",
    "questionText": "晶振12 MHz（机器周期1μs），用T0方式1定时20 ms。计数所需的机器周期数N是？",
    "options": [
      "20000",
      "10000",
      "65536",
      "2000"
    ],
    "correctAnswer": "20000",
    "ka": "6.1",
    "chapter": 6,
    "explanation": "[source: 作业5 数值切片 · 同源]\n12 MHz时1个机器周期为1μs，20 ms=20000μs，故N=20000。"
  },
  {
    "id": 576,
    "type": "multiple-choice",
    "questionText": "晶振12 MHz（机器周期1μs），用T0方式1定时20 ms。TH0和TL0应装入？",
    "options": [
      "TH0=D8H，TL0=F0H",
      "TH0=B1H，TL0=E0H",
      "TH0=4EH，TL0=20H",
      "TH0=FCH，TL0=66H"
    ],
    "correctAnswer": "TH0=B1H，TL0=E0H",
    "ka": "6.1",
    "chapter": 6,
    "explanation": "[source: 作业5 数值切片 · 同源]\nN=20000，X=65536-20000=45536=B1E0H，因此TH0=B1H、TL0=E0H。"
  },
  {
    "id": 577,
    "type": "multiple-choice",
    "questionText": "只用T0做定时器、方式1、GATE=0（T1不用）。TMOD应是？",
    "options": [
      "00H",
      "02H",
      "01H",
      "10H"
    ],
    "correctAnswer": "01H",
    "ka": "6.1",
    "chapter": 6,
    "explanation": "[source: 作业5 数值切片 · 同源]\nTMOD低4位是T0。GATE=0、C/T=0、方式1的M1M0=01，高4位T1不用为0000，所以TMOD=01H。"
  },
  {
    "id": 578,
    "type": "multiple-choice",
    "questionText": "晶振12 MHz（机器周期1μs），用T0方式1定时10 ms。TH0和TL0应装入？",
    "options": [
      "TH0=B1H，TL0=E0H",
      "TH0=27H，TL0=10H",
      "TH0=D8H，TL0=F0H",
      "TH0=F0H，TL0=D8H"
    ],
    "correctAnswer": "TH0=D8H，TL0=F0H",
    "ka": "6.1",
    "chapter": 6,
    "explanation": "[source: 作业5 数值切片 · 同源]\nN=10000，X=65536-10000=55536=D8F0H，因此TH0=D8H、TL0=F0H。"
  },
  {
    "id": 579,
    "type": "multiple-choice",
    "questionText": "晶振改为11.0592 MHz，用T0方式1定时约1 ms。机器周期按12/fosc，N先计算再四舍五入到整数个机器周期。TH0和TL0应装入？",
    "options": [
      "TH0=FCH，TL0=67H",
      "TH0=FCH，TL0=65H",
      "TH0=FDH，TL0=00H",
      "TH0=FCH，TL0=66H"
    ],
    "correctAnswer": "TH0=FCH，TL0=66H",
    "ka": "6.1",
    "chapter": 6,
    "explanation": "[source: 作业5 数值切片 · 同源]\nN=11059200/(12×1000)=921.6，按题面四舍五入为922。X=65536-922=64614=FC66H，故TH0=FCH、TL0=66H。"
  },
  {
    "id": 580,
    "type": "multiple-choice",
    "questionText": "晶振11.0592 MHz，SMOD=0，串口方式1，T1方式2，目标波特率9600。TH1（方式2下与TL1相同）应是？",
    "options": [
      "F4H",
      "FAH",
      "FDH",
      "FEH"
    ],
    "correctAnswer": "FDH",
    "ka": "7.2.3",
    "chapter": 7,
    "explanation": "[source: 作业6 数值切片 · 同源]\nSMOD=0时波特率=fosc/(384×(256-TH1))。9600代入得256-TH1=3，TH1=253=FDH。"
  },
  {
    "id": 581,
    "type": "multiple-choice",
    "questionText": "晶振11.0592 MHz，SMOD=0，T1方式2，目标波特率2400。TH1应是？",
    "options": [
      "FDH",
      "F4H",
      "FAH",
      "E8H"
    ],
    "correctAnswer": "F4H",
    "ka": "7.2.3",
    "chapter": 7,
    "explanation": "[source: 作业6 数值切片 · 同源]\n2400代入同一公式得256-TH1=12，TH1=244=F4H。E8H是误按SMOD=1计算的结果。"
  },
  {
    "id": 582,
    "type": "multiple-choice",
    "questionText": "T1用作波特率发生器、方式2（8位自动重装）、定时、GATE=0，T0不用。TMOD应是？",
    "options": [
      "02H",
      "01H",
      "20H",
      "00H"
    ],
    "correctAnswer": "20H",
    "ka": "7.2.3",
    "chapter": 7,
    "explanation": "[source: 作业6 数值切片 · 同源]\nT1方式2、定时、GATE=0占TMOD高4位0010；T0不用则低4位为0000，TMOD=20H。"
  },
  {
    "id": 583,
    "type": "multiple-choice",
    "questionText": "串口波特率发生器为什么常用11.0592 MHz晶振，而不是12 MHz？",
    "options": [
      "分频后重装值常为整数，标准波特率误差可为0",
      "11.0592 MHz使机器周期正好是1μs",
      "80C51只允许使用11.0592 MHz晶振",
      "11.0592 MHz比12 MHz功耗更低"
    ],
    "correctAnswer": "分频后重装值常为整数，标准波特率误差可为0",
    "ka": "7.1.3",
    "chapter": 7,
    "explanation": "[source: 作业6 数值切片 · 同源]\n11.0592 MHz能使常用波特率的(256-TH1)为整数，误差为0。机器周期正好1μs的是12 MHz，不是11.0592 MHz。"
  },
  {
    "id": 584,
    "type": "multiple-choice",
    "questionText": "若晶振误用12 MHz，仍按11.0592 MHz、9600、SMOD=0的表装入TH1=FDH，串口方式1会怎样？",
    "options": [
      "实际波特率仍精确等于9600",
      "实际波特率高于9600，相对误差约+8.5%",
      "实际波特率降为2400",
      "T1方式2不能在12 MHz下计数"
    ],
    "correctAnswer": "实际波特率高于9600，相对误差约+8.5%",
    "ka": "7.1.3",
    "chapter": 7,
    "explanation": "[source: 作业6 数值切片 · 同源]\nTH1=FDH时256-TH1=3。12 MHz下波特率=12000000/(384×3)≈10416.7，相对9600约为+8.5%，不能当作精确9600。"
  },
  {
    "id": 585,
    "type": "multiple-choice",
    "questionText": "串口方式1的一帧按1位起始、8位数据、1位停止共10位。波特率9600时，传送1字节约需多少时间？",
    "options": [
      "104.17μs",
      "833.33μs",
      "1041.67μs",
      "9600μs"
    ],
    "correctAnswer": "1041.67μs",
    "ka": "7.1.4",
    "chapter": 7,
    "explanation": "[source: 作业6 数值切片 · 同源]\n按题面10位计，时间=10/9600 s≈1041.67μs。104.17μs只是1位的时间。"
  },
  {
    "id": 586,
    "type": "multiple-choice",
    "questionText": "一片8KB RAM，A12-A0接芯片地址线，片选CS接系统A15且低有效。A14、A13不参与译码，约定未用高位为0，只算主镜像。主地址范围是？",
    "options": [
      "8000H-9FFFH",
      "0000H-1FFFH",
      "0000H-07FFH",
      "E000H-FFFFH"
    ],
    "correctAnswer": "0000H-1FFFH",
    "ka": "8",
    "chapter": 8,
    "explanation": "[source: 作业7 数值切片 · 同源]\nA15=A14=A13=0且A12-A0覆盖8KB时，主镜像为0000H-1FFFH（含两端）。题面提示即此范围。适用课号：0872专属；3084大纲无并行扩展章。"
  },
  {
    "id": 587,
    "type": "multiple-choice",
    "questionText": "同一片8KB RAM，片选改为A15经非门后接入（A15=1时选中），并约定A14=A13=0。主地址范围是？",
    "options": [
      "0000H-1FFFH",
      "8000H-8FFFH",
      "8000H-9FFFH",
      "E000H-FFFFH"
    ],
    "correctAnswer": "8000H-9FFFH",
    "ka": "8",
    "chapter": 8,
    "explanation": "[source: 作业7 数值切片 · 同源]\nA15=1、A14=A13=0，A12-A0从0到1FFFH，起点8000H，终点8000H+1FFFH=9FFFH（含两端）。适用课号：0872专属；3084大纲无并行扩展章。"
  },
  {
    "id": 588,
    "type": "multiple-choice",
    "questionText": "74HC138的C/B/A接A15/A14/A13，仅A15-A13=000时Y0有效，Y0接2KB ROM的CS（低有效）。ROM只使用A12-A0中的低11根。按未用高位为0的主镜像，该ROM地址范围是？",
    "options": [
      "0000H-1FFFH",
      "0000H-0FFFH",
      "2000H-27FFH",
      "0000H-07FFH"
    ],
    "correctAnswer": "0000H-07FFH",
    "ka": "8",
    "chapter": 8,
    "explanation": "[source: 作业7 数值切片 · 同源]\nY0要求A15-A13=000；2KB只用A10-A0。未参加译码的A12、A11按第1题的主镜像约定取0，范围为0000H-07FFH（含两端）。适用课号：0872专属；3084大纲无并行扩展章。"
  },
  {
    "id": 589,
    "type": "multiple-choice",
    "questionText": "80C51 的程序存储器和数据存储器分开编址，这种存储组织属于？",
    "options": ["哈佛结构", "冯·诺依曼结构", "堆栈结构", "流水线结构"],
    "correctAnswer": "哈佛结构",
    "ka": "2.2",
    "chapter": 2,
    "explanation": "哈佛结构的特征是程序空间与数据空间各自独立编址、独立总线，80C51 正是如此；冯·诺依曼结构（普林斯顿结构）则程序、数据共用同一套地址空间。堆栈结构、流水线结构不是存储组织方式。"
  },
  {
    "id": 590,
    "type": "multiple-choice",
    "questionText": "80C51 复位完成后，程序状态字 PSW 与堆栈指针 SP 的值分别是？",
    "options": ["PSW=00H，SP=08H", "PSW=00H，SP=07H", "PSW=07H，SP=00H", "PSW=FFH，SP=07H"],
    "correctAnswer": "PSW=00H，SP=07H",
    "ka": "2.5.4",
    "chapter": 2,
    "explanation": "复位后 PSW 清成 00H（自动选中第 0 组工作寄存器），SP 指向 07H。注意第一次 PUSH 会先把 SP 加到 08H 再写入，所以实际程序常先用 MOV SP, #30H 之类的指令把栈底挪到通用 RAM 区。"
  },
  {
    "id": 591,
    "type": "multiple-choice",
    "questionText": "80C51 片内低 128 字节 RAM 中，位寻址区位于？",
    "options": ["00H~1FH", "20H~2FH", "30H~7FH", "80H~FFH"],
    "correctAnswer": "20H~2FH",
    "ka": "2.2.4",
    "chapter": 2,
    "explanation": "00H~1FH 是 4 组工作寄存器区；20H~2FH 共 16 字节是位寻址区，对应位地址 00H~7FH；30H~7FH 是通用数据区。80H~FFH 在 51 基本型中属于 SFR 区，不在低 128 字节 RAM 范围内。"
  },
  {
    "id": 592,
    "type": "multiple-choice",
    "questionText": "80C51 外部中断 0（/INT0）的中断入口地址是？",
    "options": ["0003H", "000BH", "0013H", "0023H"],
    "correctAnswer": "0003H",
    "ka": "5.2",
    "chapter": 5,
    "explanation": "中断入口地址：/INT0=0003H、T0=000BH、/INT1=0013H、T1=001BH、串行口=0023H，按中断源默认优先级顺序排列，相邻入口间隔 8 字节。"
  },
  {
    "id": 593,
    "type": "multiple-choice",
    "questionText": "关于 80C51 的 RST 复位引脚，下列说法正确的是？",
    "options": ["低电平有效，下降沿触发复位", "高电平有效，需保持两个机器周期以上", "高电平有效，宽度没有要求", "复位后 PC 指向 0007H"],
    "correctAnswer": "高电平有效，需保持两个机器周期以上",
    "ka": "2.5",
    "chapter": 2,
    "explanation": "RST 高电平有效，且需持续两个机器周期以上才能保证可靠复位，空闲时应维持低电平。复位后 PC=0000H，程序从 0000H 单元开始执行。"
  },
  {
    "id": 594,
    "type": "multiple-choice",
    "questionText": "80C51 执行 PUSH 指令时，正确的操作顺序是？",
    "options": ["先把数据写入 SP 指向的单元，再把 SP 加 1", "先把 SP 加 1，再把数据写入 SP 指向的单元", "先把数据写入 SP 指向的单元，再把 SP 减 1", "先把 SP 减 1，再把数据写入 SP 指向的单元"],
    "correctAnswer": "先把 SP 加 1，再把数据写入 SP 指向的单元",
    "ka": "3.2",
    "chapter": 3,
    "explanation": "80C51 的堆栈向高地址方向生长：PUSH 时先把 SP 加 1，再把数据写入 SP 指向的单元；POP 正好相反，先读出数据，再把 SP 减 1。"
  },
  {
    "id": 595,
    "type": "multiple-choice",
    "questionText": "80C51 汇编语言中，伪指令 BIT 的作用是？",
    "options": ["把符号名定义为一个字节地址", "把符号名定义为一个位地址", "对指定位取反", "在 RAM 中分配一个位变量空间"],
    "correctAnswer": "把符号名定义为一个位地址",
    "ka": "3.6",
    "chapter": 3,
    "explanation": "BIT 是符号定义伪指令，把符号名等同于某个位地址，方便程序用名字访问位寻址区或 SFR 中可位寻址的位。它是伪指令，不分配存储空间，也不产生机器码。"
  },
  {
    "id": 596,
    "type": "multiple-choice",
    "questionText": "80C51 定时器工作在方式 2 时，溢出后初值重装的特点是？",
    "options": ["必须由软件在中断服务程序里重新装入", "TH 的内容自动装入 TL，无需软件干预", "自动重装为 00H，重新计满 256 再溢出", "停止计数，等待软件重新启动"],
    "correctAnswer": "TH 的内容自动装入 TL，无需软件干预",
    "ka": "6.2",
    "chapter": 6,
    "explanation": "方式 2 是 8 位自动重装方式：TL 计数溢出时硬件自动把 TH 保存的初值装入 TL，无需软件干预，定时精度不受中断响应时间影响，因此常作串口波特率发生器。"
  },
  {
    "id": 597,
    "type": "multiple-choice",
    "questionText": "共阴极 LED 数码管要点亮某一段，需要的电平条件是？",
    "options": ["公共端接低电平，该段引脚送高电平", "公共端接高电平，该段引脚送低电平", "公共端接低电平，该段引脚送低电平", "公共端接高电平，该段引脚送高电平"],
    "correctAnswer": "公共端接低电平，该段引脚送高电平",
    "ka": "8.1",
    "chapter": 8,
    "explanation": "共阴极数码管所有段的阴极连在一起接低电平，段引脚送高电平时该段正向导通点亮。共阳极正好相反：公共端接高电平，段引脚送低电平点亮。"
  },
  {
    "id": 598,
    "type": "multiple-choice",
    "questionText": "关于 DAC（数模转换器）的作用与位数，下列说法正确的是？",
    "options": ["把模拟电压编成数字量，位数越多量化台阶越大", "把数字量转换为模拟量，位数越多量化台阶越大", "把数字量转换为模拟量，位数越多量化台阶越小", "把模拟电压编成数字量，位数越多量化台阶越小"],
    "correctAnswer": "把数字量转换为模拟量，位数越多量化台阶越小",
    "ka": "8.3.2",
    "chapter": 8,
    "explanation": "DAC 把数字量转换为模拟电压（或电流），方向与 ADC 相反。满量程一定时，n 位 DAC 把输出分成 2^n 级，位数越多每一级量化台阶越小，输出越细腻。"
  },
  {
    "id": 599,
    "type": "multiple-choice",
    "questionText": "关于光电隔离在开关量接口中的作用，下列说法正确的是？",
    "options": ["输入侧和输出侧必须共地才能传递信号", "光耦可以把模拟信号线性放大后输出", "用光传递开关信号，输入输出侧可以不共地，从而隔开两侧电气回路", "光耦只能传递直流信号，无法传递脉冲"],
    "correctAnswer": "用光传递开关信号，输入输出侧可以不共地，从而隔开两侧电气回路",
    "ka": "8",
    "chapter": 8,
    "explanation": "光耦内部是发光管与光敏管的组合，靠光传递信号，两侧电气回路可以完全隔离、不共地，常用于开关量输入输出接口抑制干扰、保护单片机侧电路。它传递的是开关型信号，不是线性放大。"
  },
  {
    "id": 600,
    "type": "multiple-choice",
    "questionText": "关于 MOV A, #20H 与 MOV A, 20H 的区别，下列说法正确的是？",
    "options": ["前者把立即数 20H 送入 A，后者把片内 RAM 20H 单元的内容送入 A", "两者读取的是同一处数据，井号只改变指令字节数", "前者访问片外 RAM，后者访问片内 RAM", "前者是寄存器寻址，后者是直接寻址"],
    "correctAnswer": "前者把立即数 20H 送入 A，后者把片内 RAM 20H 单元的内容送入 A",
    "ka": "3.1",
    "chapter": 3,
    "explanation": "#20H 是立即寻址，20H 本身就是操作数；不带井号的 20H 是直接寻址，指片内 RAM 20H 单元里存放的内容。两者都是片内操作，与片外 RAM 无关；立即寻址也不是寄存器寻址。"
  },
  {
    "id": 601,
    "type": "multiple-choice",
    "questionText": "关于 RET 与 RETI 两条返回指令，下列说法正确的是？",
    "options": ["两者完全等价，可以互换使用", "RET 用于中断返回，RETI 用于子程序返回", "都会从堆栈恢复断点，但只有 RETI 会结束本次中断并放开该优先级的占用", "RETI 不从堆栈恢复断点"],
    "correctAnswer": "都会从堆栈恢复断点，但只有 RETI 会结束本次中断并放开该优先级的占用",
    "ka": "5.4",
    "chapter": 5,
    "explanation": "RET 和 RETI 都会把栈顶两字节弹回 PC 恢复断点；区别在于 RETI 额外通知中断逻辑本次中断结束，放开该优先级的中断占用，后续中断才能被响应。子程序返回必须用 RET，中断服务程序返回必须用 RETI，不能互换。"
  },
  {
    "id": 602,
    "type": "multiple-choice",
    "questionText": "关于 80C51 的中断优先级与嵌套，下列说法正确的是？",
    "options": ["低优先级请求可以打断正在执行的高优先级服务", "同一优先级的请求可以互相嵌套", "高优先级请求可以打断低优先级服务，同一优先级不能互相嵌套", "80C51 提供五级中断优先级"],
    "correctAnswer": "高优先级请求可以打断低优先级服务，同一优先级不能互相嵌套",
    "ka": "5.5.1",
    "chapter": 5,
    "explanation": "80C51 只有两级中断优先级（高、低）。嵌套规则：高优先级请求可以打断正在执行的低优先级服务程序；同一优先级之间不能互相嵌套，低优先级更不能打断高优先级。"
  },
  {
    "id": 603,
    "type": "multiple-choice",
    "questionText": "下列 80C51 指令中，合法的是？",
    "options": ["MOV R1, R2", "MOV A, R2", "MOV #20H, A", "MOV DPTR, A"],
    "correctAnswer": "MOV A, R2",
    "ka": "3.2",
    "chapter": 3,
    "explanation": "工作寄存器之间不能直接传送，MOV R1, R2 非法；立即数不能作目的操作数，MOV #20H, A 非法；DPTR 只能用 MOV DPTR, #data16 装入 16 位立即数，不能接收 A 的内容。MOV A, R2 是合法的寄存器寻址传送。"
  },
  {
    "id": 604,
    "type": "multiple-choice",
    "questionText": "一个 8 位 DAC 的参考电压是 5V，输入数字量 80H。按 Vout = Vref × N / 256 计算，输出电压是多少？",
    "options": ["2.5V", "1.25V", "5V", "0.5V"],
    "correctAnswer": "2.5V",
    "ka": "8.3.2",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-dac]\n80H 等于 128。Vout = 5 × 128 / 256 = 2.5V。1.25V 对应 64，5V 是满量程参考电压，0.5V 对应 25 或 26 附近。"
  },
  {
    "id": 605,
    "type": "multiple-choice",
    "questionText": "六位共阳数码管的段线并在同一组口线上，位选口逐位打开，每位只亮约 1.5 ms 再换下一位。这种接法是？",
    "options": ["动态扫描显示", "静态锁存显示", "每位独占一个端口并同时常亮", "串口方式 0 移位显示"],
    "correctAnswer": "动态扫描显示",
    "ka": "8.1",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa1-display]\n段线共用、位选轮流打开，是动态扫描。静态显示要给每位单独锁存，写入后不必按这个节拍刷新。"
  },
  {
    "id": 606,
    "type": "multiple-choice",
    "questionText": "四位共阴数码管各接一片 74HC573。段码写进锁存器后位选保持常通，CPU 不再按周期重写。这种接法是？",
    "options": ["静态显示", "动态扫描显示", "必须每毫秒重写否则熄灭", "只能稳定显示一位"],
    "correctAnswer": "静态显示",
    "ka": "8.1",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa1-display]\n每位有自己的段码锁存，数据保持到下一次改写，属于静态显示。动态扫描才需要周期轮流刷新。"
  },
  {
    "id": 607,
    "type": "multiple-choice",
    "questionText": "小功率直流电机在额定电压内调速，哪一种说法正确？",
    "options": [
      "提高 PWM 占空比会提高电枢平均电压，转速通常上升；对调电源极性是反转",
      "调速只能改绕组通电相序，平均电压与转速无关",
      "占空比越高，电机一定反转",
      "直流电机必须按拍走步，不能靠平均电压调速"
    ],
    "correctAnswer": "提高 PWM 占空比会提高电枢平均电压，转速通常上升；对调电源极性是反转",
    "ka": "8.5.1",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa2-dc]\n直流电机调速看的是电枢平均电压。占空比升高，平均电压升高，转速通常上升。正负极对调改变的是转向。"
  },
  {
    "id": 608,
    "type": "multiple-choice",
    "questionText": "比较小功率直流电机的两种操作，哪一项属于调速而不是反转？",
    "options": [
      "转向控制位保持不变，把 PWM 占空比从 25% 提到 80%",
      "只把电枢电源正负极对调",
      "占空比不动，只把 H 桥方向位取反",
      "断开电枢，让电机自由停车"
    ],
    "correctAnswer": "转向控制位保持不变，把 PWM 占空比从 25% 提到 80%",
    "ka": "8.5.1",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa2-dc]\n转向不变时加大占空比，提高的是平均电压，这是调速。对调极性或翻转方向位改变的是转向。断开支路是停车。"
  },
  {
    "id": 609,
    "type": "multiple-choice",
    "questionText": "80C51 送出的电机 PWM，高电平持续 2 ms，整个周期为 8 ms。占空比是多少？",
    "options": ["25%", "50%", "75%", "12.5%"],
    "correctAnswer": "25%",
    "ka": "6.3",
    "chapter": 6,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa3-pwm]\n占空比 = 高电平时间 / 周期 = 2 / 8 = 25%。50% 要高 4 ms，75% 要高 6 ms，12.5% 要高 1 ms。"
  },
  {
    "id": 610,
    "type": "multiple-choice",
    "questionText": "PWM 周期保持 10 ms，高电平宽度由 2 ms 增加到 7 ms，转向位不变。直流电机电枢上的平均电压怎样变化？",
    "options": ["平均电压升高", "平均电压降低", "平均电压不变，因为周期没变", "电机会立刻反转"],
    "correctAnswer": "平均电压升高",
    "ka": "6.3",
    "chapter": 6,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa3-pwm]\n占空比从 20% 升到 70%，周期不变时平均电压跟着升高。转向位没变，不会因此反转。"
  },
  {
    "id": 611,
    "type": "multiple-choice",
    "questionText": "关于步进电机和直流电机的控制方式，哪一说法正确？",
    "options": [
      "步进电机的角位移与换相脉冲个数对应，基本运行可按相序开环走步；直流电机通常靠平均电压调连续转速",
      "两者都只靠提高供电电压平滑调速，都不需要换相",
      "步进电机不能开环，只能像直流电机一样调节平均电压",
      "直流电机靠通电拍序定位，步进电机的步距角由占空比决定"
    ],
    "correctAnswer": "步进电机的角位移与换相脉冲个数对应，基本运行可按相序开环走步；直流电机通常靠平均电压调连续转速",
    "ka": "8.5.2",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa4-stepper]\n步进电机按拍换相，步数对应脉冲个数，基本控制可以开环。直流电机的连续转速主要随电枢平均电压变化。"
  },
  {
    "id": 612,
    "type": "multiple-choice",
    "questionText": "四相步进电机要转过确定的步数，控制重点是什么？",
    "options": [
      "按拍给出绕组通电顺序，步数由脉冲个数决定",
      "只提高供电电压，不必切换各相",
      "只改变 PWM 占空比，各相可以一直同时导通",
      "用对调电源极性代替换相表"
    ],
    "correctAnswer": "按拍给出绕组通电顺序，步数由脉冲个数决定",
    "ka": "8.5.2",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa4-stepper]\n步进电机靠相序换相走步，走多少步就发多少个换相脉冲。只升电压、只改占空比或只对调极性，都不能代替拍序。"
  },
  {
    "id": 613,
    "type": "multiple-choice",
    "questionText": "要把片内 R3 与直接地址 4AH 的内容互换，并且不能把两边写成同一个值。哪段指令是对的？",
    "options": [
      "MOV A, R3；XCH A, 4AH；MOV R3, A",
      "MOV 4AH, R3；MOV R3, 4AH",
      "MOV A, R3；MOV 4AH, A；MOV R3, A",
      "XCH R3, 4AH"
    ],
    "correctAnswer": "MOV A, R3；XCH A, 4AH；MOV R3, A",
    "ka": "3.2.5",
    "chapter": 3,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-wi1-swap]\n先把 R3 存进 A，再和 4AH 交换，最后把交换出来的旧 4AH 写回 R3。先写 4AH 会丢掉原值。80C51 没有 XCH Rn, direct。"
  },
  {
    "id": 614,
    "type": "multiple-choice",
    "questionText": "工作寄存器组 0 中 R1=5AH，片内直接地址 36H 的内容为 C4H。依次执行 MOV A, R1；XCH A, 36H；MOV R1, A 之后，R1 与 36H 分别是？",
    "options": ["R1=C4H，36H=5AH", "R1=5AH，36H=C4H", "R1=C4H，36H=C4H", "R1=00H，36H=5AH"],
    "correctAnswer": "R1=C4H，36H=5AH",
    "ka": "3.2.5",
    "chapter": 3,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-wi1-swap]\nMOV A, R1 使 A=5AH。XCH A, 36H 后 A=C4H、36H=5AH。MOV R1, A 把 C4H 写入 R1。两边已经对调。"
  },
  {
    "id": 615,
    "type": "multiple-choice",
    "questionText": "标号 PXLUT 定义为 DB 01H, 12H, 23H, 34H, 45H, 9DH, 67H。要把下标 5 的那个字节送到片内 4EH。哪段指令正确？",
    "options": [
      "MOV DPTR, #PXLUT；MOV A, #05H；MOVC A, @A+DPTR；MOV 4EH, A",
      "MOV DPTR, #PXLUT；MOV A, #06H；MOVC A, @A+DPTR；MOV 4EH, A",
      "MOV DPTR, #PXLUT；MOV A, #05H；MOVX A, @DPTR；MOV 4EH, A",
      "MOV A, #05H；MOVC A, @A+PC；MOV 4EH, A"
    ],
    "correctAnswer": "MOV DPTR, #PXLUT；MOV A, #05H；MOVC A, @A+DPTR；MOV 4EH, A",
    "ka": "3.2",
    "chapter": 3,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-wi2-movc]\n下标从 0 数，5 对应 9DH。基址用 DPTR，变址用 A，MOVC 读程序存储器。下标 6 会读到 67H。MOVX 读的是片外 RAM，@A+PC 也不以 PXLUT 为基址。"
  },
  {
    "id": 616,
    "type": "multiple-choice",
    "questionText": "标号 CODE7 处依次存放 2AH、3BH、4CH、8EH。执行 MOV DPTR, #CODE7；MOV A, #02H；MOVC A, @A+DPTR；MOV 51H, A 之后，片内 51H 是？",
    "options": ["4CH", "3BH", "8EH", "02H"],
    "correctAnswer": "4CH",
    "ka": "3.2",
    "chapter": 3,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-wi2-movc]\nA=02H 表示下标 2。表中 0→2AH、1→3BH、2→4CH、3→8EH。MOVC 取出 4CH 后再写入 51H。"
  },
  {
    "id": 617,
    "type": "multiple-choice",
    "questionText": "要把外部数据存储器 30B8H 的一个字节复制到 62D4H。哪段指令序列是对的？",
    "options": [
      "MOV DPTR, #30B8H；MOVX A, @DPTR；MOV DPTR, #62D4H；MOVX @DPTR, A",
      "MOV DPTR, #30B8H；MOVX A, @DPTR；MOVX @DPTR, A",
      "MOV DPTR, #30B8H；MOV A, @DPTR；MOV DPTR, #62D4H；MOV @DPTR, A",
      "MOV DPTR, #30B8H；MOVC A, @A+DPTR；MOV DPTR, #62D4H；MOVX @DPTR, A"
    ],
    "correctAnswer": "MOV DPTR, #30B8H；MOVX A, @DPTR；MOV DPTR, #62D4H；MOVX @DPTR, A",
    "ka": "3.2.2",
    "chapter": 3,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-wi3-movx]\n16 位片外地址用 DPTR。先 MOVX 读出，再改 DPTR，然后 MOVX 写入。不改 DPTR 会写回源单元。MOV @DPTR 不是合法的片外传送，MOVC 读的是程序存储器。"
  },
  {
    "id": 618,
    "type": "multiple-choice",
    "questionText": "外部 RAM 的 4F10H 目前是 6EH。执行 MOV DPTR, #4F10H；MOVX A, @DPTR；MOV DPTR, #81C3H；MOVX @DPTR, A 之后，81C3H 的内容是？",
    "options": ["6EH", "00H", "4FH", "81H"],
    "correctAnswer": "6EH",
    "ka": "3.2.2",
    "chapter": 3,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-wi3-movx]\nMOVX 把 4F10H 的 6EH 读入 A，再按新的 DPTR 写入 81C3H。目的单元因此也是 6EH。"
  },
  {
    "id": 619,
    "type": "multiple-choice",
    "questionText": "执行前 CY 已经为 0，R7=2EH，片内 45H=91H。程序 MOV A, R7；SUBB A, 45H；MOV 6DH, A 做完后，6DH 和 CY 是？",
    "options": ["6DH=9DH，CY=1", "6DH=9DH，CY=0", "6DH=63H，CY=1", "6DH=BFH，CY=0"],
    "correctAnswer": "6DH=9DH，CY=1",
    "ka": "3.3",
    "chapter": 3,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-wi4-arith]\n2EH 小于 91H，不够减。8 位结果是 2EH+100H−91H=9DH，借位 CY=1。63H 是把两数反过来减的差值，BFH 是两数相加。"
  },
  {
    "id": 620,
    "type": "multiple-choice",
    "questionText": "R2 里是 3DH，片内 49H 里是 16H。执行 MOV A, R2；ADD A, 49H；MOV 64H, A 之后，64H 等于？",
    "options": ["53H", "27H", "3DH", "16H"],
    "correctAnswer": "53H",
    "ka": "3.3",
    "chapter": 3,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-wi4-arith]\nADD 把 A 与直接地址 49H 的内容相加：3DH+16H=53H，再存入 64H。27H 是把这两字节相减的结果。"
  },
  {
    "id": 621,
    "type": "multiple-choice",
    "questionText": "只用定时器 T0，并且要等 INT0 为高才允许计数：GATE=1、内部时钟（C/T=0）、方式 1，T1 的四位保持 0。TMOD 应是？",
    "options": ["09H", "01H", "90H", "19H"],
    "correctAnswer": "09H",
    "ka": "6.1",
    "chapter": 6,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-ca1-tmod]\nT0 低四位是 GATE、C/T、M1、M0 = 1001B，即 09H。01H 把 GATE 写成了 0。90H 把这四位安到了 T1。19H 让 T1 也进入了方式 1。"
  },
  {
    "id": 622,
    "type": "multiple-choice",
    "questionText": "只用 T1 对外部脉冲计数：GATE=0、C/T=1、方式 1，T0 的四位保持 0。TMOD 应是？",
    "options": ["50H", "05H", "10H", "40H"],
    "correctAnswer": "50H",
    "ka": "6.1",
    "chapter": 6,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-ca1-tmod]\nT1 高四位是 GATE、C/T、M1、M0 = 0101B，左移四位后为 50H。05H 配的是 T0。10H 把 C/T 写成了定时。40H 是计数方式 0。"
  },
  {
    "id": 623,
    "type": "multiple-choice",
    "questionText": "晶振为 12 MHz，机器周期按 1 μs 计。T1 以方式 1 产生 8 ms 定时，TH1 和 TL1 应装入？",
    "options": ["TH1=E0H，TL1=C0H", "TH1=1FH，TL1=40H", "TH1=C0H，TL1=E0H", "TH1=F0H，TL1=60H"],
    "correctAnswer": "TH1=E0H，TL1=C0H",
    "ka": "6.1",
    "chapter": 6,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-ca2-reload]\n8 ms 需要 8000 个机器周期。装载值 = 65536−8000 = 57536 = E0C0H，所以 TH1=E0H、TL1=C0H。1F40H 是计数值本身，F060H 对应 4 ms。"
  },
  {
    "id": 624,
    "type": "multiple-choice",
    "questionText": "晶振仍是 12 MHz，机器周期 1 μs。改由 T0 方式 1 产生 15 ms 定时，TH0 和 TL0 应装入？",
    "options": ["TH0=C5H，TL0=68H", "TH0=3AH，TL0=98H", "TH0=68H，TL0=C5H", "TH0=C1H，TL0=80H"],
    "correctAnswer": "TH0=C5H，TL0=68H",
    "ka": "6.1",
    "chapter": 6,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-ca2-reload]\n15 ms 需要 15000 个机器周期。装载值 = 65536−15000 = 50536 = C568H，所以 TH0=C5H、TL0=68H。3A98H 是计数值本身，C180H 对应 16 ms。"
  },
  {
    "id": 625,
    "type": "multiple-choice",
    "questionText": "四相绕组 A、B、C、D 分别接到 P1.0、P1.1、P1.2、P1.3，高电平导通。半步过程中 AB 拍是 A 与 B 同时导通。这一拍的口线控制码是？",
    "options": ["03H", "01H", "06H", "09H"],
    "correctAnswer": "03H",
    "ka": "8.5.2",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-ca3-step]\nA 在 P1.0 为 01H，B 在 P1.1 为 02H。AB 拍是 01H 与 02H 按位或，得到 03H。06H 是 B 与 C，09H 是 D 与 A。"
  },
  {
    "id": 626,
    "type": "multiple-choice",
    "questionText": "把 A、B、C、D 改接到 P0.1、P0.2、P0.3、P0.4，仍是高电平导通。双四拍走到 CD（C 与 D 同时导通）时，口线控制码是？",
    "options": ["18H", "0CH", "06H", "30H"],
    "correctAnswer": "18H",
    "ka": "8.5.2",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-ca3-step]\nC 在 P0.3 为 08H，D 在 P0.4 为 10H。CD 拍是 08H 与 10H 按位或，得到 18H。0CH 是 B 与 C，06H 是 A 与 B。"
  },
  {
    "id": 627,
    "type": "multiple-choice",
    "questionText": "80C51 串口方式 1（10 位异步帧）发送字符 'A'（ASCII = 41H = 0100 0001B）时，紧跟起始位 0 之后在 TXD 线上首先发送的是哪一位？",
    "options": ["最低位 D0 = 1", "最高位 D7 = 0", "奇偶校验位 P = 0", "停止位 1"],
    "correctAnswer": "最低位 D0 = 1",
    "ka": "7.1.2",
    "chapter": 7,
    "explanation": "异步串行通信严格遵循“低位在前（LSB-First）”规则：起始位 0 之后先发 D0（41H 最低位为 1），最后发 D7=0，再发停止位 1。"
  },
  {
    "id": 628,
    "type": "multiple-choice",
    "questionText": "要将 80C51 电源控制寄存器 PCON 中的波特率倍增位 SMOD 置 1，下列哪条汇编指令合法且正确？",
    "options": ["MOV PCON, #80H", "SETB SMOD", "SETB PCON.7", "MOV 97H, #80H"],
    "correctAnswer": "MOV PCON, #80H",
    "ka": "7.2.1",
    "chapter": 7,
    "explanation": "PCON 的 SFR 字节地址是 87H（不是 97H），末尾不是 0 或 8，因此不可位寻址！不能写 SETB SMOD 或 SETB PCON.7，必须整字节写 MOV PCON, #80H 或 ORL PCON, #80H。"
  },
  {
    "id": 629,
    "type": "multiple-choice",
    "questionText": "设 f_osc = 11.0592 MHz，串口方式 1，定时器 T1 工作在方式 2（8 位自动重装），SMOD = 0，目标波特率为 2400 bps，则 TH1 和 TL1 应装入的初值是？",
    "options": ["F4H", "FAH", "FDH", "E8H"],
    "correctAnswer": "F4H",
    "ka": "7.2.3",
    "chapter": 7,
    "explanation": "[source: 作业6 数值切片 · 2026-11-20 第6章优化]\n11,059,200 ÷ 384 = 28,800；2400 bps 对应步长 N = 28,800 ÷ 2400 = 12，故 TH1 = 256 − 12 = 244 = F4H。注意 FAH 对应 4800 bps，FDH 对应 9600 bps，E8H 对应 1200 bps。"
  },
  {
    "id": 630,
    "type": "multiple-choice",
    "questionText": "在 f_osc = 11.0592 MHz、方式 1、T1 方式 2 下要实现 19200 bps 零误差通信，正确的寄存器组合是？",
    "options": ["TH1 = FDH，SMOD = 1", "TH1 = FDH，SMOD = 0", "TH1 = FAH，SMOD = 1", "TH1 = FEH，SMOD = 0"],
    "correctAnswer": "TH1 = FDH，SMOD = 1",
    "ka": "7.2.3",
    "chapter": 7,
    "explanation": "SMOD=0 且 TH1=FDH（N=3）时波特率为 9600 bps；将 PCON.7（SMOD）置 1（MOV PCON, #80H）后波特率翻倍，恰好得到 0% 误差的 19200 bps。"
  },
  {
    "id": 631,
    "type": "multiple-choice",
    "questionText": "定时器 T1 工作在方式 2 用作 80C51 串行口波特率发生器时，关于 T1 中断允许位 ET1 的正确设置是？",
    "options": ["必须清零 ET1（CLR ET1），禁止 T1 溢出触发中断", "必须置位 ET1（SETB ET1），否则无波特率脉冲输出", "必须将 T1 设为高优先级 PT1 = 1", "查询方式须清零，中断方式须置位"],
    "correctAnswer": "必须清零 ET1（CLR ET1），禁止 T1 溢出触发中断",
    "ka": "7.3.1",
    "chapter": 7,
    "explanation": "T1 作波特率发生器时每秒溢出数万次，只需利用其硬件溢出脉冲即可；若误开 ET1=1，CPU 会疯狂陷入 001BH 中断服务导致程序卡死。"
  },
  {
    "id": 632,
    "type": "multiple-choice",
    "questionText": "方式 3 多机通信中，当从机处于初始待命状态（SCON = F0H，即 SM2 = 1）时，收到主机发给另一台从机的数据帧（RB8 = 0），硬件将如何处理？",
    "options": ["丢弃该帧且保持 RI = 0，不触发中断", "装入 SBUF 并置 RI = 1 进入中断", "硬件自动清零 SM2", "触发发送中断 TI = 1"],
    "correctAnswer": "丢弃该帧且保持 RI = 0，不触发中断",
    "ka": "7.4.2",
    "chapter": 7,
    "explanation": "多机通信核心门卫规则：当 SM2=1 且收到的第 9 位 RB8=0 时，表示发给其它从机的数据帧，硬件直接丢弃且不置 RI，零 CPU 打扰；仅当 RB8=1（地址帧）才置 RI=1。"
  },
  {
    "id": 633,
    "type": "code-completion",
    "questionText": "补全 80C51 串口初始化片段：设为方式 1、允许接收（REN=1）、不启用多机筛选（SM2=0）。",
    "code": "MOV TMOD, #20H\nMOV TH1, #0FDH\nMOV TL1, #0FDH\nMOV SCON, ___ ; 方式1且允许接收\nCLR ET1\nSETB TR1",
    "correctAnswer": "#50H",
    "ka": "7.2.1",
    "chapter": 7,
    "explanation": "SCON 高 4 位 SM0 SM1 SM2 REN = 0101B = 5H，低 4 位全 0，因此立即数应填 #50H。"
  },
  {
    "id": 634,
    "type": "code-completion",
    "questionText": "补全双机通信中 B 机数据块接收程序的重传修复代码：校验失败发送 0FFH 后，必须跳回重置 R0/R7/R6 的入口，并确保数据发送完毕再返回。",
    "code": "BLOOP_RST:\n    MOV R0, #40H\n    MOV R7, #10H\n    MOV R6, #00H\nBLOOP2:\n    ...\n    MOV SBUF, #0FFH\n    JNB TI, $\n    CLR TI\n    SJMP ___ ; 跳回重置指针和长度",
    "correctAnswer": "BLOOP_RST",
    "ka": "7.3.3",
    "chapter": 7,
    "explanation": "若直接 SJMP BLOOP2，此时 R7 已减为 00H 且 R0 已指向 50H，DJNZ 会错误执行 256 次写飞 RAM！必须跳回 BLOOP_RST 重新装入 R0=#40H、R7=#10H、R6=#00H。"
  },
  {
    "id": 635,
    "type": "multiple-choice",
    "questionText": "工业现场多台 80C51 外接 MAX485 芯片组建 1000 m RS-485 总线网络时，关于硬件连接与收发控制的说法正确的是？",
    "options": [
      "采用一对双绞线半双工差分传输，常用一根 I/O 脚（如 P1.0）并接 /RE 与 DE 控制收发方向，并在总线首末两端各并接 120 Ω 终端电阻",
      "80C51 的 RXD/TXD 引脚可直接连入 RS-485 的 A/B 差分总线，无需收发器芯片",
      "MAX485 采用单端对地负逻辑电压（−15V～−3V 为 1），最多连接 2 个节点",
      "发送数据时必须先保持 P1.0 = 0 使 /RE 有效，发送完再置 P1.0 = 1"
    ],
    "correctAnswer": "采用一对双绞线半双工差分传输，常用一根 I/O 脚（如 P1.0）并接 /RE 与 DE 控制收发方向，并在总线首末两端各并接 120 Ω 终端电阻",
    "ka": "7.4.2",
    "chapter": 7,
    "explanation": "MAX485 为半双工差分收发器：RXD 接 RO、TXD 接 DI，常用 P1.0 并接 /RE（低有效接收）与 DE（高有效发送），平时 P1.0=0 监听总线，发送前先置 P1.0=1，等 TI=1 发完立即回置 P1.0=0；长距离双绞线首尾并接 120 Ω 电阻消除信号反射。"
  },
  {
    "id": 636,
    "type": "code-completion",
    "questionText": "补全教材例 6-4 方式 2/3 发送满 8 位二进制数据并附加偶校验位的程序片段：必须在写 SBUF 启动发送之前先把累加器奇偶标志 P 装入第 9 位。",
    "code": "MOV A, @R0      ; 取 8 位待发数据（PSW.0 的 P 自动反映 1 的奇偶性）\nMOV C, P        ; 取偶校验位送进位 Cy\nMOV ___, C      ; 先装入发送第 9 位！\nMOV SBUF, A     ; 写 SBUF 立即锁存并启动 11 位帧发送",
    "correctAnswer": "TB8",
    "ka": "7.3.2",
    "chapter": 7,
    "explanation": "传满 8 位二进制数时不能占用最高位 ACC.7（例 6-3 仅适用于 7 位 ASCII），必须用方式 2/3 的第 9 位 TB8；且执行 MOV SBUF,A 瞬间硬件即刻锁存 TB8 启动发送，故必须先写 MOV TB8,C 再写 MOV SBUF,A。"
  },
  {
    "id": 637,
    "type": "multiple-choice",
    "questionText": "用 4 片 CD4051 配合 74LS139 扩展 32 路模拟开关，地址线 A4~A0 选通第 27 路（IN27）时，被选中的芯片与该片片内通道分别是？",
    "options": [
      "第 4 片（译码输出 Y3）· 片内 IN3",
      "第 3 片（译码输出 Y2）· 片内 IN3",
      "第 4 片（译码输出 Y3）· 片内 IN4",
      "第 3 片（译码输出 Y2）· 片内 IN4"
    ],
    "correctAnswer": "第 4 片（译码输出 Y3）· 片内 IN3",
    "ka": "8.3.3",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-cd4051-sel]\n27 = 11011B：高 2 位 A4A3=11 送 74LS139 译出 Y3（第 4 片 INH 接地有效导通），低 3 位 A2A1A0=011 送各片 C/B/A，片内选中 IN3。片号 = 27÷8 取整 = 3（从 0 起），片内 = 27 mod 8 = 3。"
  },
  {
    "id": 638,
    "type": "multiple-choice",
    "questionText": "CD4051 的禁止端 INH 接高电平时，该芯片各模拟通道的状态是？",
    "options": [
      "全部通道断开（输出呈高阻）",
      "由 C/B/A 指定的通道照常导通",
      "8 个通道同时导通",
      "仅 IN0 通道导通"
    ],
    "correctAnswer": "全部通道断开（输出呈高阻）",
    "ka": "8.3.3",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-cd4051-sel]\nINH 高电平禁止：无论 C/B/A 是什么，内部 8 路开关全部断开。多片扩展正是靠这一点把各片 COM 直接并联——只有被译码器选中（INH=0）的那一片会接通。"
  },
  {
    "id": 639,
    "type": "multiple-choice",
    "questionText": "ADC0809 在 VREF(+)=5.12V、VREF(−)=0V 的基准下，1 个 LSB 对应的输入电压是？",
    "options": ["20mV", "10mV", "40mV", "5mV"],
    "correctAnswer": "20mV",
    "ka": "8.3.3",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-adc0809-quant]\n8 位 ADC 共 256 个量化级：5.12V ÷ 256 = 0.02V = 20mV。选 5.12V 基准正是为了让 1LSB 凑成整齐的 20mV，便于口算电压与数字量互换。"
  },
  {
    "id": 640,
    "type": "multiple-choice",
    "questionText": "ADC0809 在 VREF(+)=5.12V、VREF(−)=0V 时，输入电压 1.00V 对应的数字量（十六进制）最接近？",
    "options": ["32H", "64H", "19H", "40H"],
    "correctAnswer": "32H",
    "ka": "8.3.3",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-adc0809-quant]\n1LSB=20mV，D = 1000mV ÷ 20mV = 50 = 32H。反算校验：50 × 20mV = 1.00V。64H=100 对应 2.00V，19H=25 对应 0.50V。"
  },
  {
    "id": 641,
    "type": "multiple-choice",
    "questionText": "80C51 串行口工作在方式 1 时，一帧数据的组成是？",
    "options": [
      "1 位起始位 + 8 位数据位 + 1 位停止位，共 10 位",
      "1 位起始位 + 8 位数据位 + 1 位校验位 + 1 位停止位，共 11 位",
      "8 位数据位 + 1 位停止位，共 9 位",
      "1 位起始位 + 9 位数据位 + 1 位停止位，共 11 位"
    ],
    "correctAnswer": "1 位起始位 + 8 位数据位 + 1 位停止位，共 10 位",
    "ka": "7.1.2",
    "chapter": 7,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa2-serial]\n方式 1 是 10 位异步帧：起始位（低）+ D0~D7 + 停止位（高），波特率由 T1 方式 2 产生。带第 9 位（TB8/RB8）的 11 位帧是方式 2/3；方式 0 是同步移位寄存器，无起始停止位。"
  },
  {
    "id": 642,
    "type": "multiple-choice",
    "questionText": "80C51 串口方式 1 发送完一帧数据后，发送中断标志 TI 的清零方式是？",
    "options": [
      "必须由软件清零（如 CLR TI）",
      "硬件在下一帧启动时自动清零",
      "读一次 SBUF 自动清零",
      "写一次 SBUF 自动清零"
    ],
    "correctAnswer": "必须由软件清零（如 CLR TI）",
    "ka": "7.3.2",
    "chapter": 7,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa2-serial]\nTI/RI 都由硬件置 1、软件清 0，80C51 没有任何自动清零机制。查询方式发送的典型结构：JNB TI,$ 等置位 → CLR TI → 再写下一个 SBUF。忘记清零会让程序永远卡在等待循环。"
  },
  {
    "id": 643,
    "type": "multiple-choice",
    "questionText": "ADC0809 转换结束信号 EOC 在一次转换过程中的电平变化规律是？",
    "options": [
      "启动转换后变低，转换结束后回到高电平（EOC=1 表示转换结束）",
      "启动转换后变高，转换结束后回到低电平",
      "整个转换期间保持高电平不变",
      "转换结束时输出一个固定宽度的负脉冲"
    ],
    "correctAnswer": "启动转换后变低，转换结束后回到高电平（EOC=1 表示转换结束）",
    "ka": "8.3.3",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa3-adc-ctrl]\nSTART 启动后 EOC 很快被拉低，逐次逼近完成后 EOC 回到高电平。查询法就是等 EOC=1；中断法利用这个上升沿——但 80C51 外中断是下降沿/低电平触发，所以 EOC 要经 74LS04 反相后再接 /INT1。"
  },
  {
    "id": 644,
    "type": "multiple-choice",
    "questionText": "转换结束后，要把 ADC0809 的 8 位数字量读到数据总线上，必须使哪个引脚有效？",
    "options": ["OE（输出允许，高电平有效）", "START（启动）", "ALE（地址锁存）", "EOC（转换结束）"],
    "correctAnswer": "OE（输出允许，高电平有效）",
    "ka": "8.3.3",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa3-adc-ctrl]\nOE 高电平打开内部三态输出锁存器，D0~D7 才能驱动总线；OE=0 时输出高阻。接口电路里 OE 由 /RD 与片选（如 P2.7）经或非门合成，执行 MOVX A,@DPTR 读操作时自动有效。"
  },
  {
    "id": 645,
    "type": "multiple-choice",
    "questionText": "独立按键接 /INT0 用中断方式检测时，针对机械按键抖动（约 5~10ms）常用的软件处理方法是？",
    "options": [
      "进入中断后先延时约 10ms 再确认按键仍闭合，并等待按键释放后再退出",
      "把中断优先级设为最高",
      "改用更低频率的晶振",
      "在中断服务程序里循环清零 IE0"
    ],
    "correctAnswer": "进入中断后先延时约 10ms 再确认按键仍闭合，并等待按键释放后再退出",
    "ka": "8.2",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa4-key]\n机械触点抖动持续 5~10ms，一次按下会产生一连串边沿。软件消抖的标准做法：中断（或查询）首次检测到闭合 → 延时 10ms 左右复核仍为闭合才认账 → 等松手后再返回，防止一次按键被计数多次。"
  },
  {
    "id": 646,
    "type": "multiple-choice",
    "questionText": "80C51 要使外部中断 INT0 按下降沿触发，应如何设置？",
    "options": ["置 IT0 = 1", "置 IT0 = 0", "置 IE0 = 1", "置 EX0 = 1"],
    "correctAnswer": "置 IT0 = 1",
    "ka": "5.3.2",
    "chapter": 5,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-sa4-key]\nTCON 中的 IT0 选触发方式：IT0=1 下降沿触发，IT0=0 低电平触发。IE0 是中断请求标志（硬件置位）、EX0 是中断允许位，都不是触发方式选择。电平触发在按键一直按住时会反复进中断，按键应用普遍用下降沿。"
  },
  {
    "id": 647,
    "type": "multiple-choice",
    "questionText": "共阴极 LED 数码管（段码位序 D7~D0 = dp g f e d c b a）显示数字 5 的段码是？",
    "options": ["6DH", "92H", "5BH", "7DH"],
    "correctAnswer": "6DH",
    "ka": "8.1",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-ca3-segcode]\n数字 5 点亮 a、f、g、c、d 五段：位序 dp g f e d c b a 对应 0 1 1 0 1 1 0 1 B = 6DH。92H 是共阳极（取反）的 5，5BH 是数字 2，7DH 是数字 6。"
  },
  {
    "id": 648,
    "type": "multiple-choice",
    "questionText": "段码位序 D7~D0 = dp g f e d c b a 时，共阳极 LED 数码管显示数字 2 的段码是？",
    "options": ["A4H", "5BH", "A5H", "B0H"],
    "correctAnswer": "A4H",
    "ka": "8.1",
    "chapter": 8,
    "explanation": "[source: 期末客观模拟变体 · 单选座位 choice-ca3-segcode]\n数字 2 点亮 a、b、g、e、d：共阴码 0101 1011B = 5BH；共阳与共阴按位取反 → 1010 0100B = A4H。B0H 是共阳的数字 3。记法：先背共阴表，共阳直接取反。"
  },
  {
    "id": 649,
    "type": "multiple-choice",
    "questionText": "多片 CD4051 扩展模拟开关时，各片的公共输出端 COM 能够直接并联，原因是？",
    "options": ["COM 是漏极开路输出，天然可以并联", "未被译码选中的芯片 INH=1，全部通道断开呈高阻", "各片 COM 输出恒为低电平，互不干扰", "INH=1 时该片所有通道短路到地"],
    "correctAnswer": "未被译码选中的芯片 INH=1，全部通道断开呈高阻",
    "ka": "8.3.3",
    "chapter": 8,
    "explanation": "CD4051 的 INH 是禁止端：INH=1 时该片所有通道全部断开，COM 呈高阻态，相当于从总线上脱开。因此多片 COM 并联时，只要译码逻辑保证任一时刻至多一片 INH=0，各路信号就互不冲突。"
  },
  // ── 3084 经典真题与王涵莹专项题库（IDs 650–673） ─────────────────────────
  {
    "id": 650,
    "type": "multiple-choice",
    "questionText": "十进制数 47 转换为 8421 压缩 BCD 码后应为（ ）。",
    "options": ["11011001B", "00101111B", "01000111B", "10011110B"],
    "correctAnswer": "01000111B",
    "ka": "1.1",
    "chapter": 1,
    "explanation": "[来源：3084 经典真题与专项练 · 测试1]\n压缩 BCD 码用 4 位二进制数分别表示十进制的每一位数字：十位 4 对应 0100B，个位 7 对应 0111B，拼接得到 01000111B。00101111B 是 47 的纯二进制表示。"
  },
  {
    "id": 651,
    "type": "multiple-choice",
    "questionText": "用 8 位二进制表示有符号十进制数 -16 时，其机器数补码为（ ）。",
    "options": ["F0H", "F1H", "EFH", "FFH"],
    "correctAnswer": "F0H",
    "ka": "1.1",
    "chapter": 1,
    "explanation": "[来源：3084 经典真题与专项练 · 2025秋A卷]\n+16 的 8 位原码为 00010000B（10H），按位取反得反码 11101111B，加 1 得补码 11110000B = F0H；也可直接用 256 − 16 = 240 = F0H 口算。"
  },
  {
    "id": 652,
    "type": "multiple-choice",
    "questionText": "将十进制整数 121 转换为 8 位无符号二进制数的结果是（ ）。",
    "options": ["11111001B", "11101111B", "11111100B", "01111001B"],
    "correctAnswer": "01111001B",
    "ka": "1.1",
    "chapter": 1,
    "explanation": "[来源：3084 经典真题与专项练 · 测试1]\n121 = 64 + 32 + 16 + 8 + 1 = 01111001B（即 79H），最高位符号位为 0。"
  },
  {
    "id": 653,
    "type": "multiple-choice",
    "questionText": "十进制数 73 对应的 8421 BCD 码表示应为（ ）。",
    "options": ["1111 1001B", "0111 0111B", "0111 0011B", "0101 0011B"],
    "correctAnswer": "0111 0011B",
    "ka": "1.1",
    "chapter": 1,
    "explanation": "[来源：3084 经典真题与专项练 · 2025秋A卷]\n十进制十位 7 对应 0111B，个位 3 对应 0011B，合并得 0111 0011B。"
  },
  {
    "id": 654,
    "type": "multiple-choice",
    "questionText": "有符号十进制数 -8 的 8 位二进制补码是（ ）。",
    "options": ["FFH", "FAH", "F2H", "F8H"],
    "correctAnswer": "F8H",
    "ka": "1.1",
    "chapter": 1,
    "explanation": "[来源：3084 经典真题与专项练 · 测试1]\n8 的 8 位原码为 08H，按位取反为 F7H，加 1 得补码 F8H（即 256 − 8 = 248 = F8H）。"
  },
  {
    "id": 655,
    "type": "multiple-choice",
    "questionText": "将十六进制数 33H 换算为等值的十进制整数应是（ ）。",
    "options": ["48", "50", "51", "53"],
    "correctAnswer": "51",
    "ka": "1.1",
    "chapter": 1,
    "explanation": "[来源：3084 经典真题与专项练 · 测试1]\n33H = 3×16 + 3×1 = 48 + 3 = 51。"
  },
  {
    "id": 656,
    "type": "multiple-choice",
    "questionText": "80C51 单片机上电或外部引脚复位完成后，程序计数器 PC 与堆栈指针 SP 的初值分别为（ ）。",
    "options": ["0000H，00H", "0003H，00H", "FFFFH，07H", "0000H，07H"],
    "correctAnswer": "0000H，07H",
    "ka": "2.5",
    "chapter": 2,
    "explanation": "[来源：3084 经典真题与专项练 · 2025秋A卷]\n80C51 复位后 PC=0000H（从 0000H 开始取指），SP=07H（压栈 SP 先加 1 从 08H 起存，避开第 0 组工作寄存器 R0–R7），P0–P3=FFH。"
  },
  {
    "id": 657,
    "type": "multiple-choice",
    "questionText": "若选用工作寄存器第 1 组（08H–0FH），则程序状态字寄存器 PSW 中 RS1 与 RS0 两位应设为（ ）。",
    "options": ["0、1", "1、0", "0、0", "1、1"],
    "correctAnswer": "0、1",
    "ka": "2.1",
    "chapter": 2,
    "explanation": "[来源：3084 经典真题与专项练 · 作业2]\nPSW 中的 RS1·RS0（PSW.4·PSW.3）编码选择 4 组工作寄存器：00 选 0 组、01 选 1 组、10 选 2 组、11 选 3 组。"
  },
  {
    "id": 658,
    "type": "multiple-choice",
    "questionText": "若设堆栈指针 SP = 26H，在调用子程序将 2 字节返回断点压入堆栈后，SP 寄存器内容变为（ ）。",
    "options": ["24H", "26H", "27H", "28H"],
    "correctAnswer": "28H",
    "ka": "2.2",
    "chapter": 2,
    "explanation": "[来源：3084 经典真题与专项练 · 测试1]\n80C51 压栈动作“先 SP 加 1 再存数”。ACALL/LCALL 把 16 位断点（2 字节）依次压栈，SP 从 26H 变为 26H + 2 = 28H。"
  },
  {
    "id": 659,
    "type": "multiple-choice",
    "questionText": "在 80C51 单片机内部 RAM 00H–7FH 中，供用户存放一般数据变量与堆栈的缓冲区地址范围是（ ）。",
    "options": ["30H–7FH", "00H–7FH", "20H–2FH", "00H–1FH"],
    "correctAnswer": "30H–7FH",
    "ka": "2.2",
    "chapter": 2,
    "explanation": "[来源：3084 经典真题与专项练 · 2024秋A卷]\n片内 RAM 低 128B 划分为：00H–1FH 工作寄存器区（32B），20H–2FH 位寻址区（16B/128 位），30H–7FH 用户数据及堆栈缓冲区（80B）。"
  },
  {
    "id": 660,
    "type": "multiple-choice",
    "questionText": "执行指令时，80C51 的 P3 口中作为定时器/计数器 T0 外部计数脉冲输入的第二功能引脚是（ ）。",
    "options": ["P3.0", "P3.2", "P3.4", "P3.5"],
    "correctAnswer": "P3.4",
    "ka": "2.3",
    "chapter": 2,
    "explanation": "[来源：3084 经典真题与专项练 · 作业2]\nP3 口第二功能记忆口诀：P3.0=RXD、P3.1=TXD、P3.2=/INT0、P3.3=/INT1、P3.4=T0、P3.5=T1、P3.6=/WR、P3.7=/RD。"
  },
  {
    "id": 661,
    "type": "multiple-choice",
    "questionText": "已知 R0 的内容为 28H，片内 RAM 28H 单元内容为 46H，45H 单元内容为 11H。顺序执行 MOV A,#32H / MOV A,45H / MOV A,@R0 后，累加器 A 的内容为（ ）。",
    "options": ["46H", "32H", "28H", "45H"],
    "correctAnswer": "46H",
    "ka": "3.1",
    "chapter": 3,
    "explanation": "[来源：3084 经典真题与专项练 · 2025秋A卷]\n前两条指令先后被第三条间接寻址指令 MOV A,@R0 覆盖：R0=28H，故把以 28H 为地址的片内 RAM 单元内容 46H 送入 A。"
  },
  {
    "id": 662,
    "type": "multiple-choice",
    "questionText": "80C51 汇编源程序中有如下数据定义片段：ORG 0500H / DB 40H / DW 1234H。汇编后程序存储器 0501H 单元存放的字节是（ ）。",
    "options": ["00H", "40H", "12H", "34H"],
    "correctAnswer": "12H",
    "ka": "3.2",
    "chapter": 3,
    "explanation": "[来源：3084 经典真题与专项练 · 2025秋A卷]\nDB 40H 占 0500H；紧随其后的 DW 1234H 在 80C51 中按大端（高字节在前、低字节在后）存放：0501H 放高字节 12H，0502H 放低字节 34H。"
  },
  {
    "id": 663,
    "type": "multiple-choice",
    "questionText": "下列 80C51 汇编指令书写合法且能通过汇编编译的是（ ）。",
    "options": ["MOV R6, #1234H", "MOV A, 20H", "MOV 30H, @R6", "MOV R0, @R1"],
    "correctAnswer": "MOV A, 20H",
    "ka": "3.2",
    "chapter": 3,
    "explanation": "[来源：3084 经典真题与专项练 · 2025秋A卷]\nA 错在 8 位寄存器 R6 不能装 16 位立即数；C 错在间址只能用 @R0 或 @R1 不能用 @R6；D 错在 Rn 与 @Ri 之间不能直接传送；只有 MOV A, 20H 合法。"
  },
  {
    "id": 664,
    "type": "multiple-choice",
    "questionText": "顺序执行 MOV R1,#30H / MOV 40H,#0EH / MOV @R1,40H 后，片内 RAM 30H 单元中的数值为（ ）。",
    "options": ["0EH", "30H", "40H", "FFH"],
    "correctAnswer": "0EH",
    "ka": "3.1",
    "chapter": 3,
    "explanation": "[来源：3084 经典真题与专项练 · 2025秋A卷]\n第一条使 R1=30H，第二条将 40H 单元赋值 0EH，第三条 MOV @R1,40H 把直接地址 40H 里的 0EH 写入 R1 所指的 30H 单元。"
  },
  {
    "id": 665,
    "type": "multiple-choice",
    "questionText": "某 80C51 系统采用 12 MHz 晶振，其一个机器周期的准确时间为（ ）。",
    "options": ["1μs", "2μs", "0.1μs", "0.5μs"],
    "correctAnswer": "1μs",
    "ka": "2.4",
    "chapter": 2,
    "explanation": "[来源：3084 经典真题与专项练 · 作业2]\n标准 80C51 一个机器周期包含 12 个时钟振荡周期，即 Tcy = 12 / 12MHz = 1μs。"
  },
  {
    "id": 666,
    "type": "multiple-choice",
    "questionText": "下列特殊功能寄存器中，能够支持位寻址指令直接操作其中某一位的是（ ）。",
    "options": ["DPH", "PSW", "TMOD", "SBUF"],
    "correctAnswer": "PSW",
    "ka": "2.2",
    "chapter": 2,
    "explanation": "[来源：3084 经典真题与专项练 · 作业2]\nSFR 地址能被 8 整除（末位为 0H 或 8H）才能位寻址：PSW 地址为 D0H，可位寻址；DPH(83H)、TMOD(89H)、SBUF(99H) 均不可位寻址。"
  },
  {
    "id": 667,
    "type": "multiple-choice",
    "questionText": "80C51 单片机中，外部中断 1（/INT1）与定时/计数器 T1 的中断矢量入口地址分别为（ ）。",
    "options": ["0003H，0023H", "0013H，0023H", "0003H，001BH", "0013H，001BH"],
    "correctAnswer": "0013H，001BH",
    "ka": "5.2",
    "chapter": 5,
    "explanation": "[来源：3084 经典真题与专项练 · 作业2]\n80C51 5 个中断源固定每隔 8 字节排列：INT0=0003H、T0=000BH、INT1=0013H、T1=001BH、串口=0023H。"
  },
  {
    "id": 668,
    "type": "multiple-choice",
    "questionText": "80C51 定时/计数器工作方式控制字中，方式 0 的计数位数长度是（ ）。",
    "options": ["13 位定时/计数器", "16 位定时/计数器", "8 位自动重装定时/计数器", "两个独立的 8 位定时/计数器"],
    "correctAnswer": "13 位定时/计数器",
    "ka": "6.2",
    "chapter": 6,
    "explanation": "[来源：3084 经典真题与专项练 · 2024秋A卷]\n方式 0 为 13 位计数器（由 TLx 低 5 位和 THx 全部 8 位组成，最大计数值 2^13 = 8192）；方式 1 为 16 位；方式 2 为 8 位自动重装；方式 3 仅 T0 可拆成两个独立 8 位计数。"
  },
  {
    "id": 669,
    "type": "multiple-choice",
    "questionText": "当 D/A 转换器的数据分辨率位数（如 10 位或 12 位）多于 8 位单片机数据总线宽度时，在接口设计上不应采取的做法是（ ）。",
    "options": ["将高低字节分两次分批传送", "设置两级数据缓冲锁存结构", "保证所有数字位最终同时启动转换", "每送入高 8 位或低几位后就立即分开转换一次"],
    "correctAnswer": "每送入高 8 位或低几位后就立即分开转换一次",
    "ka": "8.3",
    "chapter": 8,
    "explanation": "[来源：3084 经典真题与专项练 · 2025秋A卷]\n高于 8 位的 D/A 必须先分批把各字节锁进输入寄存器，待全部分组送齐后再统一拉低控制信号锁进 DAC 寄存器同时转换，绝不能边送半截边转换导致模拟输出大幅毛刺跳变。"
  },
  {
    "id": 670,
    "type": "multiple-choice",
    "questionText": "已知 DAC0832 参考基准电压 VREF = −5V，IOUT1 接后级运算放大器反相输入端，当写入数字量为 10000000B（128）时，系统理论输出电压为（ ）。",
    "options": ["+5V", "−5V", "−2.5V", "+2.5V"],
    "correctAnswer": "+2.5V",
    "ka": "8.3",
    "chapter": 8,
    "explanation": "[来源：3084 经典真题与专项练 · 2024秋A卷]\n单极性反相运放接法下 Vout = −(VREF × D) / 256 = −((−5V) × 128) / 256 = +2.5V（数字量 80H 为满量程的一半）。"
  },
  {
    "id": 671,
    "type": "multiple-choice",
    "questionText": "在 LED 数码管接口方案对比中，与动态扫描相比，静态显示方式最突出的工程特征是（ ）。",
    "options": ["节省 I/O 口线但硬件刷新编程复杂", "编写程序最简单且无闪烁，但占用较多 I/O 口线适合位数较少场合", "每一位数码管之间必须分时复用同一条位选线", "必须依靠定时器中断每秒切换一次显示码"],
    "correctAnswer": "编写程序最简单且无闪烁，但占用较多 I/O 口线适合位数较少场合",
    "ka": "8.1",
    "chapter": 8,
    "explanation": "[来源：3084 经典真题与专项练 · 2025秋A卷]\n静态显示每位数码管独占一组字形锁存/I/O 口线，只要送一次段码就持续点亮，编程最简单、亮度稳，但每位都要占用 8 根口线（或扩展锁存芯片），仅适合位数较少的场景。"
  },
  {
    "id": 672,
    "type": "multiple-choice",
    "questionText": "在单片机键盘接口设计中，一套完整的键盘监控处理程序依次应当包含的关键环节是（ ）。",
    "options": ["只判断是否闭合即可，无需消抖", "直接把 P1 口电平当作最终功能结果执行", "判断有无键按下、软件/硬件去抖、确定键值及按键值转向对应处理程序", "只读取行线而不扫描列线"],
    "correctAnswer": "判断有无键按下、软件/硬件去抖、确定键值及按键值转向对应处理程序",
    "ka": "8.2",
    "chapter": 8,
    "explanation": "[来源：3084 经典真题与专项练 · 2025秋A卷]\n完整的按键处理闭环包含：先判是否有键闭合 → 延时 10–20ms 消抖并复检 → 计算行列编码获取唯一键值 → 散转或分支进入相应功能子程序（常加松手等待防重键）。"
  },
  {
    "id": 673,
    "type": "multiple-choice",
    "questionText": "要让 80C51 的时钟/复位电路确保可靠复位，复位引脚 RST 上必须持续保持足够宽度的（ ）。",
    "options": ["低电平且至少维持 2 个机器周期", "高电平且至少维持 2 个机器周期", "任意边沿单脉冲（小于 1 个时钟周期）", "持续接地 0V 信号"],
    "correctAnswer": "高电平且至少维持 2 个机器周期",
    "ka": "2.5",
    "chapter": 2,
    "explanation": "[来源：3084 经典真题与专项练 · 作业2/测试1]\n80C51 属于高电平复位（RST/VPD 引脚高电平有效），在振荡器稳定起振后保持 2 个以上机器周期（12MHz 下 ≥ 2μs，常见上电 RC 维持数 ms）高电平即可完成全机复位。"
  },
  {
    "id": 674,
    "type": "multiple-choice",
    "questionText": "在 8 位有符号整数运算中，十进制负数 -25 的补码用十六进制表示为（ ）。",
    "options": ["E7H", "E6H", "99H", "19H"],
    "correctAnswer": "E7H",
    "ka": "1.3",
    "chapter": 1,
    "explanation": "[来源：2026秋期末复习同构 · 数制与补码]\n8 位负数补码 = 256 − |x| = 256 − 25 = 231 = E7H（也可由 +25 = 0001 1001B 按位取反得 E6H 再加 1 得 E7H；99H 为原码，E6H 为反码）。"
  },
  {
    "id": 675,
    "type": "multiple-choice",
    "questionText": "某数字温控仪用单字节压缩 8421 BCD 码存储两位十进制整数（十位占高 4 位、个位占低 4 位），当温度为 73℃ 时该字节二进制值为（ ）。",
    "options": ["0100 1001B", "0111 0011B", "0011 0111B", "0111 0100B"],
    "correctAnswer": "0111 0011B",
    "ka": "1.3",
    "chapter": 1,
    "explanation": "[来源：2026秋期末复习同构 · 压缩BCD编码]\n压缩 8421 BCD 码每 4 位二进制表示 1 位十进制数：十位 7 = 0111B 放高 4 位，个位 3 = 0011B 放低 4 位，拼成 0111 0011B（0100 1001B 是纯二进制 73，并非 BCD 码）。"
  },
  {
    "id": 676,
    "type": "multiple-choice",
    "questionText": "在 Keil 开发环境中汇编工程编译链接显示零错误，但工程输出文件夹里找不到供烧录器下载的 .hex 文件，应优先核查的配置项是（ ）。",
    "options": ["Target 页的晶振参考频率", "Output 页的生成 HEX 文件（Create HEX File）勾选状态", "Listing 页的汇编列表输出开关", "Debug 页的软件仿真单步选项"],
    "correctAnswer": "Output 页的生成 HEX 文件（Create HEX File）勾选状态",
    "ka": "2.1",
    "chapter": 2,
    "explanation": "[来源：2026秋期末复习同构 · 开发工具链]\nKeil 新建工程默认不自动生成烧录用 Intel HEX 文件，必须在 Options for Target → Output 选项卡中勾选 Create HEX File 后重新编译才会输出 .hex 文件。"
  },
  {
    "id": 677,
    "type": "multiple-choice",
    "questionText": "汇编伪指令段“ORG 0200H / DB 56H / DW 789AH”汇编后，程序存储器 0201H 与 0202H 单元存放的内容依次是（ ）。",
    "options": ["56H、78H", "9AH、78H", "78H、9AH", "00H、9AH"],
    "correctAnswer": "78H、9AH",
    "ka": "3.1",
    "chapter": 3,
    "explanation": "[来源：2026秋期末复习同构 · 伪指令DB与DW字节序]\n0200H 存放单字节 DB 56H；随后 DW 789AH 定义 16 位双字节字，80C51 汇编器按高字节在低地址、低字节在高地址存放，故 0201H 存 78H、0202H 存 9AH。"
  },
  {
    "id": 678,
    "type": "multiple-choice",
    "questionText": "某 6 位 8 段（含小数点）LED 数码管动态显示电路将各数码管段选线并联共用，每位各用 1 根独立位选线且不外接译码器，共需占用单片机 I/O 口线（ ）。",
    "options": ["8 根", "14 根", "16 根", "48 根"],
    "correctAnswer": "14 根",
    "ka": "8.1",
    "chapter": 8,
    "explanation": "[来源：2026秋期末复习同构 · 数码管动态接口口线核算]\n动态扫描共用 8 根段选线（a~g + dp），6 位数码管无外接译码器时需 6 根独立位选线，故合计占用 8 + 6 = 14 根 I/O 口线。"
  },
  {
    "id": 679,
    "type": "multiple-choice",
    "questionText": "程序初始化写入 TMOD = 06H 且仅靠软件置位 TR0 启停时，定时/计数器 T0 的工作模式是（ ）。",
    "options": ["内部定时方式 1（16 位）", "内部定时方式 2（8 位自动重装）", "外部脉冲计数方式 2（8 位自动重装）", "外部脉冲计数方式 1（16 位）"],
    "correctAnswer": "外部脉冲计数方式 2（8 位自动重装）",
    "ka": "6.2",
    "chapter": 6,
    "explanation": "[来源：2026秋期末复习同构 · TMOD控制字译码]\n06H = 0000 0110B：高 4 位 0000B 表示 T1 未启用；低 4 位管 T0（GATE=0, C/T=1, M1=1, M0=0），C/T=1 为对 P3.4(T0) 外部负跳变计数，M1M0=10 为方式 2（8 位自动重装）。"
  },
  {
    "id": 680,
    "type": "multiple-choice",
    "questionText": "若在 80C51 中断服务程序末尾误把 RETI 写成普通返回指令 RET，除弹出断点回 PC 外，最直接的硬件异常是（ ）。",
    "options": ["全局中断开关 EA 被硬件锁死清零", "片内对应的中断优先级状态触发器未被清零，阻塞后续同级或低级中断响应", "堆栈指针 SP 被强制复位回 07H", "定时器控制位 TR0/TR1 自动停止"],
    "correctAnswer": "片内对应的中断优先级状态触发器未被清零，阻塞后续同级或低级中断响应",
    "ka": "5.3",
    "chapter": 5,
    "explanation": "[来源：2026秋期末复习同构 · RETI与RET本质差异]\nRET 仅把栈顶 2 字节断点地址弹回 PC；RETI 还会额外通知片内中断优先级管理电路清除“正在服务该级中断”的优先级触发器，若误用 RET 则同级及低优先级中断将永远无法再次被响应。"
  },
  {
    "id": 681,
    "type": "multiple-choice",
    "questionText": "80C51 串口在方式 1（1 起始位 + 8 数据位 + 1 停止位）下以 2400 bit/s 波特率连续无间隙传输 24 字节数据，从首帧起始位到末帧停止位的理论传输时间为（ ）。",
    "options": ["80 ms", "96 ms", "100 ms", "240 ms"],
    "correctAnswer": "100 ms",
    "ka": "7.3",
    "chapter": 7,
    "explanation": "[来源：2026秋期末复习同构 · 串口8N1连续帧耗时]\n串口方式 1 每字节包含 10 位（1 起始 + 8 数据 + 1 停止），连续发 24 字节共 24 × 10 = 240 bit；在 2400 bit/s 下耗时 t = 240 / 2400 s = 0.1 s = 100 ms（80ms 是漏算了起止位）。"
  },
  {
    "id": 682,
    "type": "multiple-choice",
    "questionText": "十六进制无符号数 B6H 转换为十进制数，其结果是（ ）。",
    "options": ["182", "181", "172", "192"],
    "correctAnswer": "182",
    "ka": "1.3",
    "chapter": 1,
    "explanation": "[来源：3084 期末同构机理 · 进制按权展开]\nB6H 按 16 进制位权展开：11 × 16 + 6 = 176 + 6 = 182（注意 B 代表十进制 11 而非 12）。"
  },
  {
    "id": 683,
    "type": "multiple-choice",
    "questionText": "无符号十进制整数 69 用单字节压缩 8421 BCD 码表示时，其二进制编码为（ ）。",
    "options": ["0110 1001B", "0100 0101B", "1001 0110B", "0110 1010B"],
    "correctAnswer": "0110 1001B",
    "ka": "1.3",
    "chapter": 1,
    "explanation": "[来源：3084 期末同构机理 · 压缩BCD编码]\n压缩 BCD 码高 4 位表示十位 6（0110B），低 4 位表示个位 9（1001B），合为 0110 1001B；易错选项 0100 0101B 是 69 的纯二进制值（64+4+1），不是 BCD 码。"
  },
  {
    "id": 684,
    "type": "multiple-choice",
    "questionText": "在 8 位有符号整数系统中，十进制负数 -37 的补码（十六进制）是（ ）。",
    "options": ["DBH", "A5H", "DAH", "25H"],
    "correctAnswer": "DBH",
    "ka": "1.3",
    "chapter": 1,
    "explanation": "[来源：3084 期末同构机理 · 负数补码求法]\n+37 = 0010 0101B（25H）；负号置 1 得原码 1010 0101B（A5H）；数值位按位取反得反码 1101 1010B（DAH）；反码末位加 1 得补码 1101 1011B = DBH（验算：256 − 37 = 219 = DBH）。"
  },
  {
    "id": 685,
    "type": "multiple-choice",
    "questionText": "80C51 片内低 128 字节 RAM 中，既能按字节直接寻址又能按位寻址的单元地址是（ ）。",
    "options": ["1CH", "2CH", "3CH", "7CH"],
    "correctAnswer": "2CH",
    "ka": "2.2.4",
    "chapter": 2,
    "explanation": "[来源：3084 期末同构机理 · 位寻址区与位地址换算]\n片内 RAM 仅 20H~2FH（共 16 字节、128 位）支持位寻址，故 2CH 符合条件。位地址换算公式：位地址 = (字节地址 − 20H) × 8 + 位号，例如 2CH.3 的位地址 = 0CH × 8 + 3 = 60H + 3 = 63H。"
  },
  {
    "id": 686,
    "type": "multiple-choice",
    "questionText": "80C51 单片机响应串行口（UART）收/发中断请求时，硬件自动转向的中断向量入口地址是（ ）。",
    "options": ["0023H", "001BH", "0013H", "000BH"],
    "correctAnswer": "0023H",
    "ka": "5.2",
    "chapter": 5,
    "explanation": "[来源：3084 期末同构机理 · 中断向量表布局]\n5 个基本中断源入口地址依次间隔 8 字节：INT0=0003H、T0=000BH、INT1=0013H、T1=001BH、串行口=0023H；由于相邻入口仅相距 8 字节空间，通常在向量入口处放置 LJMP 跳转至完整中断服务程序。"
  },
  {
    "id": 687,
    "type": "multiple-choice",
    "questionText": "已知堆栈指针初值 SP = 5AH，CPU 依次执行“PUSH ACC”“PUSH B”“POP B”三条指令后，SP 的值变为（ ）。",
    "options": ["5BH", "5CH", "5AH", "59H"],
    "correctAnswer": "5BH",
    "ka": "3.2",
    "chapter": 3,
    "explanation": "[来源：3084 期末同构机理 · 堆栈指针动态变化]\n80C51 堆栈向上生长：PUSH 指令先使 SP+1 再压入数据（两步 PUSH 后 SP 变为 5CH）；POP 指令先弹出栈顶数据再使 SP-1，故执行 POP B 后 SP 退回 5BH（5AH + 1 + 1 - 1 = 5BH）。"
  },
  {
    "id": 688,
    "type": "multiple-choice",
    "questionText": "若需在不改变累加器 A 低 4 位的前提下，将 A 的高 4 位按位取反，应执行的指令是（ ）。",
    "options": ["XRL A, #0F0H", "ANL A, #0F0H", "ORL A, #0F0H", "XRL A, #0FH"],
    "correctAnswer": "XRL A, #0F0H",
    "ka": "3.4",
    "chapter": 3,
    "explanation": "[来源：3084 期末同构机理 · 逻辑掩码三法则]\n屏蔽与改写口诀：① ANL 遇 0 清零、遇 1 保持；② ORL 遇 1 置 1、遇 0 保持；③ XRL 遇 1 取反、遇 0 保持。因此高 4 位取反且低 4 位不变须用 XRL A, #0F0H（高位掩码为 1，低位掩码为 0）。"
  },
  {
    "id": 689,
    "type": "multiple-choice",
    "questionText": "某查表子程序中，单字节指令 MOVC A, @A+PC 存放在 0300H，紧接其后的 RET 指令存放在 0301H，常数表 TAB 从 0302H 开始存放。要读取 TAB 的第 0 项（0302H），执行该查表指令前 A 应装入的偏移量是（ ）。",
    "options": ["01H", "02H", "00H", "03H"],
    "correctAnswer": "01H",
    "ka": "3.1",
    "chapter": 3,
    "explanation": "[来源：3084 期末同构机理 · @A+PC基址偏移推导]\nCPU 取出 MOVC A,@A+PC 并准备计算有效地址时，PC 已自动加 1 指向紧接其后的下一条指令 RET（0301H）。因中间隔了 1 字节长的 RET，要访问 0302H 的第 0 项，必须使 0301H + A = 0302H，即 A 应预先加 1（A = 01H）。"
  },
  {
    "id": 690,
    "type": "multiple-choice",
    "questionText": "先执行 CLR C，紧接着执行 SUBB A, R3，执行后观察到进位/借位标志 CY = 0 且累加器结果 A ≠ 00H，这说明运算前无符号数的大小关系是（ ）。",
    "options": ["A 大于 R3（按无符号数比较）", "A 小于 R3", "A 等于 R3", "A 与 R3 互为按位反码"],
    "correctAnswer": "A 大于 R3（按无符号数比较）",
    "ka": "3.3",
    "chapter": 3,
    "explanation": "[来源：3084 期末同构机理 · 带借位减法比较判据]\nCLR C 清除历史借位后执行 A − R3：无借位（CY=0）表明 A ≥ R3；结果同时不等于 00H 排除了相等情况，故必定有 A > R3（若 CY=1 则说明产生借位即 A < R3）。"
  },
  {
    "id": 691,
    "type": "multiple-choice",
    "questionText": "类似对讲机的工作机制——通信双方均具备发送与接收能力，但在任意同一时刻只能由其中一方发送、另一方接收，这种串行通信方向模式称为（ ）。",
    "options": ["半双工通信", "单工通信", "全双工通信", "同步字符通信"],
    "correctAnswer": "半双工通信",
    "ka": "7.1.5",
    "chapter": 7,
    "explanation": "[来源：3084 期末同构机理 · 串行通信方向三模式]\n串行通信按数据传送方向分为三类标准方式：① 单工（固定单向发送，如广播）；② 半双工（可双向交替收发，同一时刻只能单向，如对讲机/RS-485）；③ 全双工（双线独立收发，可同时进行，如 80C51 TXD/RXD）。"
  },
  {
    "id": 692,
    "type": "multiple-choice",
    "questionText": "80C51 采用 6 MHz 晶振，SMOD = 0，用 T1 方式 2（8 位自动重装）作为串口方式 1 波特率发生器以产生约 300 bit/s 波特率，则 TH1 应装入的重装初值是（ ）。",
    "options": ["CCH", "34H", "E6H", "F4H"],
    "correctAnswer": "CCH",
    "ka": "7.1.3",
    "chapter": 7,
    "explanation": "[来源：3084 期末同构机理 · 波特率公式与溢出判别]\n代入公式 256 − X = 2^SMOD × fosc / (384 × Baud) = 6×10^6 / (384 × 300) ≈ 52.08，取计数值 52 得 X = 256 − 52 = 204 = CCH（实际波特率 300.48 bit/s，误差仅 +0.16%）。规律提示：若某低波特率需求算得 256 − X > 256，说明 8 位方式 2 计数容量溢出不可用，必须改用 16 位方式 1 配合软件重装初值。"
  },
  {
    "id": 693,
    "type": "multiple-choice",
    "questionText": "某 4 位动态扫描数码管正在连续稳定显示四位数字“2026”。在循环切换到下一位位选使能端之前，程序必须同步更新的是（ ）。",
    "options": ["对应的七段段码数据", "数码管的共阴/共阳极性", "系统时钟晶振频率", "单片机外部引脚数目"],
    "correctAnswer": "对应的七段段码数据",
    "ka": "8.1",
    "chapter": 8,
    "explanation": "[来源：3084 期末同构机理 · 动态扫描段选与位选分工]\n多位数码管所有位的段选线并联共享同一组输出口，因此“位选线决定哪一位数码管导通点亮，段码决定当前点亮位显示什么字形”。每次切换位选时必须先消影并同步送上该位对应的段码，否则会出现所有位显示同一数字或重影。"
  },
  {
    "id": 694,
    "type": "multiple-choice",
    "questionText": "某直流电机采用 12 V 供电与 PWM 调速，若 PWM 周期 T = 4 ms 保持不变，导通高电平时间由 1 ms 增大到 3 ms，则电机电枢两端的平均电压变化情况为（ ）。",
    "options": ["由 3 V 升高为 9 V", "由 9 V 降低为 3 V", "由 12 V 降低为 4 V", "由 3 V 升高为 12 V"],
    "correctAnswer": "由 3 V 升高为 9 V",
    "ka": "8.5.1",
    "chapter": 8,
    "explanation": "[来源：3084 期末同构机理 · PWM占空比调压原理]\n电枢平均电压 Vavg = Vmax × (ton / T) = Vmax × D。当 T = 4 ms 不变，ton=1 ms 时占空比 D=25%，Vavg=12×0.25=3 V；当 ton 增至 3 ms 时 D=75%，Vavg=12×0.75=9 V（若反过来 ton 不变而周期 T 增大，则 D 减小、Vavg 降低）。"
  },
  {
    "id": 695,
    "type": "multiple-choice",
    "questionText": "在保持模拟输入满量程 0～5 V 不变的条件下，若将系统所用的 ADC 由 8 位分辨率升级为 10 位分辨率，则其最小量化电压增量（1 LSB）将变为原来的（ ）。",
    "options": ["1/4", "1/2", "4 倍", "保持不变"],
    "correctAnswer": "1/4",
    "ka": "8.3",
    "chapter": 8,
    "explanation": "[来源：3084 期末同构机理 · ADC量化增量与分辨率公式]\n1 LSB = 满量程电压 FSR / 2^n：位数 n 增加 2 位（8 位→10 位），量化份数从 256 增至 1024，故 1 LSB 缩小为原来的 256/1024 = 1/4；同理若位数 n 不变而输入量程 FSR 减半，则 1 LSB 减小为原来的一半。"
  },
  {
    "id": 696,
    "type": "multiple-choice",
    "questionText": "根据设备生命周期“浴盆曲线”，电子测控系统在使用后期由于元器件老化、电参数漂移和机械磨损导致失效率明显上升，此类故障按发生时期属于（ ）。",
    "options": ["耗损故障", "早期故障", "偶发故障", "人为故障"],
    "correctAnswer": "耗损故障",
    "ka": "9.3.5",
    "chapter": 9,
    "explanation": "[来源：3084 期末同构机理 · 系统可靠性与浴盆曲线分类]\n系统故障按发生时期分为三类（对应浴盆曲线三阶段）：① 早期故障（制造工艺/潜伏缺陷引起，随调试老化快速下降）；② 偶发故障（随机外部应力引起，正常使用期失效率低且平稳）；③ 耗损故障（后期磨损老化，失效率急剧上升）。而“人为故障”属于按成因划分，不属于发生时期分类。"
  },
  {
    "id": 697,
    "type": "multiple-choice",
    "questionText": "在单片机测控系统可靠性与抗干扰设计中，下列措施主要用于在程序“跑飞”死机后实施硬件自动复位恢复，而不属于抑制电源侧侵入干扰的方法是（ ）。",
    "options": ["添加看门狗（监控）电路", "加装低通电源滤波器", "采用交流稳压净化电源", "给电源变压器加装屏蔽层"],
    "correctAnswer": "添加看门狗（监控）电路",
    "ka": "9.3.4",
    "chapter": 9,
    "explanation": "[来源：3084 期末同构机理 · 电源抗干扰与CPU监控区分]\n电源抗干扰解决“噪声沿供电线侵入”的问题（如滤波器滤除高频尖峰、交流净化稳压、变压器屏蔽抑制静电/电磁耦合）；而看门狗（监控电路）属于系统失控后的容错与自恢复措施（超时未喂狗即触发硬复位）。"
  },
  {
    "id": 698,
    "type": "multiple-choice",
    "questionText": "当模拟多路开关 CD4051 的禁止端引脚 INH 接至高电平时，无论地址端 C、B、A 输入何种电平组合，其 8 个模拟通道处于的状态为（ ）。",
    "options": ["8 个通道全部断开（高阻隔离）", "按 C/B/A 二进制编码接通对应通道", "公共输出端强制输出固定数字量", "有效模拟通道总数扩展为两倍"],
    "correctAnswer": "8 个通道全部断开（高阻隔离）",
    "ka": "8.3.3",
    "chapter": 8,
    "explanation": "[来源：3084 期末同构机理 · CD4051使能优先级]\nCD4051 的禁止端 INH 为低电平有效：INH=0 时芯片使能，由 C(MSB)·B·A 译码导通对应模拟通路；INH=1 时芯片被整体封锁，内部 8 个模拟开关全部断开，只有依靠这一特性才可用多片 CD4051 的 INH 线互斥片选扩展通道。"
  },
  {
    "id": 699,
    "type": "multiple-choice",
    "questionText": "使用 3 片 CD4051（分别负责通道 IN0～IN7、IN8～IN15、IN16～IN23）与 2-4 译码器 74LS139 构建 24 路模拟输入选择电路（低 3 位地址 A2A1A0 并联三片 CBA，高 2 位 A4A3 接 74LS139 译码输出 Y0～Y2 分别控制三片 /INH）。欲接通 IN13 通道，被导通的芯片与片内通道为（ ）。",
    "options": ["第 2 片的 X5（CBA = 101B）", "第 2 片的 X3（CBA = 011B）", "第 1 片的 X5（CBA = 101B）", "第 3 片的 X5（CBA = 101B）"],
    "correctAnswer": "第 2 片的 X5（CBA = 101B）",
    "ka": "8.3.3",
    "chapter": 8,
    "explanation": "[来源：3084 期末同构机理 · 多片CD4051二进制分段译码]\n将通道号 13 拆为 5 位二进制 01101B：高 2 位 A4A3 = 01B 送 74LS139 使 Y1 = 0 有效，选中负责 IN8～IN15 的第 2 片；低 3 位 A2A1A0 = 101B（5）选中片内 X5（X0～X7 对应 IN8～IN15，第 5 号即 IN13）。"
  },
  {
    "id": 700,
    "type": "multiple-choice",
    "questionText": "某五线四相步进电机公共端接 +12 V，A～D 相线圈经集成达林顿反相驱动器 ULN2003 依次受 80C51 的 P1.4～P1.7 控制（端口高电平有效通电），P1 低 4 位恒置 0。按双四拍方式运行时，CD 相同时通电的控制码为（ ）。",
    "options": ["C0H", "30H", "60H", "3FH"],
    "correctAnswer": "C0H",
    "ka": "8.5.2",
    "chapter": 8,
    "explanation": "[来源：3084 期末同构机理 · ULN2003极性与位序映射]\nULN2003 内部为反相集电极开路达林顿管，单片机引脚输出 1 时输出端拉低使对应线圈通电：C 对应 P1.6=1、D 对应 P1.7=1，A/B(P1.4/P1.5)=0，低 4 位=0，二进制 1100 0000B = C0H（若无 ULN2003 而由端口直接灌电流低有效驱动，则控制码按位取反）。"
  },
  {
    "id": 701,
    "type": "multiple-choice",
    "questionText": "五线四相步进电机公共端接电源 VCC，A～D 相线圈直接由 80C51 的 P2.0(A)～P2.3(D) 引脚低电平直接驱动通电（不用反相驱动器），P2 高 4 位保持置 1。按单四拍方式通电至 B 相单独通电时，P2 口输出控制码应为（ ）。",
    "options": ["FDH", "02H", "FEH", "FBH"],
    "correctAnswer": "FDH",
    "ka": "8.5.2",
    "chapter": 8,
    "explanation": "[来源：3084 期末同构机理 · 直接灌电流驱动控制码]\n线圈公共端接 VCC 且无反相器时，只有端口输出低电平 0 才能让电流流过该相线圈导通。B 相接在 P2.1，故 P2.1 = 0，其余 A/C/D(P2.0/2/3)=1 且高 4 位=1，得 1111 1101B = FDH（高电平有效的 02H 按位取反）。"
  },
  {
    "id": 702,
    "type": "multiple-choice",
    "questionText": "某反应式四相步进电机转子齿数 Z = 50，现采用四相八拍通电方式驱动，则该步进电机的步距角 θb 为（ ）。",
    "options": ["0.9°", "1.8°", "7.2°", "3.6°"],
    "correctAnswer": "0.9°",
    "ka": "8.5.2",
    "chapter": 8,
    "explanation": "[来源：3084 期末同构机理 · 步距角公式]\n步距角公式为 θb = 360° / (Z · N)，其中 N 是一轮循环的通电状态拍数（不是物理相数）：Z = 50、四相八拍 N = 8 时，θb = 360° / (50 × 8) = 0.9°（若误按相数 4 代入会错算出 1.8°）。"
  },
];

export {
  COMPREHENSIVE_CHAPTER_QUOTAS,
  COMPREHENSIVE_QUESTIONS_PER_CHAPTER,
  COMPREHENSIVE_SAMPLE_SEED,
} from '@/lib/comprehensive-sample';

/**
 * 综合测评的发布卷。规则、种子和权重见 `comprehensive-sample.ts`。
 * 同一题库下重复调用得到同一题集；展示顺序由客户端打乱。
 */
export function getComprehensiveQuestions(): Question[] {
  return selectComprehensiveQuestions(quizQuestions);
}

/**
 * 期末客观模拟的发布卷。蓝图、种子和座位见 `final-objective-sample.ts`。
 * 同一题库下重复调用得到同一题集；展示时单项选择在前、判断在后，客户端不再打乱。
 */
export function getFinalObjectiveQuestions(): Question[] {
  return selectFinalObjectivePaper(quizQuestions).map((pick) => pick.question);
}
