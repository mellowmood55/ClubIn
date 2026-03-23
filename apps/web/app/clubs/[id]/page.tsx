"use client";

import Link from 'next/link';
import {
  CalendarDays,
  Code2,
  Crown,
  FileText,
  FolderOpen,
  KeyRound,
  Link2,
  MapPin,
  Megaphone,
  PlusCircle,
  Presentation,
  Star,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EventForm } from '@/components/event-form';
import { RequestVerificationButton } from '@/components/events/EventCard';
import { AttendanceSection } from '@/components/attendance-section';
import { AttendanceHistory } from '@/components/attendance-history';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type ClubEvent = {
  id: string;
  title: string;
  description: string | null;
  isCheckInActive?: boolean;
  registrationDeadline?: string | null;
  startsAt: string;
  endsAt: string | null;
  location: string | null;
  price: string | number;
  currency: string;
};

type ClubDetails = {
  id: string;
  name: string;
  description: string | null;
  category: 'ACADEMIC' | 'SPORTS' | 'ARTS' | 'RELIGION' | 'TECH';
  leaderboardLabel?: string;
  memberTerm?: string;
  pointsTerm?: string;
  secretaryRoleDescription?: string | null;
  treasurerRoleDescription?: string | null;
  createdById: string;
  events: ClubEvent[];
};

type MembershipStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';
type ClubRoleValue = 'MEMBER' | 'SECRETARY' | 'TREASURER' | 'VICE_CHAIR' | 'CHAIRPERSON';

type MyMembership = {
  id: string;
  clubId: string;
  status: MembershipStatus;
  clubRole?: ClubRoleValue;
};

type MyRsvp = {
  eventId: string;
  paymentStatus: 'PENDING' | 'PENDING_VERIFICATION' | 'PAID' | 'COMPLETED' | 'ATTENDED' | 'FAILED';
  attendanceStatus: 'NOT_ATTEMPTED' | 'FAILED' | 'PRESENT';
};

type MyFeedback = {
  eventId: string;
  rating: number;
  comment: string;
  updatedAt: string;
};

type LeaderboardMember = {
  rank: number;
  points: number;
  userId: string;
  userName: string;
  userImage: string | null;
};

type LeaderboardResponse = {
  clubId: string;
  clubName: string;
  leaderboardLabel?: string;
  memberTerm?: string;
  pointsTerm?: string;
  leaderboard: LeaderboardMember[];
};

type ClubAnnouncement = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  authorId: string;
  clubId: string;
  author: {
    id: string;
    fullName: string | null;
  };
};

type ClubResource = {
  id: string;
  title: string;
  url: string;
  category: string;
  eventId: string | null;
  clubId: string;
  createdAt: string;
  event: {
    id: string;
    title: string;
  } | null;
};

const ROLE_BADGE_STYLES: Record<ClubRoleValue, string> = {
  CHAIRPERSON: 'border-amber-300/60 bg-amber-400/20 text-amber-200',
  VICE_CHAIR: 'border-violet-300/60 bg-violet-400/20 text-violet-200',
  SECRETARY: 'border-sky-300/60 bg-sky-400/20 text-sky-200',
  TREASURER: 'border-emerald-300/60 bg-emerald-400/20 text-emerald-200',
  MEMBER: 'border-slate-300/50 bg-slate-400/15 text-slate-200',
};

const ROLE_LABELS: Record<ClubRoleValue, string> = {
  CHAIRPERSON: 'Chairperson',
  VICE_CHAIR: 'Vice-Chair',
  SECRETARY: 'Secretary',
  TREASURER: 'Treasurer',
  MEMBER: 'Member',
};

