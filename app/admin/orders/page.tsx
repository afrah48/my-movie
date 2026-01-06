'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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
import { ShoppingCart, MoreHorizontal, Search, X, Eye, Receipt, Download } from 'lucide-react';
import { format } from 'date-fns';
import Link from 'next/link';

interface Order {
  id: string;
  order_number: string;
  user_id: string;
  total_amount: number;
  discount_amount: number;
  final_amount: number;
  payment_status: 'pending' | 'completed' | 'failed' | 'refunded' | 'partially_refunded';
  payment_method: string | null;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  created_at: string;
  updated_at: string;
  // Joined
  user?: {
    email: string | null;
    phone: string | null;
    full_name: string | null;
  };
  tickets?: {
    id: string;
    ticket_code: string;
    quantity: number;
    event?: {
      title: string;
    };
  }[];
}

const paymentStatusColors: Record<string, string> = {
  pending: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
  completed: 'bg-green-500/10 text-green-600 border-green-500/20',
  failed: 'bg-red-500/10 text-red-600 border-red-500/20',
  refunded: 'bg-purple-500/10 text-purple-600 border-purple-500/20',
  partially_refunded: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
};

const columns = [
  {
    key: 'order_number',
    header: 'Order',
    cell: (order: Order) => (
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-muted">
          <Receipt className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="font-mono font-medium">{order.order_number}</p>
          <p className="text-sm text-muted-foreground">
            {order.tickets?.length || 0} item{(order.tickets?.length || 0) !== 1 ? 's' : ''}
          </p>
        </div>
      </div>
    ),
  },
  {
    key: 'user',
    header: 'Customer',
    cell: (order: Order) => (
      <div>
        <p className="font-medium">{order.user?.full_name || 'Unknown'}</p>
        <p className="text-sm text-muted-foreground">
          {order.user?.email || order.user?.phone || 'No contact'}
        </p>
      </div>
    ),
  },
  {
    key: 'final_amount',
    header: 'Amount',
    cell: (order: Order) => (
      <div>
        <p className="font-medium">₹{order.final_amount.toLocaleString()}</p>
        {order.discount_amount > 0 && (
          <p className="text-sm text-green-600">
            -₹{order.discount_amount.toLocaleString()} discount
          </p>
        )}
      </div>
    ),
  },
  {
    key: 'payment_status',
    header: 'Status',
    cell: (order: Order) => (
      <Badge className={paymentStatusColors[order.payment_status]}>
        {order.payment_status.replace('_', ' ')}
      </Badge>
    ),
  },
  {
    key: 'payment_method',
    header: 'Method',
    cell: (order: Order) => (
      <span className="text-sm">{order.payment_method || '-'}</span>
    ),
  },
  {
    key: 'created_at',
    header: 'Date',
    cell: (order: Order) => format(new Date(order.created_at), 'MMM d, yyyy h:mm a'),
  },
];

export default function OrdersPage() {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-orders', search, statusFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
      });
      if (search) params.append('search', search);
      if (statusFilter !== 'all') params.append('status', statusFilter);

      const res = await fetch(`/api/admin/orders?${params}`, {
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
      if (!res.ok) throw new Error('Failed to fetch orders');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  const renderActions = (order: Order) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => {
            setSelectedOrder(order);
            setViewDialogOpen(true);
          }}
        >
          <Eye className="h-4 w-4 mr-2" />
          View Details
        </DropdownMenuItem>
        <PermissionGate permission="refunds.create">
          {order.payment_status === 'completed' && (
            <DropdownMenuItem asChild>
              <Link href={`/admin/refunds?order_id=${order.id}`}>
                <Download className="h-4 w-4 mr-2" />
                Process Refund
              </Link>
            </DropdownMenuItem>
          )}
        </PermissionGate>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <AdminGuard requiredPermission="orders.view">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Orders</h1>
            <p className="text-muted-foreground">
              View and manage customer orders
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by order number, customer..."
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
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Payment Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
              <SelectItem value="refunded">Refunded</SelectItem>
              <SelectItem value="partially_refunded">Partially Refunded</SelectItem>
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

        {/* View Order Dialog */}
        <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Order Details</DialogTitle>
            </DialogHeader>
            {selectedOrder && (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Order Number</p>
                    <p className="font-mono font-bold text-lg">{selectedOrder.order_number}</p>
                  </div>
                  <Badge className={paymentStatusColors[selectedOrder.payment_status]}>
                    {selectedOrder.payment_status.replace('_', ' ')}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Customer</p>
                    <p className="font-medium">{selectedOrder.user?.full_name}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Contact</p>
                    <p className="font-medium">
                      {selectedOrder.user?.email || selectedOrder.user?.phone}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Order Date</p>
                    <p className="font-medium">
                      {format(new Date(selectedOrder.created_at), 'MMM d, yyyy h:mm a')}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Payment Method</p>
                    <p className="font-medium">{selectedOrder.payment_method || 'N/A'}</p>
                  </div>
                </div>

                {selectedOrder.tickets && selectedOrder.tickets.length > 0 && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Items</p>
                    <div className="space-y-2">
                      {selectedOrder.tickets.map((ticket) => (
                        <div key={ticket.id} className="flex justify-between items-center p-2 bg-muted/50 rounded">
                          <div>
                            <p className="font-medium">{ticket.event?.title || 'Event'}</p>
                            <p className="text-sm text-muted-foreground font-mono">{ticket.ticket_code}</p>
                          </div>
                          <span className="text-sm">x{ticket.quantity}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border-t pt-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>₹{selectedOrder.total_amount.toLocaleString()}</span>
                  </div>
                  {selectedOrder.discount_amount > 0 && (
                    <div className="flex justify-between text-sm text-green-600">
                      <span>Discount</span>
                      <span>-₹{selectedOrder.discount_amount.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold">
                    <span>Total</span>
                    <span>₹{selectedOrder.final_amount.toLocaleString()}</span>
                  </div>
                </div>

                {selectedOrder.razorpay_payment_id && (
                  <div className="text-sm text-muted-foreground">
                    <p>Razorpay Payment ID: {selectedOrder.razorpay_payment_id}</p>
                  </div>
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
      </div>
    </AdminGuard>
  );
}
