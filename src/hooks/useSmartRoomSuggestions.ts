import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Room } from "@/types";

interface RoomSuggestion {
  room: {
    id: string;
    name: string;
    capacity: number;
  };
  availableMinutes: number;
  nextClass?: {
    name: string;
    time: string;
    room: string;
  };
  reason: string;
  urgency: "high" | "medium" | "low";
}

export function useSmartRoomSuggestions(availableRooms: Room[]) {
  const [suggestions, setSuggestions] = useState<RoomSuggestion[]>([]);
  const [userName, setUserName] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserDataAndSuggestions();
  }, [availableRooms]);

  const fetchUserDataAndSuggestions = async () => {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setLoading(false);
        return;
      }

      // Fetch user profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, cohort_id")
        .eq("id", user.id)
        .single();

      if (profile?.full_name) {
        setUserName(profile.full_name.split(" ")[0]); // First name only
      }

      // Fetch user's lessons for today
      // JavaScript getDay() returns 0=Sunday, 1=Monday, ..., 6=Saturday
      // Convert to database format: 1=Monday, 2=Tuesday, ..., 7=Sunday
      const jsDayOfWeek = new Date().getDay();
      const today = jsDayOfWeek === 0 ? 7 : jsDayOfWeek;
      const { data: lessons } = await supabase
        .from("lessons")
        .select(
          `
          *,
          rooms (
            name
          )
        `
        )
        .eq("cohort_id", profile?.cohort_id)
        .eq("day_of_week", today)
        .order("start_time");

      if (lessons && lessons.length > 0) {
        const now = new Date();
        const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now
          .getMinutes()
          .toString()
          .padStart(2, "0")}`;

        // Find current position in schedule
        let currentLessonIndex = -1;
        for (let i = 0; i < lessons.length; i++) {
          if (
            currentTime >= lessons[i].start_time &&
            currentTime < lessons[i].end_time
          ) {
            currentLessonIndex = i;
            break;
          }
        }

        const newSuggestions: RoomSuggestion[] = [];

        // Check for gaps between classes
        for (let i = 0; i < lessons.length - 1; i++) {
          const currentLesson = lessons[i];
          const nextLesson = lessons[i + 1];

          const gapMinutes = calculateGapMinutes(
            currentLesson.end_time,
            nextLesson.start_time
          );

          if (gapMinutes >= 30) {
            // Find available rooms
            const suitableRooms = availableRooms.slice(0, 3);

            suitableRooms.forEach((room) => {
              newSuggestions.push({
                room: {
                  id: room.id,
                  name: room.name,
                  capacity: room.capacity,
                },
                availableMinutes: Math.min(gapMinutes, 120),
                nextClass: {
                  name: nextLesson.lesson_name,
                  time: formatTime(nextLesson.start_time),
                  room: (nextLesson.rooms as any)?.name || "Unknown",
                },
                reason:
                  gapMinutes >= 90
                    ? "Extended study session"
                    : "Quick review before class",
                urgency:
                  gapMinutes < 45 ? "high" : gapMinutes < 90 ? "medium" : "low",
              });
            });
          }
        }

        // If currently in class, suggest for after class
        if (
          currentLessonIndex >= 0 &&
          currentLessonIndex < lessons.length - 1
        ) {
          const currentLesson = lessons[currentLessonIndex];
          const nextLesson = lessons[currentLessonIndex + 1];
          const remainingMinutes = calculateRemainingMinutes(
            currentLesson.end_time
          );

          if (remainingMinutes > 0 && remainingMinutes <= 30) {
            availableRooms.slice(0, 2).forEach((room) => {
              newSuggestions.unshift({
                room: {
                  id: room.id,
                  name: room.name,
                  capacity: room.capacity,
                },
                availableMinutes: calculateGapMinutes(
                  currentLesson.end_time,
                  nextLesson.start_time
                ),
                nextClass: {
                  name: nextLesson.lesson_name,
                  time: formatTime(nextLesson.start_time),
                  room: (nextLesson.rooms as any)?.name || "Unknown",
                },
                reason: "Perfect timing before your next class",
                urgency: "high",
              });
            });
          }
        }

        setSuggestions(newSuggestions.slice(0, 3)); // Limit to top 3 suggestions
      } else {
        // No schedule today, suggest best available rooms
        const generalSuggestions = availableRooms.slice(0, 3).map((room) => ({
          room: {
            id: room.id,
            name: room.name,
            capacity: room.capacity,
          },
          availableMinutes: 120,
          reason: "Great for focused study time",
          urgency: "low" as const,
        }));
        setSuggestions(generalSuggestions);
      }
    } catch (error) {
      console.error("Error fetching room suggestions:", error);
    } finally {
      setLoading(false);
    }
  };

  const calculateGapMinutes = (endTime: string, startTime: string): number => {
    const [endHour, endMin] = endTime.split(":").map(Number);
    const [startHour, startMin] = startTime.split(":").map(Number);

    const endMinutes = endHour * 60 + endMin;
    const startMinutes = startHour * 60 + startMin;

    return startMinutes - endMinutes;
  };

  const calculateRemainingMinutes = (endTime: string): number => {
    const now = new Date();
    const [endHour, endMin] = endTime.split(":").map(Number);

    const endMinutes = endHour * 60 + endMin;
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    return endMinutes - currentMinutes;
  };

  const formatTime = (time: string): string => {
    const [hour, min] = time.split(":").map(Number);
    const period = hour >= 12 ? "PM" : "AM";
    const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${displayHour}:${min.toString().padStart(2, "0")} ${period}`;
  };

  return { suggestions, userName, loading };
}
