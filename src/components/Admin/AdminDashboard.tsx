import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useRealtime } from '@/hooks/useRealtime';
import { 
  Users, 
  Calendar, 
  MapPin, 
  Activity, 
  Clock, 
  CheckCircle, 
  XCircle,
  AlertCircle
} from 'lucide-react';

interface DashboardStats {
  totalUsers: number;
  totalBookings: number;
  pendingBookings: number;
  approvedBookings: number;
  rejectedBookings: number;
  totalRooms: number;
  activeRooms: number;
  recentActivities: number;
}

export function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    totalBookings: 0,
    pendingBookings: 0,
    approvedBookings: 0,
    rejectedBookings: 0,
    totalRooms: 0,
    activeRooms: 0,
    recentActivities: 0
  });
  const [loading, setLoading] = useState(true);

  // Real-time subscription for updates
  useRealtime({
    table: 'booking_requests',
    onChange: () => fetchStats()
  });

  useRealtime({
    table: 'system_logs',
    onChange: () => fetchStats()
  });

  const fetchStats = async () => {
    try {
      // Fetch booking stats
      const { data: bookings, error: bookingsError } = await supabase
        .from('booking_requests')
        .select('status');

      if (bookingsError) throw bookingsError;

      // Fetch user stats
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id');

      if (profilesError) throw profilesError;

      // Fetch room stats
      const { data: rooms, error: roomsError } = await supabase
        .from('rooms')
        .select('is_active');

      if (roomsError) throw roomsError;

      // Fetch recent activities (last 24 hours)
      const yesterday = new Date();
      yesterday.setHours(yesterday.getHours() - 24);

      const { data: recentLogs, error: logsError } = await supabase
        .from('system_logs')
        .select('id')
        .gte('created_at', yesterday.toISOString());

      if (logsError) throw logsError;

      const pendingCount = bookings?.filter(b => b.status === 'pending').length || 0;
      const approvedCount = bookings?.filter(b => b.status === 'approved').length || 0;
      const rejectedCount = bookings?.filter(b => b.status === 'rejected').length || 0;
      const activeRoomsCount = rooms?.filter(r => r.is_active === true).length || 0;

      setStats({
        totalUsers: profiles?.length || 0,
        totalBookings: bookings?.length || 0,
        pendingBookings: pendingCount,
        approvedBookings: approvedCount,
        rejectedBookings: rejectedCount,
        totalRooms: rooms?.length || 0,
        activeRooms: activeRoomsCount,
        recentActivities: recentLogs?.length || 0
      });
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const statCards = [
    {
      title: 'Total Users',
      value: stats.totalUsers,
      description: 'Registered users',
      icon: Users,
      color: 'text-blue-600'
    },
    {
      title: 'Pending Bookings',
      value: stats.pendingBookings,
      description: 'Awaiting approval',
      icon: Clock,
      color: 'text-yellow-600'
    },
    {
      title: 'Approved Bookings',
      value: stats.approvedBookings,
      description: 'This period',
      icon: CheckCircle,
      color: 'text-green-600'
    },
    {
      title: 'Active Rooms',
      value: stats.activeRooms,
      description: `of ${stats.totalRooms} total`,
      icon: MapPin,
      color: 'text-purple-600'
    },
    {
      title: 'Recent Activity',
      value: stats.recentActivities,
      description: 'Last 24 hours',
      icon: Activity,
      color: 'text-orange-600'
    },
    {
      title: 'Total Bookings',
      value: stats.totalBookings,
      description: 'All time',
      icon: Calendar,
      color: 'text-indigo-600'
    }
  ];

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array(6).fill(0).map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="h-16 bg-muted rounded"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Admin Dashboard</h2>
        <p className="text-muted-foreground">System overview and key metrics</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index} className="hover:shadow-lg transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {stat.title}
                </CardTitle>
                <Icon className={`h-4 w-4 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                <p className="text-xs text-muted-foreground">
                  {stat.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {stats.pendingBookings > 0 && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardHeader>
            <div className="flex items-center space-x-2">
              <AlertCircle className="h-5 w-5 text-yellow-600" />
              <CardTitle className="text-lg">Action Required</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <p>
              You have <Badge variant="secondary">{stats.pendingBookings}</Badge> booking 
              request{stats.pendingBookings !== 1 ? 's' : ''} waiting for your review.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}