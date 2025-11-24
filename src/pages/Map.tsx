import React, { useEffect, useRef, useState } from "react";
import { MapPin, Clock, Zap, Wind } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import timetableJson from "@/data/timetable.json";
import { useRealtime } from "@/hooks/useRealtime";
import Footer from "@/components/Layout/Footer";
import { TabType } from "@/types";

interface RoomSession {
  course_name: string;
  cohort_name: string;
  instructor_name: string;
  end_time: string;
  type: string;
  time: string;
}

interface Room {
  id: string;
  name: string;
  capacity: number | null;
  is_active: boolean;
  amenities?: string[];
  status: "available" | "occupied" | "soon" | "maintenance";
  currentSessions: RoomSession[];
}

interface MapProps {
  onTabChange?: (tab: TabType) => void;
  selectedRoomId?: string;
}

const Map: React.FC<MapProps> = ({ onTabChange, selectedRoomId }) => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [now, setNow] = useState(new Date());
  const nextTimerRef = useRef<number | null>(null);
  const lastRealtimeFetchRef = useRef<number>(0);

  // Compute now in Kigali time (UTC+2)
  const getNowKigali = () => {
    const nowLocal = new Date();
    const nowUtc = new Date(
      nowLocal.getTime() + nowLocal.getTimezoneOffset() * 60000
    );
    return new Date(nowUtc.getTime() + 2 * 3600 * 1000);
  };

  // Parse session time string (e.g., "9:00-10:00") to Date objects on today's Kigali date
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

  // Normalize room names for matching
  const normalize = (s?: string) =>
    (s || "")
      .toString()
      .toUpperCase()
      .replace(/CLASSROOM|ROOM/gi, "")
      .replace(/[^A-Z0-9 ]/g, "")
      .trim();

  // Fetch rooms and their current sessions
  const fetchRooms = async () => {
    try {
      setLoading(true);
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

      // Fetch rooms from database
      const { data: roomsData, error: roomsError } = await supabase
        .from("rooms")
        .select("*")
        .eq("is_active", true)
        .order("name");

      if (roomsError) throw roomsError;

      // Parse timetable
      const root =
        (timetableJson as any)["Term_1_AY_2025/2026_Timetable"] ||
        timetableJson;

      const allSessions: Array<any> = [];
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

      // Merge rooms with sessions
      const enrichedRooms = (roomsData || []).map((r: any) => {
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

        // Check for active, soon, or no sessions
        const activeMatches = matches.filter(
          (s: any) => nowKigali >= s.start && nowKigali <= s.end
        );
        const soonMatches = matches.filter(
          (s: any) =>
            s.start > nowKigali &&
            s.start.getTime() - nowKigali.getTime() <= 30 * 60 * 1000
        ); // within next 30 mins

        let status: "available" | "occupied" | "soon" | "maintenance" =
          "available";
        if (r.status === "maintenance") {
          status = "maintenance";
        } else if (activeMatches.length > 0) {
          status = "occupied";
        } else if (soonMatches.length > 0) {
          status = "soon";
        }

        const currentSessions: RoomSession[] = activeMatches.map((s: any) => ({
          course_name: s.course,
          cohort_name: (s.cohort || "").toString().replace(/_/g, " "),
          instructor_name: s.instructor,
          end_time: s.end.toTimeString().slice(0, 5),
          type: s.type,
          time: s.time,
        }));

        return {
          id: r.id,
          name: r.name,
          capacity: r.capacity,
          is_active: r.is_active,
          amenities: r.amenities || ["Projector", "Whiteboard", "WiFi"],
          status,
          currentSessions,
        } as Room;
      });

      setRooms(enrichedRooms);
      // Schedule next refresh at the nearest session start or end (once)
      try {
        if (nextTimerRef.current) {
          clearTimeout(nextTimerRef.current);
          nextTimerRef.current = null;
        }

        const nowKigaliMs = nowKigali.getTime();
        const futureTimes = allSessions
          .flatMap((s) => [s.start.getTime(), s.end.getTime()])
          .filter((t) => t > nowKigaliMs);

        if (futureTimes.length > 0) {
          const nextMs = Math.min(...futureTimes);
          const delta = Math.max(1000, nextMs - nowKigaliMs + 500);
          // setTimeout returns number in browsers
          nextTimerRef.current = window.setTimeout(() => {
            fetchRooms();
          }, delta);
        }
      } catch (e) {
        // ignore scheduling errors
      }
    } catch (e) {
      console.error("Error fetching rooms:", e);
    } finally {
      setLoading(false);
    }
  };

  // Subscribe to realtime changes (debounced) and fetch once on mount.
  useRealtime({
    table: "rooms",
    onChange: () => {
      const nowTs = Date.now();
      if (nowTs - lastRealtimeFetchRef.current > 5000) {
        lastRealtimeFetchRef.current = nowTs;
        fetchRooms();
      }
    },
  });

  // Fetch on mount. Further updates are scheduled from inside fetchRooms.
  useEffect(() => {
    fetchRooms();
    return () => {
      if (nextTimerRef.current) {
        clearTimeout(nextTimerRef.current);
        nextTimerRef.current = null;
      }
    };
  }, []);

  // Update current time every second for UI updates
  useEffect(() => {
    const iv = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(iv);
  }, []);

  const getStatusColor = (status: Room["status"]) => {
    switch (status) {
      case "available":
        return "#22c55e"; // green
      case "occupied":
        return "#ef4444"; // red
      case "soon":
        return "#eab308"; // yellow
      case "maintenance":
        return "#92400e"; // brown
      default:
        return "#6b7280";
    }
  };

  const getStatusLabel = (status: Room["status"]) => {
    switch (status) {
      case "available":
        return "Available";
      case "occupied":
        return "Occupied";
      case "soon":
        return "Soon";
      case "maintenance":
        return "Maintenance";
      default:
        return "Unknown";
    }
  };

  const getStatusBadgeColor = (status: Room["status"]) => {
    switch (status) {
      case "available":
        return "bg-green-200 text-green-800";
      case "occupied":
        return "bg-red-200 text-red-800";
      case "soon":
        return "bg-yellow-200 text-yellow-800";
      case "maintenance":
        return "bg-amber-700 text-white";
      default:
        return "bg-gray-200 text-gray-800";
    }
  };

  const handleBookRoom = (room: Room) => {
    if (room.status === "available" && onTabChange) {
      const nowKigali = getNowKigali();

      // Find next available time slot
      const root =
        (timetableJson as any)["Term_1_AY_2025/2026_Timetable"] ||
        timetableJson;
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

      const roomNorm = normalize(room.name);
      const allSessions: Array<any> = [];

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

          const sessNorm = normalize(session.Classroom);
          if (
            sessNorm &&
            (sessNorm === roomNorm ||
              sessNorm.includes(roomNorm) ||
              roomNorm.includes(sessNorm))
          ) {
            allSessions.push({
              start: times.start,
              end: times.end,
            });
          }
        });
      });

      // Calculate available time slot
      let suggestedStart = nowKigali;
      let suggestedEnd = new Date(nowKigali.getTime() + 2 * 3600 * 1000); // Default 2 hours

      if (allSessions.length > 0) {
        // Find the next session that starts after now
        const nextSession = allSessions.find((s: any) => s.start > nowKigali);
        if (nextSession) {
          suggestedEnd = new Date(nextSession.start.getTime());
        }
      }

      // Format times as HH:MM
      const startTimeStr = suggestedStart.toTimeString().slice(0, 5);
      const endTimeStr = suggestedEnd.toTimeString().slice(0, 5);

      // Store the selected room ID and available times in localStorage
      localStorage.setItem(
        "selectedRoomForBooking",
        JSON.stringify({
          roomId: room.id,
          startTime: startTimeStr,
          endTime: endTimeStr,
        })
      );
      onTabChange("book");
      setSelectedRoom(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center space-x-3 mb-2">
            <MapPin className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold text-foreground">
              Interactive Campus Map
            </h1>
          </div>
          <p className="text-muted-foreground">
            View real-time classroom availability and sessions
          </p>
        </div>
      </div>

      {/* Status Legend */}
      <div className="container mx-auto px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Room Status Legend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded border-2 border-green-400 bg-green-500"></div>
                <span className="text-sm font-medium">Available</span>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded border-2 border-red-400 bg-red-500"></div>
                <span className="text-sm font-medium">Occupied</span>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded border-2 border-yellow-400 bg-yellow-500"></div>
                <span className="text-sm font-medium">Soon Occupied</span>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded border-2 border-amber-600 bg-amber-700"></div>
                <span className="text-sm font-medium">Maintenance</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Campus Map */}
      <div className="container mx-auto px-4 py-6 flex-grow">
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Kepler College Campus Layout</span>
              <span className="text-xs font-normal text-muted-foreground">
                {now.toLocaleTimeString()}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {rooms.map((room) => (
                <div
                  key={room.id}
                  onClick={() => setSelectedRoom(room)}
                  className="cursor-pointer transform transition-all hover:scale-105"
                >
                  <div
                    className="rounded-lg p-3 h-32 flex flex-col justify-between border-2 shadow-md hover:shadow-lg text-white"
                    style={{
                      backgroundColor: getStatusColor(room.status),
                      borderColor: "rgba(0,0,0,0.2)",
                    }}
                  >
                    {/* Room Name */}
                    <div>
                      <h3 className="font-bold text-lg truncate">
                        {room.name}
                      </h3>
                      <Badge
                        className={`mt-1 ${getStatusBadgeColor(room.status)}`}
                      >
                        {getStatusLabel(room.status)}
                      </Badge>
                    </div>

                    {/* Current Session or "No Active Session" */}
                    <div className="text-sm">
                      {room.currentSessions.length > 0 ? (
                        <div className="space-y-1">
                          <div className="font-semibold truncate">
                            {room.currentSessions[0].course_name}
                          </div>
                          <div className="text-xs opacity-90 truncate">
                            {room.currentSessions[0].cohort_name}
                          </div>
                          {/* <div className="text-xs opacity-75">
                            Ends: {room.currentSessions[0].end_time}
                          </div> */}
                        </div>
                      ) : (
                        <div className="italic opacity-75">
                          No active session
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Room Details Dialog */}
      <Dialog open={!!selectedRoom} onOpenChange={() => setSelectedRoom(null)}>
        <DialogContent className="max-w-md">
          {selectedRoom && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between">
                  <span>{selectedRoom.name}</span>
                  <Badge className={getStatusBadgeColor(selectedRoom.status)}>
                    {getStatusLabel(selectedRoom.status)}
                  </Badge>
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4">
                {/* Current Sessions */}
                {selectedRoom.currentSessions.length > 0 && (
                  <div className="space-y-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
                    <div className="flex items-center space-x-2">
                      <Clock className="w-4 h-4 text-blue-600" />
                      <span className="font-semibold text-blue-900">
                        Current Session
                        {selectedRoom.currentSessions.length > 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {selectedRoom.currentSessions.map((session, i) => (
                        <div key={i} className="space-y-1 text-sm">
                          <div>
                            <span className="font-medium text-gray-700">
                              Course:
                            </span>
                            <span className="ml-2">{session.course_name}</span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">
                              Cohort:
                            </span>
                            <span className="ml-2">{session.cohort_name}</span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">
                              Instructor:
                            </span>
                            <span className="ml-2">
                              {session.instructor_name}
                            </span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">
                              Type:
                            </span>
                            <span className="ml-2">{session.type || "—"}</span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">
                              Ends at:
                            </span>
                            <span className="ml-2">{session.end_time}</span>
                          </div>
                          {i < selectedRoom.currentSessions.length - 1 && (
                            <hr className="my-2" />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Capacity */}
                <div className="p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-gray-700">Capacity:</span>
                    <span>{selectedRoom.capacity} people</span>
                  </div>
                </div>

                {/* Amenities */}
                <div className="space-y-2">
                  <span className="font-medium text-gray-700 block">
                    Amenities:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {selectedRoom.amenities.map((amenity) => {
                      let icon = null;
                      if (amenity.toLowerCase().includes("projector")) {
                        icon = <Zap className="w-4 h-4" />;
                      } else if (amenity.toLowerCase().includes("whiteboard")) {
                        icon = <MapPin className="w-4 h-4" />;
                      } else if (
                        amenity.toLowerCase().includes("ac") ||
                        amenity.toLowerCase().includes("air")
                      ) {
                        icon = <Wind className="w-4 h-4" />;
                      }
                      return (
                        <Badge
                          key={amenity}
                          variant="outline"
                          className="text-xs"
                        >
                          {icon && <span className="mr-1">{icon}</span>}
                          {amenity}
                        </Badge>
                      );
                    })}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex space-x-2 pt-4">
                  {selectedRoom.status === "available" ? (
                    <>
                      <Button
                        className="flex-1 bg-green-600 hover:bg-green-700"
                        onClick={() => handleBookRoom(selectedRoom)}
                      >
                        Book Room
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setSelectedRoom(null)}
                      >
                        Close
                      </Button>
                    </>
                  ) : selectedRoom.status === "maintenance" ? (
                    <>
                      <Button disabled className="flex-1">
                        Under Maintenance
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setSelectedRoom(null)}
                      >
                        Close
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button disabled className="flex-1">
                        Cannot Book (
                        {selectedRoom.status === "occupied"
                          ? "Occupied"
                          : "Soon Occupied"}
                        )
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setSelectedRoom(null)}
                      >
                        Close
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Footer */}
    </div>
  );
};

export default Map;
