import { Suspense } from 'react';
import { CoreCourseMindmapView } from '@/components/knowledge-graph/CoreCourseMindmapView';

export const metadata = {
  title: '80C51 全课程贯穿式核心知识导图 · 芯智育才',
  description:
    '面向 0872 智工与 3084 机电的 80C51 纯汇编全课程贯穿式思维导图，聚焦重点、难点、真题考点与桂航“航天品质”课程思政。',
};

export default function CourseMapPage() {
  return (
    <div className="-m-4 min-h-[calc(100vh-3.5rem)] overflow-auto bg-[#070a0d] px-4 py-5 text-slate-100 sm:-m-6 md:px-6">
      <div className="mx-auto w-full max-w-[1600px]">
        <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">正在加载全课程核心知识导图...</div>}>
          <CoreCourseMindmapView />
        </Suspense>
      </div>
    </div>
  );
}
