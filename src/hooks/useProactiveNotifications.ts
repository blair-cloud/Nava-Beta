import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface Notification {
  title: string;
  message: string;
  action: string;
  actionLabel: string;
}

export function useProactiveNotifications() {
  const [notification, setNotification] = useState<Notification | null>(null);
  const [lastCheck, setLastCheck] = useState<Date>(new Date());

  useEffect(() => {
    checkForNotifications();
    
    // Check every 5 minutes
    const interval = setInterval(() => {
      checkForNotifications();
    }, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  const checkForNotifications = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('cohort_id')
        .eq('id', user.id)
        .single();

      if (!profile?.cohort_id) return;

      const now = new Date();
      const currentDay = now.getDay();
      const currentTime = now.toTimeString().slice(0, 5);

      // Get today's lessons
      const { data: lessons } = await supabase
        .from('lessons')
        .select('*')
        .eq('cohort_id', profile.cohort_id)
        .eq('day_of_week', currentDay);

      if (!lessons || lessons.length === 0) return;

      // Find upcoming lessons (within next 30 minutes)
      const upcomingLesson = lessons.find(lesson => {
        const startTime = lesson.start_time;
        const lessonStart = new Date(`2000-01-01T${startTime}`);
        const currentDateTime = new Date(`2000-01-01T${currentTime}`);
        const timeDiff = (lessonStart.getTime() - currentDateTime.getTime()) / 1000 / 60;
        
        return timeDiff > 0 && timeDiff <= 30;
      });

      if (upcomingLesson) {
        // Get room details
        const { data: room } = await supabase
          .from('rooms')
          .select('name')
          .eq('id', upcomingLesson.room_id)
          .single();

        setNotification({
          title: '📚 Class Starting Soon!',
          message: `${upcomingLesson.lesson_name} in ${room?.name || 'Unknown Room'} starts at ${formatTime(upcomingLesson.start_time)}`,
          action: `Where is ${room?.name}?`,
          actionLabel: 'Show Location'
        });
        return;
      }

      // Check for gaps in schedule
      const sortedLessons = lessons
        .sort((a, b) => a.start_time.localeCompare(b.start_time))
        .filter(lesson => lesson.end_time > currentTime);

      if (sortedLessons.length >= 2) {
        const currentOrLastLesson = lessons
          .filter(l => l.end_time <= currentTime)
          .sort((a, b) => b.end_time.localeCompare(a.end_time))[0];
        
        const nextLesson = sortedLessons[0];
        
        if (currentOrLastLesson) {
          const gapMinutes = calculateGapMinutes(currentOrLastLesson.end_time, nextLesson.start_time);
          
          if (gapMinutes >= 30 && gapMinutes <= 120) {
            setNotification({
              title: '⏰ You Have a Study Break!',
              message: `${gapMinutes} minutes until your next class. Perfect time to find a study spot!`,
              action: 'Find me a quiet study room',
              actionLabel: 'Find Space'
            });
            return;
          }
        }
      }

      // Check if it's end of day with no more classes
      if (sortedLessons.length === 0 && now.getHours() >= 14 && now.getHours() <= 18) {
        setNotification({
          title: '🎉 Classes Done for Today!',
          message: "Great work! Want to book a room for some study time or group work?",
          action: 'Show available study spaces',
          actionLabel: 'Find Space'
        });
      }

    } catch (error) {
      console.error('Error checking notifications:', error);
    }
  };

  const calculateGapMinutes = (endTime: string, startTime: string): number => {
    const end = new Date(`2000-01-01T${endTime}`);
    const start = new Date(`2000-01-01T${startTime}`);
    return (start.getTime() - end.getTime()) / 1000 / 60;
  };

  const formatTime = (time: string): string => {
    const [hours, minutes] = time.split(':');
    const h = parseInt(hours);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const displayHour = h > 12 ? h - 12 : h === 0 ? 12 : h;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const dismissNotification = () => {
    setNotification(null);
    setLastCheck(new Date());
  };

  return {
    notification,
    dismissNotification
  };
}
