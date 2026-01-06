import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase/admin';

// GET - Get single news article
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = getAdminSupabase();
    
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
      .rpc('has_permission', { check_user_id: user.id, permission_needed: 'news.view' });

    if (!hasPermission) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const { data: news, error } = await supabase
      .from('news')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ error: 'Article not found' }, { status: 404 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: news });
  } catch (error) {
    console.error('News GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH - Update news article
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = getAdminSupabase();
    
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
      .rpc('has_permission', { check_user_id: user.id, permission_needed: 'news.update' });

    if (!hasPermission) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const { data: existingNews, error: fetchError } = await supabase
      .from('news')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !existingNews) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }

    const existingNewsData = existingNews as Record<string, unknown> & {
      slug: string;
      title: string;
      published_at: string | null;
      is_published: boolean;
      content?: string;
      excerpt?: string;
      image_url?: string;
      category?: string;
      author?: string;
      is_featured?: boolean;
    };

    const body = await request.json();

    // Update slug if title changed
    let newSlug = existingNewsData.slug;
    if (body.title && body.title !== existingNewsData.title) {
      newSlug = body.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

      const { data: existing } = await supabase
        .from('news')
        .select('id')
        .eq('slug', newSlug)
        .neq('id', id)
        .single();

      if (existing) {
        newSlug = `${newSlug}-${Date.now()}`;
      }
    }

    // Set published_at if publishing for first time
    let publishedAt = existingNewsData.published_at;
    if (body.is_published && !existingNewsData.is_published && !existingNewsData.published_at) {
      publishedAt = new Date().toISOString();
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: news, error } = await (supabase as any)
      .from('news')
      .update({
        title: body.title ?? existingNewsData.title,
        slug: newSlug,
        content: body.content ?? existingNewsData.content,
        excerpt: body.excerpt ?? existingNewsData.excerpt,
        image_url: body.image_url ?? existingNewsData.image_url,
        category: body.category ?? existingNewsData.category,
        author: body.author ?? existingNewsData.author,
        is_published: body.is_published ?? existingNewsData.is_published,
        is_featured: body.is_featured ?? existingNewsData.is_featured,
        published_at: publishedAt,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const newsData = news as Record<string, unknown>;

    // Log activity
    const { data: adminStaff } = await supabase
      .from('admin_staff')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (adminStaff) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase as any).from('admin_staff_activity').insert({
        staff_id: (adminStaff as Record<string, unknown>).id,
        user_id: user.id,
        action_type: 'update',
        entity_type: 'news',
        entity_id: newsData.id,
        entity_name: newsData.title,
        old_data: existingNewsData,
        new_data: newsData,
        changes_summary: `Updated article: ${newsData.title}`,
      });
    }

    return NextResponse.json({ data: news });
  } catch (error) {
    console.error('News PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE - Delete news article
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = getAdminSupabase();
    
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
      .rpc('has_permission', { check_user_id: user.id, permission_needed: 'news.delete' });

    if (!hasPermission) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const { data: news, error: fetchError } = await supabase
      .from('news')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !news) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }

    const newsData = news as Record<string, unknown>;

    const { error } = await supabase
      .from('news')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Log activity
    const { data: adminStaff } = await supabase
      .from('admin_staff')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (adminStaff) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase as any).from('admin_staff_activity').insert({
        staff_id: (adminStaff as Record<string, unknown>).id,
        user_id: user.id,
        action_type: 'delete',
        entity_type: 'news',
        entity_id: newsData.id,
        entity_name: newsData.title,
        old_data: newsData,
        changes_summary: `Deleted article: ${newsData.title}`,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('News DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
