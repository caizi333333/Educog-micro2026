# AGENTS.md

This file provides guidance to Codex (Codex.ai/code) when working with code in this repository.

## Project Overview

EduCog-Micro (芯智育才) is an AI-powered educational platform for 8051 microcontroller learning. It's a Next.js application with AI-driven features including code simulation, intelligent tutoring, and gamification.

## Development Commands

### Core Development
```bash
# Start development server (with clean restart)
npm run dev                 # Kills port 3000, removes .next, starts server on 0.0.0.0:3000

# Build and deployment
npm run build              # Production build
npm run start              # Start production server
npm run analyze            # Bundle analysis

# Code quality
npm run typecheck          # TypeScript compilation check
npm run lint               # ESLint check
npm run lint:fix           # Fix ESLint issues
npm run check              # Run both typecheck and lint
npm run check:fix          # Run typecheck and lint:fix
```

### Database Operations (Prisma)
```bash
npm run prisma:push        # Push schema changes to database
npm run prisma:migrate     # Deploy migrations
npm run prisma:seed        # Seed database with test data
npm run prisma:studio      # Open Prisma Studio GUI
npm run db:init            # Initialize database (runs custom script)
```

### Testing
```bash
npm test                   # Run all tests
npm run test:watch         # Run tests in watch mode
npm run test:coverage      # Run with coverage report
npm run test:ci            # CI test run (no watch, with coverage)
npm run test:unit          # Run unit tests only (lib, hooks)
npm run test:integration   # Run integration tests only
npm run test:api           # Run API tests only
npm run test:components    # Run component tests only
npm run test:debug         # Debug test issues (with handles detection)
npm run test:validate      # Validate test architecture
```

## Architecture Overview

### Tech Stack
- **Framework**: Next.js 15 with App Router
- **UI**: ShadCN/UI components + Tailwind CSS
- **AI**: Zhipu GLM (OpenAI-compatible chat API) via `ZhipuClient`; structured AI flow modules in `src/ai/flows/` (plain TS, no Genkit dependency)
- **Database**: SQLite (dev) / PostgreSQL (prod) with Prisma ORM
- **Authentication**: Custom JWT-based auth system
- **State Management**: Zustand for global state
- **Testing**: Jest + React Testing Library

### Key Directories

#### `/src/app/` - Next.js App Router Pages
- `api/` - API routes (auth, achievements, knowledge-graph, etc.)
- `achievements/` - Gamification system
- `ai-assistant/` - AI tutoring interface
- `simulation/` - 8051 code simulation
- `knowledge-graph/` - Interactive learning graph
- `learning-path/` - Adaptive learning paths
- `quiz/` - Assessment system

#### `/src/lib/` - Core Business Logic
- `achievements-v2.ts` - Achievement/gamification system
- `simulator.ts` - 8051 microcontroller simulation engine
- `quiz-data.ts` - Quiz questions and logic
- `experiment-config.ts` - Simulation experiments configuration
- `auth.ts` - Authentication utilities
- `prisma.ts` - Database client configuration

#### `/src/ai/` - AI Integration
- `flows/` - Structured AI flow modules (plain TS, no Genkit):
  - `ai-study-assistant.ts` - Main tutoring AI
  - `code-simulation-flow.ts` - Code analysis and simulation
  - `learning-plan-flow.ts` - Personalized learning recommendations
- `model-client.ts` - `ZhipuClient` (Zhipu GLM, OpenAI-compatible); `simple-ai-client.ts` - shared AI client wrapper
- `simple-ai-client.ts` - Simplified AI client

#### `/src/components/` - React Components
- `ui/` - ShadCN/UI base components
- `achievements/` - Achievement-related components
- `simulation/` - Simulation interface components
- `ai-assistant/` - AI tutoring components

### Database Schema (Prisma)

Key models:
- `User` - User accounts with role-based access (STUDENT, TEACHER, ADMIN)
- `UserActivity` - Learning activity tracking
- `UserExperiment` - Simulation experiment records
- `QuizAttempt` - Assessment attempts and scores
- `UserAchievement` - Gamification achievements
- `KnowledgeNode` - Knowledge graph nodes
- `LearningProgress` - Progress tracking

## Configuration Files

### TypeScript Configuration
- Strict mode enabled with specific rules relaxed for educational codebase
- Path mapping: `@/*` maps to `./src/*`
- Target ES2017 for broader compatibility

