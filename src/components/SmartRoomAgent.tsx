import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Bot, Clock, MapPin, Sparkles, ArrowRight, Calendar } from 'lucide-react';
import { Room, TabType } from '@/types';
import { useSmartRoomSuggestions } from '@/hooks/useSmartRoomSuggestions';
import { Skeleton } from '@/components/ui/skeleton';

interface SmartRoomAgentProps {
  availableRooms: Room[];
  onTabChange: (tab: TabType) => void;
}

export const SmartRoomAgent: React.FC<SmartRoomAgentProps> = ({ availableRooms, onTabChange }) => {
  const { suggestions, userName, loading } = useSmartRoomSuggestions(availableRooms);

  if (loading) {
    return (
      <Card className="bg-gradient-to-br from-primary/5 via-primary/10 to-primary/5 border-primary/20">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-64" />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (suggestions.length === 0) {
    return (
      <Card className="bg-gradient-to-br from-primary/5 via-primary/10 to-primary/5 border-primary/20">
        <CardHeader>
          <div className="flex items-center space-x-3">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping"></div>
              <div className="relative w-10 h-10 bg-primary rounded-full flex items-center justify-center">
                <Bot className="w-6 h-6 text-primary-foreground" />
              </div>
            </div>
            <div>
              <CardTitle className="text-xl flex items-center text-foreground">
                Nava Cleo
                <Sparkles className="w-4 h-4 ml-2 text-primary" />
              </CardTitle>
              <p className="text-sm text-muted-foreground">Your Smart Campus Assistant</p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Calendar className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground mb-2">
              {userName ? `Hey ${userName}! ` : 'Hello! '}
              No classes scheduled today.
            </p>
            <p className="text-sm text-muted-foreground mb-4">
              Set up your timetable to get personalized room suggestions.
            </p>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => onTabChange('schedule')}
            >
              View Schedule
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const topSuggestion = suggestions[0];

  return (
    <Card className="bg-gradient-to-br from-primary/5 via-primary/10 to-primary/5 border-primary/20 overflow-hidden">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping"></div>
              <div className="relative w-10 h-10 bg-primary rounded-full flex items-center justify-center">
                <Bot className="w-6 h-6 text-primary-foreground" />
              </div>
            </div>
            <div>
              <CardTitle className="text-xl flex items-center text-foreground">
                Nava Cleo
                <Sparkles className="w-4 h-4 ml-2 text-primary animate-pulse" />
              </CardTitle>
              <p className="text-sm text-muted-foreground">Your Smart Campus Assistant</p>
            </div>
          </div>
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30">
            Live
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Main Suggestion */}
        <div className="bg-card rounded-lg p-5 border border-primary/10 shadow-sm space-y-4 animate-fade-in">
          <div className="space-y-2">
            <p className="text-foreground font-medium">
              {userName ? `Hello ${userName}, ` : 'Hello, '}
              <span className="text-primary font-semibold">{topSuggestion.room.name}</span> is free for the next{' '}
              <span className="text-primary font-semibold">{topSuggestion.availableMinutes} minutes!</span>
            </p>
            {topSuggestion.nextClass && (
              <p className="text-sm text-muted-foreground">
                Perfect timing before your{' '}
                <span className="font-medium text-foreground">{topSuggestion.nextClass.name}</span> at{' '}
                <span className="font-medium">{topSuggestion.nextClass.time}</span>.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="secondary" className="flex items-center space-x-1">
              <Clock className="w-3 h-3" />
              <span>{topSuggestion.availableMinutes} min</span>
            </Badge>
            <Badge 
              variant="outline" 
              className={
                topSuggestion.urgency === 'high' 
                  ? 'bg-danger/10 text-danger border-danger/30' 
                  : topSuggestion.urgency === 'medium'
                  ? 'bg-warning/10 text-warning border-warning/30'
                  : 'bg-success/10 text-success border-success/30'
              }
            >
              {topSuggestion.reason}
            </Badge>
          </div>

          <div className="flex gap-2">
            <Button 
              className="flex-1 bg-primary hover:bg-primary/90"
              onClick={() => onTabChange('gotoroom')}
            >
              <MapPin className="w-4 h-4 mr-2" />
              Navigate to {topSuggestion.room.name}
            </Button>
            <Button 
              variant="outline"
              onClick={() => onTabChange('book')}
            >
              Book
            </Button>
          </div>
        </div>

        {/* Additional Suggestions */}
        {suggestions.length > 1 && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground flex items-center">
              <Sparkles className="w-3 h-3 mr-1" />
              Other Available Spaces
            </p>
            <div className="space-y-2">
              {suggestions.slice(1, 3).map((suggestion, index) => (
                <div 
                  key={index}
                  className="bg-card rounded-lg p-3 border border-border hover:border-primary/30 transition-colors cursor-pointer group"
                  onClick={() => onTabChange('gotoroom')}
                >
                  <div className="flex items-center justify-between">
                    <div className="space-y-1 flex-1">
                      <p className="font-medium text-sm text-foreground group-hover:text-primary transition-colors">
                        {suggestion.room.name}
                      </p>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-xs">
                          <Clock className="w-3 h-3 mr-1" />
                          {suggestion.availableMinutes} min
                        </Badge>
                        {suggestion.nextClass && (
                          <span className="text-xs text-muted-foreground">
                            Before {suggestion.nextClass.name}
                          </span>
                        )}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick Stats */}
        <div className="bg-muted/50 rounded-lg p-3 border border-border">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Available rooms right now</span>
            <span className="font-semibold text-foreground">{availableRooms.length} spaces</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
