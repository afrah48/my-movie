'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { AdminGuard, DataTable } from '@/components/admin';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { History, Search, X, Plus, Edit, Trash2, Eye, LogIn, LogOut, RefreshCcw } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';

interface Activity {
  id: string;
  staff_id: string;
  user_id: string;
  action_type: 'create' | 'update' | 'delete' | 'view' | 'login' | 'logout' | 'other';
  entity_type: string;
  entity_id: string | null;
  entity_name: string | null;
  changes_summary: string | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  // Joined
  staff?: {
    user: {
      full_name: string | null;
      email: string | null;
    };
    role: string;
  };
}

const actionIcons: Record<string, React.ReactNode> = {
  create: <Plus className="h-4 w-4 text-green-500" />,
  update: <Edit className="h-4 w-4 text-blue-500" />,
  delete: <Trash2 className="h-4 w-4 text-red-500" />,
  view: <Eye className="h-4 w-4 text-gray-500" />,
  login: <LogIn className="h-4 w-4 text-purple-500" />,
  logout: <LogOut className="h-4 w-4 text-gray-500" />,
  other: <RefreshCcw className="h-4 w-4 text-gray-500" />,
};

const actionColors: Record<string, string> = {
  create: 'bg-green-500/10 text-green-600 border-green-500/20',
  update: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  delete: 'bg-red-500/10 text-red-600 border-red-500/20',
  view: 'bg-gray-500/10 text-gray-600 border-gray-500/20',
  login: 'bg-purple-500/10 text-purple-600 border-purple-500/20',
  logout: 'bg-gray-500/10 text-gray-600 border-gray-500/20',
  other: 'bg-gray-500/10 text-gray-600 border-gray-500/20',
};

const columns = [
  {
    key: 'action_type',
    header: 'Action',
    cell: (activity: Activity) => (
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-muted">
          {actionIcons[activity.action_type] || actionIcons.other}
        </div>
        <div>
          <p className="font-medium capitalize">{activity.action_type}</p>
          <p className="text-sm text-muted-foreground capitalize">
            {activity.entity_type}
          </p>
        </div>
      </div>
    ),
  },
  {
    key: 'staff',
    header: 'Staff Member',
    cell: (activity: Activity) => (
      <div>
        <p className="font-medium">
          {activity.staff?.user?.full_name || activity.staff?.user?.email || 'Unknown'}
        </p>
        <Badge variant="outline" className="text-xs capitalize">
          {activity.staff?.role?.replace('_', ' ') || 'Unknown'}
        </Badge>
      </div>
    ),
  },
  {
    key: 'changes_summary',
    header: 'Details',
    cell: (activity: Activity) => (
      <div className="max-w-md">
        <p className="text-sm line-clamp-2">
          {activity.changes_summary || activity.entity_name || '-'}
        </p>
      </div>
    ),
  },
  {
    key: 'created_at',
    header: 'Time',
    cell: (activity: Activity) => (
      <div className="text-sm">
        <p>{format(new Date(activity.created_at), 'MMM d, yyyy')}</p>
        <p className="text-muted-foreground">
          {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
        </p>
      </div>
    ),
  },
];

export default function ActivityPage() {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-activity', search, actionFilter, entityFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '20',
      });
      if (search) params.append('search', search);
      if (actionFilter !== 'all') params.append('action_type', actionFilter);
      if (entityFilter !== 'all') params.append('entity_type', entityFilter);

      const res = await fetch(`/api/admin/activity?${params}`, {
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
      if (!res.ok) throw new Error('Failed to fetch activity');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  return (
    <AdminGuard requiredPermission="activity.view_all">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Activity Log</h1>
            <p className="text-muted-foreground">
              Track all admin actions and changes
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search activity..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-10"
            />
            {search && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6"
                onClick={() => setSearch('')}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
          <Select
            value={actionFilter}
            onValueChange={(v) => {
              setActionFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              <SelectItem value="create">Create</SelectItem>
              <SelectItem value="update">Update</SelectItem>
              <SelectItem value="delete">Delete</SelectItem>
              <SelectItem value="view">View</SelectItem>
              <SelectItem value="login">Login</SelectItem>
              <SelectItem value="logout">Logout</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={entityFilter}
            onValueChange={(v) => {
              setEntityFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Entity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Entities</SelectItem>
              <SelectItem value="staff">Staff</SelectItem>
              <SelectItem value="movie">Movies</SelectItem>
              <SelectItem value="event">Events</SelectItem>
              <SelectItem value="news">News</SelectItem>
              <SelectItem value="ticket">Tickets</SelectItem>
              <SelectItem value="order">Orders</SelectItem>
              <SelectItem value="refund">Refunds</SelectItem>
              <SelectItem value="user">Users</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Data Table */}
        <DataTable
          data={data?.data || []}
          columns={columns}
          isLoading={isLoading}
          pagination={data?.pagination}
          onPageChange={setPage}
        />
      </div>
    </AdminGuard>
  );
}
