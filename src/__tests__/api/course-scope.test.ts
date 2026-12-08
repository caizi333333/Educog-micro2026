import { NextRequest } from 'next/server';
import { GET } from '@/app/api/course-scope/route';
import { verifyToken } from '@/lib/auth';

jest.mock('@/lib/auth', () => ({
  verifyToken: jest.fn(),
}));

describe('/api/course-scope', () => {
  const mockVerifyToken = verifyToken as jest.MockedFunction<typeof verifyToken>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('supports cookie-only authentication so games isolation applies without Bearer header', async () => {
    mockVerifyToken.mockResolvedValue({
      userId: 'student-1',
      email: 'student1@example.com',
      role: 'STUDENT',
    });
    const prisma = (globalThis as any).__mockPrisma;
    prisma.classEnrollment.findMany.mockResolvedValue([
      {
        classGroup: {
          name: '微控制2401',
          courseName: '微控制器应用技术',
          courseCode: '0872',
        },
      },
    ]);

    const request = {
      headers: new Headers(),
      cookies: {
        get: (name: string) => (name === 'accessToken' ? { name, value: 'cookie-jwt-token' } : undefined),
      },
    } as unknown as NextRequest;

    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockVerifyToken).toHaveBeenCalledWith('cookie-jwt-token');
    expect(body).toMatchObject({
      success: true,
      data: {
        courseCode: '0872',
        className: '微控制2401',
        isolated: true,
      },
    });
  });

  it('supports Authorization Bearer header', async () => {
    mockVerifyToken.mockResolvedValue({
      userId: 'student-2',
      email: 'student2@example.com',
      role: 'STUDENT',
    });
    const prisma = (globalThis as any).__mockPrisma;
    prisma.classEnrollment.findMany.mockResolvedValue([
      {
        classGroup: {
          name: '智工2401',
          courseName: '微控制器原理与接口技术',
          courseCode: '3084',
        },
      },
    ]);

    const request = {
      headers: new Headers({ authorization: 'Bearer bearer-jwt-token' }),
    } as unknown as NextRequest;

    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockVerifyToken).toHaveBeenCalledWith('bearer-jwt-token');
    expect(body).toMatchObject({
      success: true,
      data: {
        courseCode: '3084',
        isolated: true,
      },
    });
  });

  it('returns 401 when neither Bearer header nor accessToken cookie is present', async () => {
    const request = {
      headers: new Headers(),
    } as unknown as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(401);
    expect(mockVerifyToken).not.toHaveBeenCalled();
  });
});
