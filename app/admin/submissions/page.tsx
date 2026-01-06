'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { AdminGuard, PermissionGate, DataTable } from '@/components/admin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { 
  MoreHorizontal, 
  Eye, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Film,
  Search,
  Loader2,
  FileVideo,
  ExternalLink
} from 'lucide-react';

interface Submission {
  id: string;
  user_id: string;
  user?: { full_name: string; email: string };
  film_title: string;
  director_name: string;
  producer_name: string | null;
  synopsis: string;
  genre: string;
  duration_minutes: number;
  release_date: string | null;
  language: string;
  country: string;
  trailer_url: string | null;
  film_url: string | null;
  poster_url: string | null;
  categories: string[];
  status: 'pending' | 'under_review' | 'approved' | 'rejected';
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending', color: 'secondary' },
  { value: 'under_review', label: 'Under Review', color: 'warning' },
  { value: 'approved', label: 'Approved', color: 'success' },
  { value: 'rejected', label: 'Rejected', color: 'destructive' },
];

export default function SubmissionsPage() {
  const { session } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  
  // View dialog state
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [viewingSubmission, setViewingSubmission] = useState<Submission | null>(null);

  // Review dialog state
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [reviewingSubmission, setReviewingSubmission] = useState<Submission | null>(null);
  const [reviewForm, setReviewForm] = useState({
    status: 'pending' as Submission['status'],
    admin_notes: '',
  });

  // Fetch submissions
  const { data, isLoading } = useQuery({
    queryKey: ['admin-submissions', search, statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (statusFilter !== 'all') params.append('status', statusFilter);
      
      const res = await fetch(`/api/admin/submissions?${params}`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch submissions');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  // Review mutation
  const reviewMutation = useMutation({
    mutationFn: async (data: { id: string; status: string; admin_notes: string }) => {
      const res = await fetch(`/api/admin/submissions/${data.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          status: data.status,
          admin_notes: data.admin_notes,
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to update submission');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-submissions'] });
      setReviewDialogOpen(false);
      setReviewingSubmission(null);
      toast({ title: 'Submission updated successfully' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
      case 'under_review':
        return <Badge className="bg-amber-500"><Eye className="h-3 w-3 mr-1" />Under Review</Badge>;
      case 'approved':
        return <Badge className="bg-green-500"><CheckCircle className="h-3 w-3 mr-1" />Approved</Badge>;
      case 'rejected':
        return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const columns = [
    {
      key: 'film_title',
      header: 'Film',
      cell: (item: Submission) => (
        <div className="flex items-center gap-3">
          <div className="w-12 h-16 rounded overflow-hidden bg-muted flex items-center justify-center">
            {item.poster_url ? (
              <img
                src={item.poster_url}
                alt={item.film_title}
                className="w-full h-full object-cover"
              />
            ) : (
              <Film className="h-6 w-6 text-muted-foreground" />
            )}
          </div>
          <div>
            <p className="font-medium">{item.film_title}</p>
            <p className="text-sm text-muted-foreground">
              Dir: {item.director_name}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'user',
      header: 'Submitted By',
      cell: (item: Submission) => (
        <div>
          <p className="font-medium">{item.user?.full_name || 'Unknown'}</p>
          <p className="text-sm text-muted-foreground">{item.user?.email}</p>
        </div>
      ),
    },
    {
      key: 'genre',
      header: 'Genre',
      cell: (item: Submission) => (
        <Badge variant="outline">{item.genre}</Badge>
      ),
    },
    {
      key: 'categories',
      header: 'Categories',
      cell: (item: Submission) => (
        <div className="flex flex-wrap gap-1">
          {item.categories?.slice(0, 2).map((cat, i) => (
            <Badge key={i} variant="secondary" className="text-xs">
              {cat}
            </Badge>
          ))}
          {item.categories?.length > 2 && (
            <Badge variant="secondary" className="text-xs">
              +{item.categories.length - 2}
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (item: Submission) => getStatusBadge(item.status),
    },
    {
      key: 'created_at',
      header: 'Submitted',
      cell: (item: Submission) => format(new Date(item.created_at), 'MMM dd, yyyy'),
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (item: Submission) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => {
                setViewingSubmission(item);
                setViewDialogOpen(true);
              }}
            >
              <Eye className="h-4 w-4 mr-2" />
              View Details
            </DropdownMenuItem>
            {item.trailer_url && (
              <DropdownMenuItem asChild>
                <a href={item.trailer_url} target="_blank" rel="noopener noreferrer">
                  <FileVideo className="h-4 w-4 mr-2" />
                  Watch Trailer
                </a>
              </DropdownMenuItem>
            )}
            {item.film_url && (
              <DropdownMenuItem asChild>
                <a href={item.film_url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  View Film
                </a>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <PermissionGate permission="submissions.update">
              <DropdownMenuItem
                onClick={() => {
                  setReviewingSubmission(item);
                  setReviewForm({
                    status: item.status,
                    admin_notes: item.admin_notes || '',
                  });
                  setReviewDialogOpen(true);
                }}
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Review
              </DropdownMenuItem>
            </PermissionGate>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  const submissions = data?.data || [];

  return (
    <AdminGuard requiredPermission="submissions.view">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Film className="h-8 w-8" />
              Film Submissions
            </h1>
            <p className="text-muted-foreground">
              Review and manage film submissions for awards
            </p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4">
          {STATUS_OPTIONS.map((status) => {
            const count = submissions.filter((s: Submission) => s.status === status.value).length;
            return (
              <div
                key={status.value}
                className="p-4 border rounded-lg cursor-pointer hover:bg-muted/50"
                onClick={() => setStatusFilter(status.value)}
              >
                <p className="text-sm text-muted-foreground">{status.label}</p>
                <p className="text-2xl font-bold">{count}</p>
              </div>
            );
          })}
        </div>

        {/* Filters */}
        <div className="flex gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search films..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              {STATUS_OPTIONS.map((status) => (
                <SelectItem key={status.value} value={status.value}>
                  {status.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Data Table */}
        <DataTable columns={columns} data={submissions} isLoading={isLoading} />

        {/* View Dialog */}
        <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Submission Details</DialogTitle>
            </DialogHeader>
            {viewingSubmission && (
              <div className="space-y-6">
                <div className="flex gap-4">
                  {viewingSubmission.poster_url && (
                    <div className="w-32 h-48 rounded overflow-hidden bg-muted flex-shrink-0">
                      <img
                        src={viewingSubmission.poster_url}
                        alt={viewingSubmission.film_title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold">{viewingSubmission.film_title}</h3>
                    <p className="text-muted-foreground">
                      Directed by {viewingSubmission.director_name}
                    </p>
                    {viewingSubmission.producer_name && (
                      <p className="text-sm text-muted-foreground">
                        Produced by {viewingSubmission.producer_name}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <Badge variant="outline">{viewingSubmission.genre}</Badge>
                      <Badge variant="outline">{viewingSubmission.language}</Badge>
                      <Badge variant="outline">{viewingSubmission.country}</Badge>
                    </div>
                    {getStatusBadge(viewingSubmission.status)}
                  </div>
                </div>

                <div>
                  <Label className="text-sm text-muted-foreground">Synopsis</Label>
                  <p className="mt-1">{viewingSubmission.synopsis}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm text-muted-foreground">Duration</Label>
                    <p>{viewingSubmission.duration_minutes} minutes</p>
                  </div>
                  {viewingSubmission.release_date && (
                    <div>
                      <Label className="text-sm text-muted-foreground">Release Date</Label>
                      <p>{format(new Date(viewingSubmission.release_date), 'MMMM dd, yyyy')}</p>
                    </div>
                  )}
                </div>

                <div>
                  <Label className="text-sm text-muted-foreground">Award Categories</Label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {viewingSubmission.categories?.map((cat, i) => (
                      <Badge key={i} variant="secondary">{cat}</Badge>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2">
                  {viewingSubmission.trailer_url && (
                    <Button variant="outline" asChild>
                      <a href={viewingSubmission.trailer_url} target="_blank" rel="noopener noreferrer">
                        <FileVideo className="h-4 w-4 mr-2" />
                        Watch Trailer
                      </a>
                    </Button>
                  )}
                  {viewingSubmission.film_url && (
                    <Button variant="outline" asChild>
                      <a href={viewingSubmission.film_url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4 mr-2" />
                        View Film
                      </a>
                    </Button>
                  )}
                </div>

                {viewingSubmission.admin_notes && (
                  <div className="p-4 bg-muted rounded-lg">
                    <Label className="text-sm text-muted-foreground">Admin Notes</Label>
                    <p className="mt-1">{viewingSubmission.admin_notes}</p>
                    {viewingSubmission.reviewed_at && (
                      <p className="text-xs text-muted-foreground mt-2">
                        Reviewed on {format(new Date(viewingSubmission.reviewed_at), 'MMM dd, yyyy HH:mm')}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setViewDialogOpen(false)}>
                Close
              </Button>
              <PermissionGate permission="submissions.update">
                <Button
                  onClick={() => {
                    setViewDialogOpen(false);
                    if (viewingSubmission) {
                      setReviewingSubmission(viewingSubmission);
                      setReviewForm({
                        status: viewingSubmission.status,
                        admin_notes: viewingSubmission.admin_notes || '',
                      });
                      setReviewDialogOpen(true);
                    }
                  }}
                >
                  Review
                </Button>
              </PermissionGate>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Review Dialog */}
        <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Review Submission</DialogTitle>
              <DialogDescription>
                Update the status and add notes for this submission.
              </DialogDescription>
            </DialogHeader>
            {reviewingSubmission && (
              <div className="space-y-4">
                <div className="p-3 bg-muted rounded-lg">
                  <p className="font-medium">{reviewingSubmission.film_title}</p>
                  <p className="text-sm text-muted-foreground">
                    by {reviewingSubmission.director_name}
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select
                    value={reviewForm.status}
                    onValueChange={(value: Submission['status']) =>
                      setReviewForm({ ...reviewForm, status: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((status) => (
                        <SelectItem key={status.value} value={status.value}>
                          {status.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Admin Notes</Label>
                  <Textarea
                    value={reviewForm.admin_notes}
                    onChange={(e) =>
                      setReviewForm({ ...reviewForm, admin_notes: e.target.value })
                    }
                    placeholder="Add notes about this submission..."
                    rows={4}
                  />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() =>
                  reviewingSubmission &&
                  reviewMutation.mutate({
                    id: reviewingSubmission.id,
                    ...reviewForm,
                  })
                }
                disabled={reviewMutation.isPending}
              >
                {reviewMutation.isPending && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Update Submission
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminGuard>
  );
}
