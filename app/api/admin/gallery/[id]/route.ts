import { NextRequest, NextResponse } from 'next/server';

import { getAdminSupabase } from '@/lib/supabase/admin';

// Helper to determine which table an item belongs to by trying all three
async function findGalleryItem(adminClient: any, id: string) {
  // Try award_gallery
  const { data: awardItem } = await adminClient
    .from('award_gallery')
    .select(`*, award:awards(id, title)`)
    .eq('id', id)
    .single();
  
  if (awardItem) {
    return { item: awardItem, table: 'award_gallery', category: 'Awards' };
  }

  // Try event_gallery
  const { data: eventItem } = await adminClient
    .from('event_gallery')
    .select(`*, event:events(id, title)`)
    .eq('id', id)
    .single();
  
  if (eventItem) {
    return { item: eventItem, table: 'event_gallery', category: 'Events' };
  }

  // Try news_gallery
  const { data: newsItem } = await adminClient
    .from('news_gallery')
    .select(`*, news:news(id, title)`)
    .eq('id', id)
    .single();
  
  if (newsItem) {
    return { item: newsItem, table: 'news_gallery', category: 'News' };
  }

  return null;
}

// GET /api/admin/gallery/[id] - Get single gallery item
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
      permission_needed: 'gallery.view'
    });
    
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const result = await findGalleryItem(adminClient, id);
    
    if (!result) {
      return NextResponse.json({ error: 'Gallery item not found' }, { status: 404 });
    }

    return NextResponse.json({ 
      data: {
        ...result.item,
        category: result.category,
      }
    });
  } catch (error) {
    console.error('Error fetching gallery item:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH /api/admin/gallery/[id] - Update gallery item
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
      permission_needed: 'gallery.update'
    });
    
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Find which table the item belongs to
    const result = await findGalleryItem(adminClient, id);
    
    if (!result) {
      return NextResponse.json({ error: 'Gallery item not found' }, { status: 404 });
    }

    const body = await request.json();
    const { table, category } = result;
    
    // Build update data based on table type
    const updateData: Record<string, any> = {};

    if (body.image_url !== undefined) updateData.image_url = body.image_url;
    if (body.sort_order !== undefined) updateData.sort_order = body.sort_order;

    // Table-specific fields
    if (table === 'award_gallery') {
      if (body.title !== undefined) updateData.title = body.title;
      if (body.youtube_url !== undefined) updateData.youtube_url = body.youtube_url;
      if (body.type !== undefined) updateData.type = body.type;
      if (body.award_id !== undefined) updateData.award_id = body.award_id;
    } else if (table === 'event_gallery') {
      if (body.event_id !== undefined) updateData.event_id = body.event_id;
    } else if (table === 'news_gallery') {
      if (body.news_id !== undefined) updateData.news_id = body.news_id;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: item, error } = await (adminClient as any)
      .from(table)
      .update(updateData)
      .eq('id', id)
      .select('*')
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
        entity_type: table,
        entity_id: id,
        details: { updated_fields: Object.keys(body) }
      });
    }

    return NextResponse.json({ 
      data: {
        ...item,
        category,
      }
    });
  } catch (error) {
    console.error('Error updating gallery item:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/admin/gallery/[id] - Delete gallery item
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
      permission_needed: 'gallery.delete'
    });
    
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Find which table the item belongs to
    const result = await findGalleryItem(adminClient, id);
    
    if (!result) {
      return NextResponse.json({ error: 'Gallery item not found' }, { status: 404 });
    }

    const { item, table } = result;

    const { error } = await adminClient
      .from(table)
      .delete()
      .eq('id', id);
    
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
        action: 'delete',
        entity_type: table,
        entity_id: id,
        details: { title: item?.title }
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting gallery item:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
