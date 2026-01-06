import { NextRequest, NextResponse } from 'next/server';

import { getAdminSupabase } from '@/lib/supabase/admin';

// GET /api/admin/awards/nominations - List award nominations
export async function GET(request: NextRequest) {
  try {
    const adminClient = getAdminSupabase();

    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: { user }, error: authError } = await adminClient.auth.getUser(token);
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    // Check permission
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: hasPermission } = await (adminClient as any).rpc('has_permission', {
      check_user_id: user.id,
      permission_needed: 'awards.view'
    });
    
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const year = searchParams.get('year');
    const categoryId = searchParams.get('category_id');

    let query = adminClient
      .from('award_nominations')
      .select(`
        *,
        category:award_categories(id, name),
        movie:movies(id, title)
      `)
      .order('year', { ascending: false })
      .order('is_winner', { ascending: false });

    if (search) {
      query = query.or(`person_name.ilike.%${search}%,description.ilike.%${search}%`);
    }

    if (year) {
      query = query.eq('year', parseInt(year));
    }

    if (categoryId) {
      query = query.eq('category_id', categoryId);
    }

    const { data, error } = await query;
    
    if (error) throw error;

    return NextResponse.json({ data: data || [] });
  } catch (error) {
    console.error('Error fetching award nominations:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/admin/awards/nominations - Create award nomination
export async function POST(request: NextRequest) {
  try {
    const adminClient = getAdminSupabase();

    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: { user }, error: authError } = await adminClient.auth.getUser(token);
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    // Check permission
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: hasPermission } = await (adminClient as any).rpc('has_permission', {
      check_user_id: user.id,
      permission_needed: 'awards.create'
    });
    
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();

    // If setting as winner, unset other winners in same category/year
    if (body.is_winner) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (adminClient as any)
        .from('award_nominations')
        .update({ is_winner: false })
        .eq('category_id', body.category_id)
        .eq('year', body.year);
    }
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: nomination, error } = await (adminClient as any)
      .from('award_nominations')
      .insert({
        category_id: body.category_id,
        movie_id: body.movie_id || null,
        person_name: body.person_name || null,
        description: body.description || null,
        is_winner: body.is_winner || false,
        votes_count: 0,
        year: body.year,
      })
      .select(`
        *,
        category:award_categories(id, name),
        movie:movies(id, title)
      `)
      .single();
    
    if (error) throw error;

    const nominationData = nomination as Record<string, unknown>;

    // Log activity
    const { data: staff } = await adminClient
      .from('admin_staff')
      .select('id')
      .eq('user_id', user.id)
      .single();

    const staffData = staff as Record<string, unknown> | null;

    if (staffData?.id) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (adminClient as any).from('admin_staff_activity').insert({
        staff_id: staffData.id,
        action: 'create',
        entity_type: 'award_nomination',
        entity_id: nominationData.id,
        details: { 
          category_id: body.category_id, 
          movie_id: body.movie_id,
          person_name: body.person_name,
          year: body.year 
        }
      });
    }

    return NextResponse.json({ data: nomination });
  } catch (error) {
    console.error('Error creating award nomination:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
