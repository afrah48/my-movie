'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { AdminGuard } from '@/components/admin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format, subDays, startOfMonth, endOfMonth } from 'date-fns';
import { 
  BarChart3,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Ticket,
  Users,
  Calendar,
  Download,
  FileText,
  Loader2
} from 'lucide-react';

interface SalesReport {
  total_revenue: number;
  total_orders: number;
  total_tickets: number;
  average_order_value: number;
  revenue_change: number;
  orders_change: number;
}

interface DateRangeReport {
  date: string;
  revenue: number;
  orders: number;
  tickets: number;
}

interface EventReport {
  event_id: string;
  event_title: string;
  tickets_sold: number;
  revenue: number;
  capacity: number;
  occupancy_rate: number;
}

export default function ReportsPage() {
  const { session } = useAuth();
  const [dateRange, setDateRange] = useState<'7d' | '30d' | 'month' | 'custom'>('30d');
  const [startDate, setStartDate] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [activeTab, setActiveTab] = useState<'overview' | 'sales' | 'events'>('overview');

  const getDateRange = () => {
    const today = new Date();
    switch (dateRange) {
      case '7d':
        return { start: subDays(today, 7), end: today };
      case '30d':
        return { start: subDays(today, 30), end: today };
      case 'month':
        return { start: startOfMonth(today), end: endOfMonth(today) };
      case 'custom':
        return { start: new Date(startDate), end: new Date(endDate) };
      default:
        return { start: subDays(today, 30), end: today };
    }
  };

  const { start, end } = getDateRange();

  // Fetch sales report
  const { data: salesData, isLoading: salesLoading } = useQuery({
    queryKey: ['admin-reports-sales', format(start, 'yyyy-MM-dd'), format(end, 'yyyy-MM-dd')],
    queryFn: async () => {
      const params = new URLSearchParams({
        start_date: format(start, 'yyyy-MM-dd'),
        end_date: format(end, 'yyyy-MM-dd'),
      });
      
      const res = await fetch(`/api/admin/reports/sales?${params}`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch sales report');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  // Fetch daily report
  const { data: dailyData, isLoading: dailyLoading } = useQuery({
    queryKey: ['admin-reports-daily', format(start, 'yyyy-MM-dd'), format(end, 'yyyy-MM-dd')],
    queryFn: async () => {
      const params = new URLSearchParams({
        start_date: format(start, 'yyyy-MM-dd'),
        end_date: format(end, 'yyyy-MM-dd'),
      });
      
      const res = await fetch(`/api/admin/reports/daily?${params}`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch daily report');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  // Fetch event report
  const { data: eventData, isLoading: eventLoading } = useQuery({
    queryKey: ['admin-reports-events', format(start, 'yyyy-MM-dd'), format(end, 'yyyy-MM-dd')],
    queryFn: async () => {
      const params = new URLSearchParams({
        start_date: format(start, 'yyyy-MM-dd'),
        end_date: format(end, 'yyyy-MM-dd'),
      });
      
      const res = await fetch(`/api/admin/reports/events?${params}`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch event report');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  const sales: SalesReport = salesData?.data || {
    total_revenue: 0,
    total_orders: 0,
    total_tickets: 0,
    average_order_value: 0,
    revenue_change: 0,
    orders_change: 0,
  };
  const daily: DateRangeReport[] = dailyData?.data || [];
  const events: EventReport[] = eventData?.data || [];

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };

  const handleExport = async (reportType: string) => {
    try {
      const params = new URLSearchParams({
        start_date: format(start, 'yyyy-MM-dd'),
        end_date: format(end, 'yyyy-MM-dd'),
        format: 'csv',
      });
      
      const res = await fetch(`/api/admin/reports/${reportType}/export?${params}`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      
      if (!res.ok) throw new Error('Failed to export report');
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${reportType}_report_${format(new Date(), 'yyyy-MM-dd')}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Export error:', error);
    }
  };

  return (
    <AdminGuard requiredPermission="reports.view">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <BarChart3 className="h-8 w-8" />
              Reports & Analytics
            </h1>
            <p className="text-muted-foreground">
              View sales reports and analytics
            </p>
          </div>
          <Button variant="outline" onClick={() => handleExport('sales')}>
            <Download className="h-4 w-4 mr-2" />
            Export Report
          </Button>
        </div>

        {/* Date Range Selector */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-end gap-4">
              <div className="space-y-2">
                <Label>Date Range</Label>
                <Select value={dateRange} onValueChange={(v: any) => setDateRange(v)}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7d">Last 7 Days</SelectItem>
                    <SelectItem value="30d">Last 30 Days</SelectItem>
                    <SelectItem value="month">This Month</SelectItem>
                    <SelectItem value="custom">Custom Range</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {dateRange === 'custom' && (
                <>
                  <div className="space-y-2">
                    <Label>Start Date</Label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>End Date</Label>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                </>
              )}
              <div className="text-sm text-muted-foreground">
                {format(start, 'MMM dd, yyyy')} - {format(end, 'MMM dd, yyyy')}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Overview Stats */}
        <div className="grid grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Total Revenue
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(sales.total_revenue)}</div>
              <div className={`text-xs flex items-center gap-1 ${sales.revenue_change >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                {sales.revenue_change >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {Math.abs(sales.revenue_change).toFixed(1)}% from previous period
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Total Orders
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{sales.total_orders}</div>
              <div className={`text-xs flex items-center gap-1 ${sales.orders_change >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                {sales.orders_change >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {Math.abs(sales.orders_change).toFixed(1)}% from previous period
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Ticket className="h-4 w-4" />
                Tickets Sold
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{sales.total_tickets}</div>
              <div className="text-xs text-muted-foreground">
                Total tickets in period
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Users className="h-4 w-4" />
                Avg Order Value
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(sales.average_order_value)}</div>
              <div className="text-xs text-muted-foreground">
                Per order average
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Detailed Reports */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
          <TabsList>
            <TabsTrigger value="overview">Daily Breakdown</TabsTrigger>
            <TabsTrigger value="events">Event Performance</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Daily Sales</CardTitle>
                <CardDescription>Revenue and orders by day</CardDescription>
              </CardHeader>
              <CardContent>
                {dailyLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : daily.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No data for this period
                  </div>
                ) : (
                  <div className="space-y-2">
                    {/* Simple bar chart representation */}
                    <div className="h-64 flex items-end gap-1">
                      {daily.map((day, i) => {
                        const maxRevenue = Math.max(...daily.map((d) => d.revenue));
                        const height = maxRevenue > 0 ? (day.revenue / maxRevenue) * 100 : 0;
                        return (
                          <div
                            key={i}
                            className="flex-1 flex flex-col items-center gap-1"
                            title={`${format(new Date(day.date), 'MMM dd')}: ${formatCurrency(day.revenue)}`}
                          >
                            <div
                              className="w-full bg-primary rounded-t transition-all hover:bg-primary/80"
                              style={{ height: `${height}%`, minHeight: day.revenue > 0 ? '4px' : '0' }}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{format(new Date(daily[0]?.date || start), 'MMM dd')}</span>
                      <span>{format(new Date(daily[daily.length - 1]?.date || end), 'MMM dd')}</span>
                    </div>
                    {/* Summary table */}
                    <div className="mt-6 border rounded-lg overflow-hidden">
                      <table className="w-full text-sm">
                        <thead className="bg-muted">
                          <tr>
                            <th className="text-left p-3">Date</th>
                            <th className="text-right p-3">Orders</th>
                            <th className="text-right p-3">Tickets</th>
                            <th className="text-right p-3">Revenue</th>
                          </tr>
                        </thead>
                        <tbody>
                          {daily.slice(0, 10).map((day, i) => (
                            <tr key={i} className="border-t">
                              <td className="p-3">{format(new Date(day.date), 'MMM dd, yyyy')}</td>
                              <td className="p-3 text-right">{day.orders}</td>
                              <td className="p-3 text-right">{day.tickets}</td>
                              <td className="p-3 text-right font-medium">{formatCurrency(day.revenue)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="events" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Event Performance</CardTitle>
                <CardDescription>Ticket sales and revenue by event</CardDescription>
              </CardHeader>
              <CardContent>
                {eventLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : events.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No event data for this period
                  </div>
                ) : (
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="text-left p-3">Event</th>
                          <th className="text-right p-3">Tickets Sold</th>
                          <th className="text-right p-3">Capacity</th>
                          <th className="text-right p-3">Occupancy</th>
                          <th className="text-right p-3">Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {events.map((event, i) => (
                          <tr key={i} className="border-t">
                            <td className="p-3 font-medium">{event.event_title}</td>
                            <td className="p-3 text-right">{event.tickets_sold}</td>
                            <td className="p-3 text-right">{event.capacity}</td>
                            <td className="p-3 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-primary rounded-full"
                                    style={{ width: `${event.occupancy_rate * 100}%` }}
                                  />
                                </div>
                                <span>{Math.round(event.occupancy_rate * 100)}%</span>
                              </div>
                            </td>
                            <td className="p-3 text-right font-medium">{formatCurrency(event.revenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AdminGuard>
  );
}
