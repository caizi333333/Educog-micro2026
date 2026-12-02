import { Suspense } from 'react';
import { AssignmentsClient } from './assignments-client';

export default function AssignmentsPage() {
  return (
    <Suspense>
      <AssignmentsClient />
    </Suspense>
  );
}
