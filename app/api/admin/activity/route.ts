import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase/admin';

// GET - List activity with filters and pagination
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
      .rpc('has_permission', { check_user_id: user.id, permission_needed: 'activity.view_all' });

    if (!hasPermission) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    // Pagination
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = (page - 1) * limit;

    // Filters
    const search = searchParams.get('search');
    const actionType = searchParams.get('action_type');
    const entityType = searchParams.get('entity_type');
    const staffId = searchParams.get('staff_id');

    let query = supabase
      .from('admin_staff_activity')
      .select(`
        *,
        staff:admin_staff (
          user:profiles (
            full_name,
            email
          ),
          role
        )
      `, { count: 'exact' });

    // Apply search
    if (search) {
      query = query.or(`changes_summary.ilike.%${search}%,entity_name.ilike.%${search}%`);
    }

    // Apply action type filter
    if (actionType && actionType !== 'all') {
      query = query.eq('action_type', actionType);
    }

    // Apply entity type filter
    if (entityType && entityType !== 'all') {
      query = query.eq('entity_type', entityType);
    }

    // Apply staff filter
    if (staffId) {
      query = query.eq('staff_id', staffId);
    }

    // Get total count
    const { count: total } = await query;

    // Apply pagination and ordering
    const { data: activity, error } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      data: activity,
      pagination: {
        page,
        limit,
        total: total || 0,
        total_pages: Math.ceil((total || 0) / limit),
      },
    });
  } catch (error) {
    console.error('Activity GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
