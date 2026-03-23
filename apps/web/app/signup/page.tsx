"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/use-auth';
import { SignupFormValues, signupSchema } from '@/lib/auth-schemas';

export default function SignupPage() {
  const router = useRouter();
  const { signup, isPending, error, hasStoredSession } = useAuth();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    if (hasStoredSession()) {
      router.replace('/');
      return;
    }

    setIsCheckingAuth(false);
  }, [hasStoredSession, router]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: SignupFormValues) => {
    await signup(values);
    router.push('/');
    router.refresh();
  };

  if (isCheckingAuth) {
    return (
      <section className="flex min-h-[calc(100vh-9rem)] items-center justify-center">
        <div className="text-sm text-white/75">Loading...</div>
      </section>
    );
  }

  return (
    <section className="flex min-h-[calc(100vh-9rem)] items-center justify-center px-2 py-8">
      <div className="w-full max-w-md rounded-3xl border border-white/20 bg-white/[0.07] p-7 shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_20px_60px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:p-8">
        <h1 className="font-[var(--font-heading)] text-3xl font-semibold text-white">Create your account</h1>
        <p className="mt-2 text-sm text-white/70">Join ClubIn and start discovering your campus communities.</p>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-2">
            <label htmlFor="fullName" className="text-sm font-medium text-white/90">
              Full name
            </label>
            <Input id="fullName" type="text" placeholder="Amina Yusuf" {...register('fullName')} />
            {errors.fullName ? <p className="text-sm text-red-300">{errors.fullName.message}</p> : null}
          </div>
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
            <Input id="password" type="password" placeholder="At least 8 characters" {...register('password')} />
            {errors.password ? <p className="text-sm text-red-300">{errors.password.message}</p> : null}
          </div>
          <div className="space-y-2">
            <label htmlFor="confirmPassword" className="text-sm font-medium text-white/90">
              Confirm password
            </label>
            <Input id="confirmPassword" type="password" placeholder="Re-enter your password" {...register('confirmPassword')} />
            {errors.confirmPassword ? <p className="text-sm text-red-300">{errors.confirmPassword.message}</p> : null}
          </div>
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <Button type="submit" className="w-full" size="lg" disabled={isPending}>
            {isPending ? 'Creating account...' : 'Sign up'}
          </Button>
          <p className="text-center text-sm text-white/65">
            Already have an account?{' '}
            <Link href="/login" className="text-accent hover:text-white">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </section>
  );
}
