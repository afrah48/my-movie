'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { AdminGuard, PermissionGate, DataTable } from '@/components/admin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { 
  Plus,
  Trophy,
  Users,
  Vote,
  Search,
  Loader2,
  BarChart3,
  Check,
  X,
  Eye,
  Trash2,
  MoreHorizontal
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface JuryMember {
  id: string;
  user_id: string;
  user?: { full_name: string; email: string };
  name: string;
  email: string;
  organization: string | null;
  is_active: boolean;
  assigned_categories: string[];
  created_at: string;
}

interface JuryVote {
  id: string;
  jury_member_id: string;
  jury_member?: { name: string };
  category_id: string;
  category?: { name: string };
  nomination_id: string;
  nomination?: { 
    person_name: string | null;
    movie?: { title: string };
  };
  score: number;
  comments: string | null;
  created_at: string;
}

interface VotingStats {
  category_id: string;
  category_name: string;
  total_votes: number;
  total_jurors: number;
  completion_rate: number;
}

export default function JuryVotingPage() {
  const { session } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'jurors' | 'votes' | 'results'>('jurors');
  
  // Dialog states
  const [addJurorDialogOpen, setAddJurorDialogOpen] = useState(false);
  const [jurorForm, setJurorForm] = useState({
    name: '',
    email: '',
    organization: '',
    assigned_categories: [] as string[],
  });
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingJurorId, setDeletingJurorId] = useState<string | null>(null);

  // Fetch jury members
  const { data: jurorsData, isLoading: jurorsLoading } = useQuery({
    queryKey: ['admin-jury-members', search],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      
      const res = await fetch(`/api/admin/jury/members?${params}`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch jury members');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  // Fetch votes
  const { data: votesData, isLoading: votesLoading } = useQuery({
    queryKey: ['admin-jury-votes'],
    queryFn: async () => {
      const res = await fetch('/api/admin/jury/votes', {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch votes');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  // Fetch voting stats
  const { data: statsData } = useQuery({
    queryKey: ['admin-jury-stats'],
    queryFn: async () => {
      const res = await fetch('/api/admin/jury/stats', {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch stats');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  // Fetch categories for form
  const { data: categoriesData } = useQuery({
    queryKey: ['admin-award-categories-active'],
    queryFn: async () => {
      const res = await fetch('/api/admin/awards/categories?status=active', {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch categories');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  // Add juror mutation
  const addJurorMutation = useMutation({
    mutationFn: async (data: typeof jurorForm) => {
      const res = await fetch('/api/admin/jury/members', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to add juror');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-jury-members'] });
      setAddJurorDialogOpen(false);
      setJurorForm({ name: '', email: '', organization: '', assigned_categories: [] });
      toast({ title: 'Jury member added successfully' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  // Toggle juror status mutation
  const toggleJurorMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const res = await fetch(`/api/admin/jury/members/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ is_active }),
      });
      if (!res.ok) throw new Error('Failed to update juror');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-jury-members'] });
    },
  });

  // Delete juror mutation
  const deleteJurorMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/jury/members/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to delete juror');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-jury-members'] });
      setDeleteDialogOpen(false);
      setDeletingJurorId(null);
      toast({ title: 'Jury member removed' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  // Juror columns
  const jurorColumns = [
    {
      key: 'name',
      header: 'Name',
      cell: (item: JuryMember) => (
        <div>
          <p className="font-medium">{item.name}</p>
          <p className="text-sm text-muted-foreground">{item.email}</p>
        </div>
      ),
    },
    {
      key: 'organization',
      header: 'Organization',
      cell: (item: JuryMember) => item.organization || '-',
    },
    {
      key: 'assigned_categories',
      header: 'Assigned Categories',
      cell: (item: JuryMember) => (
        <div className="flex flex-wrap gap-1">
          {item.assigned_categories?.slice(0, 2).map((cat, i) => (
            <Badge key={i} variant="outline" className="text-xs">{cat}</Badge>
          ))}
          {item.assigned_categories?.length > 2 && (
            <Badge variant="secondary" className="text-xs">
              +{item.assigned_categories.length - 2}
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      cell: (item: JuryMember) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            toggleJurorMutation.mutate({
              id: item.id,
              is_active: !item.is_active,
            })
          }
        >
          {item.is_active ? (
            <Badge className="bg-green-500">Active</Badge>
          ) : (
            <Badge variant="secondary">Inactive</Badge>
          )}
        </Button>
      ),
    },
    {
      key: 'created_at',
      header: 'Added',
      cell: (item: JuryMember) => format(new Date(item.created_at), 'MMM dd, yyyy'),
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (item: JuryMember) => (
        <PermissionGate permission="jury.update">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <PermissionGate permission="jury.delete">
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={() => {
                    setDeletingJurorId(item.id);
                    setDeleteDialogOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Remove
                </DropdownMenuItem>
              </PermissionGate>
            </DropdownMenuContent>
          </DropdownMenu>
        </PermissionGate>
      ),
    },
  ];

  // Vote columns
  const voteColumns = [
    {
      key: 'jury_member',
      header: 'Juror',
      cell: (item: JuryVote) => item.jury_member?.name || 'Unknown',
    },
    {
      key: 'category',
      header: 'Category',
      cell: (item: JuryVote) => (
        <Badge variant="outline">{item.category?.name || 'N/A'}</Badge>
      ),
    },
    {
      key: 'nomination',
      header: 'Nomination',
      cell: (item: JuryVote) => (
        <span>
          {item.nomination?.person_name || item.nomination?.movie?.title || 'N/A'}
        </span>
      ),
    },
    {
      key: 'score',
      header: 'Score',
      cell: (item: JuryVote) => (
        <Badge className="bg-primary">{item.score}/10</Badge>
      ),
    },
    {
      key: 'created_at',
      header: 'Voted',
      cell: (item: JuryVote) => format(new Date(item.created_at), 'MMM dd, yyyy HH:mm'),
    },
  ];

  const jurors = jurorsData?.data || [];
  const votes = votesData?.data || [];
  const stats = statsData?.data || [];
  const categories = categoriesData?.data || [];

  return (
    <AdminGuard requiredPermission="jury.view">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Vote className="h-8 w-8" />
              Jury Voting
            </h1>
            <p className="text-muted-foreground">
              Manage jury members and track voting progress
            </p>
          </div>
          <PermissionGate permission="jury.create">
            {activeTab === 'jurors' && (
              <Button onClick={() => setAddJurorDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Juror
              </Button>
            )}
          </PermissionGate>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Jurors
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span className="text-2xl font-bold">{jurors.length}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Active Jurors
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-500" />
                <span className="text-2xl font-bold">
                  {jurors.filter((j: JuryMember) => j.is_active).length}
                </span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Votes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Vote className="h-4 w-4 text-muted-foreground" />
                <span className="text-2xl font-bold">{votes.length}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Categories
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-yellow-500" />
                <span className="text-2xl font-bold">{categories.length}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
          <TabsList>
            <TabsTrigger value="jurors" className="gap-2">
              <Users className="h-4 w-4" />
              Jury Members
            </TabsTrigger>
            <TabsTrigger value="votes" className="gap-2">
              <Vote className="h-4 w-4" />
              Votes
            </TabsTrigger>
            <TabsTrigger value="results" className="gap-2">
              <BarChart3 className="h-4 w-4" />
              Results
            </TabsTrigger>
          </TabsList>

          <TabsContent value="jurors" className="space-y-4">
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search jurors..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <DataTable columns={jurorColumns} data={jurors} isLoading={jurorsLoading} />
          </TabsContent>

          <TabsContent value="votes">
            <DataTable columns={voteColumns} data={votes} isLoading={votesLoading} />
          </TabsContent>

          <TabsContent value="results" className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {stats.map((stat: VotingStats) => (
                <Card key={stat.category_id}>
                  <CardHeader>
                    <CardTitle className="text-lg">{stat.category_name}</CardTitle>
                    <CardDescription>
                      {stat.total_votes} votes from {stat.total_jurors} jurors
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Completion Rate</span>
                        <span className="font-medium">
                          {Math.round(stat.completion_rate * 100)}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all"
                          style={{ width: `${stat.completion_rate * 100}%` }}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {stats.length === 0 && (
                <div className="col-span-2 text-center py-8 text-muted-foreground">
                  No voting data available yet
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* Add Juror Dialog */}
        <Dialog open={addJurorDialogOpen} onOpenChange={setAddJurorDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Jury Member</DialogTitle>
              <DialogDescription>
                Add a new jury member to participate in voting
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={jurorForm.name}
                  onChange={(e) => setJurorForm({ ...jurorForm, name: e.target.value })}
                  placeholder="Full name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={jurorForm.email}
                  onChange={(e) => setJurorForm({ ...jurorForm, email: e.target.value })}
                  placeholder="email@example.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="organization">Organization</Label>
                <Input
                  id="organization"
                  value={jurorForm.organization}
                  onChange={(e) => setJurorForm({ ...jurorForm, organization: e.target.value })}
                  placeholder="Company or organization"
                />
              </div>
              <div className="space-y-2">
                <Label>Assigned Categories</Label>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat: any) => (
                    <Badge
                      key={cat.id}
                      variant={jurorForm.assigned_categories.includes(cat.name) ? 'default' : 'outline'}
                      className="cursor-pointer"
                      onClick={() => {
                        const current = jurorForm.assigned_categories;
                        if (current.includes(cat.name)) {
                          setJurorForm({
                            ...jurorForm,
                            assigned_categories: current.filter((c) => c !== cat.name),
                          });
                        } else {
                          setJurorForm({
                            ...jurorForm,
                            assigned_categories: [...current, cat.name],
                          });
                        }
                      }}
                    >
                      {cat.name}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAddJurorDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => addJurorMutation.mutate(jurorForm)}
                disabled={addJurorMutation.isPending || !jurorForm.name || !jurorForm.email}
              >
                {addJurorMutation.isPending && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Add Juror
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Remove Jury Member</DialogTitle>
              <DialogDescription>
                Are you sure you want to remove this jury member? Their votes will be preserved but they will no longer be able to vote.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => deletingJurorId && deleteJurorMutation.mutate(deletingJurorId)}
                disabled={deleteJurorMutation.isPending}
              >
                {deleteJurorMutation.isPending && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Remove
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminGuard>
  );
}
