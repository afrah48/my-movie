import { NextRequest, NextResponse } from 'next/server';

import { getAdminSupabase } from '@/lib/supabase/admin';

// GET /api/admin/jury/stats - Get voting statistics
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

    // Get all active categories
    const { data: categories } = await adminClient
      .from('award_categories')
      .select('id, name')
      .eq('status', 'active');

    // Get total active jurors
    const { count: totalJurors } = await adminClient
      .from('jury_members')
      .select('*', { count: 'exact', head: true })
      .eq('is_active', true);

    // Get votes per category
    const { data: votes } = await adminClient
      .from('jury_votes')
      .select('category_id, jury_member_id');

    // Calculate stats per category
    const categoriesData = categories as { id: string; name: string }[] | null;
    const votesData = votes as { category_id: string; jury_member_id: string }[] | null;
    
    const stats = categoriesData?.map((cat) => {
      const categoryVotes = votesData?.filter((v) => v.category_id === cat.id) || [];
      const uniqueJurors = new Set(categoryVotes.map((v) => v.jury_member_id)).size;
      
      return {
        category_id: cat.id,
        category_name: cat.name,
        total_votes: categoryVotes.length,
        total_jurors: uniqueJurors,
        completion_rate: totalJurors ? uniqueJurors / totalJurors : 0,
      };
    }) || [];

    return NextResponse.json({ data: stats });
  } catch (error) {
    console.error('Error fetching jury stats:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
