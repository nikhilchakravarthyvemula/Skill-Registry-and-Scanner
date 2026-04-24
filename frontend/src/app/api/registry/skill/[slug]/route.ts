import {
  fetchRegistry,
  getSkillBySlug,
  getRelatedSkills,
} from '@/lib/registry-server';
import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';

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

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const index = await getRegistryData();
  if (!index?.skills) {
    return NextResponse.json({ error: 'Registry unavailable' }, { status: 502 });
  }

  const skill = getSkillBySlug(index.skills, slug);
  if (!skill) {
    return NextResponse.json({ error: 'Skill not found' }, { status: 404 });
  }

  const related = getRelatedSkills(skill, index.skills);

  return NextResponse.json(
    { skill, related },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600',
      },
    }
  );
}
