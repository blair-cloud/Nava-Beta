import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Calendar,
  Clock,
  MapPin,
  User,
  Mail,
  Briefcase,
  Send,
  Users,
  BookOpen,
  AlertCircle,
  CheckCircle,
  XCircle,
  History,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { MyBookings } from "@/components/Profile/MyBookings";
import timetableJson from "@/data/timetable.json";

interface Room {
  id: string;
  name: string;
  capacity: number | null;
}

interface BookingFormData {
  fullName: string;
  email: string;
  position: string;
  roomPreference: string;
  reason: string;
  date: string;
  startTime: string;
  endTime: string;
}

interface InstructorBooking {
  room: Room;
  day: string;
  time: string;
  occupancy: number;
  availableSlots: number;
}

const Book: React.FC = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Get user role from metadata (default to student)
  const userRole = (user?.user_metadata?.role as string) || "student";

  // Shared state
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);

  // Student flow
  const [studentForm, setStudentForm] = useState({
    fullName: "",
    email: "",
    groupSize: "single", // 'single' or 'group'
  });
  const [studentBookingForm, setStudentBookingForm] = useState({
    date: "",
    startTime: "",
    endTime: "",
    reason: "",
  });
  const [studentSuggestions, setStudentSuggestions] = useState<any[]>([]);
  const [showStudentForm, setShowStudentForm] = useState(true);
  const [selectedStudentRoom, setSelectedStudentRoom] = useState<Room | null>(
    null
  );
  const [bookingSuccess, setBookingSuccess] = useState<{
    roomName: string;
    date: string;
    status?: string;
  } | null>(null);

  // Instructor flow
  const [instructorBookings, setInstructorBookings] = useState<
    InstructorBooking[]
  >([]);
  const [selectedBooking, setSelectedBooking] =
    useState<InstructorBooking | null>(null);
  const [bookingForm, setBookingForm] = useState<BookingFormData>({
    fullName: "",
    email: "",
    position: "",
    roomPreference: "",
    reason: "",
    date: "",
    startTime: "",
    endTime: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [approvedBookings, setApprovedBookings] = useState<any[]>([]);

  // Booking history toggle
  const [showHistory, setShowHistory] = useState(false);
  // Fetch initial data
  useEffect(() => {
    fetchRooms();
    fetchBookings();
    // Only fetch approved bookings if user is authenticated
    if (user?.id) fetchApprovedBookings();
    if (userRole === "instructor") {
      loadInstructorAvailableRooms();
    }
    // re-run when the user or userRole changes
  }, [user?.id, userRole]);

  // Auto-select room if coming from Map via localStorage
  useEffect(() => {
    const bookingDataStr = localStorage.getItem("selectedRoomForBooking");
    if (bookingDataStr && rooms.length > 0) {
      try {
        const bookingData = JSON.parse(bookingDataStr);
        const room = rooms.find((r) => r.id === bookingData.roomId);
        if (room) {
          setSelectedStudentRoom(room);
          setShowStudentForm(false); // Show the booking form directly

          // Pre-fill date with today's date (YYYY-MM-DD format)
          const today = new Date();
          const dateString = today.toISOString().split("T")[0];

          // Pre-fill available time slot
          setStudentBookingForm((prev) => ({
            ...prev,
            date: dateString,
            startTime: bookingData.startTime || "",
            endTime: bookingData.endTime || "",
          }));

          // Clear the localStorage item
          localStorage.removeItem("selectedRoomForBooking");
        }
      } catch (e) {
        console.error("Error parsing booking data from localStorage:", e);
        localStorage.removeItem("selectedRoomForBooking");
      }
    }
  }, [rooms]);

  // Helpers copied from Map.tsx to compute suggested times
  const getNowKigali = () => {
    const nowLocal = new Date();
    const nowUtc = new Date(
      nowLocal.getTime() + nowLocal.getTimezoneOffset() * 60000
    );
    return new Date(nowUtc.getTime() + 2 * 3600 * 1000);
  };

  const parseSessionTime = (timeStr: string, baseDate: Date) => {
    const parts = timeStr.split("-").map((p) => p.trim());
    const toDate = (t: string) => {
      const [hRaw, mRaw] = t.split(":");
      const h = parseInt(hRaw, 10);
      const m = parseInt(mRaw || "0", 10);
      const d = new Date(baseDate);
      d.setHours(h, m, 0, 0);
      return d;
    };
    const start = toDate(parts[0]);
    let end = parts[1]
      ? toDate(parts[1])
      : new Date(start.getTime() + 60 * 60 * 1000);
    if (parts[1] === "00:00" || parts[1] === "00:00:00") {
      end = new Date(start);
      end.setHours(23, 59, 59, 999);
    }
    if (end <= start) end = new Date(end.getTime() + 24 * 3600 * 1000);
    return { start, end };
  };

  const normalize = (s?: string) =>
    (s || "")
      .toString()
      .toUpperCase()
      .replace(/CLASSROOM|ROOM/gi, "")
      .replace(/[^A-Z0-9 ]/g, "")
      .trim();

  // Auto-fill user email and name
  useEffect(() => {
    if (user?.email) {
      setStudentForm((prev) => ({ ...prev, email: user.email || "" }));
      setBookingForm((prev) => ({ ...prev, email: user.email || "" }));
    }
    // Try to get full name from various sources
    const fullName =
      user?.user_metadata?.full_name ||
      user?.user_metadata?.name ||
      user?.email?.split("@")[0] ||
      "Student User";
    setStudentForm((prev) => ({ ...prev, fullName }));
    setBookingForm((prev) => ({ ...prev, fullName }));
  }, [user]);

  const fetchRooms = async () => {
    try {
      const { data, error } = await supabase
        .from("rooms")
        .select("*")
        .order("name");
      if (error) throw error;
      setRooms(data || []);
    } catch (error) {
      console.error("Error fetching rooms:", error);
    }
  };

  const fetchBookings = async () => {
    try {
      // Only fetch bookings from the server if we have an authenticated user
      if (!user?.id) {
        setBookings([]);
        return;
      }

      const { data, error } = await supabase
        .from("booking_requests")
        .select("*");
      if (error) throw error;
      setBookings(data || []);
    } catch (error) {
      console.error("Error fetching bookings:", error);
      setBookings([]);
    }
  };

  const fetchApprovedBookings = async () => {
    // Only fetch approved bookings for authenticated users
    if (!user?.id) {
      setApprovedBookings([]);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("booking_requests")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setApprovedBookings(data || []);
    } catch (error) {
      console.error("Error fetching approved bookings:", error);
      setApprovedBookings([]);
    }
  };

  const loadInstructorAvailableRooms = () => {
    try {
      // Parse timetable to find available rooms
      const root =
        (timetableJson as any)["Term_1_AY_2025/2026_Timetable"] ||
        timetableJson;
      const daysOfWeek = [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ];
      const instructorBookings: InstructorBooking[] = [];

      // Get all classrooms mentioned in timetable
      const allClassrooms = new Set<string>();
      Object.values(root).forEach((cohort: any) => {
        Object.values(cohort).forEach((daySchedule: any) => {
          Object.values(daySchedule).forEach((session: any) => {
            if (session?.Classroom && session.Classroom !== "N/A") {
              allClassrooms.add(session.Classroom);
            }
          });
        });
      });

      // For each day and room, calculate occupancy
      for (const day of daysOfWeek) {
        for (const classroom of allClassrooms) {
          // Count how many cohorts have sessions in this classroom on this day
          let occupancy = 0;
          Object.values(root).forEach((cohort: any) => {
            const daySchedule = cohort[day] || {};
            Object.values(daySchedule).forEach((session: any) => {
              if (session?.Classroom === classroom) occupancy++;
            });
          });

          const room = rooms.find(
            (r) => r.name.toUpperCase() === classroom.toUpperCase()
          );
          if (room) {
            instructorBookings.push({
              room,
              day,
              time: "9:00-17:00", // default working hours
              occupancy,
              availableSlots: (room.capacity || 10) - occupancy,
            });
          }
        }
      }

      setInstructorBookings(instructorBookings);
    } catch (error) {
      console.error("Error loading instructor available rooms:", error);
    }
  };

  const handleStudentFormSubmit = () => {
    // load local bookings once
    const rawLocal = localStorage.getItem("local_bookings");
    const localBookings = rawLocal ? (JSON.parse(rawLocal) as any[]) : [];
    if (!studentForm.fullName) {
      toast({
        title: "Missing Information",
        description: "Please provide your full name to continue.",
        variant: "destructive",
      });
      return;
    }

    // Generate room suggestions based on timetable + current bookings
    try {
      const nowKigali = getNowKigali();
      const dayNames = [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ];
      const dayName = dayNames[nowKigali.getDay()];

      const root =
        (timetableJson as any)["Term_1_AY_2025/2026_Timetable"] ||
        timetableJson;
      const allSessions: any[] = [];
      Object.entries(root).forEach(([cohortKey, cohortVal]: any) => {
        const daySchedule = (cohortVal || {})[dayName] || {};
        Object.values(daySchedule).forEach((session: any) => {
          if (!session || !session.Classroom || session.Classroom === "N/A")
            return;
          if (!session.Time) return;
          const timeStr = session.Time.replace(/\s+/g, "");
          let times;
          try {
            times = parseSessionTime(timeStr, nowKigali);
          } catch (e) {
            return;
          }
          allSessions.push({
            cohort: cohortKey,
            course: session.Course,
            instructor: session.Instructor,
            classroom: session.Classroom,
            type: session.Type,
            time: session.Time,
            start: times.start,
            end: times.end,
          });
        });
      });

      const excluded = ["MAIN HALL", "LEARNING RESOURCES"];

      const enrichedRooms = (rooms || []).map((r: any) => {
        const roomNorm = normalize(r.name);
        const matches = allSessions.filter((s: any) => {
          const sessNorm = normalize(s.classroom);
          return (
            sessNorm &&
            (sessNorm === roomNorm ||
              sessNorm.includes(roomNorm) ||
              roomNorm.includes(sessNorm))
          );
        });

        const activeMatches = matches.filter(
          (s: any) => nowKigali >= s.start && nowKigali <= s.end
        );
        const soonMatches = matches.filter(
          (s: any) =>
            s.start > nowKigali &&
            s.start.getTime() - nowKigali.getTime() <= 30 * 60 * 1000
        );

        let status: "available" | "occupied" | "soon" | "maintenance" =
          "available";
        if (r.status === "maintenance") status = "maintenance";
        else if (activeMatches.length > 0) status = "occupied";
        else if (soonMatches.length > 0) status = "soon";

        // find next session start to determine available window
        let suggestedStart = nowKigali;
        let suggestedEnd = new Date(nowKigali.getTime() + 2 * 3600 * 1000);
        if (matches.length > 0) {
          const nextSession = matches.find((s: any) => s.start > nowKigali);
          if (nextSession) suggestedEnd = new Date(nextSession.start.getTime());
        }

        const serverOccupancy = (bookings || []).filter(
          (b) => b.room_id === r.id && b.status !== "REJECTED"
        ).length;
        const localOccupancy = localBookings.filter(
          (b) => b.room_id === r.id && (b.status || "APPROVED") !== "REJECTED"
        ).length;
        const occupancy = serverOccupancy + localOccupancy;
        const availableSlots = Math.max(0, (r.capacity || 0) - occupancy);

        return {
          ...r,
          status,
          occupancy,
          availableSlots,
          suggestedStart,
          suggestedEnd,
          startTimeStr: suggestedStart.toTimeString().slice(0, 5),
          endTimeStr: suggestedEnd.toTimeString().slice(0, 5),
        };
      });

      const candidates = enrichedRooms
        .filter((r: any) => r.status === "available")
        .filter(
          (r: any) =>
            !excluded.some((ex) => (r.name || "").toUpperCase().includes(ex))
        )
        .sort((a: any, b: any) => (b.capacity || 0) - (a.capacity || 0));

      setStudentSuggestions(candidates);
      setShowStudentForm(false);
    } catch (e) {
      console.error("Error computing student suggestions", e);
      // fallback to previous simple suggestion
      const suggested = rooms
        .filter((room) => {
          const hasConflict = bookings.some(
            (b) => b.room_id === room.id && b.status === "APPROVED"
          );
          return !hasConflict;
        })
        .slice(0, 3);
      setStudentSuggestions(suggested);
      setShowStudentForm(false);
    }
  };

  const handleInstructorBooking = (booking: InstructorBooking) => {
    setSelectedBooking(booking);
    setBookingForm((prev) => ({
      ...prev,
      roomPreference: booking.room.name,
      date: new Date().toISOString().split("T")[0],
    }));
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const selectedRoom = rooms.find(
        (room) => room.name === bookingForm.roomPreference
      );
      if (!selectedRoom) {
        toast({
          title: "Error",
          description: "Please select a valid room.",
          variant: "destructive",
        });
        return;
      }

      // Local booking logic - auto-approve and store locally so users can see booking story
      const localId = `local-${Date.now()}`;
      const localBooking = {
        id: localId,
        reason: bookingForm.reason,
        date: bookingForm.date,
        start_time: bookingForm.startTime,
        end_time: bookingForm.endTime,
        status: "APPROVED",
        created_at: new Date().toISOString(),
        rooms: { name: selectedRoom.name },
        user_name: bookingForm.fullName,
      } as any;

      try {
        const raw = localStorage.getItem("local_bookings");
        const parsed = raw ? (JSON.parse(raw) as any[]) : [];
        parsed.unshift(localBooking);
        localStorage.setItem("local_bookings", JSON.stringify(parsed));
        window.dispatchEvent(new Event("localBookingsUpdated"));
      } catch (lsErr) {
        console.warn("Failed to save local booking:", lsErr);
      }

      toast({
        title: "Booking Confirmed",
        description: "Your booking has been saved and auto-approved.",
      });

      setSelectedBooking(null);
      setBookingForm({
        fullName: "",
        email: "",
        position: "",
        roomPreference: "",
        reason: "",
        date: "",
        startTime: "",
        endTime: "",
      });

      fetchApprovedBookings();
    } catch (error: any) {
      console.error("Error submitting booking:", error);
      toast({
        title: "Submission Failed",
        description: error.message || "Failed to submit booking request.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "APPROVED":
        return <CheckCircle className="w-4 h-4 text-success" />;
      case "REJECTED":
        return <XCircle className="w-4 h-4 text-danger" />;
      default:
        return <Clock className="w-4 h-4 text-warning" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "APPROVED":
        return "bg-success/10 text-success border-success/20";
      case "REJECTED":
        return "bg-danger/10 text-danger border-danger/20";
      default:
        return "bg-warning/10 text-warning border-warning/20";
    }
  };

  const handleStudentRoomSelection = (room: Room) => {
    setSelectedStudentRoom(room);
    setStudentBookingForm({
      date: new Date().toISOString().split("T")[0],
      startTime: (room as any).startTimeStr || "09:00",
      endTime: (room as any).endTimeStr || "11:00",
      reason: "",
    });
  };

  const handleStudentBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (!selectedStudentRoom) {
        toast({
          title: "Error",
          description: "Please select a room.",
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      if (
        !studentBookingForm.date ||
        !studentBookingForm.startTime ||
        !studentBookingForm.endTime
      ) {
        toast({
          title: "Missing Information",
          description: "Please fill in all booking details.",
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      // Students do not need to provide a reason when booking
      if (userRole !== "student" && !studentBookingForm.reason) {
        toast({
          title: "Missing Reason",
          description: "Please provide a reason for your booking.",
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      // Allow anonymous bookings: user may be undefined. user_id will be null for anonymous.

      // Build ISO datetimes for server-side clarity and validation
      const startDateTime = new Date(
        `${studentBookingForm.date}T${studentBookingForm.startTime}:00`
      );
      const endDateTime = new Date(
        `${studentBookingForm.date}T${studentBookingForm.endTime}:00`
      );

      if (endDateTime <= startDateTime) {
        toast({
          title: "Invalid Time Range",
          description: "End time must be after start time.",
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      // determine status: students are auto-approved until capacity is full
      let computedStatus = "PENDING";
      if (userRole === "student") {
        const serverOccupancy = (bookings || []).filter(
          (b) => b.room_id === selectedStudentRoom.id && b.status !== "REJECTED"
        ).length;
        const rawLocal = localStorage.getItem("local_bookings");
        const localBookings = rawLocal ? (JSON.parse(rawLocal) as any[]) : [];
        const localOccupancy = localBookings.filter(
          (b) =>
            b.room_id === selectedStudentRoom.id &&
            (b.status || "APPROVED") !== "REJECTED"
        ).length;
        const occupancy = serverOccupancy + localOccupancy;
        const capacity = selectedStudentRoom.capacity || 0;
        if (occupancy >= capacity) {
          toast({
            title: "Room Full",
            description: "The selected room is already full for this time.",
            variant: "destructive",
          });
          setIsSubmitting(false);
          return;
        }
        computedStatus = "APPROVED";
      }

      const bookingData = {
        user_id: user?.id || null,
        user_name: studentForm.fullName || "Student User",
        user_email: studentForm.email || user?.email,
        room_id: selectedStudentRoom.id,
        reason:
          studentBookingForm.reason ||
          (userRole === "student" ? "Student booking" : ""),
        date: studentBookingForm.date,
        start_time: studentBookingForm.startTime,
        end_time: studentBookingForm.endTime,
        // note: ISO datetimes kept for local logging only; do not include if DB doesn't have columns
        status: computedStatus,
      };

      console.debug("Submitting booking with data:", bookingData);

      // No DB/profile upsert: local-only booking flow (no RLS/db access required)

      // No remote DB upsert; bookings stored locally for local-only flow

      // Local booking for all users: save to localStorage and auto-approve
      const localId = `local-${Date.now()}`;
      const localBooking = {
        id: localId,
        reason: bookingData.reason,
        date: bookingData.date,
        start_time: bookingData.start_time,
        end_time: bookingData.end_time,
        status: bookingData.status || "APPROVED",
        created_at: new Date().toISOString(),
        rooms: { name: selectedStudentRoom.name },
        user_name: bookingData.user_name,
      } as any;

      try {
        const raw = localStorage.getItem("local_bookings");
        const parsed = raw ? (JSON.parse(raw) as any[]) : [];
        parsed.unshift(localBooking);
        localStorage.setItem("local_bookings", JSON.stringify(parsed));
        // Trigger event to notify other components (MyBookings) to reload local bookings
        window.dispatchEvent(new Event("localBookingsUpdated"));
      } catch (lsErr) {
        console.warn("Failed to save local booking:", lsErr);
      }

      setBookingSuccess({
        roomName: selectedStudentRoom.name,
        date: new Date(studentBookingForm.date).toLocaleDateString(),
        status: bookingData.status || "APPROVED",
      });

      // Refresh local view and server caches
      fetchBookings();
      fetchApprovedBookings();

      // Reset forms
      setSelectedStudentRoom(null);
      setStudentForm({ fullName: "", email: "", groupSize: "single" });
      setStudentBookingForm({
        date: "",
        startTime: "",
        endTime: "",
        reason: "",
      });
      setShowStudentForm(true);

      // refresh bookings (all & approved for user) so UI reflects the new approval
      fetchBookings();
      fetchApprovedBookings();
    } catch (error: any) {
      console.error("Error submitting booking:", error);
      toast({
        title: "Submission Failed",
        description: error.message || "Failed to submit booking request.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ===== STUDENT VIEW =====
  if (userRole === "student") {
    // Show success confirmation screen
    if (bookingSuccess) {
      const isApproved = bookingSuccess.status === "APPROVED";
      return (
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="text-center space-y-4">
            <CheckCircle
              className={`w-12 h-12 ${
                isApproved ? "text-success" : "text-foreground"
              } mx-auto`}
            />
            <h1 className="text-3xl font-bold text-foreground">
              {isApproved ? "Booking Confirmed" : "Booking Submitted"}!
            </h1>
            <div
              className={
                isApproved
                  ? "p-4 rounded-lg bg-success/10 border border-success/20"
                  : ""
              }
            >
              <p className="text-muted-foreground">
                {isApproved ? (
                  <>
                    Your booking for <strong>{bookingSuccess.roomName}</strong>{" "}
                    on <strong>{bookingSuccess.date}</strong> has been
                    confirmed.
                  </>
                ) : (
                  <>
                    Your booking request for{" "}
                    <strong>{bookingSuccess.roomName}</strong> on{" "}
                    <strong>{bookingSuccess.date}</strong> is pending admin
                    review.
                  </>
                )}
              </p>
            </div>
            <div className="flex gap-3 justify-center mt-4">
              <Button onClick={() => setBookingSuccess(null)}>
                Make Another Booking
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate("/?tab=profile")}
              >
                View All Bookings
              </Button>
            </div>
          </div>
        </div>
      );
    }

    // Show room details and booking form if room is selected
    if (selectedStudentRoom) {
      // compute occupancy based on server and local bookings
      const rawLocal = localStorage.getItem("local_bookings");
      const localBookings = rawLocal ? (JSON.parse(rawLocal) as any[]) : [];
      const serverOccupancy = (bookings || []).filter(
        (b) => b.room_id === selectedStudentRoom.id && b.status !== "REJECTED"
      ).length;
      const localOccupancy = localBookings.filter(
        (b) =>
          b.room_id === selectedStudentRoom.id &&
          (b.status || "APPROVED") !== "REJECTED"
      ).length;
      const totalOccupancy = serverOccupancy + localOccupancy;
      return (
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold text-foreground">
              Book {selectedStudentRoom.name}
            </h1>
            <p className="text-muted-foreground">
              Complete your booking request
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Booking Details</span>
                <Button
                  variant="ghost"
                  onClick={() => setSelectedStudentRoom(null)}
                >
                  Back
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleStudentBookingSubmit} className="space-y-6">
                {/* Room Info */}
                <div className="bg-muted/30 p-4 rounded-lg space-y-2">
                  <h3 className="font-semibold text-foreground">
                    {selectedStudentRoom.name}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Capacity: {selectedStudentRoom.capacity} people
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Booked: {totalOccupancy} / {selectedStudentRoom.capacity}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Booking Type:{" "}
                    {studentForm.groupSize === "group"
                      ? "Group Study"
                      : "Solo Study"}
                  </p>
                </div>

                {/* Date and Time */}
                <div className="space-y-4">
                  {/* Available Time Slot Info */}
                  {studentBookingForm.startTime &&
                    studentBookingForm.endTime && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-2">
                        <p className="text-sm font-semibold text-blue-900">
                          ✓ Available Time Slot
                        </p>
                        <div className="flex items-center justify-between">
                          <span className="text-blue-700">
                            {studentBookingForm.startTime} -{" "}
                            {studentBookingForm.endTime}
                          </span>
                          <span className="text-xs text-blue-600">
                            {Math.ceil(
                              (parseInt(
                                studentBookingForm.endTime.split(":")[0]
                              ) *
                                60 +
                                parseInt(
                                  studentBookingForm.endTime.split(":")[1]
                                ) -
                                (parseInt(
                                  studentBookingForm.startTime.split(":")[0]
                                ) *
                                  60 +
                                  parseInt(
                                    studentBookingForm.startTime.split(":")[1]
                                  ))) /
                                60
                            )}{" "}
                            hours available
                          </span>
                        </div>
                      </div>
                    )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="date">Date</Label>
                      <Input
                        id="date"
                        type="date"
                        value={studentBookingForm.date}
                        onChange={(e) =>
                          setStudentBookingForm((prev) => ({
                            ...prev,
                            date: e.target.value,
                          }))
                        }
                        min={new Date().toISOString().split("T")[0]}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="startTime">Start Time</Label>
                      <Input
                        id="startTime"
                        type="time"
                        value={studentBookingForm.startTime}
                        onChange={(e) =>
                          setStudentBookingForm((prev) => ({
                            ...prev,
                            startTime: e.target.value,
                          }))
                        }
                        required
                      />
                      <p className="text-xs text-muted-foreground">
                        Room available from this time
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="endTime">End Time</Label>
                      <Input
                        id="endTime"
                        type="time"
                        value={studentBookingForm.endTime}
                        onChange={(e) =>
                          setStudentBookingForm((prev) => ({
                            ...prev,
                            endTime: e.target.value,
                          }))
                        }
                        required
                      />
                      <p className="text-xs text-muted-foreground">
                        Room available until this time
                      </p>
                    </div>
                  </div>
                </div>

                {/* Reason */}
                <div className="space-y-2">
                  <Label htmlFor="reason">Purpose/Reason</Label>
                  <Textarea
                    id="reason"
                    value={studentBookingForm.reason}
                    onChange={(e) =>
                      setStudentBookingForm((prev) => ({
                        ...prev,
                        reason: e.target.value,
                      }))
                    }
                    placeholder="Describe the purpose of your booking (e.g., study session, project meeting)"
                    rows={3}
                    required={userRole !== "student"}
                  />
                </div>

                {/* Submit Button */}
                <Button
                  type="submit"
                  className="w-full"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Clock className="w-4 h-4 mr-2 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      Submit Booking Request
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      );
    }

    // Show initial form or room suggestions
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold text-foreground">Room Booking</h1>
          <p className="text-muted-foreground">
            Find and request a study space
          </p>
          {!user && (
            <p className="text-sm text-muted-foreground">
              You are booking as a guest — bookings will be stored locally and
              auto-approved.
            </p>
          )}
        </div>

        {showStudentForm ? (
          <Card>
            <CardHeader>
              <CardTitle>Booking Preferences</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  value={studentForm.fullName}
                  onChange={(e) =>
                    setStudentForm((prev) => ({
                      ...prev,
                      fullName: e.target.value,
                    }))
                  }
                  placeholder="Your full name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={studentForm.email}
                  onChange={(e) =>
                    setStudentForm((prev) => ({
                      ...prev,
                      email: e.target.value,
                    }))
                  }
                  placeholder="your.email@kepler.org"
                />
              </div>

              <div className="space-y-2">
                <Label>Are you booking for?</Label>
                <div className="grid grid-cols-2 gap-4">
                  <Button
                    variant={
                      studentForm.groupSize === "single" ? "default" : "outline"
                    }
                    onClick={() =>
                      setStudentForm((prev) => ({
                        ...prev,
                        groupSize: "single",
                      }))
                    }
                    className="flex items-center justify-center"
                  >
                    <User className="w-4 h-4 mr-2" />
                    Single Person
                  </Button>
                  <Button
                    variant={
                      studentForm.groupSize === "group" ? "default" : "outline"
                    }
                    onClick={() =>
                      setStudentForm((prev) => ({
                        ...prev,
                        groupSize: "group",
                      }))
                    }
                    className="flex items-center justify-center"
                  >
                    <Users className="w-4 h-4 mr-2" />
                    Group Study
                  </Button>
                </div>
              </div>

              <Button onClick={handleStudentFormSubmit} className="w-full">
                Find Available Rooms
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-foreground">
                Recommended Rooms for{" "}
                {studentForm.groupSize === "group"
                  ? "Group Study"
                  : "Solo Study"}
              </h2>
              <Button
                variant="outline"
                onClick={() => setShowStudentForm(true)}
              >
                Adjust Preferences
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {studentSuggestions.length > 0 ? (
                studentSuggestions.map((room) => (
                  <Card
                    key={room.id}
                    className="flex flex-col justify-between hover:shadow-lg transition-shadow"
                  >
                    <CardContent className="pt-6 space-y-3">
                      <div>
                        <h3 className="text-lg font-semibold text-foreground">
                          {room.name}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Capacity: {room.capacity} people
                        </p>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center text-success">
                          <MapPin className="w-4 h-4 mr-2" />
                          <span className="text-sm font-medium">
                            Available {room.startTimeStr || "09:00"} -{" "}
                            {room.endTimeStr || "17:00"}
                          </span>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          Booked: {room.occupancy ?? 0} / {room.capacity ?? "—"}
                        </div>
                      </div>
                    </CardContent>
                    <CardContent className="pt-0">
                      <Button
                        className="w-full"
                        onClick={() => handleStudentRoomSelection(room)}
                      >
                        Book This Room
                      </Button>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <Card className="col-span-full">
                  <CardContent className="pt-6">
                    <div className="flex items-center text-muted-foreground">
                      <AlertCircle className="w-5 h-5 mr-2" />
                      <p>
                        No rooms available at this time. Please try again later.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </>
        )}

        {/* Booking History (always visible under booking UI) */}
        <div className="mt-8">
          <MyBookings />
        </div>
      </div>
    );
  }

  // ===== INSTRUCTOR VIEW =====
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-foreground">Room Booking</h1>
        <p className="text-muted-foreground">
          Reserve classroom or meeting spaces
        </p>
      </div>

      {selectedBooking ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Book {selectedBooking.room.name}</span>
              <Button variant="ghost" onClick={() => setSelectedBooking(null)}>
                Back
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleBookingSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    value={bookingForm.fullName}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        fullName: e.target.value,
                      }))
                    }
                    placeholder="Your full name"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={bookingForm.email}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    placeholder="your.email@kepler.org"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="date">Date</Label>
                  <Input
                    id="date"
                    type="date"
                    value={bookingForm.date}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        date: e.target.value,
                      }))
                    }
                    min={new Date().toISOString().split("T")[0]}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="startTime">Start Time</Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={bookingForm.startTime}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        startTime: e.target.value,
                      }))
                    }
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="endTime">End Time</Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={bookingForm.endTime}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        endTime: e.target.value,
                      }))
                    }
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="position">Position/Role</Label>
                  <Input
                    id="position"
                    value={bookingForm.position}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        position: e.target.value,
                      }))
                    }
                    placeholder="e.g., Faculty, Staff"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reason">Purpose/Reason</Label>
                <Textarea
                  id="reason"
                  value={bookingForm.reason}
                  onChange={(e) =>
                    setBookingForm((prev) => ({
                      ...prev,
                      reason: e.target.value,
                    }))
                  }
                  placeholder="Describe the purpose of your booking"
                  rows={3}
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Clock className="w-4 h-4 mr-2 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    Submit Booking Request
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Available Rooms */}
            <div className="lg:col-span-2">
              <h2 className="text-2xl font-bold text-foreground mb-4">
                Available Rooms
              </h2>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {instructorBookings.length > 0 ? (
                  instructorBookings.map((booking, idx) => (
                    <Card
                      key={idx}
                      className="cursor-pointer hover:shadow-lg transition-shadow"
                    >
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-semibold text-foreground">
                              {booking.room.name}
                            </h3>
                            <p className="text-sm text-muted-foreground">
                              {booking.day} • {booking.time}
                            </p>
                            <p className="text-sm text-muted-foreground mt-1">
                              Occupancy: {booking.occupancy} session(s) •
                              Available: {booking.availableSlots} slot(s)
                            </p>
                          </div>
                          <Button
                            onClick={() => handleInstructorBooking(booking)}
                          >
                            Book Now
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <Card>
                    <CardContent className="pt-6">
                      <p className="text-muted-foreground">
                        No rooms available.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>

            {/* Booking History */}
            <div>
              <h3 className="text-xl font-bold text-foreground mb-4">
                Your Booking Requests
              </h3>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {approvedBookings.length > 0 ? (
                  approvedBookings.map((booking) => (
                    <Card
                      key={booking.id}
                      className={`border ${getStatusColor(booking.status)}`}
                    >
                      <CardContent className="pt-4">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-foreground">
                              {booking.user_name}
                            </p>
                            {getStatusIcon(booking.status)}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {booking.date}
                          </p>
                          <p className="text-xs font-semibold">
                            {booking.status}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <Card>
                    <CardContent className="pt-6">
                      <p className="text-xs text-muted-foreground">
                        No bookings yet.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Book;
