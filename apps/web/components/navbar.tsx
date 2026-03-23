"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Compass, LogIn, LogOut, Shield, SquarePen, History, Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

type CurrentUser = {
  id: string;
  email: string;
  fullName: string | null;
  role: 'STUDENT' | 'PATRON' | 'ADMIN';
};

type Notification = {
  id: string;
  message: string;
  isRead: boolean;
  type: string;
  createdAt: string;
  club: {
    id: string;
    name: string;
  };
};

type NotificationsResponse = {
  unreadCount: number;
  notifications: Notification[];
};

export function Navbar() {
  const [isMounted, setIsMounted] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userName, setUserName] = useState('Member');
  const [userRole, setUserRole] = useState<'STUDENT' | 'PATRON' | 'ADMIN' | null>(null);
  const [notifications, setNotifications] = useState<NotificationsResponse | null>(null);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);

  const fetchNotifications = async (accessToken: string) => {
    try {
      setIsLoadingNotifications(true);
      const response = await fetch('/api/clubs/user/notifications', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setNotifications(data);
      }
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setIsLoadingNotifications(false);
    }
  };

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

        // Fetch notifications
        fetchNotifications(accessToken);
      } else {
        setIsLoggedIn(false);
        setUserName('Member');
        setUserRole(null);
        setNotifications(null);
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
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="relative">
                    <Bell size={18} className="text-accent" />
                    {notifications && notifications.unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white">
                        {notifications.unreadCount > 99 ? '99+' : notifications.unreadCount}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80 border border-accent/20 bg-primary/95 p-0 backdrop-blur-xl">
                  <div className="border-b border-accent/20 p-4">
                    <h3 className="font-semibold text-white">Notifications</h3>
                  </div>
                  <div className="max-h-96 overflow-y-auto">
                    {isLoadingNotifications ? (
                      <div className="flex items-center justify-center p-6 text-sm text-white/60">
                        Loading...
                      </div>
                    ) : notifications && notifications.notifications.length > 0 ? (
                      <div className="divide-y divide-accent/10">
                        {notifications.notifications.map((notif) => (
                          <div
                            key={notif.id}
                            className={`p-3 transition-colors hover:bg-white/5 ${
                              !notif.isRead ? 'bg-accent/10' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-sm text-white">{notif.message}</p>
                                <p className="mt-1 text-xs text-white/50">{notif.club.name}</p>
                                <p className="mt-0.5 text-xs text-white/40">
                                  {new Date(notif.createdAt).toLocaleDateString()}
                                </p>
                              </div>
                              {!notif.isRead && (
                                <div className="mt-1 h-2 w-2 flex-shrink-0 rounded-full bg-accent" />
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-center justify-center p-6 text-sm text-white/60">
                        No notifications yet
                      </div>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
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
