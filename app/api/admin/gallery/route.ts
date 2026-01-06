import { NextRequest, NextResponse } from 'next/server';

import { getAdminSupabase } from '@/lib/supabase/admin';

// Type for unified gallery item
interface GalleryItem {
  id: string;
  image_url: string;
  title: string | null;
  youtube_url?: string | null;
  sort_order: number;
  created_at: string;
  category: 'Awards' | 'Events' | 'News';
  parent_id: string;
  parent_title?: string;
  type?: string;
}

// GET /api/admin/gallery - List gallery items from all three tables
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
      permission_needed: 'gallery.view'
    });
    
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const category = searchParams.get('category');

    const allItems: GalleryItem[] = [];

    // Fetch from award_gallery if no category filter or category is Awards
    if (!category || category === 'Awards') {
      const { data: awardGallery } = await adminClient
        .from('award_gallery')
        .select(`
          id,
          image_url,
          title,
          youtube_url,
          type,
          sort_order,
          created_at,
          award_id,
          award:awards(id, title)
        `)
        .order('sort_order', { ascending: true });

      if (awardGallery) {
        awardGallery.forEach((item: any) => {
          if (!search || item.title?.toLowerCase().includes(search.toLowerCase())) {
            allItems.push({
              id: item.id,
              image_url: item.image_url,
              title: item.title,
              youtube_url: item.youtube_url,
              type: item.type,
              sort_order: item.sort_order,
              created_at: item.created_at,
              category: 'Awards',
              parent_id: item.award_id,
              parent_title: item.award?.title,
            });
          }
        });
      }
    }

    // Fetch from event_gallery if no category filter or category is Events
    if (!category || category === 'Events') {
      const { data: eventGallery } = await adminClient
        .from('event_gallery')
        .select(`
          id,
          image_url,
          sort_order,
          created_at,
          event_id,
          event:events(id, title)
        `)
        .order('sort_order', { ascending: true });

      if (eventGallery) {
        eventGallery.forEach((item: any) => {
          allItems.push({
            id: item.id,
            image_url: item.image_url,
            title: item.event?.title || 'Event Image',
            sort_order: item.sort_order,
            created_at: item.created_at,
            category: 'Events',
            parent_id: item.event_id,
            parent_title: item.event?.title,
          });
        });
      }
    }

    // Fetch from news_gallery if no category filter or category is News
    if (!category || category === 'News') {
      const { data: newsGallery } = await adminClient
        .from('news_gallery')
        .select(`
          id,
          image_url,
          sort_order,
          created_at,
          news_id,
          news:news(id, title)
        `)
        .order('sort_order', { ascending: true });

      if (newsGallery) {
        newsGallery.forEach((item: any) => {
          allItems.push({
            id: item.id,
            image_url: item.image_url,
            title: item.news?.title || 'News Image',
            sort_order: item.sort_order,
            created_at: item.created_at,
            category: 'News',
            parent_id: item.news_id,
            parent_title: item.news?.title,
          });
        });
      }
    }

    // Sort by created_at descending
    allItems.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return NextResponse.json({ data: allItems });
  } catch (error) {
    console.error('Error fetching gallery:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/admin/gallery - Create gallery item in appropriate table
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
      permission_needed: 'gallery.create'
    });
    
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const category = body.category || 'Events';

    let item: any = null;
    let error: any = null;

    // Route to appropriate table based on category
    if (category === 'Awards') {
      if (!body.award_id) {
        return NextResponse.json({ error: 'award_id is required for Awards gallery' }, { status: 400 });
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await (adminClient as any)
        .from('award_gallery')
        .insert({
          award_id: body.award_id,
          image_url: body.image_url,
          title: body.title || null,
          youtube_url: body.youtube_url || null,
          type: body.type || 'photo',
          sort_order: body.sort_order || 0,
        })
        .select(`*, award:awards(id, title)`)
        .single();
      item = result.data;
      error = result.error;
    } else if (category === 'Events') {
      if (!body.event_id) {
        return NextResponse.json({ error: 'event_id is required for Events gallery' }, { status: 400 });
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await (adminClient as any)
        .from('event_gallery')
        .insert({
          event_id: body.event_id,
          image_url: body.image_url,
          sort_order: body.sort_order || 0,
        })
        .select(`*, event:events(id, title)`)
        .single();
      item = result.data;
      error = result.error;
    } else if (category === 'News') {
      if (!body.news_id) {
        return NextResponse.json({ error: 'news_id is required for News gallery' }, { status: 400 });
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await (adminClient as any)
        .from('news_gallery')
        .insert({
          news_id: body.news_id,
          image_url: body.image_url,
          sort_order: body.sort_order || 0,
        })
        .select(`*, news:news(id, title)`)
        .single();
      item = result.data;
      error = result.error;
    } else {
      return NextResponse.json({ error: 'Invalid category. Must be Awards, Events, or News' }, { status: 400 });
    }
    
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
        entity_type: `${category.toLowerCase()}_gallery`,
        entity_id: item.id,
        details: { title: body.title, category }
      });
    }

    return NextResponse.json({ 
      data: {
        ...item,
        category,
        parent_id: body.award_id || body.event_id || body.news_id,
      }
    });
  } catch (error) {
    console.error('Error creating gallery item:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
