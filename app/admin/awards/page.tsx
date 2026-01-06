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
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { Plus, MoreHorizontal, Pencil, Trash2, Trophy, Search, Loader2 } from 'lucide-react';

interface AwardCategory {
  id: string;
  name: string;
  description: string | null;
  year: number;
  status: 'active' | 'archived';
  created_at: string;
  nominations_count?: number;
}

interface AwardNomination {
  id: string;
  category_id: string;
  category?: { name: string };
  movie_id: string | null;
  movie?: { title: string };
  person_name: string | null;
  description: string | null;
  is_winner: boolean;
  votes_count: number;
  year: number;
  created_at: string;
}

export default function AwardsPage() {
  const { session } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'categories' | 'nominations'>('categories');
  
  // Category dialog state
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AwardCategory | null>(null);
  const [categoryForm, setCategoryForm] = useState<{
    name: string;
    description: string;
    year: number;
    status: 'active' | 'archived';
  }>({
    name: '',
    description: '',
    year: new Date().getFullYear(),
    status: 'active',
  });

  // Nomination dialog state
  const [nominationDialogOpen, setNominationDialogOpen] = useState(false);
  const [editingNomination, setEditingNomination] = useState<AwardNomination | null>(null);
  const [nominationForm, setNominationForm] = useState({
    category_id: '',
    movie_id: '',
    person_name: '',
    description: '',
    is_winner: false,
    year: new Date().getFullYear(),
  });

  // Delete dialog state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState<{ type: 'category' | 'nomination'; id: string } | null>(null);

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 10 }, (_, i) => currentYear - i);

  // Fetch categories
  const { data: categoriesData, isLoading: categoriesLoading } = useQuery({
    queryKey: ['admin-award-categories', search, yearFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (yearFilter !== 'all') params.append('year', yearFilter);
      
      const res = await fetch(`/api/admin/awards/categories?${params}`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch categories');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  // Fetch nominations
  const { data: nominationsData, isLoading: nominationsLoading } = useQuery({
    queryKey: ['admin-award-nominations', search, yearFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (yearFilter !== 'all') params.append('year', yearFilter);
      
      const res = await fetch(`/api/admin/awards/nominations?${params}`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch nominations');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  // Fetch movies for nomination form
  const { data: moviesData } = useQuery({
    queryKey: ['admin-movies-list'],
    queryFn: async () => {
      const res = await fetch('/api/admin/movies?limit=100', {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch movies');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  // Category mutations
  const saveCategoryMutation = useMutation({
    mutationFn: async (data: typeof categoryForm) => {
      const url = editingCategory
        ? `/api/admin/awards/categories/${editingCategory.id}`
        : '/api/admin/awards/categories';
      const method = editingCategory ? 'PATCH' : 'POST';
      
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to save category');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-award-categories'] });
      setCategoryDialogOpen(false);
      setEditingCategory(null);
      setCategoryForm({ name: '', description: '', year: currentYear, status: 'active' });
      toast({ title: editingCategory ? 'Category updated' : 'Category created' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  // Nomination mutations
  const saveNominationMutation = useMutation({
    mutationFn: async (data: typeof nominationForm) => {
      const url = editingNomination
        ? `/api/admin/awards/nominations/${editingNomination.id}`
        : '/api/admin/awards/nominations';
      const method = editingNomination ? 'PATCH' : 'POST';
      
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          ...data,
          movie_id: data.movie_id || null,
          person_name: data.person_name || null,
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to save nomination');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-award-nominations'] });
      setNominationDialogOpen(false);
      setEditingNomination(null);
      setNominationForm({
        category_id: '',
        movie_id: '',
        person_name: '',
        description: '',
        is_winner: false,
        year: currentYear,
      });
      toast({ title: editingNomination ? 'Nomination updated' : 'Nomination created' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async ({ type, id }: { type: 'category' | 'nomination'; id: string }) => {
      const endpoint = type === 'category' 
        ? `/api/admin/awards/categories/${id}`
        : `/api/admin/awards/nominations/${id}`;
      
      const res = await fetch(endpoint, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to delete');
      }
      return res.json();
    },
    onSuccess: (_, { type }) => {
      queryClient.invalidateQueries({ 
        queryKey: type === 'category' ? ['admin-award-categories'] : ['admin-award-nominations'] 
      });
      setDeleteDialogOpen(false);
      setDeletingItem(null);
      toast({ title: `${type === 'category' ? 'Category' : 'Nomination'} deleted` });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  // Category columns
  const categoryColumns = [
    {
      key: 'name',
      header: 'Category Name',
      cell: (item: AwardCategory) => (
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-yellow-500" />
          <span className="font-medium">{item.name}</span>
        </div>
      ),
    },
    {
      key: 'year',
      header: 'Year',
      cell: (item: AwardCategory) => (
        <Badge variant="outline">{item.year}</Badge>
      ),
    },
    {
      key: 'nominations_count',
      header: 'Nominations',
      cell: (item: AwardCategory) => item.nominations_count || 0,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (item: AwardCategory) => (
        <Badge variant={item.status === 'active' ? 'default' : 'secondary'}>
          {item.status}
        </Badge>
      ),
    },
    {
      key: 'created_at',
      header: 'Created',
      cell: (item: AwardCategory) => format(new Date(item.created_at), 'MMM dd, yyyy'),
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (item: AwardCategory) => (
        <PermissionGate permission="awards.update">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => {
                  setEditingCategory(item);
                  setCategoryForm({
                    name: item.name,
                    description: item.description || '',
                    year: item.year,
                    status: item.status,
                  });
                  setCategoryDialogOpen(true);
                }}
              >
                <Pencil className="h-4 w-4 mr-2" />
                Edit
              </DropdownMenuItem>
              <PermissionGate permission="awards.delete">
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={() => {
                    setDeletingItem({ type: 'category', id: item.id });
                    setDeleteDialogOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </PermissionGate>
            </DropdownMenuContent>
          </DropdownMenu>
        </PermissionGate>
      ),
    },
  ];

  // Nomination columns
  const nominationColumns = [
    {
      key: 'category',
      header: 'Category',
      cell: (item: AwardNomination) => (
        <Badge variant="outline">{item.category?.name || 'N/A'}</Badge>
      ),
    },
    {
      key: 'movie',
      header: 'Movie / Nominee',
      cell: (item: AwardNomination) => (
        <div>
          <p className="font-medium">
            {item.movie?.title || item.person_name || 'N/A'}
          </p>
          {item.description && (
            <p className="text-sm text-muted-foreground truncate max-w-[200px]">
              {item.description}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'year',
      header: 'Year',
      cell: (item: AwardNomination) => item.year,
    },
    {
      key: 'votes_count',
      header: 'Votes',
      cell: (item: AwardNomination) => item.votes_count,
    },
    {
      key: 'is_winner',
      header: 'Status',
      cell: (item: AwardNomination) => (
        item.is_winner ? (
          <Badge className="bg-yellow-500 text-black">
            <Trophy className="h-3 w-3 mr-1" />
            Winner
          </Badge>
        ) : (
          <Badge variant="secondary">Nominee</Badge>
        )
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (item: AwardNomination) => (
        <PermissionGate permission="awards.update">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => {
                  setEditingNomination(item);
                  setNominationForm({
                    category_id: item.category_id,
                    movie_id: item.movie_id || '',
                    person_name: item.person_name || '',
                    description: item.description || '',
                    is_winner: item.is_winner,
                    year: item.year,
                  });
                  setNominationDialogOpen(true);
                }}
              >
                <Pencil className="h-4 w-4 mr-2" />
                Edit
              </DropdownMenuItem>
              <PermissionGate permission="awards.delete">
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={() => {
                    setDeletingItem({ type: 'nomination', id: item.id });
                    setDeleteDialogOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </PermissionGate>
            </DropdownMenuContent>
          </DropdownMenu>
        </PermissionGate>
      ),
    },
  ];

  const categories = categoriesData?.data || [];
  const nominations = nominationsData?.data || [];
  const movies = moviesData?.data || [];

  return (
    <AdminGuard requiredPermission="awards.view">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Trophy className="h-8 w-8 text-yellow-500" />
              Awards Management
            </h1>
            <p className="text-muted-foreground">
              Manage award categories and nominations
            </p>
          </div>
          <PermissionGate permission="awards.create">
            <Button
              onClick={() => {
                if (activeTab === 'categories') {
                  setEditingCategory(null);
                  setCategoryForm({ name: '', description: '', year: currentYear, status: 'active' });
                  setCategoryDialogOpen(true);
                } else {
                  setEditingNomination(null);
                  setNominationForm({
                    category_id: '',
                    movie_id: '',
                    person_name: '',
                    description: '',
                    is_winner: false,
                    year: currentYear,
                  });
                  setNominationDialogOpen(true);
                }
              }}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add {activeTab === 'categories' ? 'Category' : 'Nomination'}
            </Button>
          </PermissionGate>
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          <Button
            variant={activeTab === 'categories' ? 'default' : 'outline'}
            onClick={() => setActiveTab('categories')}
          >
            Categories
          </Button>
          <Button
            variant={activeTab === 'nominations' ? 'default' : 'outline'}
            onClick={() => setActiveTab('nominations')}
          >
            Nominations
          </Button>
        </div>

        {/* Filters */}
        <div className="flex gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={yearFilter} onValueChange={setYearFilter}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              {years.map((year) => (
                <SelectItem key={year} value={String(year)}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Data Tables */}
        {activeTab === 'categories' ? (
          <DataTable
            columns={categoryColumns}
            data={categories}
            isLoading={categoriesLoading}
          />
        ) : (
          <DataTable
            columns={nominationColumns}
            data={nominations}
            isLoading={nominationsLoading}
          />
        )}

        {/* Category Dialog */}
        <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingCategory ? 'Edit Category' : 'Add Category'}
              </DialogTitle>
              <DialogDescription>
                {editingCategory ? 'Update category details' : 'Create a new award category'}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="cat-name">Category Name</Label>
                <Input
                  id="cat-name"
                  value={categoryForm.name}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, name: e.target.value })
                  }
                  placeholder="Best Film"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cat-desc">Description</Label>
                <Textarea
                  id="cat-desc"
                  value={categoryForm.description}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, description: e.target.value })
                  }
                  placeholder="Category description..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cat-year">Year</Label>
                  <Select
                    value={String(categoryForm.year)}
                    onValueChange={(value) =>
                      setCategoryForm({ ...categoryForm, year: parseInt(value) })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {years.map((year) => (
                        <SelectItem key={year} value={String(year)}>
                          {year}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cat-status">Status</Label>
                  <Select
                    value={categoryForm.status}
                    onValueChange={(value: 'active' | 'archived') =>
                      setCategoryForm({ ...categoryForm, status: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCategoryDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => saveCategoryMutation.mutate(categoryForm)}
                disabled={saveCategoryMutation.isPending || !categoryForm.name}
              >
                {saveCategoryMutation.isPending && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                {editingCategory ? 'Update' : 'Create'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Nomination Dialog */}
        <Dialog open={nominationDialogOpen} onOpenChange={setNominationDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingNomination ? 'Edit Nomination' : 'Add Nomination'}
              </DialogTitle>
              <DialogDescription>
                {editingNomination ? 'Update nomination details' : 'Create a new award nomination'}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nom-category">Category</Label>
                <Select
                  value={nominationForm.category_id}
                  onValueChange={(value) =>
                    setNominationForm({ ...nominationForm, category_id: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat: AwardCategory) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name} ({cat.year})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="nom-movie">Movie (Optional)</Label>
                <Select
                  value={nominationForm.movie_id}
                  onValueChange={(value) =>
                    setNominationForm({ ...nominationForm, movie_id: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select movie" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                    {movies.map((movie: any) => (
                      <SelectItem key={movie.id} value={movie.id}>
                        {movie.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="nom-person">Person Name (Optional)</Label>
                <Input
                  id="nom-person"
                  value={nominationForm.person_name}
                  onChange={(e) =>
                    setNominationForm({ ...nominationForm, person_name: e.target.value })
                  }
                  placeholder="Actor/Director name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="nom-desc">Description</Label>
                <Textarea
                  id="nom-desc"
                  value={nominationForm.description}
                  onChange={(e) =>
                    setNominationForm({ ...nominationForm, description: e.target.value })
                  }
                  placeholder="Role or achievement description..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nom-year">Year</Label>
                  <Select
                    value={String(nominationForm.year)}
                    onValueChange={(value) =>
                      setNominationForm({ ...nominationForm, year: parseInt(value) })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {years.map((year) => (
                        <SelectItem key={year} value={String(year)}>
                          {year}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center space-x-2 pt-6">
                  <input
                    type="checkbox"
                    id="nom-winner"
                    checked={nominationForm.is_winner}
                    onChange={(e) =>
                      setNominationForm({ ...nominationForm, is_winner: e.target.checked })
                    }
                    className="h-4 w-4"
                  />
                  <Label htmlFor="nom-winner" className="flex items-center gap-1">
                    <Trophy className="h-4 w-4 text-yellow-500" />
                    Winner
                  </Label>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setNominationDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => saveNominationMutation.mutate(nominationForm)}
                disabled={saveNominationMutation.isPending || !nominationForm.category_id}
              >
                {saveNominationMutation.isPending && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                {editingNomination ? 'Update' : 'Create'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirm Delete</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete this {deletingItem?.type}? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => deletingItem && deleteMutation.mutate(deletingItem)}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminGuard>
  );
}
