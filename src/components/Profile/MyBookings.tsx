import React, { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useRealtime } from "@/hooks/useRealtime";
import { Calendar, Clock, MapPin, User, Trash2 } from "lucide-react";

interface MyBooking {
  id: string;
  reason: string;
  date: string;
  start_time: string;
  end_time: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  reviewed_at?: string;
  rooms?: { name: string };
}

export function MyBookings() {
  const [bookings, setBookings] = useState<MyBooking[]>([]);
  const [localBookings, setLocalBookings] = useState<MyBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { toast } = useToast();

  // Real-time subscription for booking updates
  useRealtime({
    table: "booking_requests",
    filter: `user_id=eq.${user?.id}`,
    onChange: () => {
      fetchMyBookings();
    },
  });

  const fetchMyBookings = async () => {
    // load local bookings first
    try {
      const raw = localStorage.getItem("local_bookings");
      const parsed = raw ? (JSON.parse(raw) as MyBooking[]) : [];
      setLocalBookings(parsed || []);
    } catch (e) {
      console.warn("Failed to read local bookings", e);
      setLocalBookings([]);
    }

    if (!user) {
      // when no authenticated user, only show local bookings
      setBookings([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("booking_requests")
        .select(
          `
          *,
          rooms (name)
        `
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      setBookings((data as MyBooking[]) || []);
    } catch (error) {
      console.error("Error fetching my bookings:", error);
      toast({
        title: "Error",
        description: "Failed to fetch your bookings",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const cancelBooking = async (bookingId: string) => {
    try {
      if (bookingId.startsWith("local-")) {
        // Local booking - remove from localStorage
        const raw = localStorage.getItem("local_bookings");
        const parsed = raw ? (JSON.parse(raw) as MyBooking[]) : [];
        const filtered = parsed.filter((b) => b.id !== bookingId);
        localStorage.setItem("local_bookings", JSON.stringify(filtered));
        setLocalBookings(filtered);
        toast({
          title: "Success",
          description: "Booking cancelled successfully",
        });
        return;
      }

      const { error } = await supabase
        .from("booking_requests")
        .delete()
        .eq("id", bookingId)
        .eq("user_id", user?.id); // Security: only user can cancel their own

      if (error) throw error;

      toast({
        title: "Success",
        description: "Booking cancelled successfully",
      });

      fetchMyBookings();
    } catch (error) {
      console.error("Error cancelling booking:", error);
      toast({
        title: "Error",
        description: "Failed to cancel booking",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    fetchMyBookings();

    const onLocalUpdate = () => fetchMyBookings();
    window.addEventListener("localBookingsUpdated", onLocalUpdate);
    return () =>
      window.removeEventListener("localBookingsUpdated", onLocalUpdate);
  }, [user]);

  const getStatusColor = (status: string) => {
    switch ((status || "").toLowerCase()) {
      case "pending":
        return "bg-yellow-500";
      case "approved":
        return "bg-green-500";
      case "rejected":
        return "bg-red-500";
      default:
        return "bg-gray-500";
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center p-8">Loading your bookings...</div>
    );
  }
  // merge server-side bookings and local bookings for display
  const allBookings = [...localBookings, ...bookings];
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">My Booking History</h2>
        <p className="text-muted-foreground">
          View and manage your room booking requests
        </p>
      </div>

      {allBookings.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">
              You haven't made any booking requests yet
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {allBookings.map((booking) => (
            <Card key={booking.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <MapPin className="h-4 w-4" />
                    <CardTitle className="text-lg">
                      {booking.rooms?.name || "Room TBD"}
                    </CardTitle>
                    <Badge className={getStatusColor(booking.status)}>
                      {(() => {
                        const s = (booking.status || "").toLowerCase();
                        return s.charAt(0).toUpperCase() + s.slice(1);
                      })()}
                    </Badge>
                    {String(booking.id || "").startsWith("local-") && (
                      <Badge variant="secondary" className="ml-2 text-xs">
                        Local
                      </Badge>
                    )}
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {new Date(booking.created_at).toLocaleDateString()}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center space-x-2 text-sm">
                    <Calendar className="h-4 w-4" />
                    <span>{new Date(booking.date).toLocaleDateString()}</span>
                    <Clock className="h-4 w-4 ml-4" />
                    <span>
                      {booking.start_time} - {booking.end_time}
                    </span>
                  </div>

                  <div>
                    <strong>Purpose:</strong>
                    <p className="mt-1">{booking.reason}</p>
                  </div>

                  <div className="flex items-center justify-between pt-4">
                    <div>
                      {booking.reviewed_at && (
                        <div className="text-sm text-muted-foreground">
                          Reviewed on{" "}
                          {new Date(booking.reviewed_at).toLocaleDateString()}
                        </div>
                      )}
                    </div>

                    {(booking.id?.toString?.().startsWith("local-") ||
                      booking.status.toLowerCase() === "pending") && (
                      <Button
                        onClick={() => cancelBooking(booking.id)}
                        variant="destructive"
                        size="sm"
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Cancel Request
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