### Jest Configuration
- Uses `jsdom` environment for React component testing
- Custom module mapping for UI libraries
- Comprehensive test patterns in `src/__tests__/`
- Coverage collection configured with thresholds (currently disabled for development)

### ESLint Configuration
- Extends Next.js core web vitals
- TypeScript-specific rules for type safety
- React hooks rules enforced
- Test files ignored from linting

## Key Features Implementation

### AI Integration
- **Model access**: `ZhipuClient` (`src/ai/model-client.ts`) → Zhipu GLM via OpenAI-compatible endpoint (`ZHIPU_API_KEY`, model from `resolveZhipuModel()`)
- **Flows**: Structured AI workflow modules in `src/ai/flows/` with input/output schemas (plain TypeScript, not Genkit)
- **RAG**: Course knowledge context retrieval in `src/ai/knowledge-context.ts`
- **Experiment AI**: state-aware diagnosis `/api/ai/experiment-diagnosis`, rubric code review `/api/experiments/ai-review`, assembly anti-plagiarism in `src/lib/code-similarity.ts`

### Code Simulation Engine
- 8051 assembly code parsing and execution simulation
- Real-time visualization (LED states, waveforms, seven-segment displays)
- Fault injection system for debugging practice
- Hardware peripheral simulation

### Gamification System
- 25+ achievement categories
- Point-based progress tracking
- Real-time achievement notifications
- Progress visualization with heat maps and radar charts

### Assessment System
- Immediate feedback on quiz submissions
- Adaptive question difficulty
- Learning gap identification
- Personalized study recommendations

## Development Guidelines

### Courseware Sync SOP（备课本地 → 线上 courseware）
本地源在 `~/Drsun/备课/`（规范见 `备课/00_学习内容制作与管理规范.md`），线上拷贝在 `public/resources/course/courseware/uN/`。同步三段式：

1. **改本地源**：在 `备课/` 侧改 HTML 源文件（测验页同一份文件两态，不要改线上拷贝）
2. **跑部署脚本**：`node scripts/deploy-courseware.mjs` 重新生成线上版（自动剥 course-ui/剥 `__QUIZ_PDF_FONTS__` 字体块/exportPdf→print/横幅注入/路径重写）；`node scripts/deploy-courseware.mjs --check` 只做漂移检查不写文件，CI 口径为 `16 一致 / 0 漂移 / 0 缺失`
3. **注册+测试**：新条目在 `src/lib/lesson-notes-catalog.ts`（台账单一事实源）对应单元数组补一条（quiz 用 `kind:'quiz'`；跨目录/非 uN- 前缀文件名必须写显式 `base`）。两件配套防线必跑：
   - `npx jest src/__tests__/lib/lesson-notes-catalog.test.ts`（登记条目落盘自检）
   - `npx jest src/__tests__/lib/lesson-notes-inventory.test.ts`（磁盘全量对账：任何 html 未登记且未声明为子资源/应用直达即失败；被登记页内部链接的子页进 `COURSEWARE_SUB_RESOURCES` 并注明父页，应用内其他入口直达的进 `COURSEWARE_APP_LINKED`）
   外加 `vlayout-courseware-density`（自包含页须先列入豁免集并注明理由）

测验页成绩落库：页内身份桥已含 `POST /api/quiz/static-attempt` 钩子，提交后自动回写 `QuizAttempt`（`quizId` = `static:<文件名>`），无需页面侧额外接线。

### Authentication Flow
- JWT-based with refresh tokens
- Role-based access control (RBAC)
- Session management with database tracking
- Password hashing with bcrypt

### API Patterns
- RESTful API design in `/src/app/api/`
- Consistent error handling with standardized responses
- Request validation using Zod schemas
- Database operations through Prisma client

### Component Architecture
- Server Components for data fetching
- Client Components for interactivity
- Custom hooks for state management
- ShadCN/UI for consistent design system

### Testing Strategy
- Unit tests for utility functions and hooks
- Integration tests for API endpoints
- Component tests for UI interactions
- Mock data and test helpers in `src/__tests__/utils/`

## Environment Variables Required
```bash
DATABASE_URL=              # Database connection string
JWT_SECRET=               # JWT signing secret
NEXTAUTH_SECRET=         # Next.js auth secret
ZHIPU_API_KEY=          # Zhipu GLM API key (OpenAI-compatible endpoint)
```

