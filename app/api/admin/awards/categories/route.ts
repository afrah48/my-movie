import { NextRequest, NextResponse } from 'next/server';

import { getAdminSupabase } from '@/lib/supabase/admin';

// GET /api/admin/awards/categories - List award categories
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

    let query = adminClient
      .from('award_categories')
      .select('*, nominations:award_nominations(count)')
      .order('year', { ascending: false })
      .order('name', { ascending: true });

    if (search) {
      query = query.ilike('name', `%${search}%`);
    }

    if (year) {
      query = query.eq('year', parseInt(year));
    }

    const { data, error } = await query;
    
    if (error) throw error;

    // Transform data to include nominations count
    const categories = data?.map((cat: any) => ({
      ...cat,
      nominations_count: cat.nominations?.[0]?.count || 0,
    }));

    return NextResponse.json({ data: categories });
  } catch (error) {
    console.error('Error fetching award categories:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/admin/awards/categories - Create award category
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
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: category, error } = await (adminClient as any)
      .from('award_categories')
      .insert({
        name: body.name,
        description: body.description || null,
        year: body.year,
        status: body.status || 'active',
      })
      .select()
      .single();
    
    if (error) throw error;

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
        entity_type: 'award_category',
        entity_id: (category as Record<string, unknown>).id,
        details: { name: body.name, year: body.year }
      });
    }

    return NextResponse.json({ data: category });
  } catch (error) {
    console.error('Error creating award category:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
