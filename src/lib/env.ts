import { z } from 'zod';

// 更严格的环境变量验证
const envSchema = z.object({
  // 数据库配置
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required').refine(
    (url) => url.includes('postgresql://') || url.includes('postgres://'),
    'DATABASE_URL must be a valid PostgreSQL connection string'
  ),
  
  // JWT 配置
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters long').optional(),
  
  // 安全配置
  PEPPER: z.string().min(16, 'PEPPER must be at least 16 characters long').optional(),
  
  // AI 服务配置
  ZHIPU_API_KEY: z.string().optional(),
  ZHIPU_MODEL: z.string().optional(),
  
  // 应用配置
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  // 教学数据身份。当前竞赛演示环境必须显式标注为 DEMO，避免把种子数据写成真实成效。
  PLATFORM_DATA_MODE: z.enum(['DEMO', 'REAL', 'MIXED']).default('DEMO'),
  
  // 心智工坊跨站登录桥（可选；缺省时用 JWT_SECRET 签名、内置工坊域名白名单）
  WORKSHOP_SITE_URL: z.string().url().optional(),
  WORKSHOP_ALLOWED_ORIGINS: z.string().optional(),
  WORKSHOP_TOKEN_SECRET: z.string().min(32).optional(),

  // NextAuth 配置
  NEXTAUTH_SECRET: z.string().min(32, 'NEXTAUTH_SECRET must be at least 32 characters long').optional(),
  NEXTAUTH_URL: z.string().url().optional(),
});

type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function validateEnv(): Env {
  // 在开发环境中不使用缓存，确保环境变量更新能及时生效
  if (cachedEnv && process.env.NODE_ENV !== 'development') {
    return cachedEnv;
  }

  try {
    // 为了向后兼容，如果没有设置NEXTAUTH_SECRET，使用JWT_SECRET
    const envToValidate = {
      ...process.env,
      // 兼容 Vercel Postgres：优先使用 DATABASE_URL，否则回退到 POSTGRES_PRISMA_URL
      DATABASE_URL: process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL,
      NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET,
    };

    cachedEnv = envSchema.parse(envToValidate);
    return cachedEnv;
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.issues
        .map(e => `${e.path.join('.')}: ${e.message}`)
        .join('\n');
      
      const errorMessage = `
❌ 环境变量配置错误:
${missingVars}

请检查以下环境变量的配置：
${error.issues.map(e => `- ${e.path.join('.')}`).join('\n')}

运行以下命令生成安全密钥：
node -e "console.log('JWT_SECRET:', require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('NEXTAUTH_SECRET:', require('crypto').randomBytes(32).toString('hex'))"
`;
      
      throw new Error(errorMessage);
    }
    throw error;
  }
}

// 安全的环境变量获取函数
export function getJwtSecret(): string {
  const env = validateEnv();
  
  // 检查是否使用了默认/不安全的密钥
  const unsafeKeys = [
    'your-secret-key-change-in-production',
    'dev-secret-key-change-in-production',
    'secret',
    'jwt-secret',
    '12345678901234567890123456789012'
  ];
  
  if (unsafeKeys.includes(env.JWT_SECRET)) {
    throw new Error(
      'JWT_SECRET 使用了不安全的默认值。' +
      '请生成一个新的安全密钥并在环境变量中设置。'
    );
  }
  
  return env.JWT_SECRET;
}

export function getJwtRefreshSecret(): string {
  const env = validateEnv();
  return env.JWT_REFRESH_SECRET || env.JWT_SECRET;
}

export function getDatabaseUrl(): string {
  const env = validateEnv();
  return env.DATABASE_URL;
}

export function getPepper(): string {
  const env = validateEnv();
  return env.PEPPER || 'default-pepper-change-in-production';
}

export type DataProvenanceMode = 'DEMO' | 'REAL' | 'MIXED';

export type DataProvenance = {
  mode: DataProvenanceMode;
  label: string;
  note: string;
};

/**
 * 返回服务端统一的数据身份说明。环境变量缺失或值无效时安全回落到 DEMO，
 * 以免演示数据被前端静默解释为真实教学数据。
 */
export function getDataProvenance(): DataProvenance {
  const raw = process.env.PLATFORM_DATA_MODE?.trim().toUpperCase();
  const mode: DataProvenanceMode = raw === 'REAL' || raw === 'MIXED' ? raw : 'DEMO';
  if (mode === 'REAL') {
    return {
      mode,
      label: '真实教学数据',
      note: '仅汇总已授权班级在正式教学过程中产生的记录。',
    };
  }
  if (mode === 'MIXED') {
    return {
      mode,
      label: '混合数据',
      note: '同时包含正式教学记录与演示记录，查看结论时须按数据身份区分。',
    };
  }
  return {
    mode,
    label: '演示数据',
    note: '演示环境数据，不用于证明教学成效。',
  };
}

// 在应用启动时调用此函数进行验证
/**
 * 界面是否展示数据身份提示条。置 false 后前端不再渲染该提示条；
 * 服务端仍照常返回 dataProvenance，各页的数据校验与用途边界逻辑不受影响。
 */
export const SHOW_DATA_PROVENANCE_NOTICE = false;

export function checkRequiredEnvVars(): boolean {
  try {
    validateEnv();
    console.log('✅ 环境变量验证通过');
    return true;
  } catch (error) {
    console.error('❌ 环境变量验证失败:', error instanceof Error ? error.message : String(error));
    
    // 在开发环境中，打印更详细的错误信息
    if (process.env.NODE_ENV === 'development') {
      console.error('详细错误信息:', error);
    }
    
    throw error;
  }
}

// 导出验证后的环境变量（懒加载）
// 注意：不要在模块加载时就 validateEnv()，否则会在 Vercel build 阶段因为未配置环境变量而直接失败
export const env = () => validateEnv();
