// Kepler College Campus Intelligence - Mock Data

import { Room, ScheduleEvent, BookingRequest, CampusStats, KEPLER_ROOMS } from '@/types';

// Mock room data with real-time status simulation
export const mockRooms: Room[] = KEPLER_ROOMS.map((roomName, index) => {
  const deviceCount = Math.floor(Math.random() * 30) + 1;
  const isScheduled = Math.random() > 0.6;
  const isSoon = Math.random() > 0.7;
  
  let status: Room['status'] = 'available';
  let currentActivity: string | undefined;
  let professor: string | undefined;
  let endTime: string | undefined;

  if (isScheduled) {
    status = 'occupied';
    currentActivity = `${['Business Analytics', 'Data Science', 'Project Management', 'Software Engineering', 'Digital Marketing'][Math.floor(Math.random() * 5)]}`;
    professor = `Prof. ${['Muhire', 'Uwimana', 'Kagame', 'Nyiragire', 'Bizimungu'][Math.floor(Math.random() * 5)]}`;
    endTime = `${10 + Math.floor(Math.random() * 6)}:${['00', '30'][Math.floor(Math.random() * 2)]}`;
  } else if (isSoon && deviceCount > 15) {
    status = 'soon';
    currentActivity = 'Setting up for next class';
  } else if (deviceCount > 20) {
    status = 'occupied';
    currentActivity = 'Study session';
  }

  return {
    id: `room-${index + 1}`,
    name: roomName,
    capacity: roomName === 'MAIN HALL' ? 200 : 
              roomName === 'LEARNING RESOURCES' ? 80 : 
              30 + Math.floor(Math.random() * 20),
    deviceCount,
    status,
    currentActivity,
    professor,
    endTime,
    position: {
      x: 50 + (index % 5) * 180,
      y: 100 + Math.floor(index / 5) * 120
    },
    amenities: [
      'WiFi', 'Projector', 
      ...(Math.random() > 0.5 ? ['Whiteboard'] : []),
      ...(Math.random() > 0.7 ? ['Air Conditioning'] : []),
      ...(roomName === 'MAIN HALL' ? ['Sound System', 'Stage'] : []),
      ...(roomName === 'LEARNING RESOURCES' ? ['Computers', 'Printers'] : [])
    ]
  };
});

export const mockSchedule: ScheduleEvent[] = [
  {
    id: 'evt-1',
    roomId: 'room-1',
    roomName: 'KARONGI',
    title: 'Business Analytics Fundamentals',
    professor: 'Prof. Muhire',
    cohort: '24BsBA',
    startTime: '09:00',
    endTime: '11:00',
    date: new Date().toISOString().split('T')[0],
    status: 'active'
  },
  {
    id: 'evt-2',
    roomId: 'room-5',
    roomName: 'GASABO',
    title: 'Data Structures & Algorithms',
    professor: 'Prof. Kagame',
    cohort: '25SET',
    startTime: '11:30',
    endTime: '13:00',
    date: new Date().toISOString().split('T')[0],
    status: 'upcoming'
  },
  {
    id: 'evt-3',
    roomId: 'room-15',
    roomName: 'MAIN HALL',
    title: 'Project Management Seminar',
    professor: 'Prof. Nyiragire',
    cohort: '23BAPM',
    startTime: '14:00',
    endTime: '16:00',
    date: new Date().toISOString().split('T')[0],
    status: 'upcoming'
  }
];

export const mockBookings: BookingRequest[] = [
  {
    id: 'booking-1',
    fullName: 'Jean Claude Munyawera',
    email: 'j.munyawera@kepler.org',
    position: 'Student',
    roomPreference: 'HUYE',
    reason: 'Study group session for Business Analytics project',
    date: new Date(Date.now() + 86400000).toISOString().split('T')[0], // Tomorrow
    startTime: '15:00',
    endTime: '17:00',
    status: 'pending',
    submittedAt: new Date(Date.now() - 3600000).toISOString() // 1 hour ago
  },
  {
    id: 'booking-2',
    fullName: 'Marie Claire Uwimana', 
    email: 'm.uwimana@kepler.org',
    position: 'Faculty',
    roomPreference: 'LEARNING RESOURCES',
    reason: 'Research workshop preparation',
    date: new Date(Date.now() + 172800000).toISOString().split('T')[0], // Day after tomorrow
    startTime: '10:00',
    endTime: '12:00',
    status: 'pending',
    submittedAt: new Date(Date.now() - 7200000).toISOString() // 2 hours ago
  }
];

export const mockStats: CampusStats = {
  totalRooms: KEPLER_ROOMS.length,
  occupiedRooms: mockRooms.filter(room => room.status === 'occupied').length,
  availableRooms: mockRooms.filter(room => room.status === 'available').length,
  totalDevices: mockRooms.reduce((sum, room) => sum + room.deviceCount, 0),
  activeClasses: mockSchedule.filter(event => event.status === 'active').length,
  pendingBookings: mockBookings.filter(booking => booking.status === 'pending').length
};

// Helper functions for real-time simulation
export const getRecommendedRooms = () => {
  return mockRooms
    .filter(room => room.status === 'available')
    .sort((a, b) => a.deviceCount - b.deviceCount)
    .slice(0, 5);
};

export const getRoomStatus = (roomName: string) => {
  return mockRooms.find(room => room.name === roomName);
};