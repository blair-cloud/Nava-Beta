// Kepler College Campus Intelligence - Type Definitions

export interface Room {
  id: string;
  name: string;
  capacity: number;
  deviceCount: number;
  status: "available" | "occupied" | "soon" | "unknown";
  currentActivity?: string;
  professor?: string;
  endTime?: string;
  nextClass?: string;
  nextClassTime?: string;
  position: { x: number; y: number }; // Position on campus map
  amenities: string[];
}

export interface ScheduleEvent {
  id: string;
  roomId: string;
  roomName: string;
  title: string;
  professor: string;
  cohort: string;
  startTime: string;
  endTime: string;
  date: string;
  status: "active" | "upcoming" | "completed";
}

export interface BookingRequest {
  id: string;
  fullName: string;
  email: string;
  position: string;
  roomPreference: string;
  reason: string;
  date: string;
  startTime: string;
  endTime: string;
  status: "pending" | "approved" | "rejected";
  submittedAt: string;
}

export interface CampusStats {
  totalRooms: number;
  occupiedRooms: number;
  availableRooms: number;
  totalDevices: number;
  activeClasses: number;
  pendingBookings: number;
}

export type TabType =
  | "home"
  | "map"
  | "live"
  | "gotoroom"
  | "book"
  | "schedule"
  | "profile"
  | "admin"
  | "getstarted";

export interface AuthState {
  isAuthenticated: boolean;
  isAdmin: boolean;
  user?: {
    name: string;
    role: string;
  };
}

// Kepler College Room Names (Exact as specified)
export const KEPLER_ROOMS = [
  "KARONGI",
  "RUSIZI",
  "HUYE",
  "NYANZA",
  "GASABO",
  "NYAGATARE",
  "MUSANZE",
  "RUBAVU",
  "KAYONZA",
  "KIREHE",
  "MUHANGA",
  "GICUMBI",
  "BURERA",
  "LEARNING RESOURCES",
  "MAIN HALL",
] as const;

export type KeplerRoom = (typeof KEPLER_ROOMS)[number];

export const COHORTS = [
  "23BsBA",
  "24BsBA",
  "25BsBA",
  "24SNHU",
  "25SNHU",
  "23BAPM",
  "24BAPM",
  "25BAPM",
  "25SEP",
] as const;

export type Cohort = (typeof COHORTS)[number];