## Performance Optimizations
- Bundle splitting configured in Next.js config
- Image optimization for remote patterns
- Webpack optimizations for development hot reload
- Route-based code splitting
- Component lazy loading where appropriate

## Security Considerations
- Input validation on all API endpoints
- SQL injection prevention via Prisma
- XSS protection with proper escaping
- CORS headers configured
- Rate limiting implemented for API routes
- User data anonymization with SHA-256 hashing
## 期末清理与本地数据库决策（2026-12-10）

### 环境关键坑（已踩过，勿再踩）
- `.env.development.local` 在 Next.js dev 模式优先级**高于** `.env.local`。该文件曾指向已停用的本机 docker postgres(127.0.0.1)，导致登录挂死 6~19s。2026-12-10 已改指 Neon 应急。
- Neon 在新加坡(ap-southeast-1)，本机(国内家宽+代理)直连延迟 6~19s 且偶发 `connection Closed`——**生产无此问题**(云端互连 ~2.9s)，生产保持 Neon 不动。
- 演示账号密码已重置，见 `.env.local`/`.env.development.local` 的 INIT_*_PASSWORD 值，勿提交到 git。

### 已定决策
- **本地开发库迁到 NAS postgres**（NAS 常开，Mac 不可能常开）；用 pg_dump 从 Neon 导数据灌入。
- 迁移后把 `.env.development.local` 的 DATABASE_URL 指向 NAS。
- 流程纪律：本地(NAS库)测试 → 云端测试 → 内测通过再上线同步。
- 期末清理已提交 commit（exam-scope 过滤+/final-prep 期末直通+模拟卷 v3 超纲清零+泄题修复），**未部署**。

### 期末清理遗留缺口（2026-12-11 复核）
1. ~~learning-path 未接 exam-scope 过滤~~ 已完成上线
2. ~~295 道题缺 explanation~~ 考纲内 236 题已全部补齐并人工事实审查(管线在 scripts/quiz-explanations/)；拓展 59 题期末后补
3. ~~无 0872 班真实账号~~ 用户确认账号已存在，无需新建
4. 综合测评题量缩水至 12 题(考纲过滤副作用)，非阻断
5. final-prep 文案"未登录可浏览"与实际登录墙不一致，待用户裁量

## 出题与复习材料设计原则（教师钦定，2026-12-11，永久有效）

> "出题不要原题，但是原理要相通……押不准，但是要给他们足够的支撑。"

1. **绝不出真题原题**——平台一切练习题、模拟卷、串讲示例、特训计算器例题，禁止与正式试卷题目相同或仅做表面改写。技术防线：`exam-leak-guard` 测试（题库题干 24 字窗口全平台扫描），命中即构建失败。
2. **原理必须相通**——每道练习题必须对应明确的教学大纲考点，与真题共享同一原理、同一解题路径、同一能力要求；只允许替换表面参数、数值、情境（例：真题 2s 方波 → 练习 200ms；真题 IN19/IN45 → 练习 IN27/IN50）。
3. **覆盖式支撑，而非押题式**——平台服务多个班级，教师并非所有班级试卷的命题人，**无法预知具体题目**。因此复习支撑策略是：考纲内考点全覆盖（53 个二级知识点各 ≥3 题有测试强制）+ 每章考核点串讲写透 + 原理吃透，让学生"见到任何题都知道考的是什么"，而不是赌中具体题目。
4. **原则上不出判断题**（2026-12-11 政策）——猜测率五成、区分度差。复习题、模拟卷、题库一律不出现「正确/错误」两选项格式；骨架上原判断题 15 分并入单选（单选 15→30 题）。技术防线：final-objective-sample 测试断言全库零判断格式题目；既有判断题一律改写为四选一单选（首批 16 题已改写入库）。
5. **话语体系合规**——对外呈现一律用课程目标(CO1~CO5)/教学大纲/考核点语言；禁止"押题""画重点""本班高频""分值区间"等指向具体试卷的表述（2026-12-11 已清理一轮）。
6. **新题生成纪律**（含 AI 管线 scripts/quiz-explanations/）：生成后必须人工事实审查——SFR 位定义、中断向量地址、堆栈方向、共阴共阳电平、计算类数值是 AI 高发错误区，历史干预率约 15%。
