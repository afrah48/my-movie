import { NextRequest, NextResponse } from 'next/server';

import { getAdminSupabase } from '@/lib/supabase/admin';

// GET /api/admin/jury/votes - List all votes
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
      permission_needed: 'jury.view'
    });
    
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get('category_id');
    const juryMemberId = searchParams.get('jury_member_id');

    let query = adminClient
      .from('jury_votes')
      .select(`
        *,
        jury_member:jury_members(id, name),
        category:award_categories(id, name),
        nomination:award_nominations(
          id, 
          person_name,
          movie:movies(id, title)
        )
      `)
      .order('created_at', { ascending: false });

    if (categoryId) {
      query = query.eq('category_id', categoryId);
    }

    if (juryMemberId) {
      query = query.eq('jury_member_id', juryMemberId);
    }

    const { data, error } = await query;
    
    if (error) throw error;

    return NextResponse.json({ data: data || [] });
  } catch (error) {
    console.error('Error fetching jury votes:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
