import React, { useEffect, useState } from 'react';
import { FileText, CheckCircle, AlertCircle, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { formatDistanceToNow } from 'date-fns';

interface TimetableUpload {
  id: string;
  cohort_name: string;
  file_name: string;
  status: string;
  lessons_count: number;
  uploaded_at: string;
  error_message?: string;
}

export function RecentUploads() {
  const [uploads, setUploads] = useState<TimetableUpload[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRecentUploads();
    
    // Subscribe to real-time updates
    const channel = supabase
      .channel('timetable_uploads_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'timetable_uploads' },
        () => fetchRecentUploads()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchRecentUploads = async () => {
    try {
      const { data, error } = await supabase
        .from('timetable_uploads')
        .select('*')
        .order('uploaded_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      setUploads(data || []);
    } catch (error) {
      console.error('Error fetching uploads:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-success" />;
      case 'failed':
        return <AlertCircle className="w-4 h-4 text-danger" />;
      default:
        return <Clock className="w-4 h-4 text-warning animate-spin" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-success/10 text-success border-success/20">Completed</Badge>;
      case 'failed':
        return <Badge className="bg-danger/10 text-danger border-danger/20">Failed</Badge>;
      default:
        return <Badge className="bg-warning/10 text-warning border-warning/20">Processing</Badge>;
    }
  };

  if (loading) {
    return (
      <Card className="bg-muted/20">
        <CardHeader>
          <CardTitle className="text-lg">Recent Uploads</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4 text-muted-foreground">
            Loading uploads...
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-muted/20">
      <CardHeader>
        <CardTitle className="text-lg">Recent Uploads</CardTitle>
      </CardHeader>
      <CardContent>
        {uploads.length === 0 ? (
          <div className="text-center py-4 text-muted-foreground">
            No recent uploads. Upload a timetable to see the history here.
          </div>
        ) : (
          <div className="space-y-3">
            {uploads.map((upload) => (
              <div
                key={upload.id}
                className="flex items-start justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-start space-x-3 flex-1">
                  <div className="mt-1">{getStatusIcon(upload.status)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <FileText className="w-4 h-4 text-primary flex-shrink-0" />
                      <span className="font-medium text-foreground truncate">
                        {upload.file_name}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Cohort: {upload.cohort_name}
                    </p>
                    {upload.status === 'completed' && (
                      <p className="text-xs text-success mt-1">
                        {upload.lessons_count} lessons imported
                      </p>
                    )}
                    {upload.error_message && (
                      <p className="text-xs text-danger mt-1">
                        {upload.error_message}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatDistanceToNow(new Date(upload.uploaded_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>
                <div className="ml-3">
                  {getStatusBadge(upload.status)}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
