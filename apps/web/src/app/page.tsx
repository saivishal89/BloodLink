import React from 'react';
import { BloodLinkProvider } from '@/context/BloodLinkContext';
import AppShell from '@/components/AppShell';

export default function Page() {
  return (
    <BloodLinkProvider>
      <AppShell />
    </BloodLinkProvider>
  );
}
