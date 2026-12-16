'use client';

import { experimentDeepLink } from '@/lib/experiment-registry';
import { useRouter } from 'next/navigation';
import { WORKSHOP_PRIMARY } from '@/lib/workshop-rollout';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { getStoredAccessToken } from '@/lib/auth-storage';
import { formatCampusDate } from '@/lib/campus-time';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cpu,
  FileText,
  Flag,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Monitor,
  PlayCircle,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Timer,
  ToggleRight,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { experiments as staticExperiments, type ExperimentConfig, getExperimentConfig } from '@/lib/experiment-config';
import { visibilityFor, unitScope, experimentScope, type CourseCode } from '@/lib/course-scope';
import {
  buildHyperExperiments,
  fetchHyperJson,
  getContinueExperiment,
  normalizeExperimentRecords,
  type HyperExperimentCard,
} from '@/lib/hyper-data';
import {
  getChildPoints,
  getPointsByLevel,
  getResourcesByChapter,
  resolveKnowledgeResourceHref,
  type KnowledgePoint,
  type KnowledgePointResource,
} from '@/lib/knowledge-points';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { NextStepBanner } from '@/components/onboarding/NextStepBanner';
import { cellSurfaceClass, CellGrid } from '@/components/shared/Cell';
import { EvidenceIdentity, PublicSiteHeader } from '@/components/shared/PublicSiteChrome';
import { ADDRESSING_TASK_PRESET, type LearningTaskStepType } from '@/lib/lesson-tasks';
import { CURRENT_TEACHING_FOCUS, COURSE_SYLLABUS_TOPICS, COURSE_UNIT_ALIGNMENT, DUAL_TRACK_PROFILES, type CourseTrackId } from '@/lib/course-curriculum';

const topicIcons: Record<string, LucideIcon> = {
  基础入门: ToggleRight,
  基础指令: Cpu,
  定时器应用: Timer,
  中断系统: Zap,
  显示器件: Monitor,
};

type SectionMode = 'chapters' | 'labs';
type PersonalProgressView = 'in-progress' | 'completed';

function isPersonalProgressView(value: unknown): value is PersonalProgressView {
  return value === 'in-progress' || value === 'completed';
}

export interface HyperCoursesPageProps {
  initialFilters?: {
    section: SectionMode;
    query: string;
    view: string;
    topic: string;
  };
}

const courseChapters = getPointsByLevel(1).sort((a, b) => a.chapter - b.chapter);
const RESOURCE_PREVIEW_LIMIT = 10;

const labReportMaterial = {
  title: '微控制器原理及应用技术实验报告（1-8）',
  href: '/resources/course/microcontroller-lab-report-1-8.pdf',
  meta: 'PDF · 实验 1—8 记录模板 · 课程配套资料',
};

const verifiedDiagrams: { title: string; href: string; meta: string }[] = [
  {
    title: '实验1 流水灯硬件原理图',
    href: '/resources/course/diagrams/lab1-flowing-led-schematic.svg',
    meta: 'SVG · 单片机 P1 端口 → LED1—4 连接图 · 课程配套图样',
  },
  {
    title: '实验1 流水灯程序流程图',
    href: '/resources/course/diagrams/lab1-flowing-led-flowchart.svg',
    meta: 'SVG · 初始化 → 点亮 → 延时 → 循环主流程 · 课程配套图样',
  },
];

const resourceLabels: Record<KnowledgePointResource['type'], string> = {
  video: '视频',
  animation: '动画',
  slide: '课件',
  quiz: '测验',
  document: '文档',
  experiment: '实验',
  image: '图样',
};

const resourceIcons: Record<KnowledgePointResource['type'], LucideIcon> = {
  video: PlayCircle,
  animation: Zap,
  slide: Monitor,
  quiz: CheckCircle2,
  document: FileText,
  experiment: Cpu,
  image: ImageIcon,
};

const lessonStepIcons: Record<LearningTaskStepType, LucideIcon> = {
  CHAPTER: BookOpen,
  GRAPH: Share2,
  ANIMATION: PlayCircle,
  QUIZ: CheckCircle2,
  REMEDIATION: RefreshCw,
  SIMULATION: Cpu,
  RETEST: CheckCircle2,
};

function iconForTopic(topic: string): LucideIcon {
  return topicIcons[topic] || Cpu;
}

function hrefForResource(resource: KnowledgePointResource, chapter?: number): string | null {
  if (resource.url) return resource.url;
  if (resource.type === 'experiment' && resource.refId) {
    return experimentDeepLink(resource.refId).href;
  }
  if (resource.type === 'animation' && resource.refId === 'anim-addressing-modes') {
    // 寻址方式动画原在旧 exp02 讲解中；工坊实验一（指令系统）为同内容实操
    return experimentDeepLink('exp02').href;
  }
  return resolveKnowledgeResourceHref(resource, chapter);
}

function opensResourceInNewTab(href: string): boolean {
  return /^https?:/i.test(href) || /\.pdf(?:[?#]|$)/i.test(href);
}

function buildChapterSummary(chapter: KnowledgePoint, childPoints: KnowledgePoint[]): string {
  const keyTopics = childPoints.slice(0, 5).map((point) => point.name).join('、');
  const topicText = keyTopics ? `重点覆盖${keyTopics}等内容` : `重点围绕${chapter.name}展开`;
  return `本单元${topicText}。可先从下方知识点进入概念学习，再按本单元实际提供的资源继续练习。`;
}

function formatDate(value: string | null): string {
  if (!value) return '暂无记录';
  const formatted = formatCampusDate(value);
  return formatted === '时间待核实' ? '暂无记录' : formatted;
}

function isExperimentRecordsPayload(value: unknown): value is { success: true; experiments: unknown[] } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return record.success === true && Array.isArray(record.experiments);
}

function Difficulty({ level }: { level: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`难度 ${level}/5`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <span
          key={index}
          className={cn('h-2.5 w-1 rounded-sm', index < level ? 'bg-cyan-300' : 'bg-white/[0.12]')}
        />
      ))}
      <span className="ml-1 font-mono text-xs text-slate-400">难度 {level}/5</span>
    </span>
  );
}

function StatusTag({ state, label }: { state: HyperExperimentCard['state']; label: string }) {
  const cls =
    state === 'completed'
      ? 'border-emerald-300/25 bg-emerald-300/[0.08] text-emerald-200'
      : state === 'in-progress'
        ? 'border-cyan-300/25 bg-cyan-300/[0.08] text-cyan-200'
        : 'border-white/[0.1] bg-white/[0.04] text-slate-300';
  return <span className={cn('rounded-md border px-2 py-0.5 text-[11px]', cls)}>{label}</span>;
}

function LabThumb({ lab, showPersonalProgress }: { lab: HyperExperimentCard; showPersonalProgress: boolean }) {
  const Icon = iconForTopic(lab.topic);
  const statusDot = lab.state === 'completed' ? '#10b981' : lab.state === 'in-progress' ? '#22d3ee' : '#64748b';
  return (
    <div className="relative h-32 overflow-hidden border-b border-white/[0.08] bg-[#090d12]">
      <div className="absolute inset-0 circuit-grid opacity-70" />
      <svg viewBox="0 0 260 128" className="relative h-full w-full" aria-hidden="true">
        <rect x="100" y="36" width="60" height="56" rx="2" fill="#0a0a0a" stroke="#334155" />
        <text x="130" y="66" textAnchor="middle" fill="#a8b1c0" fontSize="8" fontFamily="monospace">AT89C52</text>
        <text x="130" y="78" textAnchor="middle" fill="#64748b" fontSize="6" fontFamily="monospace">{lab.id.toUpperCase()}</text>
        {[46, 56, 66, 76, 86].map((y) => (
          <circle key={`l-${y}`} cx="100" cy={y} r="1.6" fill="#d4a854" />
        ))}
        {[46, 56, 66, 76, 86].map((y) => (
          <circle key={`r-${y}`} cx="160" cy={y} r="1.6" fill="#d4a854" />
        ))}
        <path d="M160 50 L202 50 L202 28" stroke="#06b6d4" strokeWidth="1.2" fill="none" />
        <path d="M160 64 L220 64 L220 34" stroke="#f59e0b" strokeWidth="1.2" fill="none" strokeDasharray="3 3" />
        <path d="M100 72 L54 72 L54 98" stroke="#10b981" strokeWidth="1.2" fill="none" />
        <rect x="184" y="18" width="54" height="22" rx="2" fill="#0d1510" stroke="#164e63" />
        <text x="211" y="33" textAnchor="middle" fill="#22d3ee" fontSize="10" fontFamily="monospace">
          {lab.topic.includes('定时') ? 'T0' : lab.topic.includes('显示') ? '88' : 'LED'}
        </text>
        <circle cx="54" cy="104" r="5" fill={showPersonalProgress ? statusDot : '#22d3ee'} opacity={showPersonalProgress && lab.state === 'pending' ? 0.55 : 0.9} />
      </svg>
      <div className="absolute left-3 top-3 rounded-md border border-white/[0.08] bg-black/40 px-2 py-1 font-mono text-xs text-slate-400">
        {lab.id.toUpperCase()}
      </div>
      <div className="absolute right-3 top-3">
        <StatusTag state={showPersonalProgress ? lab.state : 'pending'} label={showPersonalProgress ? lab.stateLabel : '课程目录'} />
      </div>
      <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-md border border-cyan-300/20 bg-cyan-300/[0.08] px-2 py-1 text-[11px] text-cyan-100">
        <Icon className="h-3 w-3" />
        {lab.topic}
      </div>
    </div>
  );
}

