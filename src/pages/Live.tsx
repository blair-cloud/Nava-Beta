import React, { useState, useMemo, useEffect } from "react";
import { Search, Filter, Wifi, Clock, Users, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { Room } from "@/types";
import timetableJson from "@/data/timetable.json";

// Helper: get current time in Kigali (UTC+2)
const getNowKigali = () => {
  const nowLocal = new Date();
  const nowUtc = new Date(
    nowLocal.getTime() + nowLocal.getTimezoneOffset() * 60000
  );
  return new Date(nowUtc.getTime() + 2 * 3600 * 1000);
};

// Parse session time like "9:00-10:00" into start/end Date objects on given base date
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

// Normalize room/classroom strings for matching
const normalize = (s?: string) =>
  (s || "")
    .toString()
    .toUpperCase()
    .replace(/CLASSROOM|ROOM/gi, "")
    .replace(/[^A-Z0-9 ]/g, "")
    .trim();

interface RoomWithLesson extends Room {
  currentLesson?: {
    lesson_name: string;
    course_name?: string;
    cohort_name?: string;
    instructor_name?: string;
    type?: string;
    end_time: string;
  };
}

const Live: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"name" | "devices" | "capacity">("name");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [rooms, setRooms] = useState<RoomWithLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [unmatchedClassrooms, setUnmatchedClassrooms] = useState<string[]>([]);

  useEffect(() => {
    fetchRoomsWithLessons();

    // Subscribe to real-time updates for rooms (timetable is local JSON)
    const channel = supabase
      .channel("live_rooms_changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rooms" },
        () => fetchRoomsWithLessons()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchRoomsWithLessons = async () => {
    try {
      setLoading(true);

      // Fetch all rooms from DB
      const { data: roomsData, error: roomsError } = await supabase
        .from("rooms")
        .select("*")
        .eq("is_active", true)
        .order("name");

      if (roomsError) throw roomsError;

      // Build sessions list for today's Kigali day from timetable.json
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

      // Map sessions into rooms
      const roomsWithLessons: RoomWithLesson[] = (roomsData || []).map(
        (room: any) => {
          const roomNorm = normalize(room.name);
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

          let status: "available" | "occupied" | "soon" | "unknown" =
            "available";
          if (room.status === "maintenance") {
            status = "unknown"; // keep unknown/maintenance mapping minimal here
          } else if (activeMatches.length > 0) {
            status = "occupied";
          } else if (soonMatches.length > 0) {
            status = "soon";
          }

          const chosen = activeMatches[0] || soonMatches[0] || null;

          return {
            id: room.id,
            name: room.name,
            capacity: room.capacity || 30,
            status,
            deviceCount: Math.floor(Math.random() * 30) + 5,
            currentActivity: chosen ? chosen.course : undefined,
            professor: chosen ? chosen.instructor : undefined,
            endTime: chosen ? chosen.end.toTimeString().slice(0, 5) : undefined,
            position: { x: 0, y: 0 },
            currentLesson: chosen
              ? {
                  lesson_name: chosen.course || "",
                  course_name: chosen.course || chosen.course,
                  cohort_name: (chosen.cohort || "")
                    .toString()
                    .replace(/_/g, " "),
                  instructor_name: chosen.instructor,
                  type: chosen.type,
                  end_time: chosen.end.toTimeString().slice(0, 5),
                }
              : undefined,
            amenities: room.amenities || [],
          } as RoomWithLesson;
        }
      );

      setRooms(roomsWithLessons);

      // Compute unmatched classroom names (for debugging / alias mapping)
      try {
        const roomNorms = (roomsData || []).map((r: any) => normalize(r.name));
        const sessNormToRaw: Record<string, Set<string>> = {};
        allSessions.forEach((s: any) => {
          const sn = normalize(s.classroom);
          if (!sn) return;
          sessNormToRaw[sn] = sessNormToRaw[sn] || new Set();
          sessNormToRaw[sn].add(s.classroom);
        });

        const unmatched: string[] = Object.keys(sessNormToRaw).filter((sn) => {
          return !roomNorms.some(
            (rn) => rn === sn || rn.includes(sn) || sn.includes(rn)
          );
        });

        const unmatchedRaw = unmatched
          .flatMap((sn) => Array.from(sessNormToRaw[sn] || []))
          .slice(0, 50);
        setUnmatchedClassrooms(unmatchedRaw);
      } catch (e) {
        // ignore
      }
    } catch (error) {
      console.error("Error fetching rooms and lessons:", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredAndSortedRooms = useMemo(() => {
    let filtered = rooms.filter((room) => {
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch =
        room.name.toLowerCase().includes(searchLower) ||
        (room.currentActivity?.toLowerCase().includes(searchLower) ?? false) ||
        (room.professor?.toLowerCase().includes(searchLower) ?? false) ||
        (room.currentLesson?.course_name?.toLowerCase().includes(searchLower) ??
          false) ||
        (room.currentLesson?.cohort_name?.toLowerCase().includes(searchLower) ??
          false) ||
        (room.currentLesson?.lesson_name?.toLowerCase().includes(searchLower) ??
          false);

      const matchesStatus =
        statusFilter === "all" || room.status === statusFilter;

      return matchesSearch && matchesStatus;
    });

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case "name":
          return a.name.localeCompare(b.name);
        case "devices":
          return b.deviceCount - a.deviceCount;
        case "capacity":
          return b.capacity - a.capacity;
        default:
          return 0;
      }
    });
  }, [rooms, searchQuery, statusFilter, sortBy]);

  const getStatusBadge = (room: Room) => {
    const statusConfig = {
      available: {
        variant: "default" as const,
        className: "bg-success text-success-foreground",
        text: "Available",
      },
      occupied: {
        variant: "destructive" as const,
        className: "bg-danger text-danger-foreground",
        text: "Occupied",
      },
      soon: {
        variant: "secondary" as const,
        className: "bg-warning text-warning-foreground",
        text: "Soon Occupied",
      },
      unknown: {
        variant: "outline" as const,
        className: "bg-muted text-muted-foreground",
        text: "Unknown",
      },
    };

    const config = statusConfig[room.status];
    return (
      <Badge variant={config.variant} className={config.className}>
        {config.text}
      </Badge>
    );
  };

  const getRemainingTime = (room: Room) => {
    if (!room.endTime || room.status !== "occupied") return null;

    const now = new Date();
    const [hours, minutes] = room.endTime.split(":").map(Number);
    const endTime = new Date(now);
    endTime.setHours(hours, minutes, 0, 0);

    const diff = endTime.getTime() - now.getTime();
    const remainingMinutes = Math.floor(diff / (1000 * 60));

    if (remainingMinutes <= 0) return "Ended";
    if (remainingMinutes < 60) return `${remainingMinutes} min left`;

    const remainingHours = Math.floor(remainingMinutes / 60);
    const mins = remainingMinutes % 60;
    return `${remainingHours}h ${mins}m left`;
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchRoomsWithLessons();
    setIsRefreshing(false);
  };

  const statusCounts = {
    available: rooms.filter((r) => r.status === "available").length,
    occupied: rooms.filter((r) => r.status === "occupied").length,
    soon: rooms.filter((r) => r.status === "soon").length,
    unknown: rooms.filter((r) => r.status === "unknown").length,
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold text-foreground">
            Live Room Status
          </h1>
          <p className="text-muted-foreground">Loading room data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-foreground">Live Room Status</h1>
        <p className="text-muted-foreground">
          Real-time monitoring of all campus facilities
        </p>
      </div>

      {/* Status Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-success/5 border-success/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-success text-2xl font-bold">
                  {statusCounts.available}
                </p>
                <p className="text-success/80 text-sm font-medium">Available</p>
              </div>
              <div className="w-3 h-3 bg-success rounded-full animate-pulse-slow"></div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-danger/5 border-danger/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-danger text-2xl font-bold">
                  {statusCounts.occupied}
                </p>
                <p className="text-danger/80 text-sm font-medium">Occupied</p>
              </div>
              <div className="w-3 h-3 bg-danger rounded-full animate-status-pulse"></div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-warning/5 border-warning/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-warning text-2xl font-bold">
                  {statusCounts.soon}
                </p>
                <p className="text-warning/80 text-sm font-medium">
                  Soon Occupied
                </p>
              </div>
              <div className="w-3 h-3 bg-warning rounded-full animate-pulse-slow"></div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-foreground text-2xl font-bold">
                  {rooms.reduce((sum, r) => sum + r.deviceCount, 0)}
                </p>
                <p className="text-muted-foreground text-sm font-medium">
                  Total Devices
                </p>
              </div>
              <Wifi className="w-5 h-5 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Room Management Console</span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="flex items-center space-x-2"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col lg:flex-row gap-4 mb-6">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search rooms, activities, or professors..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Status Filter */}
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full lg:w-40">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="occupied">Occupied</SelectItem>
                <SelectItem value="soon">Soon Occupied</SelectItem>
                <SelectItem value="unknown">Unknown</SelectItem>
              </SelectContent>
            </Select>

            {/* Sort Options */}
            <Select
              value={sortBy}
              onValueChange={(value: "name" | "devices" | "capacity") =>
                setSortBy(value)
              }
            >
              <SelectTrigger className="w-full lg:w-40">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name">Name</SelectItem>
                <SelectItem value="devices">Device Count</SelectItem>
                <SelectItem value="capacity">Capacity</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Results Table */}
          <div
            className="border rounded-lg overflow-x-auto"
            style={{ maxWidth: "100vw" }}
          >
            <Table style={{ minWidth: "700px" }}>
              <TableHeader>
                <TableRow>
                  <TableHead>Room Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Current Activity</TableHead>
                  <TableHead>Professor</TableHead>
                  <TableHead>Devices</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Time Remaining</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAndSortedRooms.map((room) => (
                  <TableRow key={room.id} className="hover:bg-muted/50">
                    <TableCell className="font-medium">{room.name}</TableCell>
                    <TableCell>{getStatusBadge(room)}</TableCell>
                    <TableCell>
                      {room.currentLesson ? (
                        <div className="space-y-1">
                          <div>
                            <span className="text-foreground font-medium">
                              {room.currentLesson.course_name ||
                                room.currentLesson.lesson_name}
                            </span>
                            {room.currentLesson.course_name &&
                              room.currentLesson.lesson_name !==
                                room.currentLesson.course_name && (
                                <span className="text-xs text-muted-foreground ml-2">
                                  ({room.currentLesson.lesson_name})
                                </span>
                              )}
                          </div>
                          {room.currentLesson.cohort_name && (
                            <div className="text-xs text-muted-foreground">
                              Cohort: {room.currentLesson.cohort_name}
                            </div>
                          )}
                          {room.currentLesson.type && (
                            <div className="text-xs text-muted-foreground">
                              Type: {room.currentLesson.type}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">
                          No class scheduled
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {room.currentLesson?.instructor_name ? (
                        <span className="text-foreground">
                          {room.currentLesson.instructor_name}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-1">
                        <Wifi className="w-4 h-4 text-primary" />
                        <span className="font-medium">{room.deviceCount}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-1">
                        <Users className="w-4 h-4 text-muted-foreground" />
                        <span>{room.capacity}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {getRemainingTime(room) ? (
                        <div className="flex items-center space-x-1">
                          <Clock className="w-4 h-4 text-warning" />
                          <span className="text-sm font-medium">
                            {getRemainingTime(room)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {filteredAndSortedRooms.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                No rooms found matching your criteria.
              </div>
            )}
          </div>

          <div className="mt-4 text-sm text-muted-foreground">
            Showing {filteredAndSortedRooms.length} of {rooms.length} rooms
          </div>
          {unmatchedClassrooms.length > 0 && (
            <div className="mt-4 p-4 border rounded bg-amber-50">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">
                    Unmatched classrooms
                  </div>
                  <div className="text-xs text-muted-foreground">
                    These classroom names appear in the timetable but didn't
                    match any room in the database. Consider adding aliases for
                    them.
                  </div>
                </div>
              </div>
              <div className="mt-2 text-sm">
                {unmatchedClassrooms.map((c) => (
                  <div
                    key={c}
                    className="inline-block mr-2 mb-1 px-2 py-1 bg-amber-100 rounded text-amber-900 text-xs"
                  >
                    {c}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Live;
