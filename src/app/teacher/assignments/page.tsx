import { Suspense } from 'react';
import { TeacherAssignmentsClient } from './teacher-assignments-client';

export default function TeacherAssignmentsPage() {
  return (
    <Suspense>
      <TeacherAssignmentsClient />
    </Suspense>
  );
}