function LabCard({ lab, showPersonalProgress }: { lab: HyperExperimentCard; showPersonalProgress: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const config = getExperimentConfig(lab.id);
  const code = config?.code?.trim() || '';
  const objectives = config?.objectives ?? lab.objectives ?? [];
  const knowledgePoints = config?.knowledgePoints ?? lab.knowledgePoints ?? [];

  return (
    <article
      className={cn(
        'glass-hover animate-scale-in group flex flex-col overflow-hidden rounded-md border border-white/[0.08] bg-white/[0.035] transition-all hover:border-cyan-300/30 hover:bg-cyan-300/[0.045]',
        expanded ? '' : 'min-h-[264px]',
      )}
    >
      <LabThumb lab={lab} showPersonalProgress={showPersonalProgress} />
      <div className="flex flex-col gap-2 p-4">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-100 group-hover:text-cyan-100">{lab.title}</h3>
          <p className={cn('mt-1 text-xs leading-5 text-slate-400', !expanded && 'line-clamp-2')}>
            {lab.description}
          </p>
        </div>
        <div className="border-t border-white/[0.07] pt-3">
          <div className="flex items-center justify-between gap-3">
            <Difficulty level={lab.level} />
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <Clock className="h-3.5 w-3.5" />
              {lab.duration} min
            </span>
          </div>
          {showPersonalProgress && lab.state === 'in-progress' && lab.progress !== null ? (
            <div className="mt-3 flex items-center gap-2 font-mono text-[11px] text-cyan-200">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.12]">
                <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400" style={{ width: `${lab.progress}%` }} />
              </div>
              {lab.progress}%
            </div>
          ) : showPersonalProgress ? (
            <div className="mt-3 font-mono text-xs text-slate-400">最近记录：{formatDate(lab.updatedAt)}</div>
          ) : (
            <div className="mt-3 text-xs text-slate-400">学生登录后显示个人实验进度</div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={`lab-${lab.id}-preview`}
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex min-h-11 items-center gap-1 rounded-md border border-white/[0.08] bg-black/20 px-3 text-[11px] text-slate-200 hover:border-cyan-300/30 hover:bg-cyan-300/[0.06] hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60"
          >
            {expanded ? '收起预览 ▴' : '内嵌预览 ▾'}
          </button>
          <Link
            href={lab.href}
            className="inline-flex min-h-11 items-center gap-1 rounded-md bg-cyan-300 px-3 text-[11px] font-semibold text-[#001014] hover:bg-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60"
          >
            进入仿真页 →
          </Link>
        </div>

        {expanded && (
          <div id={`lab-${lab.id}-preview`} className="mt-2 space-y-3 border-t border-cyan-300/15 pt-3">
            {objectives.length > 0 && (
              <div>
                <div className="mb-1 font-mono text-xs uppercase tracking-[0.1em] text-slate-400">实验目标</div>
                <ul className="list-disc space-y-0.5 pl-4 text-[12px] leading-5 text-slate-300">
                  {objectives.slice(0, 4).map((obj, i) => (
                    <li key={i}>{obj}</li>
                  ))}
                </ul>
              </div>
            )}
            {knowledgePoints.length > 0 && (
              <div>
                <div className="mb-1 font-mono text-xs uppercase tracking-[0.1em] text-slate-400">涉及知识点</div>
                <div className="flex flex-wrap gap-1.5">
                  {knowledgePoints.slice(0, 6).map((kp, i) => (
                    <span key={i} className="rounded-sm border border-white/[0.06] bg-black/20 px-1.5 py-0.5 text-xs text-slate-300">
                      {kp}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {code && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <div className="font-mono text-xs uppercase tracking-[0.1em] text-slate-400">参考代码（节选）</div>
                  <span className="font-mono text-xs text-slate-400">8051 ASM</span>
                </div>
                <pre className="max-h-[280px] overflow-y-auto rounded-md border border-white/[0.06] bg-black/40 p-2 font-mono text-xs leading-5 text-slate-300">
                  {code}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

type CourseNavigationProps = {
  topics: string[];
  chapters: KnowledgePoint[];
  activeSection: SectionMode;
  activeView: string;
  activeTopic: string;
  setSection: (value: SectionMode) => void;
  setView: (value: string) => void;
  setTopic: (value: string) => void;
  labs: HyperExperimentCard[];
  isTeacher: boolean;
  isAuthenticated: boolean;
  showPersonalProgress: boolean;
  courseCode?: CourseCode | null;
};

function CourseSideNav({
  topics,
  chapters,
  activeSection,
  activeView,
  activeTopic,
  setSection,
  setView,
  setTopic,
  labs,
  isTeacher,
  isAuthenticated,
  showPersonalProgress,
  courseCode,
}: CourseNavigationProps) {
  const navClass = (active: boolean) =>
    cn(
      'flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60',
      active ? 'bg-cyan-300/[0.12] text-cyan-100' : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100',
    );

  return (
    <aside className="glass-hover order-2 hidden rounded-md border border-white/[0.08] bg-white/[0.035] p-3 transition-all lg:order-1 lg:sticky lg:top-20 lg:block lg:self-start">
      <div className="border-b border-white/[0.08] px-2 pb-3">
        <div className="font-mono text-xs text-slate-400">当前课程</div>
        <div className="mt-1 text-sm font-semibold text-slate-100">{courseCode === '0872' ? '《微控制器应用技术》' : '《微控制器原理及应用技术》'}</div>
        <div className="mt-1 text-xs text-slate-400">8051 · AT89C52 · 实验工作台</div>
      </div>

      <nav aria-label="课程目录与筛选">
      <div className="mt-3 px-2 py-1 font-mono text-xs uppercase tracking-[0.1em] text-slate-400">导航</div>
      <button type="button" aria-pressed={activeSection === 'chapters'} className={navClass(activeSection === 'chapters')} onClick={() => setSection('chapters')}>
        <BookOpen className="h-3.5 w-3.5" />
        平台单元
        <span className="ml-auto font-mono text-xs text-slate-400">{chapters.length}</span>
      </button>
      <button type="button" aria-pressed={activeSection === 'labs'} className={navClass(activeSection === 'labs')} onClick={() => setSection('labs')}>
        <LayoutGrid className="h-3.5 w-3.5" />
        实验工作台
        {!WORKSHOP_PRIMARY && <span className="ml-auto font-mono text-xs text-slate-400">{labs.length}</span>}
      </button>

      {activeSection === 'chapters' && (
        <>
          <div className="mt-4 px-2 py-1 font-mono text-xs uppercase tracking-[0.1em] text-slate-400">单元目录</div>
          {chapters.map((chapter) => (
            <a
              key={chapter.id}
              href={`#item-${chapter.chapter}`}
              className={navClass(false)}
              onClick={() => setSection('chapters')}
            >
              <span className="font-mono text-xs text-cyan-200">单元 {chapter.chapter}</span>
              <span className="min-w-0 truncate">{chapter.name}</span>
            </a>
          ))}
        </>
      )}

      {activeSection === 'labs' && !WORKSHOP_PRIMARY && (
        <>
      <button type="button" aria-pressed={activeView === 'all' && activeTopic === 'all'} className={navClass(activeView === 'all' && activeTopic === 'all')} onClick={() => { setView('all'); setTopic('all'); }}>
        <LayoutGrid className="h-3.5 w-3.5" />
        全部实验
        <span className="ml-auto font-mono text-xs text-slate-400">{labs.length}</span>
      </button>
      {showPersonalProgress && <button type="button" aria-pressed={activeView === 'in-progress'} className={navClass(activeView === 'in-progress')} onClick={() => { setView('in-progress'); setTopic('all'); }}>
        <PlayCircle className="h-3.5 w-3.5" />
        进行中
        <span className="ml-auto font-mono text-xs text-slate-400">{labs.filter((lab) => lab.state === 'in-progress').length}</span>
      </button>}
      {showPersonalProgress && <button type="button" aria-pressed={activeView === 'completed'} className={navClass(activeView === 'completed')} onClick={() => { setView('completed'); setTopic('all'); }}>
        <CheckCircle2 className="h-3.5 w-3.5" />
        已完成
        <span className="ml-auto font-mono text-xs text-slate-400">{labs.filter((lab) => lab.state === 'completed').length}</span>
      </button>}
      <div className="mt-4 px-2 py-1 font-mono text-xs uppercase tracking-[0.1em] text-slate-400">按主题</div>
      {topics.map((topic) => {
        const Icon = iconForTopic(topic);
        return (
          <button key={topic} type="button" aria-pressed={activeTopic === topic} className={navClass(activeTopic === topic)} onClick={() => { setView('all'); setTopic(topic); }}>
            <Icon className="h-3.5 w-3.5" />
            {topic}
            <span className="ml-auto font-mono text-xs text-slate-400">{labs.filter((lab) => lab.topic === topic).length}</span>
          </button>
        );
      })}
        </>
      )}

      <div className="mt-4 px-2 py-1 font-mono text-xs uppercase tracking-[0.1em] text-slate-400">其他</div>
      {/* 实验报告与顶部材料卡为同一份 PDF */}
      <a href={labReportMaterial.href} target="_blank" rel="noreferrer" className={navClass(false)}>
        <FileText className="h-3.5 w-3.5" />
        实验报告
      </a>
      {isAuthenticated && <Link href="/analytics" className={navClass(false)}>
        <BarChart3 className="h-3.5 w-3.5" />
        成绩与进度
      </Link>}
      {isTeacher && (
        <Link href="/teacher/classes" className={navClass(false)}>
          <Users className="h-3.5 w-3.5" />
          班级管理
        </Link>
      )}
      {isAuthenticated && <Link href="/settings" className={navClass(false)}>
        <Settings className="h-3.5 w-3.5" />
        设置
      </Link>}
      </nav>
    </aside>
  );
}

function MobileCourseNavigation({
  topics,
  chapters,
  activeSection,
  activeView,
  activeTopic,
  setSection,
  setView,
  setTopic,
  labs,
  showPersonalProgress,
}: CourseNavigationProps) {
  const segmentClass = (active: boolean) => cn(
    'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70',
    active
      ? 'border border-cyan-300/25 bg-cyan-300/[0.12] text-cyan-100'
      : 'border border-white/[0.08] bg-white/[0.035] text-slate-300',
  );
  const chipClass = (active: boolean) => cn(
    'inline-flex min-h-11 shrink-0 items-center rounded-md border px-3 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70',
    active
      ? 'border-cyan-300/30 bg-cyan-300/[0.1] text-cyan-100'
      : 'border-white/[0.08] bg-black/20 text-slate-300',
  );

  return (
    <section aria-label="课程移动导航" className="order-1 min-w-0 rounded-md border border-white/[0.08] bg-[#0c1117] p-3 lg:hidden">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={activeSection === 'chapters'} onClick={() => setSection('chapters')} className={segmentClass(activeSection === 'chapters')}>
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          单元内容 <span className="font-mono text-xs opacity-70">{chapters.length}</span>
        </button>
        <button type="button" aria-pressed={activeSection === 'labs'} onClick={() => setSection('labs')} className={segmentClass(activeSection === 'labs')}>
          <LayoutGrid className="h-4 w-4" aria-hidden="true" />
          实验内容 <span className="font-mono text-xs opacity-70">{labs.length}</span>
        </button>
      </div>

      <div className="mt-3 max-w-full overflow-x-auto pb-1" role="navigation" aria-label={activeSection === 'chapters' ? '单元快捷跳转' : '实验快捷筛选'}>
        <div className="flex min-w-max gap-2">
          {activeSection === 'chapters' ? chapters.map((chapter) => (
            <a key={chapter.id} href={`#item-${chapter.chapter}`} className={chipClass(false)}>
              <span className="mr-1.5 font-mono text-xs text-cyan-200">单元 {chapter.chapter}</span>
              {chapter.name}
            </a>
          )) : (
            <>
              <button type="button" aria-pressed={activeView === 'all' && activeTopic === 'all'} onClick={() => { setView('all'); setTopic('all'); }} className={chipClass(activeView === 'all' && activeTopic === 'all')}>全部 {labs.length}</button>
              {showPersonalProgress && <button type="button" aria-pressed={activeView === 'in-progress'} onClick={() => { setView('in-progress'); setTopic('all'); }} className={chipClass(activeView === 'in-progress')}>进行中 {labs.filter((lab) => lab.state === 'in-progress').length}</button>}
              {showPersonalProgress && <button type="button" aria-pressed={activeView === 'completed'} onClick={() => { setView('completed'); setTopic('all'); }} className={chipClass(activeView === 'completed')}>已完成 {labs.filter((lab) => lab.state === 'completed').length}</button>}
              {topics.map((topicName) => (
                <button key={topicName} type="button" aria-pressed={activeTopic === topicName} onClick={() => { setView('all'); setTopic(topicName); }} className={chipClass(activeTopic === topicName)}>
                  {topicName} {labs.filter((lab) => lab.topic === topicName).length}
                </button>
              ))}
            </>
          )}
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-400">可左右滑动查看更多{activeSection === 'chapters' ? '单元' : '筛选条件'}</p>
    </section>
  );
}

function ResourceChip({ resource, chapter }: { resource: KnowledgePointResource; chapter: number }) {
  const Icon = resourceIcons[resource.type];
  const href = hrefForResource(resource, chapter);
  const resourceLabel = resource.type === 'quiz' && href && /^\/quiz\?chapter=/.test(href)
    ? '单元练习'
    : resourceLabels[resource.type];

  // Inline image preview: any type='image' with a real URL gets rendered as
  // a small thumbnail card instead of a text chip, so students see the
  // figure right on the chapter card without opening a new tab.
  if (resource.type === 'image' && resource.url) {
    // 图纸类素材（电路原理图/流程图）本身是白底黑线的技术文档，不改动
    // 内容配色——但外层直接 bg-white 会在深色主题里露出一整块刺眼白板。
    // 改为"深色画框裱图纸"：外层容器保持深色，白色只出现在留白+圆角+
    // 轻阴影的内层小卡片里，让图纸看起来像被精心裱在深色背景上，而不是
    // 没套上深色皮肤的组件。
    return (
      <a
        href={resource.url}
        target="_blank"
        rel="noreferrer"
        aria-label={`${resource.title}，在新标签打开`}
        className="group col-span-full block min-h-11 overflow-hidden rounded-md border border-white/[0.08] bg-[#0c1117] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60 sm:col-span-2"
        title={`点击查看大图：${resource.title}`}
      >
        <div className="flex items-center justify-center p-3">
          <div className="flex items-center justify-center rounded-md bg-white p-3 shadow-[0_1px_4px_rgba(0,0,0,0.35)]">
            <img src={resource.url} alt={resource.title} className="block h-32 w-auto" loading="lazy" />
          </div>
        </div>
        <div className="border-t border-white/[0.08] bg-[#0c1117] px-3 py-2 text-[11px] text-slate-300 group-hover:text-cyan-100">
          {resource.title}
          <span className="ml-2 font-mono text-xs text-slate-400">{resourceLabels[resource.type]}</span>
        </div>
      </a>
    );
  }

  const content = (
    <>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="min-w-0 break-words leading-5">{resource.title}</span>
      <span className="shrink-0 rounded-sm bg-white/[0.08] px-1.5 py-0.5 font-mono text-xs text-slate-400">
        {resourceLabel}
      </span>
    </>
  );

  const className =
    'inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.035] px-2.5 py-2 text-xs text-slate-300 transition hover:border-cyan-300/25 hover:bg-cyan-300/[0.06] hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60';

  if (!href) {
    return (
      <span className={cn(className, 'hover:border-white/[0.08] hover:bg-white/[0.035] hover:text-slate-300')} title={`平台单元${chapter}资料位`}>
        {content}
      </span>
    );
  }

  if (opensResourceInNewTab(href)) {
    return (
      <a href={href} target="_blank" rel="noreferrer" aria-label={`${resource.title}，在新标签打开`} className={className}>
        {content}
      </a>
    );
  }

  return (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}

function CourseUnitOverview({ courseCode }: { courseCode: CourseCode | null }) {
  const visibleChapters = courseChapters.filter((chapter) => {
    const tag = unitScope(chapter.chapter);
    if (!tag) return true;
    return visibilityFor(tag.scope, courseCode) !== 'other-course';
  });
  return (
    <section aria-labelledby="unit-overview-title" data-tone="course" className="edu-surface edu-cell-enter mb-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="edu-surface-kicker font-mono uppercase tracking-[0.13em]" data-tone="course">Course Structure · 课程结构</div>
          <h2 id="unit-overview-title" className="mt-1.5 text-xl font-semibold text-slate-50">{visibleChapters.length} 个平台单元{courseCode ? `（按 ${courseCode} 大纲过滤标注）` : ''}</h2>
        </div>
        <span className="text-xs text-slate-400">选择单元后查看知识点与资源</span>
      </div>
      <CellGrid className="grid-cols-2 xl:grid-cols-5">
        {visibleChapters.map((chapter) => {
          const topicCount = getChildPoints(chapter.id).filter((point) => point.level === 2).length;
          const tag = unitScope(chapter.chapter);
          const isExtension = tag?.scope === 'extension';
          const note = tag && courseCode ? tag.syllabusNote[courseCode] : null;
          return (
            <a
              key={chapter.id}
              href={`#item-${chapter.chapter}`}
              data-tone="course"
              className={cellSurfaceClass({
                interactive: true,
                className: 'group block min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70',
              })}
            >
              <span className="flex items-center gap-1.5">
                <span className="font-mono text-xs text-cyan-200">单元 {chapter.chapter}</span>
                {isExtension && (
                  <span className="rounded border border-amber-300/40 bg-amber-300/10 px-1 py-px font-mono text-[10px] text-amber-200" title={note ?? '大纲外拓展内容'}>拓展</span>
                )}
              </span>
              <span className="mt-2 block text-sm font-semibold leading-5 text-slate-100 group-hover:text-cyan-50">{chapter.name}</span>
              <span className="mt-1.5 block text-xs text-slate-400">{topicCount} 个主题</span>
              {note && <span className="mt-1 block text-[11px] leading-4 text-slate-500">{note}</span>}
            </a>
          );
        })}
      </CellGrid>
    </section>
  );
}

function SampleLessonPanel({ isPublicShell, role }: { isPublicShell: boolean; role?: string | null }) {
  const [expanded, setExpanded] = useState(false);
  const resolveHref = (href: string): string => (
    isPublicShell ? `/login?role=student&from=${encodeURIComponent(href)}` : href
  );
  const isTeacherReview = role === 'TEACHER';
  const isAdminReview = role === 'ADMIN';
  const showStudentStepLinks = isPublicShell || role === 'STUDENT';
  const primaryHref = isPublicShell
    ? '/login?role=teacher&from=%2Fteacher'
    : isAdminReview
      ? '/admin'
      : isTeacherReview
        ? '/teacher'
        : '/tasks';
  const primaryLabel = isPublicShell
    ? '教师登录查看样板课'
    : isAdminReview
      ? '返回管理工作台'
      : isTeacherReview
        ? '返回教师工作台'
        : '进入我的任务';

  return (
    <section
      id="addressing-sample"
      aria-labelledby="addressing-sample-title"
      className="relative mb-5 overflow-hidden rounded-lg border border-cyan-300/16 bg-[#0b1117]"
    >
      <div className="absolute inset-0 circuit-grid opacity-55" aria-hidden="true" />
      <div className="relative grid gap-5 border-b border-white/[0.08] px-4 py-5 sm:px-5 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-cyan-300/20 bg-cyan-300/[0.08] px-2 py-1 font-mono text-xs uppercase tracking-[0.13em] text-cyan-100">
              Sample Lesson · 教学流程样板
            </span>
            <EvidenceIdentity kind="demo" compact />
          </div>
          <h2 id="addressing-sample-title" className="mt-3 text-xl font-semibold tracking-tight text-slate-50 sm:text-2xl">
            3.1 寻址方式专项学习任务
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
            从知识结构定位开始，完成学习、诊断、补弱、实践和复测；每一步都有完成规则，完成情况可在个人学习记录中查看。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-expanded={expanded} aria-controls="addressing-sample-steps" onClick={() => setExpanded((value) => !value)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-cyan-300/25 bg-cyan-300/[0.08] px-4 text-sm font-medium text-cyan-100 transition hover:bg-cyan-300/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70">
            <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} aria-hidden="true" />
            {expanded ? '收起完成规则' : '展开完成规则'}
          </button>
          <Link href={primaryHref} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-cyan-300 px-4 text-sm font-semibold text-[#001014] transition hover:bg-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-100 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1117]">
            {primaryLabel}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <ol id="addressing-sample-steps" className="relative flex snap-x gap-px overflow-x-auto bg-white/[0.07]" aria-label="寻址方式样板课六步流程">
        {ADDRESSING_TASK_PRESET.steps.map((step, index) => {
          const Icon = lessonStepIcons[step.type];
          const stepBody = (
            <>
              <span className="chip-mark flex h-9 w-9 shrink-0 items-center justify-center rounded-md">
                <Icon className="h-4 w-4 text-cyan-100" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block font-mono text-xs uppercase tracking-[0.12em] text-slate-400">STEP {String(index + 1).padStart(2, '0')}</span>
                <span className="mt-1 block text-sm font-semibold text-slate-100 transition-colors group-hover:text-cyan-100">{step.title}</span>
                <span className={cn('mt-1 block text-xs leading-5 text-slate-300', !expanded && 'line-clamp-2')}>目的：{step.purpose}</span>
                {expanded && <span className="mt-1.5 block border-l border-cyan-300/25 pl-2 text-xs leading-5 text-slate-400">完成条件：{step.completionRule}</span>}
                {!showStudentStepLinks && (
                  <span className="mt-2 inline-flex rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-1 text-xs text-slate-300">学生动作预览</span>
                )}
              </span>
            </>
          );
          return (
            <li key={step.stepId} className="min-w-[240px] flex-1 snap-start bg-[#0b1117]/95 p-4 transition-colors hover:bg-cyan-300/[0.045]">
              {showStudentStepLinks ? (
                <Link
                  href={resolveHref(step.href)}
                  aria-label={`样板课第${index + 1}步，${step.title}，${isPublicShell ? '学生登录后进入' : '进入对应页面'}`}
                  className="group flex min-h-11 items-start gap-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70"
                >
                  {stepBody}
                </Link>
              ) : (
                <div
                  aria-label={`样板课第${index + 1}步，${step.title}，学生动作流程预览`}
                  className="group flex min-h-11 items-start gap-3 rounded"
                >
                  {stepBody}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="relative flex flex-col gap-2 border-t border-white/[0.08] bg-black/15 px-4 py-3 text-xs leading-5 text-slate-300 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <span>学习主题：寻址方式 · 专项测验 · 实验2</span>
        <span className="font-mono text-xs text-emerald-200">AI 仅作解释辅助</span>
      </div>
    </section>
  );
}

function CourseMaterialPanel() {
  const [showLabPdf, setShowLabPdf] = useState(false);
  const [showDiagrams, setShowDiagrams] = useState(false);
  return (
    <div className="glass-hover transition-all mb-5 space-y-3 rounded-md border border-emerald-300/18 bg-emerald-300/[0.045] p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-emerald-200">Course Material · 已接入资料</div>
          <h2 className="mt-2 text-base font-semibold text-slate-50">{labReportMaterial.title}</h2>
          <p className="mt-1 text-sm text-slate-400">{labReportMaterial.meta}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={showDiagrams}
            aria-controls="course-material-diagrams"
            onClick={() => setShowDiagrams((value) => !value)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-white/[0.1] bg-white/[0.035] px-4 text-sm text-slate-200 hover:border-emerald-300/30 hover:bg-emerald-300/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200/60"
          >
            <ImageIcon className="h-4 w-4" aria-hidden="true" />
            {showDiagrams ? '收起图纸' : '查看图纸'}
          </button>
          <button
            type="button"
            aria-expanded={showLabPdf}
            aria-controls="course-material-pdf"
            onClick={() => setShowLabPdf((v) => !v)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-emerald-300/40 bg-emerald-300/[0.10] px-4 text-sm font-semibold text-emerald-100 hover:bg-emerald-300/[0.18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200/60"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            {showLabPdf ? '收起预览' : '内嵌预览'}
          </button>
          <a
            href={labReportMaterial.href}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-emerald-300 px-4 text-sm font-semibold text-[#02130c] hover:bg-emerald-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200/60"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            新标签打开
          </a>
        </div>
      </div>
      {showLabPdf && (
        <div id="course-material-pdf" className="rounded-md border border-emerald-300/20 bg-[#0c1117] p-3">
          <object
            data={labReportMaterial.href}
            type="application/pdf"
            title={labReportMaterial.title}
            className="block h-[640px] w-full rounded bg-white"
          >
            <div className="flex h-[640px] items-center justify-center rounded bg-white p-6 text-sm text-slate-700">
              浏览器未启用 PDF 内嵌预览。
              <a href={labReportMaterial.href} target="_blank" rel="noreferrer" className="ml-2 underline">
                点击在新标签打开
              </a>
            </div>
          </object>
        </div>
      )}
      {showDiagrams && (
        <div id="course-material-diagrams" className="grid gap-3 border-t border-emerald-300/15 pt-3 md:grid-cols-2">
          {verifiedDiagrams.map((diagram) => (
            <a
              key={diagram.href}
              href={diagram.href}
              target="_blank"
              rel="noreferrer"
              aria-label={`${diagram.title}，在新标签打开`}
              className="group block overflow-hidden rounded-md border border-emerald-300/15 bg-[#0c1117]"
            >
              <div className="flex items-center justify-center p-3">
                <div className="flex items-center justify-center rounded-md bg-white p-3 shadow-[0_1px_4px_rgba(0,0,0,0.35)]">
                  <img src={diagram.href} alt={diagram.title} className="block h-24 w-auto" loading="lazy" />
                </div>
              </div>
              <div className="border-t border-emerald-300/15 bg-[#0c1117] px-3 py-2">
                <div className="text-[12px] font-medium text-slate-100 group-hover:text-emerald-100">{diagram.title}</div>
                <div className="mt-0.5 text-xs leading-snug text-slate-400">{diagram.meta}</div>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function DualTrackScheduleCard(): React.JSX.Element {
  const [track, setTrack] = useState<CourseTrackId>('0872');
  const [open, setOpen] = useState(false);
  const profile = DUAL_TRACK_PROFILES[track];

  return (
    <section
      aria-label="双轨课程安排与考纲边界"
      className="mb-5 rounded-lg border border-white/[0.09] bg-[#0c1117] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono text-[11px] text-cyan-200">课程安排与考核边界 · 双轨总览</div>
          <p className="mt-0.5 text-xs text-slate-400">
            一键切换 0872 智工班与 3084 机电班，核对章号对照、当前进度与期末考查范围。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['0872', '3084'] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={track === id}
              onClick={() => { setTrack(id); setOpen(true); }}
              className={cn(
                'inline-flex min-h-9 items-center rounded-md border px-3 text-xs font-semibold transition',
                track === id
                  ? 'border-cyan-300/50 bg-cyan-300/15 text-cyan-100'
                  : 'border-white/[0.1] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]',
              )}
            >
              {id === '0872' ? '0872 智工班 (48h)' : '3084 机电班 (64h)'}
            </button>
          ))}
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex min-h-9 items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.04] px-3 text-xs text-slate-200 hover:bg-white/[0.08]"
          >
            {open ? '收起进度表' : '展开进度表'}
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} aria-hidden="true" />
          </button>
        </div>
      </div>

      {open && (
        <div className="mt-4 space-y-3 border-t border-white/[0.08] pt-3">
          <div className="grid gap-2.5 text-xs sm:grid-cols-3">
            <div className="rounded-md border border-white/[0.07] bg-white/[0.025] p-2.5">
              <div className="text-slate-500">课程与对象</div>
              <div className="mt-1 font-semibold text-slate-100">{profile.name}</div>
              <div className="mt-0.5 text-slate-400">{profile.audience}</div>
            </div>
            <div className="rounded-md border border-white/[0.07] bg-white/[0.025] p-2.5">
              <div className="text-slate-500">学时与考核</div>
              <div className="mt-1 font-semibold text-cyan-100">{profile.creditsAndHours}</div>
              <div className="mt-0.5 text-slate-400">{profile.assessment}</div>
            </div>
            <div className="rounded-md border border-amber-300/20 bg-amber-300/[0.05] p-2.5">
              <div className="text-amber-200 font-medium">期末考查边界</div>
              <div className="mt-1 leading-5 text-amber-50/90">{profile.examBoundary}</div>
            </div>
          </div>

          <div className="grid gap-2">
            {profile.items.map((item) => (
              <div
                key={`${profile.id}-${item.chapterLabel}`}
                className={cn(
                  'flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between',
                  item.status === 'current'
                    ? 'border-cyan-300/35 bg-cyan-300/[0.07]'
                    : 'border-white/[0.07] bg-white/[0.02]',
                )}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-cyan-200">{item.chapterLabel}</span>
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-slate-300">{item.hours}</span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        item.status === 'current'
                          ? 'bg-amber-300/20 text-amber-200'
                          : item.status === 'done'
                            ? 'bg-emerald-300/15 text-emerald-200'
                            : 'bg-white/[0.06] text-slate-400',
                      )}
                    >
                      {item.status === 'current' ? '本周重点' : item.status === 'done' ? '已学完' : '后续安排'}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-medium text-slate-100">{item.title}</div>
                  <div className="mt-0.5 text-xs text-slate-400">{item.note}</div>
                </div>
                <Link
                  href={item.href}
                  className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-md border border-cyan-300/25 bg-cyan-300/[0.08] px-3 text-xs font-medium text-cyan-100 hover:bg-cyan-300/[0.16]"
                >
                  进入学习 →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function lessonNotesHrefForUnit(chapterNumber: number): string | null {
  if (chapterNumber === 2 || chapterNumber === 3 || chapterNumber === 4) {
    return `/lesson-notes?unit=${chapterNumber}`;
  }
  if (chapterNumber === 5 || chapterNumber === 6) return '/lesson-notes?unit=5';
  if (chapterNumber === 7) return '/lesson-notes?unit=6';
  return null;
}

function ChapterCard({ chapter, forceExpanded = false, defaultExpanded = false }: { chapter: KnowledgePoint; forceExpanded?: boolean; defaultExpanded?: boolean }) {
  const childPoints = getChildPoints(chapter.id);
  const chapterPoints = childPoints.length + 1;
  const resources = getResourcesByChapter(chapter.chapter);
  // 只展示有真实链接的资源，避免出现点不动的条目
  const linkedResources = resources.filter((r) => hrefForResource(r, chapter.chapter) !== null);
  const unavailableCount = resources.length - linkedResources.length;
  const availableTypes = Array.from(new Set(linkedResources.map((resource) => resourceLabels[resource.type])));
  const video = linkedResources.find((resource) => resource.type === 'video' && resource.url);
  const [showAllResources, setShowAllResources] = useState(false);
  const resourcesExpanded = forceExpanded || showAllResources;
  const visibleResources = resourcesExpanded ? linkedResources : linkedResources.slice(0, RESOURCE_PREVIEW_LIMIT);
  const nextResource = linkedResources.find((resource) => resource.type === 'slide' || resource.type === 'document')
    ?? linkedResources.find((resource) => resource.type === 'experiment' || resource.type === 'animation')
    ?? linkedResources.find((resource) => resource.type === 'quiz');
  const nextResourceHref = nextResource ? hrefForResource(nextResource, chapter.chapter) : null;
  const nextResourceOpensNewTab = nextResourceHref !== null && opensResourceInNewTab(nextResourceHref);
  const NextResourceLink = nextResourceOpensNewTab ? 'a' : Link;
  const summary = buildChapterSummary(chapter, childPoints);
  const hasQuiz = linkedResources.some((resource) => resource.type === 'quiz');
  const [showTop5, setShowTop5] = useState(false);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const top5 = childPoints.slice(0, 5);
  const isOpen = forceExpanded || expanded;

  useEffect(() => {
    const openFromHash = (): void => {
      const hash = window.location.hash;
      if (hash === `#item-${chapter.chapter}` || hash === `#chapter-${chapter.chapter}`) {
        setExpanded(true);
      }
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, [chapter.chapter]);

  return (
    <article id={`item-${chapter.chapter}`} className="glass-hover transition-all scroll-mt-24 overflow-hidden rounded-md border border-white/[0.08] bg-white/[0.035]">
      <span id={`chapter-${chapter.chapter}`} className="sr-only" />
      <div className={cn('bg-[#0c1117] p-4', isOpen && 'border-b border-white/[0.08]')}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-cyan-300/20 bg-cyan-300/[0.08] px-2 py-1 font-mono text-[11px] text-cyan-100">
            单元 {chapter.chapter}
          </span>
          <span className="rounded-md border border-white/[0.08] bg-black/20 px-2 py-1 font-mono text-xs text-slate-400">
            {chapterPoints} 个核心条目
          </span>
          <span className="rounded-md border border-white/[0.08] bg-black/20 px-2 py-1 font-mono text-xs text-slate-400">
            {linkedResources.length} 项可用资源
          </span>
          {hasQuiz && (
            <Link
              href={`/quiz?chapter=${chapter.chapter}`}
              className="inline-flex min-h-11 items-center rounded-md border border-emerald-300/25 bg-emerald-300/[0.08] px-3 py-2 font-mono text-[11px] text-emerald-200 hover:border-emerald-300/50 hover:bg-emerald-300/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200/60"
            >
              进入单元测验
            </Link>
          )}
          {(() => {
            const notesHref = lessonNotesHrefForUnit(chapter.chapter);
            if (!notesHref) return null;
            return (
              <Link
                href={notesHref}
                className="inline-flex min-h-11 items-center gap-1 rounded-md border border-amber-300/30 bg-amber-300/[0.09] px-3 py-2 font-mono text-[11px] text-amber-100 hover:border-amber-300/55 hover:bg-amber-300/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {chapter.chapter === 7 ? '第6章串口互动台' : '进入交互讲义'}
              </Link>
            );
          })()}
            </div>
            <h3 className="mt-3 text-lg font-semibold text-slate-50">{chapter.name}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">{chapter.description}</p>
          </div>
          <button
            type="button"
            aria-label={forceExpanded
              ? `平台单元${chapter.chapter}${chapter.name}搜索结果已展开`
              : `${isOpen ? '收起' : '展开'}平台单元${chapter.chapter}${chapter.name}详情`}
            aria-expanded={isOpen}
            aria-controls={`chapter-${chapter.chapter}-details`}
            disabled={forceExpanded}
            onClick={() => setExpanded((value) => !value)}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-md border border-white/[0.1] bg-white/[0.04] px-3 text-xs font-medium text-slate-200 transition hover:border-cyan-300/30 hover:bg-cyan-300/[0.07] hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60 disabled:cursor-default disabled:opacity-60"
          >
            {forceExpanded ? '搜索结果已展开' : isOpen ? '收起详情' : '展开详情'}
            <ChevronDown className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')} aria-hidden="true" />
          </button>
        </div>
      </div>

      {isOpen && (
      <div id={`chapter-${chapter.chapter}-details`} className="grid gap-4 p-4 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="min-w-0 space-y-4">
          <div>
            <h4 className="mb-2 text-sm font-semibold text-slate-100">单元概要</h4>
            <p className="text-sm leading-6 text-slate-400">{summary}</p>
            <p className="mt-2 border-l border-cyan-300/25 pl-3 text-xs leading-5 text-slate-300">
              课程主题对照：{COURSE_UNIT_ALIGNMENT[chapter.chapter]}
            </p>
          </div>

          <div>
            <h4 className="mb-2 text-sm font-semibold text-slate-100">知识点导航</h4>
            <div className="flex flex-wrap gap-2">
              {childPoints.slice(0, 8).map((point) => (
                <Link
                  key={point.id}
                  href={`/knowledge-graph?chapter=${chapter.chapter}&node=${encodeURIComponent(point.id)}`}
                  className="inline-flex min-h-11 items-center rounded-md border border-white/[0.08] bg-black/20 px-3 py-2 text-xs text-slate-300 transition hover:border-cyan-300/30 hover:bg-cyan-300/[0.08] hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60"
                >
                  {point.name}
                </Link>
              ))}
            </div>
          </div>

          {top5.length > 0 && (
            <div>
              <button
                type="button"
                aria-expanded={showTop5}
                aria-controls={`chapter-${chapter.chapter}-core-points`}
                onClick={() => setShowTop5((v) => !v)}
                className="flex min-h-11 w-full items-center justify-between rounded-md border border-white/[0.08] bg-black/20 px-3 py-2 text-sm text-slate-200 hover:border-cyan-300/30 hover:bg-cyan-300/[0.06] hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60"
              >
                <span className="font-semibold">核心知识点说明 · {top5.length} 项</span>
                <span className="font-mono text-xs text-slate-400">{showTop5 ? '收起 ▴' : '展开 ▾'}</span>
              </button>
              {showTop5 && (
                <ul id={`chapter-${chapter.chapter}-core-points`} className="mt-2 space-y-1.5">
                  {top5.map((point) => (
                    <li
                      key={point.id}
                      className="rounded-md border border-white/[0.06] bg-black/20 px-3 py-2 text-xs"
                    >
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs text-cyan-300">#{point.id}</span>
                        <Link
                          href={`/knowledge-graph?chapter=${chapter.chapter}&node=${encodeURIComponent(point.id)}`}
                          className="inline-flex min-h-11 items-center text-sm font-medium text-slate-100 hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60"
                        >
                          {point.name}
                        </Link>
                        <span className="ml-auto rounded-sm bg-white/[0.06] px-1.5 py-0.5 font-mono text-xs text-slate-400">
                          L{point.level}
                        </span>
                      </div>
                      {point.description && (
                        <p className="mt-1 leading-5 text-slate-400">{point.description}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div>
            <h4 className="mb-2 text-sm font-semibold text-slate-100">单元资源</h4>
            <p className="mb-2 text-xs leading-5 text-slate-400" aria-live="polite">
              {linkedResources.length > 0
                ? `已显示 ${visibleResources.length} / ${linkedResources.length} 项可用资源。`
                : '本单元暂未提供可打开的学习资源，可先通过知识图谱学习。'}
              {unavailableCount > 0 && `另有 ${unavailableCount} 项资源尚未提供链接，暂不可打开。`}
            </p>
            <div id={`chapter-${chapter.chapter}-resources`} className="grid gap-2 sm:grid-cols-2">
              {visibleResources.map((resource) => (
                <ResourceChip key={`${resource.type}-${resource.refId || resource.url || resource.title}`} resource={resource} chapter={chapter.chapter} />
              ))}
            </div>
            {linkedResources.length > RESOURCE_PREVIEW_LIMIT && !forceExpanded && (
              <button
                type="button"
                aria-expanded={showAllResources}
                aria-controls={`chapter-${chapter.chapter}-resources`}
                aria-label={`${showAllResources ? '收起' : '展开'}平台单元${chapter.chapter}的全部资源`}
                onClick={() => setShowAllResources((value) => !value)}
                className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-white/[0.1] bg-white/[0.04] px-3 text-xs text-slate-200 transition hover:border-cyan-300/30 hover:bg-cyan-300/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60"
              >
                {showAllResources ? '收起资源' : `查看其余 ${linkedResources.length - RESOURCE_PREVIEW_LIMIT} 项资源`}
                <ChevronDown className={cn('h-4 w-4 transition-transform', showAllResources && 'rotate-180')} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="min-w-0">
          {video?.url ? (
            <div className="glass-hover transition-all overflow-hidden rounded-md border border-white/[0.08] bg-black/25">
              <div className="flex items-center gap-2 border-b border-white/[0.08] px-3 py-2 text-xs text-slate-300">
                <PlayCircle className="h-3.5 w-3.5 text-cyan-200" />
                {video.title}
              </div>
              <iframe
                src={video.url}
                title={video.title}
                className="aspect-video w-full"
                allow="fullscreen; autoplay; clipboard-write; encrypted-media; picture-in-picture"
                loading="lazy"
              />
            </div>
          ) : (
            <div className="flex min-h-[180px] flex-col justify-center rounded-md border border-white/[0.08] bg-black/20 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <div className="chip-mark flex h-7 w-7 items-center justify-center rounded-md"><BookOpen className="h-4 w-4 text-cyan-200" /></div>
                继续学习
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {availableTypes.length > 0
                  ? `当前可用：${availableTypes.join('、')}。先阅读知识点，再选择资料或练习。`
                  : '先进入知识图谱，查看本单元的概念及其相互关系。'}
              </p>
              {nextResource && nextResourceHref && (
                <NextResourceLink
                  href={nextResourceHref}
                  target={nextResourceOpensNewTab ? '_blank' : undefined}
                  rel={nextResourceOpensNewTab ? 'noreferrer' : undefined}
                  aria-label={nextResourceOpensNewTab
                    ? `打开${resourceLabels[nextResource.type]}：${nextResource.title}，在新标签打开`
                    : undefined}
                  className="mt-3 inline-flex min-h-11 items-center gap-2 self-start rounded-md border border-cyan-300/25 bg-cyan-300/[0.08] px-3 py-2 text-xs leading-5 text-cyan-100 transition hover:bg-cyan-300/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60"
                >
                  <span>打开{resourceLabels[nextResource.type]}：{nextResource.title}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </NextResourceLink>
              )}
            </div>
          )}
        </div>
      </div>

      )}

      {isOpen && (
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.08] px-4 py-3">
        <Link href={`/knowledge-graph?chapter=${chapter.chapter}`} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-white/[0.1] bg-white/[0.04] px-3 text-xs text-slate-200 transition-all hover:border-cyan-300/30 hover:bg-cyan-300/[0.06] hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60">
          <Share2 className="h-3.5 w-3.5" />
          知识图谱
        </Link>
      </div>
      )}
    </article>
  );
}

function CourseTopicAlignmentPanel({ onSelectUnit }: { onSelectUnit: () => void }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section id="course-topic-alignment" className="mb-5 rounded-md border border-white/[0.08] bg-white/[0.035] p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">课程主题对照</h2>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            按正式教学大纲主题查找平台单元（本课程全流程采用 80C51 汇编语言，不讲授 C51 编程）。
          </p>
        </div>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="course-topic-alignment-table"
          onClick={() => setExpanded((value) => !value)}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-md border border-white/[0.1] bg-white/[0.04] px-3 text-xs text-slate-200 transition hover:border-cyan-300/30 hover:bg-cyan-300/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60"
        >
          {expanded ? '收起课程主题对照' : '查看课程主题对照'}
          <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} aria-hidden="true" />
        </button>
      </div>
      {expanded && (
        <div id="course-topic-alignment-table" className="mt-4">
          <p className="mb-3 text-xs leading-5 text-slate-400">
            依据《微控制器原理及应用技术》教学大纲表2，共48理论学时。原表章号为1—6、8—11，未列第7章；下表保留原章号。
          </p>
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[580px] text-left text-xs leading-5 text-slate-300">
              <caption className="sr-only">教学大纲章节、理论学时与平台学习位置</caption>
              <thead className="border-b border-white/[0.12] text-slate-100">
                <tr>
                  <th scope="col" className="pb-2 pr-3 font-medium">大纲主题</th>
                  <th scope="col" className="pb-2 pr-3 font-medium">理论学时</th>
                  <th scope="col" className="pb-2 pr-3 font-medium">平台位置</th>
                  <th scope="col" className="pb-2 font-medium">学习说明</th>
                </tr>
              </thead>
              <tbody>
                {COURSE_SYLLABUS_TOPICS.map((topic) => (
                  <tr key={topic.chapterNumber} className="border-b border-white/[0.06] align-top">
                    <th scope="row" className="py-2 pr-3 font-normal text-slate-200">第{topic.chapterNumber}章 {topic.name}</th>
                    <td className="py-2 pr-3">{topic.theoryHours}</td>
                    <td className="py-1 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {topic.platformUnits.map((unit) => (
                          <a
                            key={unit}
                            href={`#item-${unit}`}
                            onClick={onSelectUnit}
                            className="inline-flex min-h-11 items-center whitespace-nowrap rounded px-2 text-cyan-100 hover:bg-cyan-300/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60"
                          >
                            单元 {unit}
                          </a>
                        ))}
                      </div>
                    </td>
                    <td className="py-2">{topic.studyNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

function CourseChaptersView({
  query,
  isPublicShell,
  role,
  onClearQuery,
  courseCode,
}: {
  query: string;
  isPublicShell: boolean;
  role?: string | null;
  onClearQuery: () => void;
  courseCode: CourseCode | null;
}) {
  const isSearching = query.trim().length > 0;
  const filteredChapters = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return courseChapters;
    return courseChapters.filter((chapter) => {
      const children = getChildPoints(chapter.id).map((point) => point.name).join(' ');
      const resources = getResourcesByChapter(chapter.chapter).map((resource) => resource.title).join(' ');
      return `${chapter.name} ${chapter.description || ''} ${COURSE_UNIT_ALIGNMENT[chapter.chapter]} ${children} ${resources}`.toLowerCase().includes(q);
    });
  }, [query]);

  return (
    <div className="order-1 min-w-0 lg:order-2">
      {!isSearching && (
        <>
          <CourseUnitOverview courseCode={courseCode} />
          <SampleLessonPanel isPublicShell={isPublicShell} role={role} />
          <CourseMaterialPanel />
          <CourseTopicAlignmentPanel onSelectUnit={onClearQuery} />
        </>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <span className="chip-mark flex h-7 w-7 items-center justify-center rounded-md"><BookOpen className="h-4 w-4 text-cyan-200" /></span>
          平台单元
        </h2>
        <div className="font-mono text-xs text-slate-400">{filteredChapters.length} / {courseChapters.length} UNITS</div>
      </div>

      {!isSearching && (
        <section
          aria-label="本周主课直达"
          className="mb-5 overflow-hidden rounded-lg border border-cyan-300/25 bg-gradient-to-br from-[#0e1926] via-[#0c131d] to-[#12161e] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.28)] sm:p-5"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-300/[0.1] px-2.5 py-0.5 font-mono text-[11px] text-amber-200">
                <Zap className="h-3 w-3" aria-hidden="true" />
                {CURRENT_TEACHING_FOCUS.eyebrow}
              </div>
              <h2 className="mt-2 text-lg font-semibold text-slate-50 sm:text-xl">
                {CURRENT_TEACHING_FOCUS.title}
              </h2>
              <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-300 sm:text-sm sm:leading-6">
                {CURRENT_TEACHING_FOCUS.subtitle}
              </p>
            </div>
            <Link
              href="/lesson-notes?unit=8"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-md bg-cyan-300 px-4 text-sm font-semibold text-[#001014] transition hover:bg-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-100"
            >
              直达互动台
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <p className="mt-2.5 rounded-md border border-white/[0.08] bg-black/25 px-3 py-2 text-xs leading-5 text-slate-400">
            <span className="font-semibold text-cyan-200">双轨课号对照：</span>
            {CURRENT_TEACHING_FOCUS.dualTrackNote}
          </p>
          <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {CURRENT_TEACHING_FOCUS.actions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className={cn(
                  'group flex flex-col justify-between rounded-md border p-3 transition hover:-translate-y-0.5',
                  action.tone === 'amber'
                    ? 'border-amber-300/25 bg-amber-300/[0.06] hover:border-amber-300/50 hover:bg-amber-300/[0.11]'
                    : action.tone === 'emerald'
                      ? 'border-emerald-300/25 bg-emerald-300/[0.06] hover:border-emerald-300/50 hover:bg-emerald-300/[0.11]'
                      : 'border-cyan-300/25 bg-cyan-300/[0.06] hover:border-cyan-300/50 hover:bg-cyan-300/[0.11]',
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-slate-300">{action.badge}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-100" aria-hidden="true" />
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-slate-50">{action.title}</div>
                  <div className="mt-1 text-xs leading-5 text-slate-400">{action.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!isSearching && <DualTrackScheduleCard />}

      {filteredChapters.filter((chapter) => chapter.chapter !== 4 && chapter.chapter !== 10).length > 0 ? (
        <div className="grid gap-4">
          {filteredChapters
            .filter((chapter) => chapter.chapter !== 4 && chapter.chapter !== 10)
            .map((chapter) => (
              <ChapterCard key={chapter.id} chapter={chapter} forceExpanded={isSearching} defaultExpanded={!isPublicShell && chapter.chapter === 7} />
            ))}
        </div>
      ) : (
        <div className="rounded-md border border-white/[0.08] bg-white/[0.035] p-8 text-center sm:p-10" role="status">
          <Search className="mx-auto h-6 w-6 text-slate-500" aria-hidden="true" />
          <p className="mt-3 text-sm text-slate-300">没有找到与“{query.trim()}”匹配的单元、知识点或资源。</p>
          <button
            type="button"
            onClick={onClearQuery}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md border border-cyan-300/25 bg-cyan-300/[0.08] px-4 text-sm font-medium text-cyan-100 transition hover:bg-cyan-300/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70"
          >
            清除搜索
          </button>
        </div>
      )}

      {isSearching && (
        <div className="mt-5">
          <CourseTopicAlignmentPanel onSelectUnit={onClearQuery} />
        </div>
      )}

    </div>
  );
}

/**
 * 「心智工坊」入口卡：调用 /api/workshop/launch 换一次性 launchToken，
 * 再跳转到 51 孙延才.com 实操仿真平台完成免密登录。
 */
function WorkshopEntryCard() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.push('/workshop')}
      className="glass-hover transition-all mb-5 flex w-full items-center gap-4 rounded-md border border-violet-300/25 bg-violet-300/[0.07] p-4 text-left hover:border-violet-200/50"
    >
      <span className="chip-mark flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-violet-300/15">
        <Monitor aria-hidden="true" className="h-5 w-5 text-violet-200" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-50">
          心智工坊
          <span className="rounded border border-violet-200/30 bg-violet-200/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-violet-200">实操仿真</span>
        </span>
        <span className="mt-0.5 block text-xs leading-5 text-slate-400">
          数字孪生实验台 · 8051 编译仿真 / 3D 实板接线 / 闯关，实操计入学时积分
        </span>
      </span>
      <span className="inline-flex h-10 shrink-0 items-center gap-2 rounded-md bg-violet-300 px-4 text-sm font-semibold text-[#12081f]">
        <ArrowRight aria-hidden="true" className="h-4 w-4" />
        进入工坊
      </span>
    </button>
  );
}

export function HyperCoursesPage({ initialFilters }: HyperCoursesPageProps = {}) {
  const { user, loading: authLoading } = useAuth();
  const [courseCode, setCourseCode] = useState<CourseCode | null>(null);

  // 课程视角：按学生所在班级的 courseCode 过滤/标注大纲外内容；未登录或未分班不隔离
  useEffect(() => {
    let active = true;
    async function loadScope() {
      const token = getStoredAccessToken();
      if (!token) {
        if (active) setCourseCode(null);
        return;
      }
      try {
        const res = await fetch('/api/course-scope', { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) {
          if (active) setCourseCode(null);
          return;
        }
        const json = await res.json();
        const code = json?.data?.courseCode;
        if (active) {
          setCourseCode(code === '0872' || code === '3084' ? code : null);
        }
      } catch {
        // 保持不隔离
      }
    }
    void loadScope();
    return () => { active = false; };
  }, [user?.id]);

  const showPersonalProgress = !authLoading && user?.role === 'STUDENT';
  const [experimentCatalog, setExperimentCatalog] = useState<ExperimentConfig[]>(staticExperiments);
  // 大纲视角过滤：另一门课专属实验对本课程学生隔离；拓展实验保留（卡片上另行标注）
  const scopedExperimentCatalog = useMemo(
    () =>
      experimentCatalog.filter((exp) => {
        const tag = experimentScope(exp.id);
        if (!tag) return true;
        return visibilityFor(tag.scope, courseCode) !== 'other-course';
      }),
    [experimentCatalog, courseCode],
  );
  const [labs, setLabs] = useState<HyperExperimentCard[]>(() => buildHyperExperiments(staticExperiments, []));
  const [loading, setLoading] = useState(true);
  const [recordsError, setRecordsError] = useState<string | null>(null);
  const [recordsReloadKey, setRecordsReloadKey] = useState(0);
  const [query, setQuery] = useState(initialFilters?.query ?? '');
  const [section, setSection] = useState<SectionMode>(initialFilters?.section ?? 'chapters');
  const [view, setView] = useState<string>(isPersonalProgressView(initialFilters?.view) ? initialFilters.view : 'all');
  const [topic, setTopic] = useState(initialFilters?.topic ?? 'all');
  const [filtersReady, setFiltersReady] = useState(Boolean(initialFilters));

  useEffect(() => {
    const restoreFromUrl = (): void => {
      const params = new URLSearchParams(window.location.search);
      setSection(params.get('section') === 'labs' ? 'labs' : 'chapters');
      setQuery(params.get('q') || '');
      const requestedView = params.get('view');
      setView(
        (authLoading || showPersonalProgress) && isPersonalProgressView(requestedView)
          ? requestedView
          : 'all',
      );
      setTopic(params.get('topic') || 'all');
      setFiltersReady(true);
    };

    if (!initialFilters) restoreFromUrl();
    else setFiltersReady(true);
    window.addEventListener('popstate', restoreFromUrl);
    return () => window.removeEventListener('popstate', restoreFromUrl);
  }, [authLoading, initialFilters, showPersonalProgress]);

  useEffect(() => {
    if (!authLoading && !showPersonalProgress && isPersonalProgressView(view)) {
      setView('all');
    }
  }, [authLoading, showPersonalProgress, view]);

  useEffect(() => {
    if (!filtersReady || authLoading) return;
    const url = new URL(window.location.href);
    const setOptionalParam = (key: string, value: string, defaultValue: string): void => {
      if (!value || value === defaultValue) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    };
    const chapterParam = url.searchParams.get('chapter');
    const hasChapterContext = chapterParam !== null && /^(?:[1-9]|10)$/.test(chapterParam);
    if (chapterParam !== null && !hasChapterContext) url.searchParams.delete('chapter');
    if (section === 'chapters' && hasChapterContext) url.searchParams.set('section', 'chapters');
    else setOptionalParam('section', section, 'chapters');
    if (section !== 'chapters') url.searchParams.delete('chapter');
    setOptionalParam('q', query.trim(), '');
    setOptionalParam('view', showPersonalProgress ? view : 'all', 'all');
    setOptionalParam('topic', topic, 'all');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [authLoading, filtersReady, query, section, showPersonalProgress, topic, view]);

  // Fetch experiments from API on mount
  useEffect(() => {
    let active = true;
    async function fetchExperiments() {
      try {
        const res = await fetch('/api/experiments');
        if (!res.ok) return;
        const json = await res.json();
        if (active && json.success && Array.isArray(json.data)) {
          setExperimentCatalog(json.data);
        }
      } catch {
        // Keep static fallback on error
      }
    }
    fetchExperiments();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadRecords() {
      setLoading(true);
      setRecordsError(null);
      if (!showPersonalProgress) {
        setLabs(buildHyperExperiments(scopedExperimentCatalog, []));
        setLoading(false);
        return;
      }
      const token = getStoredAccessToken();
      if (!token) {
        setLabs(buildHyperExperiments(scopedExperimentCatalog, []));
        if (user) setRecordsError('登录凭据尚未恢复，个人实验完成状态无法确认。');
        setLoading(false);
        return;
      }
      const result = await fetchHyperJson<unknown>('/api/experiments/save', token);
      if (!active) return;
      if (!result.ok) {
        setLabs(buildHyperExperiments(scopedExperimentCatalog, []));
        setRecordsError(
          result.status === 401 || result.status === 403
            ? '登录状态已失效，个人实验完成状态无法确认。'
            : '个人实验进度读取失败；下方仅展示课程实验目录，完成状态尚未确认。',
        );
        setLoading(false);
        return;
      }
      if (!isExperimentRecordsPayload(result.data)) {
        setLabs(buildHyperExperiments(scopedExperimentCatalog, []));
        setRecordsError('个人实验进度返回格式异常；下方完成状态尚未确认。');
        setLoading(false);
        return;
      }
      setLabs(buildHyperExperiments(scopedExperimentCatalog, normalizeExperimentRecords(result.data)));
      setLoading(false);
    }
    void loadRecords();
    return () => {
      active = false;
    };
  }, [scopedExperimentCatalog, recordsReloadKey, showPersonalProgress, user?.id]);

  const topics = useMemo(() => Array.from(new Set(labs.map((lab) => lab.topic))), [labs]);
  const continueLab = useMemo(() => getContinueExperiment(labs), [labs]);

  const filteredLabs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const effectiveView = showPersonalProgress ? view : 'all';
    return labs.filter((lab) => {
      if (effectiveView === 'in-progress' && lab.state !== 'in-progress') return false;
      if (effectiveView === 'completed' && lab.state !== 'completed') return false;
      if (topic !== 'all' && lab.topic !== topic) return false;
      if (!q) return true;
      return `${lab.title} ${lab.description} ${lab.topic} ${lab.id}`.toLowerCase().includes(q);
    });
  }, [labs, query, showPersonalProgress, topic, view]);

  const isPublicShell = !user;
  const ContentLandmark: 'main' | 'div' = isPublicShell ? 'main' : 'div';

  return (
    <div
      className={cn(
        'animate-fade-in bg-[#070a0d] text-slate-100',
        isPublicShell ? 'min-h-screen' : '-m-4 min-h-[calc(100vh-3.5rem)] overflow-auto sm:-m-6',
      )}
    >
      {isPublicShell && (
        <>
          <a
            href="#main-content"
            className="fixed left-4 top-3 z-[100] inline-flex min-h-11 -translate-y-20 items-center rounded-md bg-cyan-200 px-4 text-sm font-semibold text-[#001014] shadow-xl transition-transform focus:translate-y-0 focus:outline-none focus:ring-2 focus:ring-cyan-50"
          >
            跳到主要内容
          </a>
          <PublicSiteHeader active="course" />
        </>
      )}
      <ContentLandmark
        id={isPublicShell ? 'main-content' : undefined}
        tabIndex={isPublicShell ? -1 : undefined}
        className={isPublicShell ? 'outline-none' : undefined}
      >
      <div className="border-b border-white/[0.07] bg-[#0c1117]/95 px-4 py-4 backdrop-blur-xl md:px-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-md border border-cyan-300/20 bg-cyan-300/[0.08] px-3 py-1 text-xs text-cyan-100">
              <Cpu aria-hidden="true" className="h-3.5 w-3.5" />
              MICROCONTROLLER COURSE · 80C51 · 0872 / 3084 双轨教学
            </div>
            <h1 className="heading-gradient text-2xl font-semibold tracking-tight md:text-3xl">
              {section === 'chapters' ? '课程内容' : '课程实验工作台'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              {section === 'chapters'
                ? '课程按主题组织为 10 个平台单元。单元编号与大纲章号不同，可通过课程主题对照找到授课内容。'
                : '以实验为主线组织 8051 学习内容，直接连接仿真器、知识图谱和学习进度。'}
            </p>
          </div>
          <div className="relative w-full max-w-md">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              aria-label={section === 'chapters' ? '搜索平台单元、知识点或资源' : '搜索实验、主题或编号'}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={section === 'chapters' ? '搜索单元、知识点、资源...' : '搜索实验、主题、编号...'}
              className="min-h-11 border-white/[0.09] bg-black/25 pl-10 text-slate-100 placeholder:text-slate-500 focus-visible:ring-cyan-300/70"
            />
          </div>
        </div>
      </div>

      <Link
        href="/final-prep"
        className="group relative mx-4 mt-4 flex items-center gap-3 overflow-hidden rounded-xl border border-amber-300/25 bg-gradient-to-r from-amber-300/[0.09] via-cyan-300/[0.05] to-transparent px-4 py-3 transition-colors hover:border-amber-300/45 md:mx-6"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-300/30 bg-amber-300/10 text-amber-200">
          <Flag aria-hidden="true" className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-100">期末直通 · 2026 秋备考总入口</span>
          <span className="block text-xs text-slate-400">考试结构 / 六题型攻略 / 综合30分特训 / 作图10分特训 / 期末串讲</span>
        </span>
        <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-cyan-200" />
      </Link>

      {!isPublicShell && (
        <div className="space-y-3 px-4 pt-4 md:px-6">
          {recordsError && (
            <div className="flex flex-col gap-3 rounded-md border border-amber-300/25 bg-amber-300/[0.08] px-4 py-3 text-amber-50 sm:flex-row sm:items-center" role="alert">
              <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
              <p className="min-w-0 flex-1 text-sm leading-6">{recordsError}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setRecordsReloadKey((value) => value + 1)}
                  disabled={loading}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-amber-200/25 px-3 text-sm hover:bg-amber-200/[0.08] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw aria-hidden="true" className={cn('h-4 w-4', loading && 'animate-spin')} />
                  重新读取实验进度
                </button>
                <Link href="/login?from=%2F" className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-cyan-100 hover:bg-white/[0.06]">
                  重新登录
                </Link>
              </div>
            </div>
          )}
          <NextStepBanner />
        </div>
      )}

      <div className="grid gap-5 px-4 py-5 outline-none lg:grid-cols-[240px_1fr] md:px-6">
        <MobileCourseNavigation
          topics={topics}
          chapters={courseChapters}
          activeSection={section}
          activeView={view}
          activeTopic={topic}
          setSection={setSection}
          setView={setView}
          setTopic={setTopic}
          labs={labs}
          isTeacher={user?.role === 'TEACHER' || user?.role === 'ADMIN'}
          isAuthenticated={Boolean(user)}
          showPersonalProgress={showPersonalProgress}
          courseCode={courseCode}
        />
        <CourseSideNav
          topics={topics}
          chapters={courseChapters}
          activeSection={section}
          activeView={view}
          activeTopic={topic}
          setSection={setSection}
          setView={setView}
          setTopic={setTopic}
          labs={labs}
          isTeacher={user?.role === 'TEACHER' || user?.role === 'ADMIN'}
          isAuthenticated={Boolean(user)}
          showPersonalProgress={showPersonalProgress}
          courseCode={courseCode}
        />

        {section === 'chapters' ? (
          <CourseChaptersView
            query={query}
            isPublicShell={isPublicShell}
            role={user?.role}
            onClearQuery={() => setQuery('')}
            courseCode={courseCode}
          />
        ) : (
          <div className="order-1 min-w-0 lg:order-2">
          {!isPublicShell && <WorkshopEntryCard />}
          {!WORKSHOP_PRIMARY && continueLab && (
            <Link
              href={continueLab.href}
              className="glass-hover transition-all mb-5 grid gap-4 overflow-hidden rounded-md border border-cyan-300/25 bg-cyan-300/[0.07] p-4 hover:border-cyan-200/50 md:grid-cols-[1fr_auto]"
            >
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-cyan-200">Continue · 继续上次实验</div>
                <h2 className="mt-2 text-lg font-semibold text-slate-50">{continueLab.id.toUpperCase()} · {continueLab.title}</h2>
                <p className="mt-1 text-sm text-slate-400">上次保存：{formatDate(continueLab.updatedAt)} · 状态：{continueLab.stateLabel}</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="font-mono text-2xl font-semibold text-cyan-100">{continueLab.progress ?? 0}</div>
                <span className="inline-flex h-10 items-center gap-2 rounded-md bg-cyan-300 px-4 text-sm font-semibold text-[#001014]">
                  继续 <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          )}

          {WORKSHOP_PRIMARY ? (
            <div className="rounded-md border border-slate-500/20 bg-slate-400/[0.04] p-4 text-xs leading-6 text-slate-400">
              实验实操已统一升级为上方「心智工坊」数字孪生实验台：33 套实板实验、3D 接线、闯关积分，实操时长计入学时。
              旧版 2D 仿真实验的历史记录仍保留在你的学习档案中
              （<Link href="/simulation" className="text-slate-500 underline underline-offset-2 hover:text-slate-300">查看归档</Link>）。
            </div>
          ) : (
          <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <span className="chip-mark flex h-7 w-7 items-center justify-center rounded-md"><LayoutGrid className="h-4 w-4 text-cyan-200" /></span>
              实验列表
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-200" />}
            </h2>
            <div className="font-mono text-xs text-slate-400">{filteredLabs.length} / {labs.length} ITEMS</div>
          </div>

          {filteredLabs.length > 0 ? (
            <div className="stagger-children grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredLabs.map((lab) => (
                <LabCard key={lab.id} lab={lab} showPersonalProgress={showPersonalProgress} />
              ))}
            </div>
          ) : (
            <div className="rounded-md border border-white/[0.08] bg-white/[0.035] p-8 text-center sm:p-10" role="status">
              <Search className="mx-auto h-6 w-6 text-slate-500" aria-hidden="true" />
              <p className="mt-3 text-sm text-slate-300">当前搜索与筛选条件下没有匹配的实验。</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setView('all');
                  setTopic('all');
                }}
                className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md border border-cyan-300/25 bg-cyan-300/[0.08] px-4 text-sm font-medium text-cyan-100 transition hover:bg-cyan-300/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70"
              >
                清除搜索与筛选
              </button>
            </div>
          )}
          </>
          )}
          </div>
        )}
      </div>
      </ContentLandmark>
      {isPublicShell && (
        <footer className="border-t border-white/[0.08] bg-[#080c11]">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <p className="font-medium text-slate-200">芯智育才 · 微控制器课程教学平台</p>
              <p className="mt-1">公开页展示课程结构与样板流程；个人学习记录需登录后查看。</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/welcome" className="inline-flex min-h-11 items-center rounded px-1 hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70">平台介绍</Link>
              <Link href="/privacy" className="inline-flex min-h-11 items-center rounded px-1 hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70">隐私政策</Link>
              <Link href="/terms" className="inline-flex min-h-11 items-center rounded px-1 hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70">使用条款</Link>
              <a
                href="https://beian.miit.gov.cn/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center rounded px-1 hover:text-cyan-100 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70"
              >
                黑ICP备2026016064号-1
              </a>
              <a
                href="https://beian.mps.gov.cn/#/query/webSearch?code=23011002000815"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-1 rounded px-1 hover:text-cyan-100 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70"
              >
                <img
                  src="/images/mps-beian-badge.png"
                  alt=""
                  aria-hidden="true"
                  width={14}
                  height={15}
                  className="h-[15px] w-[14px] shrink-0"
                />
                黑公网安备23011002000815号
              </a>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
