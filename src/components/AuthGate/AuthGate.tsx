import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Lock, X } from 'lucide-react';
import { PeanutLogo } from '@/components/Header/Header';

interface AuthFormProps {
  submitting: boolean;
  error: string;
  onLogin: (username: string, password: string) => Promise<{ ok: boolean; redirectTo: string | null }>;
  onRegister: (username: string, password: string, displayName?: string) => Promise<{ ok: boolean; redirectTo: string | null }>;
  onSuccess: (redirectTo: string | null) => void;
  onCancel?: () => void;
  cancelLabel?: string;
}

function AuthForm({
  submitting,
  error,
  onLogin,
  onRegister,
  onSuccess,
  onCancel,
  cancelLabel = '返回首页',
}: AuthFormProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res =
      mode === 'login'
        ? await onLogin(username, password)
        : await onRegister(username, password, displayName);
    if (res.ok) {
      setPassword('');
      onSuccess(res.redirectTo);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F5F5F6] p-1 text-[13px]">
        <button
          type="button"
          onClick={() => setMode('login')}
          className={`h-9 rounded-lg transition-colors ${
            mode === 'login' ? 'bg-white font-semibold text-[#303030] shadow-sm' : 'text-[#666666]'
          }`}
        >
          账号登录
        </button>
        <button
          type="button"
          onClick={() => setMode('register')}
          className={`h-9 rounded-lg transition-colors ${
            mode === 'register' ? 'bg-white font-semibold text-[#303030] shadow-sm' : 'text-[#666666]'
          }`}
        >
          注册新账号
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="mb-1 block text-[12px] font-medium text-[#555555]">用户名</label>
          <input
            type="text"
            required
            minLength={3}
            maxLength={32}
            value={username}
            onChange={e => setUsername(e.target.value)}
            autoComplete="username"
            placeholder={mode === 'register' ? '3-32 位字母、数字或下划线' : '请输入用户名'}
            className="h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[14px] text-[#303030] focus:border-[#F52F4F] focus:bg-white focus:outline-none"
          />
        </div>

        {mode === 'register' && (
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#555555]">昵称（选填）</label>
            <input
              type="text"
              maxLength={40}
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              placeholder="展示在个人中心的昵称"
              className="h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[14px] text-[#303030] focus:border-[#F52F4F] focus:bg-white focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-[12px] font-medium text-[#555555]">密码</label>
          <input
            type="password"
            required
            minLength={mode === 'register' ? 8 : 1}
            value={password}
            onChange={e => setPassword(e.target.value)}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            placeholder={mode === 'register' ? '至少 8 位密码' : '请输入密码'}
            className="h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[14px] text-[#303030] focus:border-[#F52F4F] focus:bg-white focus:outline-none"
          />
        </div>

        {error && (
          <p className="rounded-xl bg-[#FFF1F3] px-3 py-2 text-[12.5px] text-[#C81E3A]">{error}</p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="h-10 w-full rounded-xl bg-[#F52F4F] text-[14px] font-semibold text-white transition-colors hover:bg-[#DE2342] disabled:opacity-60"
        >
          {submitting ? '提交中…' : mode === 'login' ? '登录花生' : '注册并登录'}
        </button>
      </form>

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="h-10 w-full rounded-xl border border-[#EAEAEA] text-[13.5px] font-medium text-[#555555] hover:bg-[#F7F7F7]"
        >
          {cancelLabel}
        </button>
      )}
    </div>
  );
}

interface AuthModalProps extends AuthFormProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({
  open,
  onClose,
  submitting,
  error,
  onLogin,
  onRegister,
  onSuccess,
}: AuthModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative w-full max-w-sm rounded-3xl border border-[#F0F0F0] bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="登录花生"
          >
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <PeanutLogo />
                <div>
                  <h2 className="font-display text-[17px] font-bold text-[#303030]">登录花生</h2>
                  <p className="text-[11.5px] text-[#888888]">登录后即可使用分析、动态与个人中心</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#888888] hover:bg-[#F5F5F5]"
                aria-label="关闭登录弹窗"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <AuthForm
              submitting={submitting}
              error={error}
              onLogin={onLogin}
              onRegister={onRegister}
              onSuccess={onSuccess}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

interface AuthRequiredViewProps extends AuthFormProps {
  title: string;
  description: string;
}

export function AuthRequiredView({
  title,
  description,
  submitting,
  error,
  onLogin,
  onRegister,
  onSuccess,
  onCancel,
}: AuthRequiredViewProps) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-sm flex-col justify-center px-4 pb-24 pt-6">
      <div className="rounded-3xl border border-[#F0F0F0] bg-white p-6 peanut-shadow-soft">
        <div className="mb-5 flex flex-col items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5F5F6] text-[#555555]">
            <Lock className="h-5 w-5" />
          </span>
          <h1 className="mt-3 font-display text-[18px] font-bold text-[#303030]">{title}</h1>
          <p className="mt-1 text-[13px] text-[#888888]">{description}</p>
        </div>

        <AuthForm
          submitting={submitting}
          error={error}
          onLogin={onLogin}
          onRegister={onRegister}
          onSuccess={onSuccess}
          onCancel={onCancel}
          cancelLabel="返回首页浏览"
        />
      </div>
    </div>
  );
}
