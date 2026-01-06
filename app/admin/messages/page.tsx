'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { AdminGuard, DataTable, PermissionGate } from '@/components/admin';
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Mail, MoreHorizontal, Search, X, Eye, Reply, Trash2, CheckCircle, Circle } from 'lucide-react';
import { format } from 'date-fns';

interface Message {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
  replied_at: string | null;
  replied_by: string | null;
}

const columns = [
  {
    key: 'name',
    header: 'From',
    cell: (message: Message) => (
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-muted">
          {message.is_read ? (
            <Mail className="h-5 w-5 text-muted-foreground" />
          ) : (
            <Mail className="h-5 w-5 text-primary" />
          )}
        </div>
        <div>
          <p className={`font-medium ${!message.is_read ? 'text-primary' : ''}`}>{message.name}</p>
          <p className="text-sm text-muted-foreground">{message.email}</p>
        </div>
      </div>
    ),
  },
  {
    key: 'subject',
    header: 'Subject',
    cell: (message: Message) => (
      <div>
        <p className={`font-medium line-clamp-1 ${!message.is_read ? 'text-primary' : ''}`}>
          {message.subject || '(No subject)'}
        </p>
        <p className="text-sm text-muted-foreground line-clamp-1">{message.message}</p>
      </div>
    ),
  },
  {
    key: 'is_read',
    header: 'Status',
    cell: (message: Message) => (
      <div className="flex flex-col gap-1">
        <Badge variant={message.is_read ? 'secondary' : 'default'}>
          {message.is_read ? 'Read' : 'Unread'}
        </Badge>
        {message.replied_at && (
          <Badge variant="outline" className="text-green-500 border-green-500">
            Replied
          </Badge>
        )}
      </div>
    ),
  },
  {
    key: 'created_at',
    header: 'Received',
    cell: (message: Message) => format(new Date(message.created_at), 'MMM d, yyyy h:mm a'),
  },
];

export default function MessagesPage() {
  const { session } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [replyDialogOpen, setReplyDialogOpen] = useState(false);
  const [replyText, setReplyText] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-messages', search, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
      });
      if (search) params.append('search', search);

      const res = await fetch(`/api/admin/messages?${params}`, {
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
      if (!res.ok) throw new Error('Failed to fetch messages');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/messages/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ is_read: true }),
      });
      if (!res.ok) throw new Error('Failed to mark as read');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-messages'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/messages/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
      if (!res.ok) throw new Error('Failed to delete message');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-messages'] });
      toast({ title: 'Message deleted' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const handleViewMessage = (message: Message) => {
    setSelectedMessage(message);
    setViewDialogOpen(true);
    if (!message.is_read) {
      markReadMutation.mutate(message.id);
    }
  };

  const renderActions = (message: Message) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => handleViewMessage(message)}>
          <Eye className="h-4 w-4 mr-2" />
          View Message
        </DropdownMenuItem>
        <PermissionGate permission="messages.reply">
          <DropdownMenuItem
            onClick={() => {
              setSelectedMessage(message);
              setReplyDialogOpen(true);
            }}
          >
            <Reply className="h-4 w-4 mr-2" />
            Reply
          </DropdownMenuItem>
        </PermissionGate>
        {!message.is_read && (
          <DropdownMenuItem onClick={() => markReadMutation.mutate(message.id)}>
            <CheckCircle className="h-4 w-4 mr-2" />
            Mark as Read
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <PermissionGate permission="messages.delete">
          <DropdownMenuItem
            className="text-destructive"
            onClick={() => deleteMutation.mutate(message.id)}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </DropdownMenuItem>
        </PermissionGate>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <AdminGuard requiredPermission="messages.view">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Messages</h1>
            <p className="text-muted-foreground">
              View and respond to contact messages
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search messages..."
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

        {/* View Message Dialog */}
        <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{selectedMessage?.subject || 'Message'}</DialogTitle>
            </DialogHeader>
            {selectedMessage && (
              <div className="space-y-4">
                <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Mail className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">{selectedMessage.name}</p>
                    <p className="text-sm text-muted-foreground">{selectedMessage.email}</p>
                    {selectedMessage.phone && (
                      <p className="text-sm text-muted-foreground">{selectedMessage.phone}</p>
                    )}
                  </div>
                </div>

                <div className="text-sm text-muted-foreground">
                  Received {format(new Date(selectedMessage.created_at), 'MMMM d, yyyy h:mm a')}
                </div>

                <div className="p-4 bg-muted/50 rounded-lg whitespace-pre-wrap">
                  {selectedMessage.message}
                </div>

                {selectedMessage.replied_at && (
                  <div className="text-sm text-green-600 flex items-center gap-1">
                    <CheckCircle className="h-4 w-4" />
                    Replied on {format(new Date(selectedMessage.replied_at), 'MMM d, yyyy h:mm a')}
                  </div>
                )}
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setViewDialogOpen(false)}>
                Close
              </Button>
              <PermissionGate permission="messages.reply">
                <Button
                  onClick={() => {
                    setViewDialogOpen(false);
                    setReplyDialogOpen(true);
                  }}
                >
                  <Reply className="h-4 w-4 mr-2" />
                  Reply
                </Button>
              </PermissionGate>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Reply Dialog */}
        <Dialog open={replyDialogOpen} onOpenChange={setReplyDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Reply to {selectedMessage?.name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="text-sm">
                <span className="text-muted-foreground">To: </span>
                <span>{selectedMessage?.email}</span>
              </div>
              <div className="space-y-2">
                <Label>Your Reply</Label>
                <Textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={6}
                  placeholder="Type your reply here..."
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setReplyDialogOpen(false);
                  setReplyText('');
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  // Open email client with reply
                  const subject = `Re: ${selectedMessage?.subject || 'Your message'}`;
                  const mailtoLink = `mailto:${selectedMessage?.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(replyText)}`;
                  window.open(mailtoLink);
                  setReplyDialogOpen(false);
                  setReplyText('');
                }}
              >
                Open in Email Client
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminGuard>
  );
}
