import React, { useState, useEffect } from 'react';
import { Clock, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { BookingRequest } from '@/types';

interface BookingRequestCardProps {
  booking: BookingRequest;
  onActionComplete: (bookingId: string, action: 'approve' | 'reject') => void;
}

const BookingRequestCard: React.FC<BookingRequestCardProps> = ({ booking, onActionComplete }) => {
  const { toast } = useToast();
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [showRedoTimer, setShowRedoTimer] = useState(false);
  const [redoTimeLeft, setRedoTimeLeft] = useState(60);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (showRedoTimer && redoTimeLeft > 0) {
      timer = setTimeout(() => {
        setRedoTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (redoTimeLeft === 0) {
      setShowRedoTimer(false);
    }
    return () => clearTimeout(timer);
  }, [showRedoTimer, redoTimeLeft]);

  const handleAction = (action: 'approve' | 'reject') => {
    setStatus(action === 'approve' ? 'approved' : 'rejected');
    setShowRedoTimer(true);
    setRedoTimeLeft(60);
    
    toast({
      title: action === 'approve' ? 'Booking Approved' : 'Booking Rejected',
      description: `Booking request has been ${action}d successfully. User will be notified via email.`
    });

    onActionComplete(booking.id, action);
  };

  const handleRedo = () => {
    setStatus('pending');
    setShowRedoTimer(false);
    setRedoTimeLeft(60);
    
    toast({
      title: 'Action Reversed',
      description: 'The booking status has been reset to pending.'
    });
  };

  const getCardBackground = () => {
    switch (status) {
      case 'approved': return 'bg-success/10 border-success/30';
      case 'rejected': return 'bg-danger/10 border-danger/30';
      default: return 'border-l-4 border-l-warning';
    }
  };

  const getStatusBadge = () => {
    switch (status) {
      case 'approved': return (
        <Badge className="bg-success/20 text-success border-success/50">
          Approved
        </Badge>
      );
      case 'rejected': return (
        <Badge className="bg-danger/20 text-danger border-danger/50">
          Rejected
        </Badge>
      );
      default: return (
        <Badge variant="outline" className="bg-warning/10 text-warning border-warning/30">
          Pending
        </Badge>
      );
    }
  };

  return (
    <Card className={getCardBackground()}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex-1 space-y-3">
            <div className="flex items-center space-x-4">
              <div>
                <h4 className="font-semibold text-foreground">{booking.fullName}</h4>
                <p className="text-sm text-muted-foreground">{booking.email} • {booking.position}</p>
              </div>
              {getStatusBadge()}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Room:</span>
                <p className="font-medium text-foreground">{booking.roomPreference}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Date & Time:</span>
                <p className="font-medium text-foreground">
                  {new Date(booking.date).toLocaleDateString()}
                </p>
                <p className="text-muted-foreground">{booking.startTime} - {booking.endTime}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Submitted:</span>
                <p className="font-medium text-foreground">
                  {new Date(booking.submittedAt).toLocaleDateString()}
                </p>
              </div>
            </div>

            <div>
              <span className="text-muted-foreground text-sm">Reason:</span>
              <p className="text-foreground mt-1">{booking.reason}</p>
            </div>
          </div>

          <div className="flex flex-col space-y-2 ml-4">
            {status === 'pending' ? (
              <div className="flex space-x-2">
                <Button
                  size="sm"
                  onClick={() => handleAction('approve')}
                  className="bg-success hover:bg-success/90"
                >
                  <CheckCircle2 className="w-4 h-4 mr-1" />
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleAction('reject')}
                  className="text-danger border-danger hover:bg-danger/10"
                >
                  <XCircle className="w-4 h-4 mr-1" />
                  Reject
                </Button>
              </div>
            ) : (
              showRedoTimer && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleRedo}
                  className="text-warning border-warning hover:bg-warning/10"
                >
                  <RotateCcw className="w-4 h-4 mr-1" />
                  Redo ({redoTimeLeft}s)
                </Button>
              )
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default BookingRequestCard;