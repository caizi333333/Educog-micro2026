import {
  CORE_MINDMAP_MODULES,
  CORE_MINDMAP_NODES,
  CORE_MINDMAP_NODE_BY_ID,
  CORE_MINDMAP_STAGES,
  CROSS_CHAPTER_CHAINS,
  coreMindmapStats,
  filterNodesByTrack,
  getDownstreamNodeIds,
} from '@/lib/core-mindmap';

describe('core-mindmap SSOT integrity', () => {
  it('defines 5 engineering stages, 9 modules, 36 core nodes, and 6 cross-chapter chains', () => {
    expect(CORE_MINDMAP_STAGES).toHaveLength(5);
    expect(CORE_MINDMAP_MODULES).toHaveLength(9);
    expect(CORE_MINDMAP_NODES).toHaveLength(36);
    expect(CROSS_CHAPTER_CHAINS).toHaveLength(6);
    expect(coreMindmapStats.nodeCount).toBe(36);
    expect(coreMindmapStats.chainCount).toBe(6);
  });

  it('has unique node IDs and valid stage/module/prerequisite references', () => {
    const stageIds = new Set(CORE_MINDMAP_STAGES.map((s) => s.id));
    const moduleIds = new Set(CORE_MINDMAP_MODULES.map((m) => m.id));
    const nodeIds = new Set(CORE_MINDMAP_NODES.map((n) => n.id));

    expect(nodeIds.size).toBe(CORE_MINDMAP_NODES.length);
    expect(CORE_MINDMAP_NODE_BY_ID.size).toBe(CORE_MINDMAP_NODES.length);

    for (const node of CORE_MINDMAP_NODES) {
      expect(stageIds.has(node.stageId)).toBe(true);
      expect(moduleIds.has(node.moduleId)).toBe(true);
      for (const prereq of node.prereqs) {
        expect(nodeIds.has(prereq)).toBe(true);
        expect(prereq).not.toBe(node.id);
      }
    }

    for (const chain of CROSS_CHAPTER_CHAINS) {
      expect(chain.nodeIds.length).toBeGreaterThanOrEqual(4);
      for (const id of chain.nodeIds) {
        expect(nodeIds.has(id)).toBe(true);
      }
    }
  });

  it('populates all four required pedagogical dimensions (重点/难点/考点/思政) without raw LaTeX delimiters', () => {
    for (const node of CORE_MINDMAP_NODES) {
      expect(node.keyPoints.length).toBeGreaterThanOrEqual(2);
      expect(node.difficulties.length).toBeGreaterThanOrEqual(1);
      expect(node.examPoints.length).toBeGreaterThanOrEqual(1);
      expect(node.ideology.code.trim().length).toBeGreaterThan(0);
      expect(node.ideology.theme.trim().length).toBeGreaterThan(0);
      expect(node.ideology.caseTitle.trim().length).toBeGreaterThan(0);
      expect(node.ideology.quote.trim().length).toBeGreaterThan(0);
      expect(node.ideology.outcome.trim().length).toBeGreaterThan(0);
      expect(node.platformLinks.length).toBeGreaterThanOrEqual(1);

      const allText = [
        node.title,
        node.tagline,
        ...node.keyPoints,
        ...node.difficulties,
        ...node.examPoints,
        node.ideology.caseTitle,
        node.ideology.quote,
      ].join('\n');
      expect(allText).not.toContain('\\(');
      expect(allText).not.toContain('\\)');
    }
  });

  it('correctly filters dual-track 0872 vs 3084 curricula and computes downstream dependencies', () => {
    const track0872 = filterNodesByTrack('0872');
    const track3084 = filterNodesByTrack('3084');

    expect(track0872.some((n) => n.id === '7.6')).toBe(true);
    expect(track0872.some((n) => n.id === '10.1')).toBe(false);
    expect(track3084.some((n) => n.id === '10.1')).toBe(true);
    expect(track3084.some((n) => n.id === '7.6')).toBe(false);
    expect(track0872.some((n) => n.id === '8.4')).toBe(true);
    expect(track3084.some((n) => n.id === '8.4')).toBe(true);

    const downstreamFromClock = getDownstreamNodeIds('2.3');
    expect(downstreamFromClock).toEqual(expect.arrayContaining(['6.1', '6.2', '7.3']));
  });
});
