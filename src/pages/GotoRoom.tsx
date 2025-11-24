import React, { useEffect, useRef, useState } from "react";
import {
  Search,
  Wifi,
  Users,
  MapPin,
  RefreshCw,
  Clock,
  Star,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getRecommendedRooms } from "@/data/mockData";
import { supabase } from "@/integrations/supabase/client";
import timetableJson from "@/data/timetable.json";
import { Room, TabType } from "@/types";

const GotoRoom: React.FC<{ onTabChange?: (tab: TabType) => void }> = ({
  onTabChange = () => {},
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshTime, setRefreshTime] = useState(new Date());
  const recommendedRooms = getRecommendedRooms().filter(
    (room) =>
      searchQuery === "" ||
      room.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const [availableRooms, setAvailableRooms] = useState<any[]>([]);
  const mountedRef = useRef(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      setRefreshTime(new Date());
    }, 1000);
  };

  const getRoomScore = (room: any) => {
    const deviceCount = Number(room?.deviceCount ?? 0);
    const capacity = Number(room?.capacity ?? 0);
    const deviceScore = Math.max(0, 30 - deviceCount) * 2;
    const capacityScore = Math.min(capacity, 50);
    return Math.round(deviceScore + capacityScore);
  };

  const getPrivacyLevel = (deviceCount: number) => {
    if (deviceCount <= 5)
      return {
        level: "Excellent",
        color: "text-success",
        icon: "",
      };
    if (deviceCount <= 10)
      return {
        level: "Good",
        color: "text-primary",
        icon: "",
      };
    if (deviceCount <= 15)
      return {
        level: "Moderate",
        color: "text-warning",
        icon: "",
      };
    return {
      level: "Busy",
      color: "text-danger",
      icon: "",
    };
  };

  return (
    <div className="w-full px-3 sm:px-4 md:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="text-center space-y-1 sm:space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
          Best Study Rooms
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Find the perfect quiet space for focused studying
        </p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <Card className="bg-success/5 border-success/20">
          <CardContent className="p-2 sm:p-4 text-center">
            <div className="text-lg sm:text-2xl font-bold text-success mb-0.5 sm:mb-1">
              {recommendedRooms.length}
            </div>
            <p className="text-success/80 text-xs sm:text-sm">Available Now</p>
          </CardContent>
        </Card>

        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-2 sm:p-4 text-center">
            <div className="text-lg sm:text-2xl font-bold text-primary mb-0.5 sm:mb-1">
              {recommendedRooms.length > 0
                ? Math.min(...recommendedRooms.map((r) => r.deviceCount))
                : 0}
            </div>
            <p className="text-primary/80 text-xs sm:text-sm">Fewest Devices</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-2 sm:p-4 text-center">
            <div className="text-lg sm:text-2xl font-bold text-foreground mb-0.5 sm:mb-1">
              {recommendedRooms.length > 0
                ? Math.max(...recommendedRooms.map((r) => r.capacity))
                : 0}
            </div>
            <p className="text-muted-foreground text-xs sm:text-sm">
              Max Capacity
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search and Refresh */}
      <Card>
        <CardHeader className="p-3 sm:p-6">
          <CardTitle className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
            <span className="text-lg sm:text-xl">Room Recommendations</span>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-xs text-muted-foreground truncate">
                Updated: {refreshTime.toLocaleTimeString()}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="flex-shrink-0"
              >
                <RefreshCw
                  className={`w-4 h-4 mr-1 sm:mr-2 ${
                    isRefreshing ? "animate-spin" : ""
                  }`}
                />
                <span className="hidden sm:inline">Refresh</span>
              </Button>
            </div>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-3 sm:p-6">
          {/* Search Input */}
          <div className="mb-4 sm:mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search rooms..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 text-sm"
              />
            </div>
          </div>

          {/* Room Recommendations */}
          <div className="space-y-3 sm:space-y-4">
            {recommendedRooms.length === 0 && (
              <div className="text-center py-6 sm:py-8">
                <div className="text-sm text-muted-foreground mb-4">
                  {searchQuery
                    ? "No rooms match your search."
                    : "No available study rooms at the moment."}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onTabChange("map")}
                >
                  View Campus Map
                </Button>
              </div>
            )}

            {(availableRooms.length > 0
              ? availableRooms
              : recommendedRooms
            ).map((room: any, index: number) => {
              const privacy = getPrivacyLevel(Number(room.deviceCount ?? 0));
              const score = getRoomScore(room);
              const isComputed = availableRooms.length > 0;

              return (
                <Card
                  key={room.id}
                  className={`transition-all duration-200 hover:shadow-card ${
                    index === 0 ? "bg-success/5 border-success/20" : ""
                  }`}
                >
                  <CardContent className="p-3 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        {/* Title and Badges */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-3">
                          <h3 className="text-base sm:text-lg font-semibold text-foreground truncate">
                            {room.name}
                          </h3>
                          <div className="flex flex-wrap gap-1">
                            {index === 0 && (
                              <Badge className="bg-success text-success-foreground text-xs">
                                Best Match
                              </Badge>
                            )}
                            <Badge
                              variant="outline"
                              className={`${privacy.color} text-xs`}
                            >
                              {privacy.icon} {privacy.level}
                            </Badge>
                          </div>
                        </div>

                        {/* Room Details Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                          <div className="flex items-start gap-2 min-w-0">
                            <Wifi className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-xs text-muted-foreground">
                                Devices
                              </p>
                              <p className="font-medium text-foreground text-sm">
                                {room.deviceCount}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-start gap-2 min-w-0">
                            <Users className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-xs text-muted-foreground">
                                Capacity
                              </p>
                              <p className="font-medium text-foreground text-sm">
                                {room.capacity}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-start gap-2 min-w-0">
                            <MapPin className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-xs text-muted-foreground">
                                Location
                              </p>
                              <p className="font-medium text-foreground text-sm">
                                Main Building
                              </p>
                            </div>
                          </div>

                          <div className="flex items-start gap-2 min-w-0">
                            <Clock className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-xs text-muted-foreground">
                                Available
                              </p>
                              <p className="font-medium text-success text-sm">
                                Now
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Amenities */}
                        <div className="mb-4">
                          <p className="text-xs text-muted-foreground mb-2">
                            Amenities:
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {(room.amenities || []).map((amenity: string) => (
                              <Badge
                                key={amenity}
                                variant="secondary"
                                className="text-xs"
                              >
                                {amenity}
                              </Badge>
                            ))}
                          </div>
                        </div>

                        {/* Study Score */}
                        <div className="mb-4">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs text-muted-foreground">
                              Study Score
                            </span>
                            <span className="font-bold text-primary text-sm">
                              {score}/100
                            </span>
                          </div>
                          <div className="w-full bg-muted rounded-full h-2">
                            <div
                              className="bg-primary h-2 rounded-full transition-all duration-300"
                              style={{ width: `${score}%` }}
                            />
                          </div>
                        </div>

                        {/* Recommendation Reason */}
                        <div className="bg-muted/30 rounded-lg p-2 sm:p-3 mb-4">
                          <p className="text-xs sm:text-sm text-muted-foreground">
                            <strong>Why this room?</strong>{" "}
                            {room.deviceCount <= 5
                              ? "Very quiet with minimal activity - perfect for focused study."
                              : room.deviceCount <= 10
                              ? "Good balance of quietness and availability of help if needed."
                              : "Moderate activity level, suitable for collaborative study."}
                          </p>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex sm:flex-col gap-2 sm:gap-2 w-full sm:w-auto sm:ml-4">
                        <Button
                          size="sm"
                          onClick={() => {
                            if (isComputed && room.suggestedStart) {
                              const sStart =
                                room.suggestedStart instanceof Date
                                  ? room.suggestedStart
                                      .toTimeString()
                                      .slice(0, 5)
                                  : new Date(room.suggestedStart)
                                      .toTimeString()
                                      .slice(0, 5);
                              const sEnd =
                                room.suggestedEnd instanceof Date
                                  ? room.suggestedEnd.toTimeString().slice(0, 5)
                                  : new Date(room.suggestedEnd)
                                      .toTimeString()
                                      .slice(0, 5);
                              localStorage.setItem(
                                "selectedRoomForBooking",
                                JSON.stringify({
                                  roomId: room.id,
                                  startTime: sStart,
                                  endTime: sEnd,
                                })
                              );
                            } else {
                              localStorage.setItem(
                                "selectedRoomForBooking",
                                JSON.stringify({ roomId: room.id })
                              );
                            }
                            onTabChange("book");
                          }}
                          className="flex-1 sm:flex-none sm:min-w-24"
                        >
                          Book
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onTabChange("map")}
                          className="flex-1 sm:flex-none sm:min-w-24"
                        >
                          Map
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Tips Section */}
          <Card className="mt-4 sm:mt-6 bg-accent/50 border-accent">
            <CardHeader className="p-3 sm:p-6">
              <CardTitle className="text-base sm:text-lg">Study Tips</CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-6">
              <div className="space-y-3 sm:space-y-4 sm:grid sm:grid-cols-2 sm:gap-4">
                <div>
                  <h4 className="font-medium text-foreground mb-1 sm:mb-2 text-sm sm:text-base">
                    For Silent Study
                  </h4>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Choose rooms with fewer than 5 devices for maximum quietness
                    and minimal distractions.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium text-foreground mb-1 sm:mb-2 text-sm sm:text-base">
                    For Group Work
                  </h4>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Rooms with 10-15 devices indicate collaborative environments
                    suitable for group discussions.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </div>
  );
};

export default GotoRoom;
