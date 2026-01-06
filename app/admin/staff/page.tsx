'use client';

import { useState } from 'react';
import { useAdminStaff, useRemoveStaff } from '@/hooks/admin/useAdminStaff';
import { usePermissions } from '@/hooks/admin/usePermissions';
import { DataTable } from '@/components/admin/DataTable';
import { PermissionGate } from '@/components/admin/PermissionGate';
import { AddStaffDialog } from '@/components/admin/staff/AddStaffDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Plus, MoreHorizontal, Pencil, UserX, Shield, Calendar, Film, Ticket, Star, FileVideo } from 'lucide-react';
import type { AdminStaff, StaffRole, StaffStatus } from '@/types/admin';
import { ROLE_CONFIG, STATUS_CONFIG } from '@/types/admin';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';

const roleIcons: Record<StaffRole, React.ComponentType<{ className?: string }>> = {
  super_admin: Shield,
  event_manager: Calendar,
  content_team: Film,
  ticketing_team: Ticket,
  jury: Star,
  submission_team: FileVideo,
};

export default function AdminStaffPage() {
  const { can } = usePermissions();
  const [activeTab, setActiveTab] = useState<StaffStatus | 'all'>('active');
  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    search: '',
    role: undefined as StaffRole | undefined,
    status: 'active' as StaffStatus,
  });
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [removeDialog, setRemoveDialog] = useState<{ id: string; name: string } | null>(null);
  const [removeReason, setRemoveReason] = useState('');

  const { data, isLoading } = useAdminStaff({
    ...filters,
    role: filters.role || undefined,
    status: activeTab === 'all' ? undefined : activeTab,
  });
  const removeStaff = useRemoveStaff();

  const handleTabChange = (value: string) => {
    setActiveTab(value as StaffStatus | 'all');
    setFilters(prev => ({ ...prev, page: 1 }));
  };

  const handleRemove = async () => {
    if (removeDialog) {
      await removeStaff.mutateAsync({ id: removeDialog.id, reason: removeReason });
      setRemoveDialog(null);
      setRemoveReason('');
    }
  };

  const getInitials = (name: string | null | undefined) => {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getRoleBadgeClass = (role: StaffRole) => {
    const config = ROLE_CONFIG[role];
    switch (config.color) {
      case 'red': return 'bg-red-500/10 text-red-500 border-red-500/20';
      case 'orange': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
      case 'yellow': return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
      case 'green': return 'bg-green-500/10 text-green-500 border-green-500/20';
      case 'blue': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case 'purple': return 'bg-purple-500/10 text-purple-500 border-purple-500/20';
      default: return '';
    }
  };

  const columns = [
    {
      key: 'user',
      header: 'Staff Member',
      cell: (staff: AdminStaff) => (
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10">
            <AvatarImage src={staff.user?.avatar_url || undefined} />
            <AvatarFallback className="bg-primary/10 text-primary">
              {getInitials(staff.user?.full_name)}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium">{staff.user?.full_name || 'Unknown'}</p>
            <p className="text-sm text-muted-foreground">{staff.user?.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      cell: (staff: AdminStaff) => {
        const RoleIcon = roleIcons[staff.role];
        return (
          <Badge variant="outline" className={getRoleBadgeClass(staff.role)}>
            <RoleIcon className="h-3 w-3 mr-1" />
            {ROLE_CONFIG[staff.role].label}
          </Badge>
        );
      },
    },
    {
      key: 'department',
      header: 'Department',
      cell: (staff: AdminStaff) => (
        <div>
          <p className="text-sm">{staff.department || '-'}</p>
          {staff.job_title && (
            <p className="text-xs text-muted-foreground">{staff.job_title}</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (staff: AdminStaff) => {
        const statusConfig = STATUS_CONFIG[staff.status];
        return (
          <Badge variant="outline" className={`
            ${statusConfig.color === 'green' ? 'border-green-500/50 text-green-500' : ''}
            ${statusConfig.color === 'gray' ? 'border-gray-500/50 text-gray-500' : ''}
            ${statusConfig.color === 'red' ? 'border-red-500/50 text-red-500' : ''}
            ${statusConfig.color === 'yellow' ? 'border-yellow-500/50 text-yellow-500' : ''}
          `}>
            {statusConfig.label}
          </Badge>
        );
      },
    },
    {
      key: 'last_activity',
      header: 'Last Active',
      cell: (staff: AdminStaff) => (
        <span className="text-sm text-muted-foreground">
          {staff.last_activity_at
            ? formatDistanceToNow(new Date(staff.last_activity_at), { addSuffix: true })
            : 'Never'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (staff: AdminStaff) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {can('staff.update') && (
              <DropdownMenuItem asChild>
                <Link href={`/admin/staff/${staff.id}`}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </Link>
              </DropdownMenuItem>
            )}
            {can('staff.remove') && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={() => setRemoveDialog({ 
                    id: staff.id, 
                    name: staff.user?.full_name || staff.user?.email || 'this staff member' 
                  })}
                >
                  <UserX className="mr-2 h-4 w-4" />
                  Remove
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Staff Management</h1>
          <p className="text-muted-foreground">Manage admin panel access and permissions</p>
        </div>
        <PermissionGate permission="staff.create">
          <Button onClick={() => setIsAddDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Staff
          </Button>
        </PermissionGate>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="suspended">Suspended</TabsTrigger>
            <TabsTrigger value="inactive">Removed</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>

          {/* Role Filter */}
          <Select
            value={filters.role || 'all'}
            onValueChange={(value) =>
              setFilters((prev) => ({
                ...prev,
                role: value === 'all' ? undefined : value as StaffRole,
                page: 1,
              }))
            }
          >
            <SelectTrigger className="w-48">
              <SelectValue placeholder="All roles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              {Object.entries(ROLE_CONFIG).map(([role, config]) => (
                <SelectItem key={role} value={role}>
                  {config.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <TabsContent value={activeTab} className="mt-6">
          <DataTable
            columns={columns}
            data={data?.data || []}
            pagination={data?.pagination}
            isLoading={isLoading}
            searchPlaceholder="Search staff..."
            onSearch={(search) => setFilters((prev) => ({ ...prev, search, page: 1 }))}
            onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
            onLimitChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
            emptyMessage="No staff members found"
          />
        </TabsContent>
      </Tabs>

      {/* Add Staff Dialog */}
      <AddStaffDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
      />

      {/* Remove Confirmation */}
      <AlertDialog open={!!removeDialog} onOpenChange={() => setRemoveDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Staff Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove {removeDialog?.name}? They will lose admin panel access.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Label htmlFor="reason">Reason (optional)</Label>
            <Textarea
              id="reason"
              placeholder="Enter reason for removal..."
              value={removeReason}
              onChange={(e) => setRemoveReason(e.target.value)}
              className="mt-2"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setRemoveReason('')}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemove}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
