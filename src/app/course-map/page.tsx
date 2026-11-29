import { Suspense } from 'react';
import { CoreCourseMindmapView } from '@/components/knowledge-graph/CoreCourseMindmapView';

export const metadata = {
  title: '80C51 全课程贯穿式核心知识导图 · 芯智育才',
  description:
    '面向 0872 智工与 3084 机电的 80C51 纯汇编全课程贯穿式思维导图，聚焦重点、难点、真题考点与桂航“航天品质”课程思政。',
};

export default function CourseMapPage() {
  return (
    <main className="mx-auto w-full max-w-[1600px] px-3 py-4 sm:px-5 sm:py-5">
      <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">正在加载全课程核心知识导图...</div>}>
        <CoreCourseMindmapView />
      </Suspense>
    </main>
  );
}
