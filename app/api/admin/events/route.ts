import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase/admin';

// GET - List events with filters and pagination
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
      .rpc('has_permission', { check_user_id: user.id, permission_needed: 'events.view' });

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

    let query = supabase
      .from('events')
      .select('*', { count: 'exact' });

    // Apply search
    if (search) {
      query = query.or(`title.ilike.%${search}%,venue.ilike.%${search}%,location.ilike.%${search}%`);
    }

    // Apply status filter
    const now = new Date().toISOString().split('T')[0];
    if (status === 'active') {
      query = query.eq('is_active', true);
    } else if (status === 'inactive') {
      query = query.eq('is_active', false);
    } else if (status === 'upcoming') {
      query = query.gte('date', now);
    } else if (status === 'past') {
      query = query.lt('date', now);
    }

    // Get total count
    const { count: total } = await query;

    // Apply pagination and ordering
    const { data: events, error } = await query
      .order('date', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      data: events,
      pagination: {
        page,
        limit,
        total: total || 0,
        total_pages: Math.ceil((total || 0) / limit),
      },
    });
  } catch (error) {
    console.error('Events GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - Create new event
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
      .rpc('has_permission', { check_user_id: user.id, permission_needed: 'events.create' });

    if (!hasPermission) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const body = await request.json();

    // Validate required fields
    if (!body.title || !body.event_date || !body.venue) {
      return NextResponse.json({ 
        error: 'Title, event date, and venue are required' 
      }, { status: 400 });
    }

    // Generate slug from title
    const slug = body.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    // Check for duplicate slug
    const { data: existing } = await supabase
      .from('events')
      .select('id')
      .eq('slug', slug)
      .single();

    const finalSlug = existing ? `${slug}-${Date.now()}` : slug;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: event, error } = await (supabase as any)
      .from('events')
      .insert({
        title: body.title,
        slug: finalSlug,
        description: body.description || null,
        short_description: body.short_description || null,
        image_url: body.image_url || null,
        venue: body.venue,
        address: body.address || null,
        city: body.city || null,
        event_date: body.event_date,
        event_time: body.event_time || null,
        end_date: body.end_date || null,
        end_time: body.end_time || null,
        capacity: body.capacity || 100,
        ticket_price: body.ticket_price || 0,
        category: body.category || null,
        is_active: body.is_active || false,
        is_featured: body.is_featured || false,
        tickets_sold: 0,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const eventData = event as Record<string, unknown>;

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
        entity_type: 'event',
        entity_id: eventData.id,
        entity_name: eventData.title,
        changes_summary: `Created event: ${eventData.title}`,
      });
    }

    return NextResponse.json({ data: event }, { status: 201 });
  } catch (error) {
    console.error('Events POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
