import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LoginPage from '@/app/login/page';
import { useToast } from '@/hooks/use-toast';
import { storeAuth, clearStoredAuth } from '@/lib/auth-storage';

// HyperLoginPage 依赖 useSearchParams；PublicSiteChrome/LabScene 为纯展示件
jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));
jest.mock('@/components/shared/LabScene', () => ({
  LabScene: () => null,
}));
jest.mock('@/components/shared/PublicSiteChrome', () => ({
  PublicSiteHeader: () => null,
  PublicSiteFooter: () => null,
}));
jest.mock('@/lib/auth-storage', () => ({
  storeAuth: jest.fn(),
  clearStoredAuth: jest.fn(),
}));
jest.mock('@/hooks/use-toast', () => ({
  useToast: jest.fn(),
}));

global.fetch = jest.fn();
const mockFetch = fetch as jest.MockedFunction<typeof fetch>;
const mockToast = jest.fn();
const mockStoreAuth = storeAuth as jest.MockedFunction<typeof storeAuth>;
const mockClearStoredAuth = clearStoredAuth as jest.MockedFunction<typeof clearStoredAuth>;

describe('LoginPage（HyperLoginPage）', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useToast as jest.Mock).mockReturnValue({ toast: mockToast });
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ user: { id: 'u-1', role: 'STUDENT' } }),
    } as Response);
  });

  it('renders login page with role tabs and student defaults', () => {
    render(<LoginPage />);

    expect(screen.getByText('欢迎回到工作台')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /学生/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /教师/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /管理员/ })).toBeInTheDocument();
    expect(screen.getByText('学号或用户名')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('请输入密码')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '进入学习空间' })).toBeInTheDocument();
  });

  it('switches account label and submit text by role', () => {
    render(<LoginPage />);

    fireEvent.click(screen.getByRole('button', { name: /教师/ }));
    expect(screen.getByText('工号 / 邮箱 / 用户名')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '进入教师工作台' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /管理员/ }));
    expect(screen.getByText('管理员账号 / 邮箱')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '进入管理后台' })).toBeInTheDocument();
  });

  it('shows inline error when submitted with empty fields', async () => {
    render(<LoginPage />);

    fireEvent.click(screen.getByRole('button', { name: '进入学习空间' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('请填写账号和密码。');
    });
    expect(mockFetch).not.toHaveBeenCalledWith(
      '/api/auth/login',
      expect.anything(),
    );
  });

  it('stores auth and toasts on successful login', async () => {
    // jsdom 不支持导航，压掉 location.href 的 Not implemented 噪音
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<LoginPage />);

    fireEvent.change(screen.getByPlaceholderText('学号或用户名均可'), {
      target: { value: '2024990001' },
    });
    fireEvent.change(screen.getByPlaceholderText('请输入密码'), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: '进入学习空间' }));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/auth/login',
        expect.objectContaining({ method: 'POST' }),
      );
      expect(mockStoreAuth).toHaveBeenCalled();
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: '登录成功' }),
      );
    });
    consoleSpy.mockRestore();
  });

  it('surfaces server error message on failed login', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ error: '账号或密码不正确' }),
    } as Response);
    render(<LoginPage />);

    fireEvent.change(screen.getByPlaceholderText('学号或用户名均可'), {
      target: { value: 'nobody' },
    });
    fireEvent.change(screen.getByPlaceholderText('请输入密码'), {
      target: { value: 'wrong' },
    });
    fireEvent.click(screen.getByRole('button', { name: '进入学习空间' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('账号或密码不正确');
    });
    expect(mockStoreAuth).not.toHaveBeenCalled();
  });

  it('rejects login when returned role mismatches the selected tab', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ user: { id: 'u-9', role: 'TEACHER' } }),
    } as Response);
    // 角色不符时组件会补发 /api/auth/logout，需要第二个 resolved 值
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    } as Response);
    render(<LoginPage />);

    fireEvent.change(screen.getByPlaceholderText('学号或用户名均可'), {
      target: { value: 'teacher01' },
    });
    fireEvent.change(screen.getByPlaceholderText('请输入密码'), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: '进入学习空间' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        '当前账号与所选登录角色不一致',
      );
    });
    expect(mockClearStoredAuth).toHaveBeenCalled();
    expect(mockStoreAuth).not.toHaveBeenCalled();
  });

  it('toggles password visibility', () => {
    render(<LoginPage />);

    const passwordInput = screen.getByPlaceholderText('请输入密码');
    expect(passwordInput).toHaveAttribute('type', 'password');

    const toggle = screen.getByRole('button', { name: '显示密码' });
    fireEvent.click(toggle);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: '隐藏密码' })).toBeInTheDocument();
  });
});
