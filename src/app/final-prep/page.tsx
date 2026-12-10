import { Suspense } from 'react';
import { FinalPrepClient } from './final-prep-client';

export default function FinalPrepPage() {
  return (
    <Suspense>
      <FinalPrepClient />
    </Suspense>
  );
}
