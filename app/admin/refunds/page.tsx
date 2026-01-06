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
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { RefreshCcw, MoreHorizontal, Search, X, Eye, Check, XIcon } from 'lucide-react';
import { format } from 'date-fns';

interface Refund {
  id: string;
  order_id: string;
  ticket_id: string | null;
  user_id: string;
  amount: number;
  reason: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'processed';
  admin_notes: string | null;
  processed_by: string | null;
  processed_at: string | null;
  razorpay_refund_id: string | null;
  created_at: string;
  updated_at: string;
  // Joined
  order?: {
    order_number: string;
    final_amount: number;
  };
  user?: {
    email: string | null;
    phone: string | null;
    full_name: string | null;
  };
  ticket?: {
    ticket_code: string;
    event?: {
      title: string;
    };
  };
}

const statusColors: Record<string, string> = {
  pending: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
  approved: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  rejected: 'bg-red-500/10 text-red-600 border-red-500/20',
  processed: 'bg-green-500/10 text-green-600 border-green-500/20',
};

const columns = [
  {
    key: 'id',
    header: 'Refund',
    cell: (refund: Refund) => (
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-muted">
          <RefreshCcw className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="font-medium">Order #{refund.order?.order_number}</p>
          <p className="text-sm text-muted-foreground">
            {refund.ticket?.event?.title || 'N/A'}
          </p>
        </div>
      </div>
    ),
  },
  {
    key: 'user',
    header: 'Customer',
    cell: (refund: Refund) => (
      <div>
        <p className="font-medium">{refund.user?.full_name || 'Unknown'}</p>
        <p className="text-sm text-muted-foreground">
          {refund.user?.email || refund.user?.phone}
        </p>
      </div>
    ),
  },
  {
    key: 'amount',
    header: 'Amount',
    cell: (refund: Refund) => (
      <span className="font-medium">₹{refund.amount.toLocaleString()}</span>
    ),
  },
  {
    key: 'reason',
    header: 'Reason',
    cell: (refund: Refund) => (
      <span className="text-sm line-clamp-2">{refund.reason || '-'}</span>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    cell: (refund: Refund) => (
      <Badge className={statusColors[refund.status]}>
        {refund.status.charAt(0).toUpperCase() + refund.status.slice(1)}
      </Badge>
    ),
  },
  {
    key: 'created_at',
    header: 'Requested',
    cell: (refund: Refund) => format(new Date(refund.created_at), 'MMM d, yyyy'),
  },
];

export default function RefundsPage() {
  const { session } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [selectedRefund, setSelectedRefund] = useState<Refund | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [processDialogOpen, setProcessDialogOpen] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [processAction, setProcessAction] = useState<'approve' | 'reject'>('approve');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-refunds', search, statusFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
      });
      if (search) params.append('search', search);
      if (statusFilter !== 'all') params.append('status', statusFilter);

      const res = await fetch(`/api/admin/refunds?${params}`, {
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
      if (!res.ok) throw new Error('Failed to fetch refunds');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  const processMutation = useMutation({
    mutationFn: async ({ id, action, notes }: { id: string; action: 'approve' | 'reject'; notes: string }) => {
      const res = await fetch(`/api/admin/refunds/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ 
          status: action === 'approve' ? 'approved' : 'rejected',
          admin_notes: notes,
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to process refund');
      }
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin-refunds'] });
      toast({ 
        title: variables.action === 'approve' 
          ? 'Refund approved' 
          : 'Refund rejected' 
      });
      setProcessDialogOpen(false);
      setSelectedRefund(null);
      setAdminNotes('');
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const handleProcess = () => {
    if (selectedRefund) {
      processMutation.mutate({
        id: selectedRefund.id,
        action: processAction,
        notes: adminNotes,
      });
    }
  };

  const renderActions = (refund: Refund) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => {
            setSelectedRefund(refund);
            setViewDialogOpen(true);
          }}
        >
          <Eye className="h-4 w-4 mr-2" />
          View Details
        </DropdownMenuItem>
        {refund.status === 'pending' && (
          <>
            <PermissionGate permission="refunds.process">
              <DropdownMenuItem
                onClick={() => {
                  setSelectedRefund(refund);
                  setProcessAction('approve');
                  setProcessDialogOpen(true);
                }}
              >
                <Check className="h-4 w-4 mr-2" />
                Approve
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => {
                  setSelectedRefund(refund);
                  setProcessAction('reject');
                  setProcessDialogOpen(true);
                }}
              >
                <XIcon className="h-4 w-4 mr-2" />
                Reject
              </DropdownMenuItem>
            </PermissionGate>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <AdminGuard requiredPermission="refunds.view">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Refunds</h1>
            <p className="text-muted-foreground">
              Process and manage refund requests
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search refunds..."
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
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="processed">Processed</SelectItem>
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

        {/* View Refund Dialog */}
        <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Refund Details</DialogTitle>
            </DialogHeader>
            {selectedRefund && (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Refund Amount</p>
                    <p className="font-bold text-2xl">₹{selectedRefund.amount.toLocaleString()}</p>
                  </div>
                  <Badge className={statusColors[selectedRefund.status]}>
                    {selectedRefund.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Customer</p>
                    <p className="font-medium">{selectedRefund.user?.full_name}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Order</p>
                    <p className="font-medium">#{selectedRefund.order?.order_number}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Event</p>
                    <p className="font-medium">{selectedRefund.ticket?.event?.title || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Requested</p>
                    <p className="font-medium">
                      {format(new Date(selectedRefund.created_at), 'MMM d, yyyy')}
                    </p>
                  </div>
                </div>

                {selectedRefund.reason && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Customer Reason</p>
                    <p className="text-sm bg-muted p-3 rounded">{selectedRefund.reason}</p>
                  </div>
                )}

                {selectedRefund.admin_notes && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Admin Notes</p>
                    <p className="text-sm bg-muted p-3 rounded">{selectedRefund.admin_notes}</p>
                  </div>
                )}

                {selectedRefund.processed_at && (
                  <p className="text-sm text-muted-foreground">
                    Processed on {format(new Date(selectedRefund.processed_at), 'MMM d, yyyy h:mm a')}
                  </p>
                )}
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setViewDialogOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Process Refund Dialog */}
        <Dialog open={processDialogOpen} onOpenChange={setProcessDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {processAction === 'approve' ? 'Approve' : 'Reject'} Refund
              </DialogTitle>
              <DialogDescription>
                {processAction === 'approve'
                  ? `Approve refund of ₹${selectedRefund?.amount.toLocaleString()} for customer ${selectedRefund?.user?.full_name}?`
                  : `Reject refund request from ${selectedRefund?.user?.full_name}?`}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="notes">Admin Notes</Label>
                <Textarea
                  id="notes"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder={
                    processAction === 'approve'
                      ? 'Optional notes about the approval...'
                      : 'Reason for rejection (visible to customer)...'
                  }
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setProcessDialogOpen(false);
                  setAdminNotes('');
                }}
              >
                Cancel
              </Button>
              <Button
                variant={processAction === 'approve' ? 'default' : 'destructive'}
                onClick={handleProcess}
                disabled={processMutation.isPending}
              >
                {processMutation.isPending 
                  ? 'Processing...' 
                  : processAction === 'approve' 
                    ? 'Approve Refund' 
                    : 'Reject Refund'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminGuard>
  );
}
