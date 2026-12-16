import { Suspense } from 'react';
import { AlignedMockClient } from './aligned-mock-client';

export default function AlignedMockPage() {
  return (
    <Suspense>
      <AlignedMockClient />
    </Suspense>
  );
}
