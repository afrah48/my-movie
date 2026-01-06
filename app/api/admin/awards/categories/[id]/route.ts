import { NextRequest, NextResponse } from 'next/server';

import { getAdminSupabase } from '@/lib/supabase/admin';

// GET /api/admin/awards/categories/[id] - Get single category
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

    const { data: category, error } = await adminClient
      .from('award_categories')
      .select('*, nominations:award_nominations(*)')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    if (!category) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    return NextResponse.json({ data: category });
  } catch (error) {
    console.error('Error fetching award category:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH /api/admin/awards/categories/[id] - Update category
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
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: category, error } = await (adminClient as any)
      .from('award_categories')
      .update({
        name: body.name,
        description: body.description,
        year: body.year,
        status: body.status,
        updated_at: new Date().toISOString(),
      })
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
        entity_type: 'award_category',
        entity_id: id,
        details: { name: body.name, year: body.year }
      });
    }

    return NextResponse.json({ data: category });
  } catch (error) {
    console.error('Error updating award category:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/admin/awards/categories/[id] - Delete category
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

    // Check for existing nominations
    const { count } = await adminClient
      .from('award_nominations')
      .select('*', { count: 'exact', head: true })
      .eq('category_id', id);

    if (count && count > 0) {
      return NextResponse.json({ 
        error: 'Cannot delete category with nominations. Remove nominations first.' 
      }, { status: 400 });
    }

    // Get category info for logging
    const { data: category } = await adminClient
      .from('award_categories')
      .select('name')
      .eq('id', id)
      .single();

    const categoryData = category as Record<string, unknown> | null;

    const { error } = await adminClient
      .from('award_categories')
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
        entity_type: 'award_category',
        entity_id: id,
        details: { name: categoryData?.name }
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting award category:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
