# -*- coding: utf-8 -*-
# 8051 权威事实参考(注入 prompt 防事实错误)——来源:教材/8051 手册
REFERENCE = """【SFR 位地址权威表(写解析时严格以此为准)】
IE(A8H): EA=IE.7, ES=IE.4, ET1=IE.3, EX1=IE.2, ET0=IE.1, EX0=IE.0 —— 中断允许位全在 IE,不在 TCON!
IP(B8H): PS=IP.4, PT1=IP.3, PX1=IP.2, PT0=IP.1, PX0=IP.0
TCON(88H): TF1=TCON.7, TR1=TCON.6, TF0=TCON.5, TR0=TCON.4, IE1=TCON.3, IT1=TCON.2, IE0=TCON.1, IT0=TCON.0
SCON(98H): SM0=SCON.7, SM1=SCON.6, SM2=SCON.5, REN=SCON.4, TB8=SCON.3, RB8=SCON.2, TI=SCON.1, RI=SCON.0
PCON(87H): SMOD=PCON.7(不可位寻址)
TMOD(89H): GATE/C//T/M1/M0 各4位×2组(不可位寻址); 方式0=13位,方式1=16位,方式2=8位自动重装,方式3=T0拆两个8位
PSW(D0H): CY=PSW.7, AC=PSW.6, F0=PSW.5, RS1=PSW.4, RS0=PSW.3, OV=PSW.2, P=PSW.0
【定时与频率】机器周期=12个振荡周期;12MHz→1us,6MHz→2us,11.0592MHz→1.085us
方式1定时初值=65536-计数值;方式2初值=256-计数值
串口方式1/3波特率=(2^SMOD/32)×(fosc/12)/(256-TH1);11.0592MHz SMOD=0 9600bps→TH1=FDH
【存储结构】复位后 PC=0000H SP=07H P0~P3=FFH;工作寄存器4组×R0~R7(00H~1FH,RS1RS0选组);位寻址区20H~2FH
P0口开漏需外接上拉,兼作低8位地址/数据总线;P3口第二功能表:P3.0=RXD P3.1=TXD P3.2=INT0 P3.3=INT1 P3.4=T0 P3.5=T1 P3.6=WR P3.7=RD
【指令系统要点】寄存器间不能直传(MOV Rn,Rn非法);间址只用@R0/@R1;片外数据只能MOVX经A;查表MOVC A,@A+DPTR或@A+PC
立即数不能做目的操作数;XCH必须有A;PUSH/POP用直接地址(PUSH ACC不写PUSH A);没有DEC DPTR;ANL清零/ORL置1/XRL取反
DJNZ先减1再判零;CJNE比较不等转移;MUL结果B高A低;DIV商A余B
【串口帧】方式1:10位帧=起始0+8数据+停止1;方式2/3:11位含TB8/RB8;发送完TI置1需软件清零;接收完RI置1需软件清零,REN=1才允许接收
【数码管】共阴段码:0=3FH 1=06H 2=5BH 3=4FH 4=66H 5=6DH 6=7DH 7=07H 8=7FH 9=6FH;共阳=按位取反;位序D7~D0=dp g f e d c b a
【ADC0809】8通道IN0~IN7由ADDA/B/C选择;START上升沿启动+ALE锁存地址;EOC上升沿转换结束;OE=1允许输出;Vref(+)常为5V或5.12V;CLK典型500kHz~640kHz,逐次逼近约100us
【DAC0832】单极性Vout=-Vref×D/256;双缓冲=ILE+CS+WR1与XFER+WR2两级;单缓冲一级常通;直通=全部常通
【CD4051】8选1模拟开关,CBA三位二进制选通道(INH=0使能),X是公共端双向可用"""
