import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase/admin';

// GET - List movies with filters and pagination
export async function GET(request: Request) {
  try {
    const supabase = getAdminSupabase();
    const { searchParams } = new URL(request.url);
    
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

    // Pagination
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    // Filters
    const search = searchParams.get('search');
    const status = searchParams.get('status');
    const language = searchParams.get('language');

    let query = supabase
      .from('movies')
      .select('*', { count: 'exact' });

    // Apply search
    if (search) {
      query = query.or(`title.ilike.%${search}%,director.ilike.%${search}%`);
    }

    // Apply status filter
    if (status === 'published') {
      query = query.eq('is_published', true);
    } else if (status === 'draft') {
      query = query.eq('is_published', false);
    } else if (status === 'featured') {
      query = query.eq('is_featured', true);
    }

    // Apply language filter
    if (language) {
      query = query.eq('language', language);
    }

    // Get total count
    const { count: total } = await query;

    // Apply pagination and ordering
    const { data: movies, error } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      data: movies,
      pagination: {
        page,
        limit,
        total: total || 0,
        total_pages: Math.ceil((total || 0) / limit),
      },
    });
  } catch (error) {
    console.error('Movies GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - Create new movie
export async function POST(request: Request) {
  try {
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
      .rpc('has_permission', { check_user_id: user.id, permission_needed: 'movies.create' });

    if (!hasPermission) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const body = await request.json();

    // Validate required fields
    if (!body.title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    // Generate slug from title
    const slug = body.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    // Check for duplicate slug
    const { data: existing } = await supabase
      .from('movies')
      .select('id')
      .eq('slug', slug)
      .single();

    const finalSlug = existing ? `${slug}-${Date.now()}` : slug;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: movie, error } = await (supabase as any)
      .from('movies')
      .insert({
        title: body.title,
        slug: finalSlug,
        description: body.description || null,
        poster_url: body.poster_url || null,
        trailer_url: body.trailer_url || null,
        release_year: body.release_year || null,
        duration_minutes: body.duration_minutes || null,
        language: body.language || null,
        genre: body.genre || null,
        director: body.director || null,
        cast: body.cast || null,
        is_published: body.is_published || false,
        is_featured: body.is_featured || false,
      })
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
        action_type: 'create',
        entity_type: 'movie',
        entity_id: movieData.id,
        entity_name: movieData.title,
        changes_summary: `Created movie: ${movieData.title}`,
      });
    }

    return NextResponse.json({ data: movie }, { status: 201 });
  } catch (error) {
    console.error('Movies POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
