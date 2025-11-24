import React, { useState, useEffect } from "react";
import { Calendar, Upload, Settings, BarChart3, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { BookingManagement } from "@/components/Admin/BookingManagement";
import { SystemLogs } from "@/components/Admin/SystemLogs";
import { AdminDashboard } from "@/components/Admin/AdminDashboard";
import ManageRooms from "@/components/Admin/ManageRooms";
import AppSettings from "@/components/Admin/AppSettings";
import { RecentUploads } from "@/components/Admin/RecentUploads";
import { TimetableUpload } from "@/components/Admin/TimetableUpload";

const Admin: React.FC = () => {
  const { toast } = useToast();
  const [bookingRequests, setBookingRequests] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalRooms: 0,
    activeClasses: 0,
    pendingBookings: 0,
    totalDevices: 0,
  });
  const [requestHistory, setRequestHistory] = useState<
    Array<{
      id: string;
      bookingId: string;
      requesterName: string;
      room: string;
      action: "approve" | "reject";
      adminUser: string;
      timestamp: Date;
    }>
  >([]);

  // Fetch data on component mount
  useEffect(() => {
    fetchBookingRequests();
    fetchStats();

    // Set up real-time subscriptions
    const bookingChannel = supabase
      .channel("booking_requests_admin")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "booking_requests" },
        (payload) => {
          console.log("New booking request:", payload);
          fetchBookingRequests(); // Refresh the list
          toast({
            title: "New Booking Request",
            description: `New request from ${payload.new.user_name}`,
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "booking_requests" },
        (payload) => {
          console.log("Booking request updated:", payload);
          fetchBookingRequests(); // Refresh the list
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(bookingChannel);
    };
  }, []);

  const fetchBookingRequests = async () => {
    try {
      const { data, error } = await supabase
        .from("booking_requests")
        .select(
          `
          *,
          rooms (
            name
          )
        `
        )
        .eq("status", "PENDING")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setBookingRequests(data || []);
    } catch (error) {
      console.error("Error fetching booking requests:", error);
    }
  };

  const fetchStats = async () => {
    try {
      const [roomsResult, bookingsResult] = await Promise.all([
        supabase.from("rooms").select("*", { count: "exact" }),
        supabase
          .from("booking_requests")
          .select("*", { count: "exact" })
          .eq("status", "PENDING"),
      ]);

      setStats({
        totalRooms: roomsResult.count || 0,
        activeClasses: 3, // Mock for now
        pendingBookings: bookingsResult.count || 0,
        totalDevices: 125, // Mock for now
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const handleBookingActionComplete = async (
    bookingId: string,
    action: "approve" | "reject"
  ) => {
    try {
      const booking = bookingRequests.find((b) => b.id === bookingId);
      if (!booking) return;

      // Update booking status in database
      const { error } = await supabase
        .from("booking_requests")
        .update({ status: action === "approve" ? "APPROVED" : "REJECTED" })
        .eq("id", bookingId);

      if (error) throw error;

      // Add to history
      const historyEntry = {
        id: `history-${Date.now()}`,
        bookingId,
        requesterName: booking.user_name,
        room: booking.rooms?.name || "Unknown Room",
        action,
        adminUser: "Admin User", // In real app, get from auth context
        timestamp: new Date(),
      };

      setRequestHistory((prev) => [historyEntry, ...prev]);

      // Refresh booking requests and stats
      fetchBookingRequests();
      fetchStats();

      toast({
        title: `Booking ${action === "approve" ? "Approved" : "Rejected"}`,
        description: `${booking.user_name}'s booking request has been ${action}d.`,
      });
    } catch (error: any) {
      console.error("Error updating booking:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to update booking request.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-foreground">Admin Dashboard</h1>
        <p className="text-muted-foreground">
          Campus Intelligence Management Console
        </p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-primary text-2xl font-bold">
                  {stats.totalRooms}
                </p>
                <p className="text-primary/80 text-sm font-medium">
                  Total Rooms
                </p>
              </div>
              <Settings className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-success/5 border-success/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-success text-2xl font-bold">
                  {stats.activeClasses}
                </p>
                <p className="text-success/80 text-sm font-medium">
                  Active Classes
                </p>
              </div>
              <Calendar className="w-8 h-8 text-success" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-warning/5 border-warning/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-warning text-2xl font-bold">
                  {stats.pendingBookings}
                </p>
                <p className="text-warning/80 text-sm font-medium">
                  Pending Bookings
                </p>
              </div>
              <Clock className="w-8 h-8 text-warning" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-foreground text-2xl font-bold">
                  {stats.totalDevices}
                </p>
                <p className="text-muted-foreground text-sm font-medium">
                  Connected Devices
                </p>
              </div>
              <BarChart3 className="w-8 h-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Admin Dashboard */}
      <AdminDashboard />

      {/* Admin Tabs */}
      <Tabs defaultValue="dashboard" className="space-y-6">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="bookings">Bookings</TabsTrigger>
          <TabsTrigger value="logs">System Logs</TabsTrigger>
          <TabsTrigger value="timetables">Timetables</TabsTrigger>
          <TabsTrigger value="rooms">Rooms</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard">
          <AdminDashboard />
        </TabsContent>

        <TabsContent value="bookings">
          <BookingManagement />
        </TabsContent>

        <TabsContent value="logs">
          <SystemLogs />
        </TabsContent>

        {/* Schedule Management Tab */}
        <TabsContent value="schedule" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Calendar className="w-5 h-5 mr-2 text-primary" />
                Current Schedule Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-muted-foreground">
                    Manage scheduled classes and approved bookings. Click on any
                    event to edit or delete.
                  </p>
                  <Button size="sm">
                    <Calendar className="w-4 h-4 mr-2" />
                    Add Event
                  </Button>
                </div>

                <div className="border rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Time</TableHead>
                        <TableHead>Room</TableHead>
                        <TableHead>Event</TableHead>
                        <TableHead>Professor/Organizer</TableHead>
                        <TableHead>Cohort</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="text-center py-8 text-muted-foreground"
                        >
                          Schedule management functionality coming soon. This
                          will display lessons from the database.
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Timetable Upload Tab */}
        <TabsContent value="timetables" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Upload className="w-5 h-5 mr-2 text-primary" />
                Cohort Timetable Management
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="bg-muted/30 rounded-lg p-4">
                  <h4 className="font-medium text-foreground mb-2">
                    Upload Instructions
                  </h4>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• Upload PDF files containing the cohort schedules</li>
                    <li>
                      • Files should include: Course Name, Room, Professor,
                      Start Time, End Time, Days
                    </li>
                    <li>
                      • PDF files will be processed using text extraction and
                      parsing
                    </li>
                    <li>
                      • Uploaded schedules will be automatically integrated into
                      the master schedule
                    </li>
                    <li>
                      • Existing schedules for the cohort will be replaced
                    </li>
                  </ul>
                </div>

                {/* Dedicated Timetable Upload Component */}
                <TimetableUpload />

                {/* Upload History */}
                <RecentUploads />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Manage Rooms Tab */}
        <TabsContent value="rooms" className="space-y-6">
          <ManageRooms />
        </TabsContent>

        {/* App Settings Tab */}
        <TabsContent value="settings" className="space-y-6">
          <AppSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Admin;
