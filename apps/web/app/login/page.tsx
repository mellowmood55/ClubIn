"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Chrome } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { useAuth } from '@/hooks/use-auth';
import { LoginFormValues, loginSchema } from '@/lib/auth-schemas';
import { getValidToken } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function LoginPage() {
  const router = useRouter();
  const { login, isPending, error } = useAuth();
  const [token, setToken] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const existingToken = getValidToken();
    console.log('PORTAL STATUS:', !!existingToken);

    if (existingToken) {
      setToken(existingToken);
      router.replace('/');
      return;
    }

    setToken(null);
  }, [router]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    await login(values);
    router.push('/');
    router.refresh();
  };

  if (token === undefined) {
    return (
      <section className="flex min-h-[calc(100vh-9rem)] items-center justify-center">
        <div className="text-sm text-white/75">Loading...</div>
      </section>
    );
  }

  if (token) {
    return null;
  }

  return (
    <section className="flex min-h-[calc(100vh-9rem)] items-center justify-center px-2 py-8">
      <div className="w-full max-w-md rounded-3xl border border-white/20 bg-white/[0.07] p-7 shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_20px_60px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:p-8">
        <h1 className="font-[var(--font-heading)] text-3xl font-semibold text-white">Welcome back</h1>
        <p className="mt-2 text-sm text-white/70">Sign in to continue building your campus network.</p>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium text-white/90">
              Email
            </label>
            <Input id="email" type="email" placeholder="you@university.edu" {...register('email')} />
            {errors.email ? <p className="text-sm text-red-300">{errors.email.message}</p> : null}
          </div>
          <div className="space-y-2">
            <label htmlFor="password" className="text-sm font-medium text-white/90">
              Password
            </label>
            <Input id="password" type="password" placeholder="Enter your password" {...register('password')} />
            {errors.password ? <p className="text-sm text-red-300">{errors.password.message}</p> : null}
          </div>
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <Button type="submit" className="w-full" size="lg" disabled={isPending}>
            {isPending ? 'Signing in...' : 'Continue'}
          </Button>
          <Button type="button" variant="mint" className="w-full" size="lg">
            <Chrome size={18} />
            Continue with Google
          </Button>
          <p className="text-center text-sm text-white/65">
            New here?{' '}
            <Link href="/signup" className="text-accent hover:text-white">
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </section>
  );
}
