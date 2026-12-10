/**
 * 实验注册表与工坊固件清单对账测试。
 * 工坊（public/firmware_bundle.json）是实验体系的唯一权威来源：
 * 任一固件实验若未登记进 experiment-registry，或登记的分层/标题漂移，则测试失败——
 * 新增工坊实验必须同步登记，杜绝"工坊上了新实验平台统计却不知道"的脱节。
 */
import fs from 'fs';
import path from 'path';
import {
  WORKSHOP_EXPERIMENTS,
  CORE_WORKSHOP_EXPERIMENTS,
  coreExperimentsForCourse,
  coreExperimentsByLab,
  getWorkshopExperiment,
  isLegacyExperimentId,
  isLiveExperimentId,
  isWorkshopExperimentId,
} from '@/lib/experiment-registry';

type FirmwareLab = {
  id: string;
  title: string;
  cat: string;
  group: string;
  scope?: string;
};

function firmwareLabs(): FirmwareLab[] {
  const raw = fs.readFileSync(path.join(process.cwd(), 'public/firmware_bundle.json'), 'utf8');
  const bundle = JSON.parse(raw) as { labs: FirmwareLab[] };
  return bundle.labs;
}

describe('experiment-registry 与工坊固件清单对账', () => {
  const labs = firmwareLabs();

  it('工坊每个固件实验都已登记，且分层一致', () => {
    const registered = new Map(WORKSHOP_EXPERIMENTS.map((e) => [e.id, e]));
    const missing: string[] = [];
    const layerDrift: string[] = [];
    for (const lab of labs) {
      const entry = registered.get(lab.id);
      if (!entry) {
        missing.push(`${lab.id}（${lab.title}）`);
        continue;
      }
      if (entry.layer !== lab.cat) {
        layerDrift.push(`${lab.id}: 登记=${entry.layer} 工坊=${lab.cat}`);
      }
    }
    expect(missing).toEqual([]);
    expect(layerDrift).toEqual([]);
  });

  it('注册表没有登记工坊已删除的实验', () => {
    const firmwareIds = new Set(labs.map((l) => l.id));
    const orphans = WORKSHOP_EXPERIMENTS.filter((e) => !firmwareIds.has(e.id)).map((e) => e.id);
    expect(orphans).toEqual([]);
  });

  it('课内 18 项均有引导讲解（完成事件的前提）', () => {
    expect(CORE_WORKSHOP_EXPERIMENTS).toHaveLength(18);
    expect(CORE_WORKSHOP_EXPERIMENTS.every((e) => e.hasGuide)).toBe(true);
    const guidesRaw = fs.readFileSync(path.join(process.cwd(), 'public/static/lab_guides_3084.json'), 'utf8');
    const guides = JSON.parse(guidesRaw) as { guides: Record<string, unknown> };
    const withoutGuide = CORE_WORKSHOP_EXPERIMENTS.filter((e) => !(e.id in guides.guides)).map((e) => e.id);
    expect(withoutGuide).toEqual([]);
  });

  it('课内实验覆盖实验一~八，且每项 labNumber 与标题一致', () => {
    const labNumbers = new Set(CORE_WORKSHOP_EXPERIMENTS.map((e) => e.labNumber));
    expect([...labNumbers].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const cn = ['一', '二', '三', '四', '五', '六', '七', '八'];
    for (const e of CORE_WORKSHOP_EXPERIMENTS) {
      expect(e.title).toContain(`实验${cn[(e.labNumber ?? 1) - 1]}`);
    }
  });
});

describe('experiment-registry 课程口径', () => {
  it('3084 课内为 18 项，0872 排除蜂鸣器/电机后为 14 项', () => {
    expect(coreExperimentsForCourse('3084')).toHaveLength(18);
    expect(coreExperimentsForCourse('0872')).toHaveLength(14);
    expect(coreExperimentsForCourse(null)).toHaveLength(18);
  });

  it('0872 分组不含实验六/实验八', () => {
    const groups = coreExperimentsByLab('0872');
    expect(groups.map((g) => g.meta.labNumber)).toEqual([1, 2, 3, 4, 5, 7]);
    const groups3084 = coreExperimentsByLab('3084');
    expect(groups3084.map((g) => g.meta.labNumber)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe('experiment-registry 新旧体系边界', () => {
  it('工坊 ID 属于活体系，旧 exp/proj ID 属于归档', () => {
    expect(isWorkshopExperimentId('12_lab2_lsd1_asm')).toBe(true);
    expect(isLiveExperimentId('12_lab2_lsd1_asm')).toBe(true);
    expect(isLegacyExperimentId('exp01')).toBe(true);
    expect(isLegacyExperimentId('proj04')).toBe(true);
    expect(isLiveExperimentId('exp01')).toBe(false);
    expect(isLiveExperimentId('proj04')).toBe(false);
    expect(isLiveExperimentId('random-unknown')).toBe(false);
  });

  it('注册表查询助手', () => {
    expect(getWorkshopExperiment('03_timer_asm')?.labNumber).toBe(3);
    expect(getWorkshopExperiment('exp01')).toBeNull();
  });

describe('firmware scope 字段对账', () => {
  it('firmware 中 scope=c3084 的集合与注册表 c3084 core 项一致', () => {
    const labs = firmwareLabs();
    const fwC3084 = new Set(labs.filter((l) => l.scope === 'c3084').map((l) => l.id));
    const regC3084 = new Set(CORE_WORKSHOP_EXPERIMENTS.filter((e) => e.scope === 'c3084').map((e) => e.id));
    expect(fwC3084).toEqual(regC3084);
  });
});
});
