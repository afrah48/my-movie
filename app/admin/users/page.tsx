'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { AdminGuard, DataTable } from '@/components/admin';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Users, MoreHorizontal, Search, X, Eye, Mail, Phone, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';

interface User {
  id: string;
  email: string | null;
  phone: string | null;
  full_name: string | null;
  avatar_url: string | null;
  phone_verified: boolean;
  created_at: string;
  ticket_count?: number;
  total_spent?: number;
}

const columns = [
  {
    key: 'full_name',
    header: 'User',
    cell: (user: User) => (
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
          {user.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.full_name || 'User'}
              className="w-10 h-10 rounded-full object-cover"
            />
          ) : (
            <Users className="h-5 w-5 text-muted-foreground" />
          )}
        </div>
        <div>
          <p className="font-medium">{user.full_name || 'No name'}</p>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {user.phone_verified && (
              <CheckCircle className="h-3 w-3 text-green-500" />
            )}
            <span>{user.phone || user.email || 'No contact'}</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    key: 'email',
    header: 'Contact',
    cell: (user: User) => (
      <div className="space-y-1">
        {user.email && (
          <p className="flex items-center gap-1 text-sm">
            <Mail className="h-3 w-3" />
            {user.email}
          </p>
        )}
        {user.phone && (
          <p className="flex items-center gap-1 text-sm">
            <Phone className="h-3 w-3" />
            {user.phone}
          </p>
        )}
      </div>
    ),
  },
  {
    key: 'ticket_count',
    header: 'Tickets',
    cell: (user: User) => (
      <span className="font-medium">{user.ticket_count || 0}</span>
    ),
  },
  {
    key: 'total_spent',
    header: 'Total Spent',
    cell: (user: User) => (
      <span className="font-medium">₹{(user.total_spent || 0).toLocaleString()}</span>
    ),
  },
  {
    key: 'phone_verified',
    header: 'Status',
    cell: (user: User) => (
      <Badge variant={user.phone_verified ? 'default' : 'secondary'}>
        {user.phone_verified ? 'Verified' : 'Unverified'}
      </Badge>
    ),
  },
  {
    key: 'created_at',
    header: 'Joined',
    cell: (user: User) => format(new Date(user.created_at), 'MMM d, yyyy'),
  },
];

export default function UsersPage() {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', search, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
      });
      if (search) params.append('search', search);

      const res = await fetch(`/api/admin/users?${params}`, {
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
      if (!res.ok) throw new Error('Failed to fetch users');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  const renderActions = (user: User) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => {
            setSelectedUser(user);
            setViewDialogOpen(true);
          }}
        >
          <Eye className="h-4 w-4 mr-2" />
          View Profile
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <AdminGuard requiredPermission="users.view">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Users</h1>
            <p className="text-muted-foreground">
              View registered users and their activity
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, phone..."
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
        </div>

        {/* Data Table */}
        <DataTable
          data={data?.data || []}
          columns={[...columns, {
            key: 'actions',
            header: 'Actions',
            cell: renderActions,
          }]}
          isLoading={isLoading}
          pagination={data?.pagination}
          onPageChange={setPage}
        />

        {/* View User Dialog */}
        <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>User Profile</DialogTitle>
            </DialogHeader>
            {selectedUser && (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                    {selectedUser.avatar_url ? (
                      <img
                        src={selectedUser.avatar_url}
                        alt={selectedUser.full_name || 'User'}
                        className="w-16 h-16 rounded-full object-cover"
                      />
                    ) : (
                      <Users className="h-8 w-8 text-muted-foreground" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">{selectedUser.full_name || 'No name'}</h3>
                    <Badge variant={selectedUser.phone_verified ? 'default' : 'secondary'}>
                      {selectedUser.phone_verified ? 'Verified' : 'Unverified'}
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  {selectedUser.email && (
                    <div className="col-span-2">
                      <p className="text-muted-foreground">Email</p>
                      <p className="font-medium">{selectedUser.email}</p>
                    </div>
                  )}
                  {selectedUser.phone && (
                    <div className="col-span-2">
                      <p className="text-muted-foreground">Phone</p>
                      <p className="font-medium">{selectedUser.phone}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-muted-foreground">Total Tickets</p>
                    <p className="font-medium">{selectedUser.ticket_count || 0}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Total Spent</p>
                    <p className="font-medium">₹{(selectedUser.total_spent || 0).toLocaleString()}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-muted-foreground">Member Since</p>
                    <p className="font-medium">
                      {format(new Date(selectedUser.created_at), 'MMMM d, yyyy')}
                    </p>
                  </div>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setViewDialogOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminGuard>
  );
}
