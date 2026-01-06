import { NextRequest, NextResponse } from 'next/server';

import { getAdminSupabase } from '@/lib/supabase/admin';

// GET /api/admin/jury/members/[id] - Get single jury member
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
      permission_needed: 'jury.view'
    });
    
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { data: member, error } = await adminClient
      .from('jury_members')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    if (!member) {
      return NextResponse.json({ error: 'Jury member not found' }, { status: 404 });
    }

    return NextResponse.json({ data: member });
  } catch (error) {
    console.error('Error fetching jury member:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH /api/admin/jury/members/[id] - Update jury member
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
      permission_needed: 'jury.update'
    });
    
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    
    const updateData: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (body.name !== undefined) updateData.name = body.name;
    if (body.email !== undefined) updateData.email = body.email;
    if (body.organization !== undefined) updateData.organization = body.organization;
    if (body.assigned_categories !== undefined) updateData.assigned_categories = body.assigned_categories;
    if (body.is_active !== undefined) updateData.is_active = body.is_active;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: member, error } = await (adminClient as any)
      .from('jury_members')
      .update(updateData)
      .eq('id', id)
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
        action: 'update',
        entity_type: 'jury_member',
        entity_id: id,
        details: { updated_fields: Object.keys(body) }
      });
    }

    return NextResponse.json({ data: member });
  } catch (error) {
    console.error('Error updating jury member:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/admin/jury/members/[id] - Delete jury member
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
      permission_needed: 'jury.delete'
    });
    
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Get member info for logging
    const { data: member } = await adminClient
      .from('jury_members')
      .select('name')
      .eq('id', id)
      .single();

    const memberData = member as Record<string, unknown> | null;

    const { error } = await adminClient
      .from('jury_members')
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
        entity_type: 'jury_member',
        entity_id: id,
        details: { name: memberData?.name }
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting jury member:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
