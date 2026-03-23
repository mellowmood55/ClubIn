"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Compass, LogIn, LogOut, Shield, SquarePen, History } from 'lucide-react';
import { Button } from '@/components/ui/button';

type CurrentUser = {
  id: string;
  email: string;
  fullName: string | null;
  role: 'STUDENT' | 'PATRON' | 'ADMIN';
};

export function Navbar() {
  const [isMounted, setIsMounted] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userName, setUserName] = useState('Member');
  const [userRole, setUserRole] = useState<'STUDENT' | 'PATRON' | 'ADMIN' | null>(null);

  useEffect(() => {
    const checkAuth = () => {
      if (typeof window === 'undefined') {
        return;
      }

      console.log('Navbar checking storage...', localStorage.getItem('clubin.accessToken'));

      const accessToken = window.localStorage.getItem('clubin.accessToken');
      const serializedUser = window.localStorage.getItem('clubin.currentUser');

      if (accessToken) {
        setIsLoggedIn(true);

        if (serializedUser) {
          try {
            const parsedUser = JSON.parse(serializedUser) as CurrentUser;
            setUserName(parsedUser.fullName || parsedUser.email || 'Member');
            setUserRole(parsedUser.role);
          } catch {
            setUserName('Member');
            setUserRole(null);
          }
        } else {
          setUserRole(null);
        }
      } else {
        setIsLoggedIn(false);
        setUserName('Member');
        setUserRole(null);
      }
    };

    checkAuth();

    if (typeof window !== 'undefined') {
      window.addEventListener('storage-update', checkAuth);
    }

    setIsMounted(true);

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage-update', checkAuth);
      }
    };
  }, []);

  const handleLogout = () => {
    if (typeof window === 'undefined') {
      return;
    }

    window.localStorage.removeItem('clubin.accessToken');
    window.localStorage.removeItem('clubin.currentUser');
    window.dispatchEvent(new Event('storage-update'));
    setIsLoggedIn(false);
    setUserName('Member');
    setUserRole(null);
    window.location.href = '/login';
  };

  const canCreateClub = userRole === 'PATRON' || userRole === 'ADMIN';
  const isAdmin = userRole === 'ADMIN';

  return (
    <header className="sticky top-0 z-20 border-b border-accent/20 bg-primary/95 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-accent shadow-mint" />
          <span className="font-[var(--font-heading)] text-2xl font-bold tracking-wide text-white">
            Club
            <span className="text-accent drop-shadow-[0_0_12px_rgba(197,160,40,0.9)] group-hover:text-white">
              In
            </span>
          </span>
        </Link>
        <nav className="flex items-center gap-3">
          {isMounted ? isLoggedIn ? (
            <>
              <Button asChild variant="outline">
                <Link href="/" className="inline-flex items-center gap-2">
                  <Compass size={16} />
                  Discovery
                </Link>
              </Button>
              {canCreateClub ? (
                <Button asChild variant="outline">
                  <Link href="/clubs/create" className="inline-flex items-center gap-2">
                    <SquarePen size={16} />
                    Create Club
                  </Link>
                </Button>
              ) : null}
              {userRole === 'STUDENT' ? (
                <Button asChild variant="outline">
                  <Link href="/dashboard/attendance" className="inline-flex items-center gap-2">
                    <History size={16} />
                    My Attendance
                  </Link>
                </Button>
              ) : null}
              {isAdmin ? (
                <Button asChild variant="outline">
                  <Link href="/admin" className="inline-flex items-center gap-2">
                    <Shield size={16} />
                    Admin Panel
                  </Link>
                </Button>
              ) : null}
              <span className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-sm text-white/90">
                Hi, {userName}
              </span>
              <Button type="button" variant="outline" onClick={handleLogout} className="inline-flex items-center gap-2">
                <LogOut size={16} />
                Logout
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="outline">
                <Link href="/" className="inline-flex items-center gap-2">
                  <Compass size={16} />
                  Discovery
                </Link>
              </Button>
              <Button asChild variant="mint">
                <Link href="/login" className="inline-flex items-center gap-2">
                  <LogIn size={16} />
                  Login
                </Link>
              </Button>
            </>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
