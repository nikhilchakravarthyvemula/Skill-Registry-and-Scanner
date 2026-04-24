import { NextRequest, NextResponse } from 'next/server';
import { parseRepoUrl } from '@/lib/skill-content';

interface GhContentItem {
  name: string;
  path: string;
  type: 'file' | 'dir';
}

export async function GET(request: NextRequest) {
  const repo = request.nextUrl.searchParams.get('repo');
  const path = request.nextUrl.searchParams.get('path') ?? '';

  if (!repo) {
    return NextResponse.json({ error: 'Missing repo' }, { status: 400 });
  }

  const info = parseRepoUrl(repo);
  if (!info || info.provider !== 'github') {
    return NextResponse.json(
      { error: 'Only GitHub repositories supported for directory listing' },
      { status: 400 }
    );
  }

  // path is the full path from repo root; when empty, use skill root (info.path)
  const fullPath = (path || info.path || '').replace(/\/+/g, '/').replace(/\/$/, '');
  const url = `https://api.github.com/repos/${info.owner}/${info.repo}/contents/${fullPath}?ref=${info.branch}`;

  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/vnd.github.v3+json' },
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: 'Directory not found', status: res.status },
        { status: res.status === 404 ? 404 : 502 }
      );
    }
    const data = await res.json();
    const items = Array.isArray(data) ? data : [data];
    const list: GhContentItem[] = items
      .filter((item: { type: string }) => item.type === 'file' || item.type === 'dir')
      .map((item: { name: string; path: string; type: string }) => ({
        name: item.name,
        path: item.path,
        type: item.type as 'file' | 'dir',
      }));
    return NextResponse.json(list);
  } catch {
    return NextResponse.json(
      { error: 'Failed to fetch directory' },
      { status: 502 }
    );
  }
}