export default function ClubDetailsPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [club, setClub] = useState<ClubDetails | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'events' | 'attendance' | 'leaderboard' | 'resources'>('events');
  const [membershipStatus, setMembershipStatus] = useState<MembershipStatus | null>(null);
  const [membershipRole, setMembershipRole] = useState<ClubRoleValue | null>(null);
  const [checkinCodes, setCheckinCodes] = useState<Record<string, string>>({});
  const [verifyingEventId, setVerifyingEventId] = useState<string | null>(null);
  const [myRsvps, setMyRsvps] = useState<Record<string, MyRsvp>>({});
  const [myFeedbacks, setMyFeedbacks] = useState<Record<string, MyFeedback>>({});
  const [openFeedbackEventId, setOpenFeedbackEventId] = useState<string | null>(null);
  const [feedbackRatings, setFeedbackRatings] = useState<Record<string, number>>({});
  const [feedbackComments, setFeedbackComments] = useState<Record<string, string>>({});
  const [submittingFeedbackEventId, setSubmittingFeedbackEventId] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardMember[]>([]);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState(false);
  const [announcements, setAnnouncements] = useState<ClubAnnouncement[]>([]);
  const [isLoadingAnnouncements, setIsLoadingAnnouncements] = useState(false);
  const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = useState(false);
  const [isPostingAnnouncement, setIsPostingAnnouncement] = useState(false);
  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementMessage, setAnnouncementMessage] = useState('');
  const [resources, setResources] = useState<ClubResource[]>([]);
  const [isLoadingResources, setIsLoadingResources] = useState(false);
  const [isResourceModalOpen, setIsResourceModalOpen] = useState(false);
  const [isCreatingResource, setIsCreatingResource] = useState(false);
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [resourceCategory, setResourceCategory] = useState('Slides');

  const loadClub = async () => {
    try {
      const res = await fetch(`${API_URL}/clubs/${id}`);
      if (!res.ok) {
        throw new Error('Unable to load club');
      }

      const payload = (await res.json()) as ClubDetails;
      setClub(payload);
    } catch {
      setClub(null);
    } finally {
      setIsLoading(false);
    }
  };

  const loadLeaderboard = async () => {
    if (!id) return;
    setIsLoadingLeaderboard(true);
    try {
      const res = await fetch(`${API_URL}/api/clubs/${id}/leaderboard`);
      if (!res.ok) {
        throw new Error('Failed to load leaderboard');
      }

      const payload = (await res.json()) as LeaderboardResponse;
      setLeaderboard(payload.leaderboard);
    } catch (error) {
      console.error('Leaderboard load failed:', error);
      setLeaderboard([]);
    } finally {
      setIsLoadingLeaderboard(false);
    }
  };

  const loadAnnouncements = async () => {
    if (!id) return;

    setIsLoadingAnnouncements(true);
    try {
      const res = await fetch(`${API_URL}/api/clubs/${id}/announcements`);
      if (!res.ok) {
        throw new Error('Failed to load announcements');
      }

      const payload = (await res.json()) as ClubAnnouncement[];
      setAnnouncements(payload);
    } catch (error) {
      console.error('Announcement load failed:', error);
      setAnnouncements([]);
    } finally {
      setIsLoadingAnnouncements(false);
    }
  };

  const loadResources = async (token: string | null) => {
    if (!id || !token) {
      setResources([]);
      return;
    }

    setIsLoadingResources(true);
    try {
      const res = await fetch(`${API_URL}/api/clubs/${id}/resources`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        throw new Error('Failed to load resources');
      }

      const payload = (await res.json()) as ClubResource[];
      setResources(payload);
    } catch (error) {
      console.error('Resource load failed:', error);
      setResources([]);
    } finally {
      setIsLoadingResources(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'leaderboard') {
      void loadLeaderboard();
    }
  }, [activeTab, id]);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    setAccessToken(token);
    const userRaw = typeof window !== 'undefined' ? localStorage.getItem('clubin.currentUser') : null;
    if (userRaw) {
      try {
        const user = JSON.parse(userRaw) as { id?: string; role: string };
        setCurrentUserId(user.id ?? null);
        setCurrentUserRole(user.role);
      } catch {
        setCurrentUserId(null);
        setCurrentUserRole(null);
      }
    }

    if (id) {
      void loadClub();
      void loadAnnouncements();
      void loadResources(token);

      if (token) {
        void (async () => {
          try {
            const res = await fetch(`${API_URL}/memberships/mine`, {
              headers: { Authorization: `Bearer ${token}` },
            });

            if (!res.ok) {
              return;
            }

            const memberships = (await res.json()) as MyMembership[];
            const current = memberships.find((item) => item.clubId === id);
            if (!current) {
              return;
            }

            setMembershipStatus(current.status);
            setMembershipRole(current.clubRole ?? 'MEMBER');

            const rsvpRes = await fetch(`${API_URL}/api/events/club/${id}/my-rsvps`, {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            });

            if (rsvpRes.ok) {
              const payload = (await rsvpRes.json()) as { rsvps: MyRsvp[] };
              const nextMap: Record<string, MyRsvp> = {};
              for (const rsvp of payload.rsvps) {
                nextMap[rsvp.eventId] = rsvp;
              }
              setMyRsvps(nextMap);
            }

            const feedbackRes = await fetch(`${API_URL}/api/events/club/${id}/my-feedbacks`, {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            });

            if (feedbackRes.ok) {
              const payload = (await feedbackRes.json()) as { feedbacks: MyFeedback[] };
              const nextFeedbackMap: Record<string, MyFeedback> = {};
              const nextRatings: Record<string, number> = {};
              const nextComments: Record<string, string> = {};

              for (const feedback of payload.feedbacks) {
                nextFeedbackMap[feedback.eventId] = feedback;
                nextRatings[feedback.eventId] = feedback.rating;
                nextComments[feedback.eventId] = feedback.comment;
              }

              setMyFeedbacks(nextFeedbackMap);
              setFeedbackRatings(nextRatings);
              setFeedbackComments(nextComments);
            }
          } catch {
            // Keep page usable if membership lookup fails.
          }
        })();
      }
    }
  }, [id]);

  const handleCreateResource = async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    if (!token) {
      setToastMessage('You must be logged in to add resources');
      setTimeout(() => setToastMessage(null), 2200);
      return;
    }

    const trimmedTitle = resourceTitle.trim();
    const trimmedUrl = resourceUrl.trim();
    if (!trimmedTitle || !trimmedUrl || !resourceCategory.trim()) {
      setToastMessage('Title, URL and category are required');
      setTimeout(() => setToastMessage(null), 2200);
      return;
    }

    setIsCreatingResource(true);
    try {
      const res = await fetch(`${API_URL}/api/clubs/${id}/resources`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: trimmedTitle,
          url: trimmedUrl,
          category: resourceCategory,
        }),
      });

      const payload = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        throw new Error(payload?.message || 'Failed to add resource');
      }

      setResourceTitle('');
      setResourceUrl('');
      setResourceCategory('Slides');
      setIsResourceModalOpen(false);
      await loadResources(token);
      setToastMessage('Resource added to vault');
      setTimeout(() => setToastMessage(null), 2200);
    } catch (createError) {
      setToastMessage(createError instanceof Error ? createError.message : 'Failed to add resource');
      setTimeout(() => setToastMessage(null), 2200);
    } finally {
      setIsCreatingResource(false);
    }
  };

  const handlePostAnnouncement = async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    if (!token) {
      setToastMessage('You must be logged in to post updates');
      setTimeout(() => setToastMessage(null), 2200);
      return;
    }

    const trimmedTitle = announcementTitle.trim();
    const trimmedMessage = announcementMessage.trim();

    if (!trimmedTitle || !trimmedMessage) {
      setToastMessage('Title and message are required');
      setTimeout(() => setToastMessage(null), 2200);
      return;
    }

    setIsPostingAnnouncement(true);
    try {
      const res = await fetch(`${API_URL}/api/clubs/${id}/announcements`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: trimmedTitle,
          content: trimmedMessage,
        }),
      });

      const payload = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        throw new Error(payload?.message || 'Failed to post update');
      }

      setAnnouncementTitle('');
      setAnnouncementMessage('');
      setIsAnnouncementModalOpen(false);
      await loadAnnouncements();
      setToastMessage('Announcement posted successfully');
      setTimeout(() => setToastMessage(null), 2200);
    } catch (postError) {
      setToastMessage(postError instanceof Error ? postError.message : 'Failed to post update');
      setTimeout(() => setToastMessage(null), 2200);
    } finally {
      setIsPostingAnnouncement(false);
    }
  };

  const handleBooking = async (eventId: string, price: number | string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    if (!token) {
      setToastMessage('You must be logged in to register');
      setTimeout(() => setToastMessage(null), 2200);
      return;
    }

    if (Number(price) > 0) {
      return;
    }

    try {
      const res = await fetch(`${API_URL}/events/${eventId}/register`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.message || 'Failed to register');
      }

      const payload = (await res.json().catch(() => null)) as {
        message?: string;
        paymentStatus?: MyRsvp['paymentStatus'];
      } | null;

      setToastMessage(payload?.message || 'Success! You are booked');
      setTimeout(() => setToastMessage(null), 2200);
      setMyRsvps((prev) => ({
        ...prev,
        [eventId]: {
          eventId,
          paymentStatus: payload?.paymentStatus ?? (Number(price) > 0 ? 'PENDING_VERIFICATION' : 'COMPLETED'),
          attendanceStatus: prev[eventId]?.attendanceStatus ?? 'NOT_ATTEMPTED',
        },
      }));
      router.refresh();
      // Reload club data to reflect the registration
      await loadClub();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed';
      setToastMessage(message);
      setTimeout(() => setToastMessage(null), 2200);
    }
  };

  const handleCreateEvent = async (values: {
    title: string;
    description?: string;
    startsAt: string;
    registrationDeadline?: string;
    location?: string;
    price?: number;
  }) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    if (!token || !club) return;

    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          clubId: club.id,
          title: values.title,
          description: values.description,
          startsAt: values.startsAt,
          registrationDeadline: values.registrationDeadline || undefined,
          location: values.location,
          price: values.price ?? 0,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to create event');
      }

      setIsModalOpen(false);
      await loadClub();
      setToastMessage('Event created successfully');
      setTimeout(() => setToastMessage(null), 2200);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMoveEventToRecycleBin = async (eventId: string, eventTitle: string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    if (!token) {
      setToastMessage('You must be logged in to manage events');
      setTimeout(() => setToastMessage(null), 2200);
      return;
    }

    const confirmed = window.confirm(
      'Move to Recycle Bin? It will be permanently deleted in 14 days.',
    );
    if (!confirmed) {
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/events/${eventId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const payload = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        throw new Error(payload?.message || 'Failed to move event to recycle bin');
      }

      setToastMessage(payload?.message || `${eventTitle} moved to recycle bin`);
      setTimeout(() => setToastMessage(null), 2600);
      router.refresh();
      await loadClub();
    } catch (deleteError) {
      setToastMessage(deleteError instanceof Error ? deleteError.message : 'Failed to move event to recycle bin');
      setTimeout(() => setToastMessage(null), 2600);
    }
  };

  const handleVerifyCode = async (eventId: string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    if (!token) {
      setToastMessage('You must be logged in to check in');
      setTimeout(() => setToastMessage(null), 2200);
      return;
    }

    const rawCode = checkinCodes[eventId] || '';
    const code = rawCode.trim();
    if (!/^\d{6}$/.test(code)) {
      setToastMessage('Enter the 6-digit live code');
      setTimeout(() => setToastMessage(null), 2200);
      return;
    }

    setVerifyingEventId(eventId);
    try {
      const res = await fetch(`${API_URL}/api/events/${eventId}/verify-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code }),
      });

      const payload = (await res.json().catch(() => null)) as {
        message?: string;
        studentName?: string;
        attendanceStatus?: 'NOT_ATTEMPTED' | 'FAILED' | 'PRESENT';
      } | null;
      if (!res.ok) {
        const message = payload?.message || 'Incorrect';

        if (message === 'Incorrect') {
          setMyRsvps((prev) => {
            const rsvp = prev[eventId];
            if (!rsvp) {
              return prev;
            }

            return {
              ...prev,
              [eventId]: {
                ...rsvp,
                attendanceStatus: payload?.attendanceStatus ?? 'FAILED',
              },
            };
          });
          setToastMessage('Attempt Failed. Please see the Patron to reset your attempt.');
        } else {
          setToastMessage(message === 'Not on guest list' ? 'Not on Guest List' : message);
        }

        setTimeout(() => setToastMessage(null), 2600);
        return;
      }

      const pointsTerm = (club?.pointsTerm || 'Points').trim() || 'Points';
      setToastMessage(
        payload?.studentName
          ? `Attendance Verified! Checked in: ${payload.studentName} +10 ${pointsTerm} earned! 🚀`
          : `Attendance Verified! +10 ${pointsTerm} earned! 🚀`,
      );
      setMyRsvps((prev) => {
        const rsvp = prev[eventId];
        if (!rsvp) {
          return prev;
        }

        return {
          ...prev,
          [eventId]: {
            ...rsvp,
            paymentStatus: 'ATTENDED',
            attendanceStatus: 'PRESENT',
          },
        };
      });
      router.refresh();
      setCheckinCodes((prev) => ({ ...prev, [eventId]: '' }));
      setTimeout(() => setToastMessage(null), 2600);
    } catch {
      setToastMessage('Verification failed. Please retry.');
      setTimeout(() => setToastMessage(null), 2600);
    } finally {
      setVerifyingEventId(null);
    }
  };

  const handleSubmitFeedback = async (eventId: string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    if (!token) {
      setToastMessage('You must be logged in to submit feedback');
      setTimeout(() => setToastMessage(null), 2200);
      return;
    }

    const rating = feedbackRatings[eventId] ?? 0;
    const comment = (feedbackComments[eventId] ?? '').trim();

    if (rating < 1 || rating > 5) {
      setToastMessage('Please select a rating from 1 to 5 stars');
      setTimeout(() => setToastMessage(null), 2200);
      return;
    }

    if (comment.length < 2) {
      setToastMessage('Please add a short comment before submitting');
      setTimeout(() => setToastMessage(null), 2200);
      return;
    }

    setSubmittingFeedbackEventId(eventId);
    try {
      const res = await fetch(`${API_URL}/api/events/${eventId}/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rating, comment }),
      });

      const payload = (await res.json().catch(() => null)) as
        | { message?: string; feedback?: MyFeedback }
        | null;

      if (!res.ok) {
        throw new Error(payload?.message || 'Failed to submit feedback');
      }

      const feedback = payload?.feedback ?? {
        eventId,
        rating,
        comment,
        updatedAt: new Date().toISOString(),
      };

      setMyFeedbacks((prev) => ({
        ...prev,
        [eventId]: feedback,
      }));
      setOpenFeedbackEventId(null);
      setToastMessage(payload?.message || 'Feedback submitted successfully');
      setTimeout(() => setToastMessage(null), 2400);
    } catch (submitError) {
      setToastMessage(submitError instanceof Error ? submitError.message : 'Failed to submit feedback');
      setTimeout(() => setToastMessage(null), 2400);
    } finally {
      setSubmittingFeedbackEventId(null);
    }
  };

  if (isLoading) {
    return <p className="text-sm text-white/60">Loading club details...</p>;
  }

  if (!club) {
    return <p className="text-sm text-red-300">Club not found or failed to load.</p>;
  }

  const isOwner = Boolean(club && currentUserId && club.createdById === currentUserId);
  const canManageByRole =
    membershipStatus === 'ACCEPTED' &&
    (membershipRole === 'CHAIRPERSON' || membershipRole === 'SECRETARY' || membershipRole === 'TREASURER');
  const canManageClub = isOwner || currentUserRole === 'ADMIN' || Boolean(canManageByRole);

  const canCreateEvents = currentUserRole === 'PATRON' || currentUserRole === 'ADMIN';
  const canManageEvents = currentUserRole === 'PATRON' || currentUserRole === 'ADMIN';
  const canPostAnnouncements =
    currentUserRole === 'ADMIN' ||
    (membershipStatus === 'ACCEPTED' && (membershipRole === 'SECRETARY' || membershipRole === 'CHAIRPERSON'));
  const canAddResources =
    currentUserRole === 'ADMIN' ||
    (membershipStatus === 'ACCEPTED' &&
      (membershipRole === 'CHAIRPERSON' ||
        membershipRole === 'VICE_CHAIR' ||
        membershipRole === 'SECRETARY' ||
        membershipRole === 'TREASURER'));

  const getResourceIcon = (category: string, url: string) => {
    const normalizedCategory = category.toLowerCase();
    const normalizedUrl = url.toLowerCase();

    if (normalizedCategory.includes('code') || normalizedUrl.includes('github')) {
      return <Code2 size={16} className="text-[#C5A028]" />;
    }

    if (normalizedCategory.includes('slide') || normalizedCategory.includes('deck')) {
      return <Presentation size={16} className="text-[#C5A028]" />;
    }

    if (normalizedCategory.includes('document') || normalizedCategory.includes('doc') || normalizedUrl.includes('.pdf')) {
      return <FileText size={16} className="text-[#C5A028]" />;
    }

    return <FolderOpen size={16} className="text-[#C5A028]" />;
  };

  return (
    <section className="space-y-8">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 shadow-glow backdrop-blur-sm sm:p-8">
        <div className="mb-3 inline-flex rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent">
          {club.category}
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <h1 className="font-[var(--font-heading)] text-3xl font-bold text-white sm:text-4xl">
              {club.name}
            </h1>
            <p className="max-w-3xl text-sm text-white/75 sm:text-base">
              {club.description ?? 'No description yet for this club.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {canManageClub ? (
              <Link href={`/clubs/${club.id}/manage`}>
                <Button variant="default" className="bg-accent text-primary hover:bg-accent/90">
                  Manage Club
                </Button>
              </Link>
            ) : null}

            {canCreateEvents ? (
              <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
                <DialogTrigger asChild>
                  <Button variant="mint">
                    <PlusCircle size={16} />
                    Add New Event
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Event</DialogTitle>
                    <DialogDescription>
                      Create a new event for {club.name}. It will appear in this club list instantly.
                    </DialogDescription>
                  </DialogHeader>
                  <EventForm onSubmit={handleCreateEvent} isSubmitting={isSubmitting} />
                </DialogContent>
              </Dialog>
            ) : null}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#C5A028]/30 bg-[#1B2238] p-6 shadow-glow backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-white">
            <Megaphone size={18} className="text-[#C5A028]" />
            Latest Announcements
          </h2>

          {canPostAnnouncements ? (
            <Dialog open={isAnnouncementModalOpen} onOpenChange={setIsAnnouncementModalOpen}>
              <DialogTrigger asChild>
                <Button className="bg-[#C5A028] text-[#1B2238] hover:bg-[#C5A028]/90">Post Update</Button>
              </DialogTrigger>
              <DialogContent className="border-[#C5A028]/30 bg-[#1B2238] text-white">
                <DialogHeader>
                  <DialogTitle className="text-white">Post Club Update</DialogTitle>
                  <DialogDescription className="text-white/70">
                    Share a quick update with all members of {club.name}.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-sm text-white/80">Title</label>
                    <Input
                      value={announcementTitle}
                      onChange={(event) => setAnnouncementTitle(event.target.value)}
                      placeholder="e.g. Weekly briefing"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-sm text-white/80">Message</label>
                    <Textarea
                      value={announcementMessage}
                      onChange={(event) => setAnnouncementMessage(event.target.value)}
                      placeholder="Write your announcement..."
                    />
                  </div>

                  <Button
                    type="button"
                    disabled={isPostingAnnouncement}
                    className="w-full bg-[#C5A028] text-[#1B2238] hover:bg-[#C5A028]/90"
                    onClick={() => {
                      void handlePostAnnouncement();
                    }}
                  >
                    {isPostingAnnouncement ? 'Posting...' : 'Publish Update'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          ) : null}
        </div>

        {isLoadingAnnouncements ? (
          <p className="mt-3 text-sm text-white/70">Loading announcements...</p>
        ) : announcements.length === 0 ? (
          <p className="mt-3 text-sm text-white/70">No announcements posted yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {announcements.map((announcement) => {
              const isNew = Date.now() - new Date(announcement.createdAt).getTime() <= 24 * 60 * 60 * 1000;
              return (
                <article
                  key={announcement.id}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
                >
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <h3 className="text-base font-semibold text-white">{announcement.title}</h3>
                    {isNew ? (
                      <Badge className="border-[#C5A028]/60 bg-[#C5A028] text-[#1B2238]">New</Badge>
                    ) : null}
                  </div>
                  <p className="text-sm text-white/80">{announcement.content}</p>
                  <p className="mt-2 text-xs text-white/55">
                    {announcement.author?.fullName?.trim() || 'Club Leadership'} ·{' '}
                    {new Date(announcement.createdAt).toLocaleString()}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-sm">
        <h2 className="text-lg font-semibold text-white">Membership Status</h2>
        {!membershipStatus ? (
          <p className="mt-2 text-sm text-white/60">You are not a member of this club yet.</p>
        ) : membershipStatus === 'PENDING' ? (
          <Badge className="mt-3 border-amber-300/50 bg-amber-500/15 text-amber-200">Pending Approval</Badge>
        ) : membershipStatus === 'REJECTED' ? (
          <Badge className="mt-3 border-red-300/50 bg-red-500/15 text-red-200">Request Declined</Badge>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge className="border-emerald-300/50 bg-emerald-500/15 text-emerald-200">Active Member</Badge>
            <Badge className={ROLE_BADGE_STYLES[membershipRole ?? 'MEMBER']}>
              {ROLE_LABELS[membershipRole ?? 'MEMBER']}
            </Badge>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-[var(--font-heading)] text-2xl font-semibold text-white">Club Events</h2>
          <div className="inline-flex rounded-xl border border-accent/30 bg-primary/70 p-1">
            <button
              type="button"
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${activeTab === 'events' ? 'bg-accent text-primary' : 'text-white/80 hover:bg-white/10'}`}
              onClick={() => setActiveTab('events')}
            >
              Events
            </button>
            <button
              type="button"
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${activeTab === 'attendance' ? 'bg-accent text-primary' : 'text-white/80 hover:bg-white/10'}`}
              onClick={() => setActiveTab('attendance')}
            >
              My Attendance
            </button>
            <button
              type="button"
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${activeTab === 'leaderboard' ? 'bg-accent text-primary' : 'text-white/80 hover:bg-white/10'}`}
              onClick={() => setActiveTab('leaderboard')}
            >
              <Crown size={16} />
              {club.leaderboardLabel || 'Top Participants'}
            </button>
            <button
              type="button"
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${activeTab === 'resources' ? 'bg-accent text-primary' : 'text-white/80 hover:bg-white/10'}`}
              onClick={() => setActiveTab('resources')}
            >
              Resource Vault
            </button>
          </div>
        </div>

        {activeTab === 'attendance' ? (
          <AttendanceHistory
            clubIdFilter={id}
            sectionTitle="My Attendance"
            sectionSubtitle="Your PRESENT records for this club only."
          />
        ) : null}

        {activeTab === 'leaderboard' ? (
          <div className="rounded-2xl border border-accent/30 bg-[#1B2238] p-6 backdrop-blur-sm">
            <h3 className="mb-4 flex items-center gap-2 text-xl font-bold text-white">
              <Crown size={24} className="text-[#C5A028]" />
              {(club.leaderboardLabel || 'Top Participants').trim() || 'Top Participants'} 🏆
            </h3>

            {isLoadingLeaderboard ? (
              <p className="text-sm text-white/60">Loading leaderboard...</p>
            ) : leaderboard.length === 0 ? (
              <p className="text-sm text-white/60">No {(club.memberTerm || 'Member').toLowerCase()}s on the board yet.</p>
            ) : (
              <div className="space-y-2">
                {leaderboard.slice(0, 5).map((member) => (
                  <div
                    key={member.userId}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] p-3 hover:bg-white/[0.05] transition"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full border border-accent/50 bg-accent/20 font-bold text-accent">
                        {member.rank === 1 ? '👑' : member.rank}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">{member.userName}</p>
                        <p className="text-xs text-white/50">Rank #{member.rank}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-[#C5A028]">{member.points}</p>
                      <p className="text-xs text-white/50">{club.pointsTerm || 'Points'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {activeTab === 'resources' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C5A028]/30 bg-[#1B2238] p-4">
              <h3 className="text-lg font-semibold text-white">Resource Vault</h3>
              {canAddResources ? (
                <Dialog open={isResourceModalOpen} onOpenChange={setIsResourceModalOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-[#C5A028] text-[#1B2238] hover:bg-[#C5A028]/90">
                      Add Resource
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="border-[#C5A028]/30 bg-[#1B2238] text-white">
                    <DialogHeader>
                      <DialogTitle className="text-white">Add Vault Resource</DialogTitle>
                      <DialogDescription className="text-white/70">
                        Add a useful link for {club.name} members.
                      </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-sm text-white/80">Title</label>
                        <Input
                          value={resourceTitle}
                          onChange={(event) => setResourceTitle(event.target.value)}
                          placeholder="e.g. Week 2 workshop slides"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-sm text-white/80">URL</label>
                        <Input
                          value={resourceUrl}
                          onChange={(event) => setResourceUrl(event.target.value)}
                          placeholder="https://drive.google.com/..."
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-sm text-white/80">Category</label>
                        <select
                          value={resourceCategory}
                          onChange={(event) => setResourceCategory(event.target.value)}
                          className="h-11 w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white"
                        >
                          <option className="bg-[#1B2238] text-white" value="Slides">Slides</option>
                          <option className="bg-[#1B2238] text-white" value="Code">Code</option>
                          <option className="bg-[#1B2238] text-white" value="Document">Document</option>
                          <option className="bg-[#1B2238] text-white" value="Other">Other</option>
                        </select>
                      </div>

                      <Button
                        type="button"
                        disabled={isCreatingResource}
                        className="w-full bg-[#C5A028] text-[#1B2238] hover:bg-[#C5A028]/90"
                        onClick={() => {
                          void handleCreateResource();
                        }}
                      >
                        {isCreatingResource ? 'Adding...' : 'Add To Vault'}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              ) : null}
            </div>

            {!accessToken ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm text-white/70">
                Log in and join this club to access the Resource Vault.
              </div>
            ) : isLoadingResources ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm text-white/70">
                Loading vault resources...
              </div>
            ) : resources.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm text-white/70">
                No resources in the vault yet.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {resources.map((resource) => (
                  <article
                    key={resource.id}
                    className="rounded-xl border border-[#C5A028]/20 bg-[#1B2238] p-4"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 rounded-full border border-[#C5A028]/40 bg-[#C5A028]/10 px-2 py-0.5 text-xs font-semibold text-[#C5A028]">
                        {getResourceIcon(resource.category, resource.url)}
                        <span>{resource.category}</span>
                      </div>
                    </div>

                    <h4 className="text-sm font-semibold text-white">{resource.title}</h4>

                    {resource.event ? (
                      <p className="mt-1 text-xs text-white/55">Linked event: {resource.event.title}</p>
                    ) : null}

                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[#C5A028] hover:text-[#C5A028]/80"
                    >
                      Open Resource
                      <Link2 size={14} />
                    </a>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {activeTab === 'events' && club.events.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-white/60">
            No events have been scheduled for this club yet.
          </div>
        ) : null}

        {activeTab === 'events' ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {club.events.map((event) => (
              <article
                key={event.id}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-md"
              >
                {/** RSVP + check-in state per event */}
                {(() => {
                  const rsvp = myRsvps[event.id];
                  const hasJoined = Boolean(rsvp);
                  const isRegistered = hasJoined;
                  const isAwaitingVerification = rsvp?.paymentStatus === 'PENDING_VERIFICATION';
                  const hasConfirmedRegistration =
                    rsvp?.paymentStatus === 'PAID' ||
                    rsvp?.paymentStatus === 'COMPLETED' ||
                    rsvp?.paymentStatus === 'ATTENDED';
                  const isCheckInActive = Boolean(event.isCheckInActive);
                  const attendanceStatus = rsvp?.attendanceStatus ?? 'NOT_ATTEMPTED';
                  const eventEndTime = new Date(event.endsAt ?? event.startsAt);
                  const isPastEvent = new Date() > eventEndTime;
                  const canRateWorkshop =
                    currentUserRole === 'STUDENT' &&
                    attendanceStatus === 'PRESENT' &&
                    isPastEvent;
                  const feedback = myFeedbacks[event.id] ?? null;
                  const draftRating = feedbackRatings[event.id] ?? 0;
                  const draftComment = feedbackComments[event.id] ?? '';

                  return (
                    <>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-lg font-semibold text-white">{event.title}</h3>
                  <div className="flex items-center gap-2">
                    {!isRegistered && Number(event.price) > 0 ? (
                      <span className="rounded-full border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                        {event.currency} {Number(event.price).toFixed(2)}
                      </span>
                    ) : null}
                    {isAwaitingVerification ? (
                      <span className="rounded-full border border-amber-400/50 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                        Awaiting Verification
                      </span>
                    ) : null}
                    {hasConfirmedRegistration ? (
                      <span className="rounded-full border border-accent/60 bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
                        Registered ✅
                      </span>
                    ) : null}
                    {canManageEvents ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="h-8 w-8 border-red-400/45 p-0 text-red-300 hover:bg-red-500/10 hover:text-red-200"
                        onClick={() => {
                          void handleMoveEventToRecycleBin(event.id, event.title);
                        }}
                        aria-label="Move event to recycle bin"
                      >
                        <Trash2 size={14} />
                      </Button>
                    ) : null}
                  </div>
                </div>
                <p className="mt-2 text-sm text-white/75">
                  {event.description ?? 'No event description.'}
                </p>

                <div className="mt-4 space-y-2 text-xs text-white/65">
                  <div className="flex items-center gap-2">
                    <CalendarDays size={14} className="text-accent" />
                    <span>{new Date(event.startsAt).toLocaleString()}</span>
                  </div>

                  {event.location ? (
                    <div className="flex items-center gap-2">
                      <MapPin size={14} className="text-accent" />
                      <span>{event.location}</span>
                    </div>
                  ) : null}
                </div>

                {isAwaitingVerification ? (
                  <p className="mt-2 text-xs text-amber-200/90">
                    Please settle payment with the Club Treasurer to unlock check-in.
                  </p>
                ) : null}

                {hasConfirmedRegistration && !isCheckInActive ? (
                  <div className="mt-2 rounded-xl border border-amber-300/35 bg-amber-500/10 p-3">
                    <p className="text-sm text-amber-200">Attendance will start shortly. Please wait for the Patron.</p>
                  </div>
                ) : null}

                {hasConfirmedRegistration && isCheckInActive && accessToken ? (
                  <div className="mt-2">
                    <AttendanceSection
                      attendanceStatus={attendanceStatus}
                      eventId={event.id}
                      accessToken={accessToken}
                      codeValue={checkinCodes[event.id] || ''}
                      isVerifying={verifyingEventId === event.id}
                      onCodeChange={(value) => {
                        setCheckinCodes((prev) => ({
                          ...prev,
                          [event.id]: value.replace(/\D/g, '').slice(0, 6),
                        }));
                      }}
                      onVerify={() => {
                        void handleVerifyCode(event.id);
                      }}
                    />
                  </div>
                ) : null}

                <div className="mt-4 space-y-2">
                  {!isRegistered ? (
                    Number(event.price) > 0 ? (
                      <RequestVerificationButton
                        eventId={event.id}
                        onRequested={() => {
                          setMyRsvps((prev) => ({
                            ...prev,
                            [event.id]: {
                              eventId: event.id,
                              paymentStatus: 'PENDING_VERIFICATION',
                              attendanceStatus: prev[event.id]?.attendanceStatus ?? 'NOT_ATTEMPTED',
                            },
                          }));
                        }}
                        onToast={(message) => {
                          setToastMessage(message);
                          setTimeout(() => setToastMessage(null), 2600);
                        }}
                      />
                    ) : (
                      <Button
                        variant="outline"
                        className="w-full justify-center"
                        onClick={() => handleBooking(event.id, event.price)}
                      >
                        Book My Seat
                      </Button>
                    )
                  ) : isAwaitingVerification ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled
                      className="w-full cursor-not-allowed justify-center border-amber-400/70 text-amber-300 opacity-100 hover:bg-transparent"
                    >
                      Awaiting Verification...
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      disabled
                      className="w-full cursor-not-allowed justify-center border-accent/70 text-accent opacity-100 hover:bg-transparent"
                    >
                      Registered ✅
                    </Button>
                  )}
                </div>

                {(currentUserRole === 'PATRON' || currentUserRole === 'ADMIN') && (
                  <Link href={`/clubs/${club.id}/manage/scanner?eventId=${event.id}`}>
                    <Button variant="outline" className="mt-2 w-full justify-center gap-1.5 text-xs">
                      <KeyRound size={14} />
                      Open Live Code Pulse
                    </Button>
                  </Link>
                )}

                {canRateWorkshop ? (
                  <div className="mt-3 rounded-xl border border-accent/35 bg-primary/90 p-3">
                    {feedback ? (
                      <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wider text-accent">Your Feedback</p>
                        <p className="text-sm text-white">{feedback.rating} / 5 stars</p>
                        <p className="text-xs text-white/75">{feedback.comment}</p>
                      </div>
                    ) : (
                      <>
                        <Button
                          type="button"
                          className="w-full bg-accent text-primary hover:bg-accent/90"
                          onClick={() => {
                            setOpenFeedbackEventId((prev) => (prev === event.id ? null : event.id));
                            if (!feedbackRatings[event.id]) {
                              setFeedbackRatings((prev) => ({ ...prev, [event.id]: 5 }));
                            }
                          }}
                        >
                          Rate this Workshop
                        </Button>

                        {openFeedbackEventId === event.id ? (
                          <div className="mt-3 space-y-3">
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((value) => (
                                <button
                                  key={value}
                                  type="button"
                                  className="text-accent"
                                  onClick={() => {
                                    setFeedbackRatings((prev) => ({
                                      ...prev,
                                      [event.id]: value,
                                    }));
                                  }}
                                  aria-label={`Rate ${value} star${value === 1 ? '' : 's'}`}
                                >
                                  <Star size={18} fill={value <= draftRating ? '#C5A028' : 'transparent'} />
                                </button>
                              ))}
                            </div>
                            <textarea
                              value={draftComment}
                              onChange={(evt) => {
                                const value = evt.target.value;
                                setFeedbackComments((prev) => ({
                                  ...prev,
                                  [event.id]: value,
                                }));
                              }}
                              placeholder="Share your workshop experience"
                              className="min-h-[82px] w-full rounded-xl border border-white/15 bg-primary px-3 py-2 text-sm text-white placeholder:text-white/50"
                            />
                            <Button
                              type="button"
                              className="w-full bg-accent text-primary hover:bg-accent/90"
                              disabled={submittingFeedbackEventId === event.id}
                              onClick={() => {
                                void handleSubmitFeedback(event.id);
                              }}
                            >
                              {submittingFeedbackEventId === event.id ? 'Submitting...' : 'Submit Feedback'}
                            </Button>
                          </div>
                        ) : null}
                      </>
                    )}
                  </div>
                ) : null}
                    </>
                  );
                })()}
              </article>
            ))}
          </div>
        ) : null}
      </div>

      {toastMessage ? (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-300 shadow-lg backdrop-blur-sm">
          {toastMessage}
        </div>
      ) : null}
    </section>
  );
}
