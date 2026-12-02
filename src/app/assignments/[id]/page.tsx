import { Suspense } from 'react';
import { AssignmentDetailClient } from './assignment-detail-client';

export default function AssignmentDetailPage() {
  return (
    <Suspense>
      <AssignmentDetailClient />
    </Suspense>
  );
}
