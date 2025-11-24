import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useRealtime } from '@/hooks/useRealtime';
import { Search, Filter, Activity } from 'lucide-react';

interface SystemLog {
  id: number;
  event_type: string;
  description: string;
  user_id: string;
  ip_address?: string;
  created_at: string;
  profiles?: { full_name: string; email: string };
}

export function SystemLogs() {
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<SystemLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('all');

  // Real-time subscription for system logs
  useRealtime({
    table: 'system_logs',
    onChange: (payload) => {
      console.log('System log changed:', payload);
      fetchLogs();
    }
  });

  const fetchLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('system_logs')
        .select(`
          *,
          profiles (full_name, email)
        `)
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;

      setLogs(data || []);
      setFilteredLogs(data || []);
    } catch (error) {
      console.error('Error fetching system logs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  // Filter logs based on search and event type
  useEffect(() => {
    let filtered = logs;

    if (searchQuery) {
      filtered = filtered.filter(log => 
        log.event_type.toLowerCase().includes(searchQuery.toLowerCase()) ||
        log.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        log.profiles?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        log.profiles?.email?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (eventTypeFilter !== 'all') {
      filtered = filtered.filter(log => log.event_type === eventTypeFilter);
    }

    setFilteredLogs(filtered);
  }, [logs, searchQuery, eventTypeFilter]);

  const getEventTypeColor = (eventType: string) => {
    switch (eventType) {
      case 'user_signup':
      case 'admin_signup':
        return 'bg-blue-500';
      case 'user_login':
      case 'admin_login':
      case 'student_login':
        return 'bg-green-500';
      case 'booking_created':
        return 'bg-purple-500';
      case 'booking_approved':
        return 'bg-green-600';
      case 'booking_rejected':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const uniqueEventTypes = Array.from(new Set(logs.map(log => log.event_type)));

  if (loading) {
    return <div className="flex justify-center p-8">Loading system logs...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">System Logs</h2>
          <p className="text-muted-foreground">Audit trail and system activity</p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search logs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 w-64"
            />
          </div>
          <Select value={eventTypeFilter} onValueChange={setEventTypeFilter}>
            <SelectTrigger className="w-48">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Events</SelectItem>
              {uniqueEventTypes.map(eventType => (
                <SelectItem key={eventType} value={eventType}>
                  {eventType.replace('_', ' ').toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-4">
        {filteredLogs.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <Activity className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No system logs found</p>
            </CardContent>
          </Card>
        ) : (
          filteredLogs.map((log) => (
            <Card key={log.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Badge className={getEventTypeColor(log.event_type)}>
                      {log.event_type.replace('_', ' ').toUpperCase()}
                    </Badge>
                    <CardTitle className="text-base">
                      {log.profiles?.full_name || 'System'}
                    </CardTitle>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
                {log.profiles?.email && (
                  <CardDescription>{log.profiles.email}</CardDescription>
                )}
              </CardHeader>
              <CardContent className="pt-0">
                <p className="text-sm">{log.description}</p>
                {log.ip_address && (
                  <p className="text-xs text-muted-foreground mt-2">
                    IP: {log.ip_address}
                  </p>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}