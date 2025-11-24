import React from "react";
import { Building, Users, Wifi, Calendar, Clock, BookOpen } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { mockStats, mockRooms } from "@/data/mockData";
import { TabType } from "@/types";
import { SmartRoomAgent } from "@/components/SmartRoomAgent";

interface HomeProps {
  onTabChange: (tab: TabType) => void;
}

const Home: React.FC<HomeProps> = ({ onTabChange }) => {
  const availableRooms = mockRooms.filter(
    (room) => room.status === "available"
  );
  const mostAvailableRoom = availableRooms.sort(
    (a, b) => a.deviceCount - b.deviceCount
  )[0];

  const statCards = [
    {
      title: "Total Rooms",
      value: mockStats.totalRooms,
      icon: Building,
      description: "Campus facilities",
      color: "text-primary",
    },
    {
      title: "Currently Occupied",
      value: mockStats.occupiedRooms,
      icon: Users,
      description: "Active sessions",
      color: "text-danger",
    },
    {
      title: "Available Now",
      value: mockStats.availableRooms,
      icon: Calendar,
      description: "Ready for booking",
      color: "text-success",
    },
    {
      title: "Connected Devices",
      value: mockStats.totalDevices,
      icon: Wifi,
      description: "Network activity",
      color: "text-warning",
    },
    {
      title: "Active Classes",
      value: mockStats.activeClasses,
      icon: BookOpen,
      description: "In session now",
      color: "text-primary",
    },
    {
      title: "Pending Bookings",
      value: mockStats.pendingBookings,
      icon: Clock,
      description: "Awaiting approval",
      color: "text-muted-foreground",
    },
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Hero Section */}
      <section className="relative bg-gradient-hero rounded-xl p-8 md:p-12 text-primary-foreground overflow-hidden">
        <div className="relative z-10">
          <div className="max-w-3xl">
            <h1 className="text-4xl md:text-5xl font-bold mb-4">
              Nava | Kepler College
            </h1>
            <p className="text-xl md:text-2xl text-primary-foreground/90 mb-6 leading-relaxed">
              Monitor real-time room availability, find the perfect study space,
              and request to book facilities across campus.
            </p>
            <div className="flex flex-wrap gap-4">
              <Button
                size="lg"
                variant="secondary"
                onClick={() => onTabChange("map")}
                className="bg-white/10 text-white border-white/20 hover:bg-white/20"
              >
                <Building className="w-5 h-5 mr-2" />
                View Campus Map
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => onTabChange("gotoroom")}
                className="bg-white/5 text-white border-white/20 hover:bg-white/10"
              >
                <Users className="w-5 h-5 mr-2" />
                Find Study Room
              </Button>
            </div>
          </div>
        </div>

        {/* Decorative Elements */}
        <div className="absolute top-0 right-0 w-1/2 h-full opacity-10">
          <div className="absolute top-8 right-8 w-32 h-32 bg-white rounded-full"></div>
          <div className="absolute top-24 right-24 w-16 h-16 bg-white rounded-full"></div>
          <div className="absolute bottom-8 right-12 w-24 h-24 bg-white rounded-full"></div>
        </div>
      </section>

      {/* Campus Status Overview */}
      <section className="space-y-6">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-foreground mb-2">
            Campus Status Overview
          </h2>
          <p className="text-muted-foreground">
            Real-time insights into your campus facilities
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {statCards.map((stat, index) => (
            <Card
              key={stat.title}
              className="bg-gradient-card border-card-border hover:shadow-card transition-all duration-200 animate-slide-in"
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </CardTitle>
                <stat.icon className={`h-5 w-5 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-foreground mb-1">
                  {stat.value}
                </div>
                <p className="text-xs text-muted-foreground">
                  {stat.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Smart Room Agent - Nava Cleo */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-bold text-foreground">
            Smart Room Suggestions
          </h3>
          <Button
            variant="outline"
            onClick={() => onTabChange("live")}
            className="hidden sm:flex"
          >
            View All Rooms
          </Button>
        </div>

        <div className="w-full">
          {/* Smart Room Agent */}
          <SmartRoomAgent
            availableRooms={availableRooms}
            onTabChange={onTabChange}
          />
        </div>
      </section>
    </div>
  );
};

export default Home;
