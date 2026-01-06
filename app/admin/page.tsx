'use client';

import { useDashboardStats } from '@/hooks/admin/useDashboardStats';
import { useAdminContext } from '@/contexts/AdminContext';
import { StatsCard, RevenueChart, RecentOrders, ActivityFeed } from '@/components/admin/dashboard';
import { PermissionGate } from '@/components/admin/PermissionGate';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Users,
  Film,
  Calendar,
  Ticket,
  DollarSign,
  RefreshCcw,
  Mail,
  FileVideo,
  AlertCircle,
} from 'lucide-react';

export default function AdminDashboardPage() {
  const { staff, role } = useAdminContext();
  const { data: stats, isLoading, error } = useDashboardStats();

  const formatCurrency = (value: number) => {
    return `₹${(value / 100).toLocaleString('en-IN')}`;
  };

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>
          Failed to load dashboard data. Please try refreshing the page.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div>
        <h1 className="text-3xl font-bold">Welcome back{staff?.user?.full_name ? `, ${staff.user.full_name.split(' ')[0]}` : ''}!</h1>
        <p className="text-muted-foreground">
          Here&apos;s what&apos;s happening with Astra Filmfare Awards today.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          <>
            {[...Array(8)].map((_, i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <div className="space-y-3">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-8 w-16" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </>
        ) : stats ? (
          <>
            <PermissionGate permission="users.view">
              <StatsCard
                title="Total Users"
                value={stats.totals.users.toLocaleString()}
                description="Registered users"
                icon={Users}
              />
            </PermissionGate>

            <PermissionGate permission="movies.view">
              <StatsCard
                title="Movies"
                value={stats.totals.movies.toLocaleString()}
                description="In catalog"
                icon={Film}
              />
            </PermissionGate>

            <PermissionGate permission="events.view">
              <StatsCard
                title="Active Events"
                value={stats.totals.active_events.toLocaleString()}
                description={`${stats.totals.events} total events`}
                icon={Calendar}
              />
            </PermissionGate>

            <PermissionGate permission="tickets.view">
              <StatsCard
                title="Tickets Sold"
                value={stats.totals.tickets_sold.toLocaleString()}
                description="Confirmed tickets"
                icon={Ticket}
              />
            </PermissionGate>

            <PermissionGate permission="orders.view">
              <StatsCard
                title="Total Revenue"
                value={formatCurrency(stats.totals.total_revenue)}
                description="From ticket sales"
                icon={DollarSign}
              />
            </PermissionGate>

            <PermissionGate permission="refunds.view">
              <StatsCard
                title="Pending Refunds"
                value={stats.totals.pending_refunds.toLocaleString()}
                description="Awaiting processing"
                icon={RefreshCcw}
                className={stats.totals.pending_refunds > 0 ? 'border-yellow-500/50' : ''}
              />
            </PermissionGate>

            <PermissionGate permission="messages.view">
              <StatsCard
                title="Unread Messages"
                value={stats.totals.unread_messages.toLocaleString()}
                description="Contact form messages"
                icon={Mail}
                className={stats.totals.unread_messages > 0 ? 'border-primary/50' : ''}
              />
            </PermissionGate>

            <PermissionGate permission="submissions.view">
              <StatsCard
                title="Pending Submissions"
                value={stats.totals.pending_submissions.toLocaleString()}
                description="Film submissions to review"
                icon={FileVideo}
                className={stats.totals.pending_submissions > 0 ? 'border-purple-500/50' : ''}
              />
            </PermissionGate>
          </>
        ) : null}
      </div>

      {/* Charts and Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Revenue Chart */}
        <PermissionGate permission="reports.view">
          {isLoading ? (
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-60" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-[300px]" />
              </CardContent>
            </Card>
          ) : stats ? (
            <RevenueChart data={stats.revenue_chart} />
          ) : null}
        </PermissionGate>

        {/* Recent Orders */}
        <PermissionGate permission="orders.view">
          {isLoading ? (
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-60" />
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-16" />
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : stats ? (
            <RecentOrders orders={stats.recent_orders} />
          ) : null}
        </PermissionGate>
      </div>

      {/* Activity Feed */}
      <PermissionGate permission="activity.view_own">
        {isLoading ? (
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-60" />
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-16" />
                ))}
              </div>
            </CardContent>
          </Card>
        ) : stats ? (
          <ActivityFeed activities={stats.recent_activity} />
        ) : null}
      </PermissionGate>
    </div>
  );
}
