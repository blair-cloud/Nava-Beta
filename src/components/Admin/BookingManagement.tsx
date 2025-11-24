import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useRealtime } from '@/hooks/useRealtime';
import { Calendar, Clock, MapPin, User, Search, Filter } from 'lucide-react';

interface BookingRequest {
  id: string;
  user_name: string;
  user_email: string;
  reason: string;
  date: string;
  start_time: string;
  end_time: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  reviewed_by?: string;
  reviewed_at?: string;
  rooms?: { name: string };
  profiles?: { full_name: string };
}

export function BookingManagement() {
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [filteredBookings, setFilteredBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const { toast } = useToast();

  // Real-time subscription for booking requests
  useRealtime({
    table: 'booking_requests',
    onChange: (payload) => {
      console.log('Booking request changed:', payload);
      fetchBookings();
    }
  });

  const fetchBookings = async () => {
    try {
      const { data, error } = await supabase
        .from('booking_requests')
        .select(`
          *,
          rooms (name),
          profiles!user_id (full_name)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setBookings(data as BookingRequest[] || []);
      setFilteredBookings(data as BookingRequest[] || []);
    } catch (error) {
      console.error('Error fetching bookings:', error);
      toast({
        title: "Error",
        description: "Failed to fetch booking requests",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  // Filter bookings based on search and status
  useEffect(() => {
    let filtered = bookings;

    if (searchQuery) {
      filtered = filtered.filter(booking => 
        booking.user_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        booking.user_email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        booking.reason.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(booking => booking.status === statusFilter);
    }

    setFilteredBookings(filtered);
  }, [bookings, searchQuery, statusFilter]);

  const handleStatusUpdate = async (bookingId: string, newStatus: 'approved' | 'rejected') => {
    try {
      const { error } = await supabase
        .from('booking_requests')
        .update({
          status: newStatus,
          reviewed_at: new Date().toISOString()
        })
        .eq('id', bookingId);

      if (error) throw error;

      // Log the action
      await supabase.rpc('log_system_event', {
        event_type_param: 'booking_' + newStatus,
        description_param: `Booking request ${newStatus}`,
        user_id_param: undefined
      });

      toast({
        title: "Success",
        description: `Booking request ${newStatus} successfully`,
      });

      fetchBookings();
    } catch (error) {
      console.error('Error updating booking status:', error);
      toast({
        title: "Error",
        description: "Failed to update booking status",
        variant: "destructive"
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500';
      case 'approved': return 'bg-green-500';
      case 'rejected': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const pendingBookings = filteredBookings.filter(b => b.status === 'pending');
  const reviewedBookings = filteredBookings.filter(b => b.status !== 'pending');

  if (loading) {
    return <div className="flex justify-center p-8">Loading booking requests...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Booking Management</h2>
          <p className="text-muted-foreground">Manage room booking requests</p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search bookings..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 w-64"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-32">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="pending">
            Pending ({pendingBookings.length})
          </TabsTrigger>
          <TabsTrigger value="reviewed">
            Reviewed ({reviewedBookings.length})
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="pending" className="space-y-4">
          {pendingBookings.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">No pending booking requests</p>
              </CardContent>
            </Card>
          ) : (
            pendingBookings.map((booking) => (
              <BookingRequestCard
                key={booking.id}
                booking={booking}
                onStatusUpdate={handleStatusUpdate}
                showActions={true}
              />
            ))
          )}
        </TabsContent>
        
        <TabsContent value="reviewed" className="space-y-4">
          {reviewedBookings.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">No reviewed booking requests</p>
              </CardContent>
            </Card>
          ) : (
            reviewedBookings.map((booking) => (
              <BookingRequestCard
                key={booking.id}
                booking={booking}
                onStatusUpdate={handleStatusUpdate}
                showActions={false}
              />
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface BookingRequestCardProps {
  booking: BookingRequest;
  onStatusUpdate: (id: string, status: 'approved' | 'rejected') => void;
  showActions: boolean;
}

function BookingRequestCard({ booking, onStatusUpdate, showActions }: BookingRequestCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <User className="h-4 w-4" />
            <CardTitle className="text-lg">{booking.user_name}</CardTitle>
            <Badge className={getStatusColor(booking.status)}>
              {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
            </Badge>
          </div>
          <span className="text-sm text-muted-foreground">
            {new Date(booking.created_at).toLocaleDateString()}
          </span>
        </div>
        <CardDescription>{booking.user_email}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex items-center space-x-2 text-sm">
            <Calendar className="h-4 w-4" />
            <span>{new Date(booking.date).toLocaleDateString()}</span>
            <Clock className="h-4 w-4 ml-4" />
            <span>{booking.start_time} - {booking.end_time}</span>
          </div>
          
          <div>
            <strong>Reason:</strong>
            <p className="mt-1">{booking.reason}</p>
          </div>

          {showActions && (
            <div className="flex space-x-2 pt-4">
              <Button
                onClick={() => onStatusUpdate(booking.id, 'approved')}
                className="bg-green-600 hover:bg-green-700"
              >
                Approve
              </Button>
              <Button
                onClick={() => onStatusUpdate(booking.id, 'rejected')}
                variant="destructive"
              >
                Reject
              </Button>
            </div>
          )}

          {booking.reviewed_at && (
            <div className="text-sm text-muted-foreground pt-2">
              Reviewed on {new Date(booking.reviewed_at).toLocaleString()}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function getStatusColor(status: string) {
  switch (status) {
    case 'pending': return 'bg-yellow-500';
    case 'approved': return 'bg-green-500';
    case 'rejected': return 'bg-red-500';
    default: return 'bg-gray-500';
  }
}