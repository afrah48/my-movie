import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase/admin';

// GET - Get single movie
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = getAdminSupabase();
    
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: hasPermission } = await (supabase as any)
      .rpc('has_permission', { check_user_id: user.id, permission_needed: 'movies.view' });

    if (!hasPermission) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const { data: movie, error } = await supabase
      .from('movies')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ error: 'Movie not found' }, { status: 404 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: movie });
  } catch (error) {
    console.error('Movie GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH - Update movie
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = getAdminSupabase();
    
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: hasPermission } = await (supabase as any)
      .rpc('has_permission', { check_user_id: user.id, permission_needed: 'movies.update' });

    if (!hasPermission) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const { data: existingMovie, error: fetchError } = await supabase
      .from('movies')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !existingMovie) {
      return NextResponse.json({ error: 'Movie not found' }, { status: 404 });
    }

    const existingMovieData = existingMovie as Record<string, unknown> & {
      slug: string;
      title: string;
      description?: string;
      poster_url?: string;
      trailer_url?: string;
      release_year?: number;
      duration_minutes?: number;
      language?: string;
      genre?: string;
      director?: string;
      cast?: string;
      is_published?: boolean;
      is_featured?: boolean;
    };

    const body = await request.json();

    // Update slug if title changed
    let newSlug = existingMovieData.slug;
    if (body.title && body.title !== existingMovieData.title) {
      newSlug = body.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

      // Check for duplicate slug
      const { data: existing } = await supabase
        .from('movies')
        .select('id')
        .eq('slug', newSlug)
        .neq('id', id)
        .single();

      if (existing) {
        newSlug = `${newSlug}-${Date.now()}`;
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: movie, error } = await (supabase as any)
      .from('movies')
      .update({
        title: body.title ?? existingMovieData.title,
        slug: newSlug,
        description: body.description ?? existingMovieData.description,
        poster_url: body.poster_url ?? existingMovieData.poster_url,
        trailer_url: body.trailer_url ?? existingMovieData.trailer_url,
        release_year: body.release_year ?? existingMovieData.release_year,
        duration_minutes: body.duration_minutes ?? existingMovieData.duration_minutes,
        language: body.language ?? existingMovieData.language,
        genre: body.genre ?? existingMovieData.genre,
        director: body.director ?? existingMovieData.director,
        cast: body.cast ?? existingMovieData.cast,
        is_published: body.is_published ?? existingMovieData.is_published,
        is_featured: body.is_featured ?? existingMovieData.is_featured,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const movieData = movie as Record<string, unknown>;

    // Log activity
    const { data: adminStaff } = await supabase
      .from('admin_staff')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (adminStaff) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase as any).from('admin_staff_activity').insert({
        staff_id: (adminStaff as Record<string, unknown>).id,
        user_id: user.id,
        action_type: 'update',
        entity_type: 'movie',
        entity_id: movieData.id,
        entity_name: movieData.title,
        old_data: existingMovieData,
        new_data: movieData,
        changes_summary: `Updated movie: ${movieData.title}`,
      });
    }

    return NextResponse.json({ data: movie });
  } catch (error) {
    console.error('Movie PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE - Delete movie
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = getAdminSupabase();
    
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: hasPermission } = await (supabase as any)
      .rpc('has_permission', { check_user_id: user.id, permission_needed: 'movies.delete' });

    if (!hasPermission) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const { data: movie, error: fetchError } = await supabase
      .from('movies')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !movie) {
      return NextResponse.json({ error: 'Movie not found' }, { status: 404 });
    }

    const movieData = movie as Record<string, unknown>;

    const { error } = await supabase
      .from('movies')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Log activity
    const { data: adminStaff } = await supabase
      .from('admin_staff')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (adminStaff) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase as any).from('admin_staff_activity').insert({
        staff_id: (adminStaff as Record<string, unknown>).id,
        user_id: user.id,
        action_type: 'delete',
        entity_type: 'movie',
        entity_id: movieData.id,
        entity_name: movieData.title,
        old_data: movieData,
        changes_summary: `Deleted movie: ${movieData.title}`,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Movie DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
