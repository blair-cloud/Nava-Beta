import React from 'react';
import { Clock, CheckCircle2, XCircle, History } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface HistoryEntry {
  id: string;
  bookingId: string;
  requesterName: string;
  room: string;
  action: 'approve' | 'reject';
  adminUser: string;
  timestamp: Date;
}

interface RequestHistoryProps {
  history: HistoryEntry[];
}

const RequestHistory: React.FC<RequestHistoryProps> = ({ history }) => {
  const getActionIcon = (action: 'approve' | 'reject') => {
    return action === 'approve' ? (
      <CheckCircle2 className="w-4 h-4 text-success" />
    ) : (
      <XCircle className="w-4 h-4 text-danger" />
    );
  };

  const getActionBadge = (action: 'approve' | 'reject') => {
    return action === 'approve' ? (
      <Badge className="bg-success/20 text-success border-success/50">
        Approved
      </Badge>
    ) : (
      <Badge className="bg-danger/20 text-danger border-danger/50">
        Rejected
      </Badge>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <History className="w-5 h-5 mr-2 text-primary" />
          Request History
        </CardTitle>
      </CardHeader>
      <CardContent>
        {history.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No booking actions have been taken yet.
          </div>
        ) : (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Requester</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead>Admin</TableHead>
                  <TableHead>Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        {getActionIcon(entry.action)}
                        {getActionBadge(entry.action)}
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{entry.requesterName}</TableCell>
                    <TableCell>{entry.room}</TableCell>
                    <TableCell>{entry.adminUser}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {entry.timestamp.toLocaleDateString()} at {entry.timestamp.toLocaleTimeString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default RequestHistory;