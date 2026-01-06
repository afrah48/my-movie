'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { AdminGuard, DataTable, PermissionGate } from '@/components/admin';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { Ticket, MoreHorizontal, Search, X, QrCode, Ban, CheckCircle, Eye, Download } from 'lucide-react';
import { format } from 'date-fns';

interface TicketItem {
  id: string;
  ticket_code: string;
  user_id: string;
  event_id: string;
  order_id: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
  status: 'active' | 'used' | 'cancelled' | 'refunded' | 'expired';
  check_in_time: string | null;
  qr_code: string | null;
  seat_info: string | null;
  created_at: string;
  updated_at: string;
  // Joined
  event?: {
    id: string;
    title: string;
    event_date: string;
    venue: string | null;
  };
  user?: {
    email: string | null;
    phone: string | null;
    full_name: string | null;
  };
}

const statusColors: Record<string, string> = {
  active: 'bg-green-500/10 text-green-600 border-green-500/20',
  used: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  cancelled: 'bg-red-500/10 text-red-600 border-red-500/20',
  refunded: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  expired: 'bg-gray-500/10 text-gray-600 border-gray-500/20',
};

const columns = [
  {
    key: 'ticket_code',
    header: 'Ticket',
    cell: (ticket: TicketItem) => (
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-muted">
          <Ticket className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="font-mono font-medium">{ticket.ticket_code}</p>
          <p className="text-sm text-muted-foreground">
            {ticket.quantity} ticket{ticket.quantity > 1 ? 's' : ''}
          </p>
        </div>
      </div>
    ),
  },
  {
    key: 'event',
    header: 'Event',
    cell: (ticket: TicketItem) => (
      <div>
        <p className="font-medium">{ticket.event?.title || 'Unknown Event'}</p>
        <p className="text-sm text-muted-foreground">
          {ticket.event?.event_date 
            ? format(new Date(ticket.event.event_date), 'MMM d, yyyy')
            : 'No date'}
        </p>
      </div>
    ),
  },
  {
    key: 'user',
    header: 'Customer',
    cell: (ticket: TicketItem) => (
      <div>
        <p className="font-medium">{ticket.user?.full_name || 'Unknown'}</p>
        <p className="text-sm text-muted-foreground">
          {ticket.user?.email || ticket.user?.phone || 'No contact'}
        </p>
      </div>
    ),
  },
  {
    key: 'total_price',
    header: 'Amount',
    cell: (ticket: TicketItem) => (
      <span className="font-medium">₹{ticket.total_price.toLocaleString()}</span>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    cell: (ticket: TicketItem) => (
      <Badge className={statusColors[ticket.status]}>
        {ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1)}
      </Badge>
    ),
  },
  {
    key: 'created_at',
    header: 'Purchased',
    cell: (ticket: TicketItem) => format(new Date(ticket.created_at), 'MMM d, yyyy'),
  },
];

export default function TicketsPage() {
  const { session } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [selectedTicket, setSelectedTicket] = useState<TicketItem | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-tickets', search, statusFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
      });
      if (search) params.append('search', search);
      if (statusFilter !== 'all') params.append('status', statusFilter);

      const res = await fetch(`/api/admin/tickets?${params}`, {
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
      if (!res.ok) throw new Error('Failed to fetch tickets');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await fetch(`/api/admin/tickets/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to update ticket');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-tickets'] });
      toast({ title: 'Ticket status updated' });
      setCancelDialogOpen(false);
      setSelectedTicket(null);
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const checkInMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/tickets/${id}/check-in`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to check in');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-tickets'] });
      toast({ title: 'Ticket checked in successfully' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const renderActions = (ticket: TicketItem) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => {
            setSelectedTicket(ticket);
            setViewDialogOpen(true);
          }}
        >
          <Eye className="h-4 w-4 mr-2" />
          View Details
        </DropdownMenuItem>
        {ticket.status === 'active' && (
          <PermissionGate permission="tickets.update">
            <DropdownMenuItem
              onClick={() => checkInMutation.mutate(ticket.id)}
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              Check In
            </DropdownMenuItem>
          </PermissionGate>
        )}
        <DropdownMenuSeparator />
        {ticket.status === 'active' && (
          <PermissionGate permission="tickets.update">
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => {
                setSelectedTicket(ticket);
                setCancelDialogOpen(true);
              }}
            >
              <Ban className="h-4 w-4 mr-2" />
              Cancel Ticket
            </DropdownMenuItem>
          </PermissionGate>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <AdminGuard requiredPermission="tickets.view">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Tickets</h1>
            <p className="text-muted-foreground">
              Manage event tickets and check-ins
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by ticket code, customer..."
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
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="used">Used</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
              <SelectItem value="refunded">Refunded</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
            </SelectContent>
          </Select>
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

        {/* View Ticket Dialog */}
        <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Ticket Details</DialogTitle>
            </DialogHeader>
            {selectedTicket && (
              <div className="space-y-4">
                <div className="flex items-center justify-center p-4 bg-muted rounded-lg">
                  <QrCode className="h-24 w-24" />
                </div>
                <div className="text-center font-mono text-xl font-bold">
                  {selectedTicket.ticket_code}
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Event</p>
                    <p className="font-medium">{selectedTicket.event?.title}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Date</p>
                    <p className="font-medium">
                      {selectedTicket.event?.event_date 
                        ? format(new Date(selectedTicket.event.event_date), 'MMM d, yyyy')
                        : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Customer</p>
                    <p className="font-medium">{selectedTicket.user?.full_name}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Contact</p>
                    <p className="font-medium">
                      {selectedTicket.user?.email || selectedTicket.user?.phone}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Quantity</p>
                    <p className="font-medium">{selectedTicket.quantity}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Total</p>
                    <p className="font-medium">₹{selectedTicket.total_price.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Status</p>
                    <Badge className={statusColors[selectedTicket.status]}>
                      {selectedTicket.status}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Purchased</p>
                    <p className="font-medium">
                      {format(new Date(selectedTicket.created_at), 'MMM d, yyyy')}
                    </p>
                  </div>
                  {selectedTicket.check_in_time && (
                    <>
                      <div className="col-span-2">
                        <p className="text-muted-foreground">Checked In</p>
                        <p className="font-medium text-green-600">
                          {format(new Date(selectedTicket.check_in_time), 'MMM d, yyyy h:mm a')}
                        </p>
                      </div>
                    </>
                  )}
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

        {/* Cancel Ticket Dialog */}
        <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cancel Ticket</DialogTitle>
              <DialogDescription>
                Are you sure you want to cancel ticket {selectedTicket?.ticket_code}? 
                The customer will need to be refunded separately.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setCancelDialogOpen(false)}
              >
                Keep Ticket
              </Button>
              <Button
                variant="destructive"
                onClick={() => selectedTicket && updateStatusMutation.mutate({ 
                  id: selectedTicket.id, 
                  status: 'cancelled' 
                })}
                disabled={updateStatusMutation.isPending}
              >
                {updateStatusMutation.isPending ? 'Cancelling...' : 'Cancel Ticket'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminGuard>
  );
}
