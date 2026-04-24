import { fetchRegistry } from '@/lib/registry-server';
import { filterSkills } from '@/lib/filter-skills';
import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

async function getRegistryData() {
  if (process.env.NODE_ENV === 'development') {
    const localPath = path.join(process.cwd(), '..', 'cli', 'index.json');
    if (fs.existsSync(localPath)) {
      try {
        return JSON.parse(fs.readFileSync(localPath, 'utf-8'));
      } catch {
        // Fall through
      }
    }
  }
  return fetchRegistry();
}

export async function GET(request: NextRequest) {
  const index = await getRegistryData();
  if (!index?.skills) {
    return NextResponse.json({ error: 'Registry unavailable' }, { status: 502 });
  }

  const { searchParams } = new URL(request.url);
  const full = searchParams.get('full') === '1';

  const headers = {
    'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600',
  };

  // Full registry for CLI (backward compatible)
  if (full) {
    return NextResponse.json(
      { skills: index.skills, version: index.version, updatedAt: index.updatedAt },
      { headers }
    );
  }

  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
  const limit = Math.min(
    MAX_LIMIT,
    Math.max(1, parseInt(searchParams.get('limit') ?? String(DEFAULT_LIMIT), 10))
  );
  const search = searchParams.get('search') ?? '';
  const category = searchParams.get('category') ?? 'all';

  const filtered = filterSkills(index.skills, search, category);
  const total = filtered.length;
  const totalPages = Math.ceil(total / limit);
  const start = (page - 1) * limit;
  const skills = filtered.slice(start, start + limit);

  return NextResponse.json(
    {
      skills,
      total,
      page,
      limit,
      totalPages,
      version: index.version,
      updatedAt: index.updatedAt,
    },
    { headers }
  );
}
