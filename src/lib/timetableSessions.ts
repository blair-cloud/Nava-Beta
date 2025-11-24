import timetable from "@/data/timetable.json";

export interface RoomSessionDetails {
  course: string;
  instructor: string;
  type: string;
  time: string;
}

export type RoomSessionsByClassroom = Record<string, RoomSessionDetails>;

interface TimetableSession {
  Course: string;
  Instructor: string;
  Classroom: string;
  Type: string;
  Time: string;
}

type TimetableDay = Record<string, TimetableSession>;
type TimetableSection = Record<string, TimetableDay>;

interface TimetableRoot {
  ["Term_1_AY_2025/2026_Timetable"]?: Record<string, TimetableSection>;
}

const timetableData = timetable as TimetableRoot;

const parseTimeToMinutes = (timeString: string): number | null => {
  const [hours, minutes] = timeString
    .split(":")
    .map((part) => parseInt(part, 10));
  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return null;
  }
  return hours * 60 + minutes;
};

/**
 * Returns a dictionary of currently active sessions keyed by classroom name.
 * Automatically calculates the current time in the Africa/Kigali timezone
 * and checks the imported timetable JSON for sessions happening right now.
 */
export const getCurrentSessionsByRoom = (): RoomSessionsByClassroom => {
  const timetableTerm = timetableData["Term_1_AY_2025/2026_Timetable"];

  if (!timetableTerm) {
    return {};
  }

  const now = new Date();
  const kigaliNow = new Date(
    now.toLocaleString("en-US", { timeZone: "Africa/Kigali" })
  );

  const currentDay = kigaliNow.toLocaleDateString("en-US", {
    weekday: "long",
  });

  // Allow all days including weekends
  const validDays = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];
  if (!validDays.includes(currentDay)) {
    return {};
  }

  const currentMinutes = kigaliNow.getHours() * 60 + kigaliNow.getMinutes();

  const rooms: RoomSessionsByClassroom = {};

  Object.values(timetableTerm).forEach((section) => {
    const daySchedule = section[currentDay];
    if (!daySchedule) {
      return;
    }

    Object.values(daySchedule).forEach((session) => {
      if (!session || session.Classroom === "N/A") {
        return;
      }

      const [startRaw, endRaw] = session.Time.split("-").map((part) =>
        part.trim()
      );
      if (!startRaw || !endRaw) {
        return;
      }

      const startMinutes = parseTimeToMinutes(startRaw);
      const endMinutes = parseTimeToMinutes(endRaw);

      if (
        startMinutes === null ||
        endMinutes === null ||
        currentMinutes < startMinutes ||
        currentMinutes >= endMinutes
      ) {
        return;
      }

      rooms[session.Classroom] = {
        course: session.Course,
        instructor: session.Instructor,
        type: session.Type,
        time: session.Time,
      };
    });
  });

  return rooms;
};
