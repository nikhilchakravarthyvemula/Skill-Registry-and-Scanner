import { NextRequest, NextResponse } from 'next/server';
import { getRawFileUrl } from '@/lib/skill-content';

export async function GET(request: NextRequest) {
  const repo = request.nextUrl.searchParams.get('repo');
  const path = request.nextUrl.searchParams.get('path') ?? 'SKILL.md';

  if (!repo) {
    return NextResponse.json({ error: 'Missing repo' }, { status: 400 });
  }

  const url = getRawFileUrl(repo, path);
  if (!url) {
    return NextResponse.json({ error: 'Unsupported repository URL' }, { status: 400 });
  }

  try {
    const res = await fetch(url, {
      headers: { Accept: 'text/plain, text/markdown' },
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: 'File not found', status: res.status },
        { status: 404 }
      );
    }
    const text = await res.text();
    const contentType = path.endsWith('.md') ? 'text/markdown' : 'text/plain';
    return new NextResponse(text, {
      headers: { 'Content-Type': `${contentType}; charset=utf-8` },
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to fetch file' },
      { status: 502 }
    );
  }
}
