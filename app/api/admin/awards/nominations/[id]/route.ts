import { NextRequest, NextResponse } from 'next/server';

import { getAdminSupabase } from '@/lib/supabase/admin';

// GET /api/admin/awards/nominations/[id] - Get single nomination
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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

    const { data: nomination, error } = await adminClient
      .from('award_nominations')
      .select(`
        *,
        category:award_categories(id, name),
        movie:movies(id, title)
      `)
      .eq('id', id)
      .single();
    
    if (error) throw error;
    if (!nomination) {
      return NextResponse.json({ error: 'Nomination not found' }, { status: 404 });
    }

    return NextResponse.json({ data: nomination });
  } catch (error) {
    console.error('Error fetching award nomination:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH /api/admin/awards/nominations/[id] - Update nomination
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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
      permission_needed: 'awards.update'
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
        .eq('year', body.year)
        .neq('id', id);
    }
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: nomination, error } = await (adminClient as any)
      .from('award_nominations')
      .update({
        category_id: body.category_id,
        movie_id: body.movie_id || null,
        person_name: body.person_name || null,
        description: body.description || null,
        is_winner: body.is_winner || false,
        year: body.year,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select(`
        *,
        category:award_categories(id, name),
        movie:movies(id, title)
      `)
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
        action: 'update',
        entity_type: 'award_nomination',
        entity_id: id,
        details: { 
          is_winner: body.is_winner,
          category_id: body.category_id 
        }
      });
    }

    return NextResponse.json({ data: nomination });
  } catch (error) {
    console.error('Error updating award nomination:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/admin/awards/nominations/[id] - Delete nomination
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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
      permission_needed: 'awards.delete'
    });
    
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Get nomination info for logging
    const { data: nomination } = await adminClient
      .from('award_nominations')
      .select('person_name, movie_id')
      .eq('id', id)
      .single();

    const nominationData = nomination as Record<string, unknown> | null;

    const { error } = await adminClient
      .from('award_nominations')
      .delete()
      .eq('id', id);
    
    if (error) throw error;

    // Log activity
    const { data: staff } = await adminClient
      .from('admin_staff')
      .select('id')
      .eq('user_id', user.id)
      .single();

    const staffData2 = staff as Record<string, unknown> | null;

    if (staffData2?.id) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (adminClient as any).from('admin_staff_activity').insert({
        staff_id: staffData2.id,
        action: 'delete',
        entity_type: 'award_nomination',
        entity_id: id,
        details: { person_name: nominationData?.person_name }
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting award nomination:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
