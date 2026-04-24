'use client';

import { useCallback, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MarkdownContent } from './markdown-content';
import * as Accordion from '@radix-ui/react-accordion';
import { MdFolder, MdFolderOpen, MdInsertDriveFile } from 'react-icons/md';
import { cn } from '@/lib/utils';
import type { SkillManifest } from '@/types/skill';
import { parseRepoUrl } from '@/lib/skill-content';

interface ContentItem {
  name: string;
  path: string;
  type: 'file' | 'dir';
}

async function fetchContents(repo: string, path: string): Promise<ContentItem[]> {
  const params = new URLSearchParams({ repo, path });
  const res = await fetch(`/api/repo-contents?${params}`);
  if (!res.ok) throw new Error('Failed to fetch');
  return res.json();
}

async function fetchFileContent(repo: string, path: string): Promise<string> {
  const params = new URLSearchParams({ repo, path });
  const res = await fetch(`/api/skill-content?${params}`);
  if (!res.ok) throw new Error('Failed to fetch');
  return res.text();
}

const SKILL_FILES = ['SKILL.md', 'skill.yaml', 'skill.yml', 'skill.json'];

function sortItems(items: ContentItem[]): ContentItem[] {
  return [...items].sort((a, b) => {
    const aIsSkill = a.type === 'file' && SKILL_FILES.includes(a.name);
    const bIsSkill = b.type === 'file' && SKILL_FILES.includes(b.name);
    if (aIsSkill && !bIsSkill) return -1;
    if (!aIsSkill && bIsSkill) return 1;
    if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

interface SkillFileViewerProps {
  skill: SkillManifest;
}

export function SkillFileViewer({ skill }: SkillFileViewerProps) {
  const info = parseRepoUrl(skill.repository ?? '');
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [expandedDirs, setExpandedDirs] = useState<string[]>([]);

  const rootPath = info?.path ?? '';

  const { data: rootItems, isLoading, error } = useQuery({
    queryKey: ['repo-contents', skill.repository, rootPath],
    queryFn: () => fetchContents(skill.repository, rootPath),
    enabled: !!skill.repository && !!info && info.provider === 'github',
  });

  const { data: fileContent, isLoading: contentLoading } = useQuery({
    queryKey: ['skill-file', skill.repository, selectedPath],
    queryFn: () => fetchFileContent(skill.repository, selectedPath!),
    enabled: !!selectedPath && !!skill.repository,
  });

  // Auto-select SKILL.md when root loads
  useEffect(() => {
    if (rootItems && !selectedPath) {
      const skillFile = rootItems.find(
        (i) => i.type === 'file' && SKILL_FILES.includes(i.name)
      );
      const firstFile = rootItems.find((i) => i.type === 'file');
      setSelectedPath((skillFile ?? firstFile)?.path ?? null);
    }
  }, [rootItems, selectedPath]);

  if (!skill.repository?.trim()) return null;
  if (!info || info.provider !== 'github') return null;

  if (isLoading) {
    return (
      <div className="rounded-lg border border-border bg-card p-6">
        <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-4">
          Skill Files
        </h2>
        <div className="h-48 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  if (error || !rootItems?.length) {
    return (
      <div className="rounded-lg border border-border bg-card p-6">
        <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-4">
          Skill Files
        </h2>
        <p className="text-sm text-muted-foreground">
          No files found or repository not accessible.
        </p>
      </div>
    );
  }

  const sortedItems = sortItems(rootItems);

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground px-4 py-3 sm:px-6 sm:py-4 border-b border-border">
        Skill Files
      </h2>
      <div className="grid min-h-[280px] sm:min-h-[320px] md:grid-cols-[minmax(200px,260px)_1fr]">
        <div className="max-h-[240px] overflow-y-auto border-b border-border py-2 sm:max-h-[480px] md:border-b-0 md:border-r md:border-border">
          <FileTree
            repo={skill.repository}
            items={sortedItems}
            basePath={rootPath}
            selectedPath={selectedPath}
            onSelectFile={setSelectedPath}
            expandedDirs={expandedDirs}
            setExpandedDirs={setExpandedDirs}
          />
        </div>
        <div className="p-4 overflow-x-auto overflow-y-auto sm:p-6">
          {contentLoading && selectedPath ? (
            <div className="h-32 animate-pulse rounded bg-muted" />
          ) : fileContent !== undefined ? (
            <div>
              {selectedPath?.endsWith('.md') ||
              selectedPath?.endsWith('.yaml') ||
              selectedPath?.endsWith('.yml') ? (
                <MarkdownContent content={fileContent} />
              ) : (
                <pre className="overflow-x-auto rounded-lg bg-muted p-4 text-sm text-foreground whitespace-pre-wrap">
                  {fileContent}
                </pre>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Select a file to view its contents.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface FileTreeProps {
  repo: string;
  items: ContentItem[];
  basePath: string;
  selectedPath: string | null;
  onSelectFile: (path: string) => void;
  expandedDirs: string[];
  setExpandedDirs: React.Dispatch<React.SetStateAction<string[]>>;
}

function FileTree({
  repo,
  items,
  selectedPath,
  onSelectFile,
  expandedDirs,
  setExpandedDirs,
}: FileTreeProps) {
  return (
    <Accordion.Root
      type="multiple"
      value={expandedDirs}
      onValueChange={setExpandedDirs}
      className="space-y-0.5 px-2"
    >
      {items.map((item) =>
        item.type === 'dir' ? (
          <DirItem
            key={item.path}
            repo={repo}
            item={item}
            selectedPath={selectedPath}
            onSelectFile={onSelectFile}
            expandedDirs={expandedDirs}
            setExpandedDirs={setExpandedDirs}
          />
        ) : (
          <button
            key={item.path}
            type="button"
            onClick={() => onSelectFile(item.path)}
            className={cn(
              'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
              selectedPath === item.path
                ? 'bg-primary/20 text-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
          >
            <MdInsertDriveFile className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{item.name}</span>
          </button>
        )
      )}
    </Accordion.Root>
  );
}

interface DirItemProps {
  repo: string;
  item: ContentItem;
  selectedPath: string | null;
  onSelectFile: (path: string) => void;
  expandedDirs: string[];
  setExpandedDirs: React.Dispatch<React.SetStateAction<string[]>>;
}

function DirItem({
  repo,
  item,
  selectedPath,
  onSelectFile,
  expandedDirs,
  setExpandedDirs,
}: DirItemProps) {
  const isExpanded = expandedDirs.includes(item.path);

  const { data: children, isLoading } = useQuery({
    queryKey: ['repo-contents', repo, item.path],
    queryFn: () => fetchContents(repo, item.path),
    enabled: isExpanded,
  });

  const sortedChildren = children ? sortItems(children) : [];

  return (
    <Accordion.Item value={item.path} className="border-none">
      <Accordion.Header>
        <Accordion.Trigger
          className={cn(
            'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-foreground hover:bg-accent hover:text-accent-foreground'
          )}
        >
          {isExpanded ? (
            <MdFolderOpen className="size-4 shrink-0 text-primary" />
          ) : (
            <MdFolder className="size-4 shrink-0 text-primary" />
          )}
          <span className="truncate">{item.name}</span>
        </Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Content className="data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down overflow-hidden">
        <div className="ml-4 border-l border-border pl-2 py-1">
          {isLoading ? (
            <div className="py-1 text-xs text-muted-foreground">Loading...</div>
          ) : (
            <Accordion.Root
              type="multiple"
              value={expandedDirs}
              onValueChange={setExpandedDirs}
              className="space-y-0.5"
            >
              {sortedChildren.map((child) =>
                child.type === 'dir' ? (
                  <DirItem
                    key={child.path}
                    repo={repo}
                    item={child}
                    selectedPath={selectedPath}
                    onSelectFile={onSelectFile}
                    expandedDirs={expandedDirs}
                    setExpandedDirs={setExpandedDirs}
                  />
                ) : (
                  <button
                    key={child.path}
                    type="button"
                    onClick={() => onSelectFile(child.path)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                      selectedPath === child.path
                        ? 'bg-primary/20 text-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    )}
                  >
                    <MdInsertDriveFile className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{child.name}</span>
                  </button>
                )
              )}
            </Accordion.Root>
          )}
        </div>
      </Accordion.Content>
    </Accordion.Item>
  );
}
