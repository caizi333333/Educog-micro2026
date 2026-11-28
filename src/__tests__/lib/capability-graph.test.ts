import {
  capabilityGraphStats,
  capabilityNodeById,
  capabilityNodes,
  capabilityTierMeta,
} from '@/lib/capability-graph';
import { knowledgePoints } from '@/lib/knowledge-points';

describe('capability graph SSOT', () => {
  const validKpIds = new Set(knowledgePoints.map((point) => point.id));

  it('defines five OBE course objectives with valid parent hierarchy', () => {
    expect(capabilityGraphStats.courseObjectives).toBe(5);
    expect(capabilityGraphStats.indicatorGroups).toBeGreaterThanOrEqual(7);
    expect(capabilityGraphStats.evidenceNodes).toBeGreaterThanOrEqual(8);

    const ids = new Set<string>();
    for (const node of capabilityNodes) {
      expect(ids.has(node.id)).toBe(false);
      ids.add(node.id);
      expect(capabilityTierMeta[node.tier]).toBeDefined();
      if (node.level > 1) {
        expect(node.parentId).toBeTruthy();
        const parent = capabilityNodeById[node.parentId!];
        expect(parent).toBeDefined();
        expect(parent.level).toBe(node.level - 1);
      }
    }
  });

  it('links every capability node to real knowledge point IDs', () => {
    for (const node of capabilityNodes) {
      expect(node.relatedKnowledgePoints.length).toBeGreaterThan(0);
      for (const kpId of node.relatedKnowledgePoints) {
        expect(validKpIds.has(kpId)).toBe(true);
      }
    }
  });
});
