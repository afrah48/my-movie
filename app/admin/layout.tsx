'use client';

import { useState } from 'react';
import { AdminProvider } from '@/contexts/AdminContext';
import { AdminGuard } from '@/components/admin/AdminGuard';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent } from '@/components/ui/sheet';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <AdminProvider>
      <AdminGuard>
        <div className="min-h-screen bg-background flex">
          {/* Desktop Sidebar */}
          <AdminSidebar className="hidden lg:flex" />

          {/* Mobile Sidebar */}
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetContent side="left" className="p-0 w-64">
              <AdminSidebar className="border-0" />
            </SheetContent>
          </Sheet>

          {/* Main Content */}
          <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
            <AdminHeader onMenuToggle={() => setMobileMenuOpen(true)} />
            <main className="flex-1 overflow-auto p-4 lg:p-6">
              {children}
            </main>
          </div>
        </div>
      </AdminGuard>
    </AdminProvider>
  );
}
