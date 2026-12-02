/**
 * 心智工坊替换旧实验系统的总开关。
 * true  = 学生端实验主入口全部指向嵌入式数字孪生工坊（/workshop）：
 *         实验工作台隐藏旧 2D 仿真实验卡片、侧边栏「实验仿真」直达工坊。
 *         旧 /simulation 路由与 UserExperiment 历史数据全部保留，深链仍可访问。
 * false = 恢复旧实验系统入口（一键回退）。
 */
export const WORKSHOP_PRIMARY = true;
