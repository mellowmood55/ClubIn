"use client";

import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { DialogBody, DialogFooter } from '@/components/ui/dialog';

type EventFormValues = {
  title: string;
  description?: string;
  startsAt: string;
  registrationDeadline?: string;
  location?: string;
  price?: number;
};

type EventFormProps = {
  onSubmit: (data: EventFormValues) => Promise<void>;
  isSubmitting: boolean;
};

export function EventForm({ onSubmit, isSubmitting }: EventFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<EventFormValues>({
    defaultValues: {
      title: '',
      description: '',
      startsAt: '',
      registrationDeadline: '',
      location: '',
      price: 0,
    },
  });

  const watchedPrice = Number(watch('price') ?? 0);
  const isPaid = watchedPrice > 0;

  return (
    <form className="flex h-full min-h-0 flex-col" onSubmit={handleSubmit(onSubmit)}>
      <DialogBody className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wide text-white/70">Title *</label>
          <Input placeholder="Hackathon Kickoff" {...register('title', { required: 'Title is required' })} />
          {errors.title ? <p className="text-xs text-red-300">{errors.title.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wide text-white/70">Description</label>
          <Textarea placeholder="What this event is about..." {...register('description')} />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wide text-white/70">Starts At *</label>
          <Input type="datetime-local" {...register('startsAt', { required: 'Start time is required' })} />
          {errors.startsAt ? <p className="text-xs text-red-300">{errors.startsAt.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wide text-white/70">Registration Deadline</label>
          <Input type="datetime-local" {...register('registrationDeadline')} />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wide text-white/70">Location</label>
          <Input placeholder="Main Auditorium" {...register('location')} />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wide text-white/70">Ticket Price (KES)</label>
          <Input
            type="number"
            min={0}
            step="0.01"
            placeholder="0.00"
            {...register('price', {
              valueAsNumber: true,
              min: { value: 0, message: 'Price cannot be negative' },
            })}
          />
          {errors.price ? <p className="text-xs text-red-300">{errors.price.message}</p> : null}
          <p className="text-xs text-white/55">{isPaid ? 'This event will be marked as PAID.' : 'This event is FREE.'}</p>
        </div>


      </DialogBody>

      <DialogFooter>
        <Button type="submit" variant="mint" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Saving Event...' : 'Create Event'}
        </Button>
      </DialogFooter>
    </form>
  );
}
