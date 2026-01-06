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
  DialogTrigger,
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
import { Film, Plus, MoreHorizontal, Edit, Trash2, Eye, Upload, Search, X, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';
import Image from 'next/image';
import Link from 'next/link';

interface Movie {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  poster_url: string | null;
  trailer_url: string | null;
  release_year: number | null;
  duration_minutes: number | null;
  language: string | null;
  genre: string[] | null;
  director: string | null;
  cast: string[] | null;
  is_published: boolean;
  is_featured: boolean;
  view_count: number;
  created_at: string;
  updated_at: string;
}

const columns = [
  {
    key: 'title',
    header: 'Movie',
    cell: (movie: Movie) => (
      <div className="flex items-center gap-3">
        <div className="relative w-12 h-16 rounded overflow-hidden bg-muted">
          {movie.poster_url ? (
            <Image
              src={movie.poster_url}
              alt={movie.title}
              fill
              className="object-cover"
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <Film className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
        </div>
        <div>
          <p className="font-medium">{movie.title}</p>
          <p className="text-sm text-muted-foreground">
            {movie.release_year} • {movie.language}
          </p>
        </div>
      </div>
    ),
  },
  {
    key: 'genre',
    header: 'Genre',
    cell: (movie: Movie) => {
      const genres = movie.genre || [];
      return (
        <div className="flex flex-wrap gap-1">
          {genres.slice(0, 2).map((g: string) => (
            <Badge key={g} variant="outline" className="text-xs">
              {g}
            </Badge>
          ))}
          {genres.length > 2 && (
            <Badge variant="outline" className="text-xs">
              +{genres.length - 2}
            </Badge>
          )}
        </div>
      );
    },
  },
  {
    key: 'director',
    header: 'Director',
    cell: (movie: Movie) => movie.director || '-',
  },
  {
    key: 'status',
    header: 'Status',
    cell: (movie: Movie) => (
      <div className="flex flex-col gap-1">
        <Badge variant={movie.is_published ? 'default' : 'secondary'}>
          {movie.is_published ? 'Published' : 'Draft'}
        </Badge>
        {movie.is_featured && (
          <Badge variant="outline" className="text-amber-500 border-amber-500">
            Featured
          </Badge>
        )}
      </div>
    ),
  },
  {
    key: 'view_count',
    header: 'Views',
    cell: (movie: Movie) => (movie.view_count ?? 0).toLocaleString(),
  },
  {
    key: 'created_at',
    header: 'Added',
    cell: (movie: Movie) => format(new Date(movie.created_at), 'MMM d, yyyy'),
  },
];

export default function MoviesPage() {
  const { session } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    poster_url: '',
    trailer_url: '',
    release_year: new Date().getFullYear(),
    duration_minutes: 0,
    language: '',
    genre: '',
    director: '',
    cast: '',
    is_published: false,
    is_featured: false,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-movies', search, statusFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
      });
      if (search) params.append('search', search);
      if (statusFilter !== 'all') params.append('status', statusFilter);

      const res = await fetch(`/api/admin/movies?${params}`, {
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
      if (!res.ok) throw new Error('Failed to fetch movies');
      return res.json();
    },
    enabled: !!session?.access_token,
  });

  const createMutation = useMutation({
    mutationFn: async (movieData: typeof formData) => {
      const res = await fetch('/api/admin/movies', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          ...movieData,
          genre: movieData.genre.split(',').map((g) => g.trim()).filter(Boolean),
          cast: movieData.cast.split(',').map((c) => c.trim()).filter(Boolean),
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to create movie');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-movies'] });
      toast({ title: 'Movie created successfully' });
      setAddDialogOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/movies/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to delete movie');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-movies'] });
      toast({ title: 'Movie deleted successfully' });
      setDeleteDialogOpen(false);
      setSelectedMovie(null);
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      poster_url: '',
      trailer_url: '',
      release_year: new Date().getFullYear(),
      duration_minutes: 0,
      language: '',
      genre: '',
      director: '',
      cast: '',
      is_published: false,
      is_featured: false,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  const renderActions = (movie: Movie) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/movies/${movie.slug}`} target="_blank">
            <ExternalLink className="h-4 w-4 mr-2" />
            View on Site
          </Link>
        </DropdownMenuItem>
        <PermissionGate permission="movies.update">
          <DropdownMenuItem asChild>
            <Link href={`/admin/movies/${movie.id}`}>
              <Edit className="h-4 w-4 mr-2" />
              Edit
            </Link>
          </DropdownMenuItem>
        </PermissionGate>
        <DropdownMenuSeparator />
        <PermissionGate permission="movies.delete">
          <DropdownMenuItem
            className="text-destructive"
            onClick={() => {
              setSelectedMovie(movie);
              setDeleteDialogOpen(true);
            }}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </DropdownMenuItem>
        </PermissionGate>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <AdminGuard requiredPermission="movies.view">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Movies & Trailers</h1>
            <p className="text-muted-foreground">
              Manage movies and trailer content
            </p>
          </div>
          <PermissionGate permission="movies.create">
            <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Movie
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add New Movie</DialogTitle>
                  <DialogDescription>
                    Add a new movie or trailer to the catalog
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">Title *</Label>
                      <Input
                        id="title"
                        value={formData.title}
                        onChange={(e) =>
                          setFormData({ ...formData, title: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="language">Language</Label>
                      <Input
                        id="language"
                        value={formData.language}
                        onChange={(e) =>
                          setFormData({ ...formData, language: e.target.value })
                        }
                        placeholder="e.g., Hindi, English"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) =>
                        setFormData({ ...formData, description: e.target.value })
                      }
                      rows={3}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="poster_url">Poster URL</Label>
                      <Input
                        id="poster_url"
                        type="url"
                        value={formData.poster_url}
                        onChange={(e) =>
                          setFormData({ ...formData, poster_url: e.target.value })
                        }
                        placeholder="https://..."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="trailer_url">Trailer URL</Label>
                      <Input
                        id="trailer_url"
                        type="url"
                        value={formData.trailer_url}
                        onChange={(e) =>
                          setFormData({ ...formData, trailer_url: e.target.value })
                        }
                        placeholder="YouTube/Vimeo URL"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="release_year">Release Year</Label>
                      <Input
                        id="release_year"
                        type="number"
                        min="1900"
                        max="2100"
                        value={formData.release_year}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            release_year: parseInt(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="duration">Duration (minutes)</Label>
                      <Input
                        id="duration"
                        type="number"
                        min="0"
                        value={formData.duration_minutes}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            duration_minutes: parseInt(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="director">Director</Label>
                      <Input
                        id="director"
                        value={formData.director}
                        onChange={(e) =>
                          setFormData({ ...formData, director: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="genre">Genre (comma-separated)</Label>
                      <Input
                        id="genre"
                        value={formData.genre}
                        onChange={(e) =>
                          setFormData({ ...formData, genre: e.target.value })
                        }
                        placeholder="Action, Drama, Thriller"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cast">Cast (comma-separated)</Label>
                    <Input
                      id="cast"
                      value={formData.cast}
                      onChange={(e) =>
                        setFormData({ ...formData, cast: e.target.value })
                      }
                      placeholder="Actor 1, Actor 2, Actor 3"
                    />
                  </div>

                  <div className="flex items-center gap-6">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={formData.is_published}
                        onChange={(e) =>
                          setFormData({ ...formData, is_published: e.target.checked })
                        }
                        className="rounded border-input"
                      />
                      <span className="text-sm">Publish immediately</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={formData.is_featured}
                        onChange={(e) =>
                          setFormData({ ...formData, is_featured: e.target.checked })
                        }
                        className="rounded border-input"
                      />
                      <span className="text-sm">Featured</span>
                    </label>
                  </div>

                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setAddDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createMutation.isPending}>
                      {createMutation.isPending ? 'Creating...' : 'Create Movie'}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </PermissionGate>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search movies..."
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
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="featured">Featured</SelectItem>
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

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Movie</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete &quot;{selectedMovie?.title}&quot;? This
                action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setDeleteDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => selectedMovie && deleteMutation.mutate(selectedMovie.id)}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminGuard>
  );
}
