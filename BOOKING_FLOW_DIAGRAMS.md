# Booking Flow - Visual Guide & Architecture

## Component Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Dashboard Component                       │
│                  (State: activeTab)                          │
└──────────────┬──────────────────────────┬────────────────────┘
               │                          │
        Receives onTabChange      Receives onTabChange
               │                          │
        ┌──────▼────────┐         ┌──────▼────────┐
        │   Map Tab     │         │   Book Tab    │
        │  (Room Grid)  │         │ (Booking Form)│
        └──────┬────────┘         └──────▲────────┘
               │                         │
          ┌────▼─────────────────────────┘
          │
          │ 1. Store room ID in localStorage
          │ 2. Call onTabChange("book")
          │ 3. Dashboard changes activeTab
          │ 4. Book mounts and reads localStorage
          │ 5. Room auto-selected
          │
          └─→ Booking Complete!
```

## User Journey - Visual Flow

```
START
  │
  ├─→ [Home Tab] Select "Map" from menu
  │     │
  │     └─→ [Map Tab] View available rooms
  │           │
  │           ├─→ See room cards (green = available)
  │           │
  │           └─→ Click on room card
  │                 │
  │                 └─→ Dialog opens with room details
  │                       • Room name
  │                       • Capacity
  │                       • Amenities
  │                       • Current sessions
  │                       • [Book Room] button
  │                             │
  │                             └─→ Click [Book Room]
  │                                   │
  │                                   ├─→ localStorage.setItem("selectedRoomForBooking", id)
  │                                   ├─→ onTabChange("book")
  │                                   │
  │                                   └─→ [Book Tab] Page loads
  │                                         │
  │                                         ├─→ Read localStorage
  │                                         ├─→ Find room by ID
  │                                         ├─→ Auto-select room
  │                                         ├─→ Pre-fill date
  │                                         ├─→ Clear localStorage
  │                                         │
  │                                         └─→ Form displayed
  │                                               │
  │                                               ├─→ Enter Start Time
  │                                               ├─→ Enter End Time
  │                                               ├─→ Enter Reason
  │                                               │
  │                                               └─→ Click [Submit]
  │                                                     │
  │                                                     ├─→ Validate fields
  │                                                     ├─→ Check authentication
  │                                                     ├─→ Insert to Supabase
  │                                                     │
  │                                                     └─→ Success!
  │                                                           │
  │                                                           └─→ Show confirmation
  │                                                                 │
  │                                                                 └─→ Booking created!
  │
  └─→ END
```

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      MAP COMPONENT                          │
├─────────────────────────────────────────────────────────────┤
│ State:                                                       │
│  • rooms[] (from Supabase)                                   │
│  • selectedRoom (user clicked)                              │
│  • loading, now, nextTimerRef                               │
├─────────────────────────────────────────────────────────────┤
│ Props:                                                       │
│  • onTabChange: (tab: TabType) => void                       │
├─────────────────────────────────────────────────────────────┤
│ Functions:                                                   │
│  • fetchRooms() - Get rooms from DB, parse timetable         │
│  • handleBookRoom(room) - Store ID & navigate               │
└────────────┬────────────────────────────────────────────────┘
             │
             │ localStorage.setItem("selectedRoomForBooking", room.id)
             │
             ▼
        ┌──────────────────┐
        │   localStorage   │
        │                  │
        │  Key: "selected  │
        │    RoomFor       │
        │    Booking"      │
        │  Value: UUID     │
        └────────┬─────────┘
                 │
                 │ onTabChange("book")
                 │
                 ▼
        ┌──────────────────────┐
        │ Dashboard Component  │
        │ activeTab = "book"   │
        └────────┬─────────────┘
                 │
                 │ Renders <Book /> component
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│                      BOOK COMPONENT                         │
├─────────────────────────────────────────────────────────────┤
│ State:                                                       │
│  • selectedStudentRoom (Room | null)                         │
│  • studentBookingForm (date, startTime, endTime, reason)    │
│  • rooms[] (from Supabase)                                   │
├─────────────────────────────────────────────────────────────┤
│ useEffect():                                                 │
│  1. Read localStorage.getItem("selectedRoomForBooking")      │
│  2. Find room from rooms[] by ID                             │
│  3. setSelectedStudentRoom(room)                             │
│  4. Pre-fill date = today                                    │
│  5. localStorage.removeItem("selectedRoomForBooking")        │
└────────────┬────────────────────────────────────────────────┘
             │
             │ Form displays with room pre-selected
             │
             ├─→ User fills: startTime, endTime, reason
             │
             ▼
         [Submit] clicked
             │
             ├─→ validateFields()
             ├─→ checkAuthentication()
             │
             ▼
┌──────────────────────────────────────────────────────────┐
│          Supabase booking_requests table                 │
├──────────────────────────────────────────────────────────┤
│ INSERT:                                                  │
│ {                                                        │
│   user_id: user.id,                                     │
│   user_name: studentForm.fullName,                      │
│   user_email: user.email,                               │
│   room_id: selectedStudentRoom.id,                      │
│   reason: studentBookingForm.reason,                    │
│   date: studentBookingForm.date,                        │
│   start_time: studentBookingForm.startTime,             │
│   end_time: studentBookingForm.endTime,                 │
│   status: "PENDING"                                     │
│ }                                                        │
└──────────────┬───────────────────────────────────────────┘
               │
               ▼
         ✅ Success!
         Show confirmation
```

## Component Prop Flow

```
Dashboard
  ├─ activeTab: "map" | "book" | etc.
  ├─ handleTabChange: (tab: TabType) => void
  │
  └─→ Render Map
       ├─ Props:
       │  ├─ onTabChange: handleTabChange
       │  └─ selectedRoomId?: string
       │
       └─→ Render Book
            ├─ Props: (none from Dashboard)
            │         (data from localStorage)
            │
            └─→ Show form with room pre-selected
```

## State Management Pattern

```
Global State (Dashboard)
└─ activeTab: "book"

Component State (Book)
├─ selectedStudentRoom: Room | null
├─ studentBookingForm: BookingForm
└─ rooms: Room[]

Shared Storage (localStorage)
└─ selectedRoomForBooking: string (room UUID)
```

## Booking Form State Transitions

```
┌──────────────────┐
│   Initial State  │
│  selectedRoom:   │
│  null            │
│  date: ""        │
│  time: ""        │
└────────┬─────────┘
         │ useEffect triggered
         │
         ▼
┌──────────────────────────┐
│  Room Selected State     │
│  selectedRoom: Room{...} │
│  date: "2024-01-15"      │
│  time: ""                │
└────────┬─────────────────┘
         │ User enters time
         │
         ▼
┌──────────────────────────┐
│  Form Filled State       │
│  selectedRoom: Room{...} │
│  date: "2024-01-15"      │
│  startTime: "09:00"      │
│  endTime: "11:00"        │
│  reason: "Study"         │
└────────┬─────────────────┘
         │ User submits
         │
         ▼
┌──────────────────────────┐
│  Submitting State        │
│  isSubmitting: true      │
│  (Loading indicator)     │
└────────┬─────────────────┘
         │ API returns
         │
         ▼
┌──────────────────────────┐
│  Success State           │
│  bookingSuccess: {       │
│    roomName: string      │
│    date: string          │
│  }                       │
│  Show confirmation       │
└──────────────────────────┘
```

## Room Status Determination

```
Room from Database
  ├─ is_active: boolean
  ├─ status: "available" | "occupied" | "soon" | "maintenance"
  │
  └─→ Determine based on timetable:
       │
       ├─ Fetch current sessions for room
       │
       └─→ Compare times with Kigali now
            │
            ├─→ No sessions: "available" (green) ✓ CAN BOOK
            │
            ├─→ Session in progress: "occupied" (red) ✗ CANNOT BOOK
            │
            ├─→ Session starts in < 30 min: "soon" (orange) ✗ CANNOT BOOK
            │
            └─→ Under maintenance: "maintenance" (gray) ✗ CANNOT BOOK
```

## Sequence Diagram

```
User          Dashboard     Map           Book         Supabase
 │               │           │             │              │
 │─────────────→ │           │             │              │
 │ Go to Map     │           │             │              │
 │ Tab           │           │             │              │
 │               │─────────→ │             │              │
 │               │ Render    │             │              │
 │               │           │             │              │
 │               │           │─────────────────────────→ │
 │               │           │ Fetch rooms + timetable   │
 │               │           │ Parse sessions            │
 │               │ ←────────│              │ ←──────────│
 │               │  Rooms  │              │  Data      │
 │               │ with    │              │            │
 │               │ status  │              │            │
 │               │         │              │            │
 │ ←─────────────│ ←───────│              │            │
 │ See room list │         │              │            │
 │              │          │              │            │
 │─────────────→│ ─────────→│              │            │
 │ Click room   │ handleBook              │            │
 │              │ Room(room)              │            │
 │              │           │             │            │
 │              │ localStorage.setItem(room.id)       │
 │              │ onTabChange("book")                  │
 │              │           │             │            │
 │              │ activeTab │ ───────────→│            │
 │              │ = "book"  │   Render    │            │
 │              │           │             │            │
 │              │           │             │ useEffect  │
 │              │           │             │ read localStorage
 │              │           │             │ auto-select room
 │              │           │             │ show form
 │              │           │             │            │
 │ ←─────────────┼───────────┼─────────────│            │
 │ See booking   │           │             │            │
 │ form with     │           │             │            │
 │ room preset   │           │             │            │
 │              │           │             │            │
 │─────────────→│ ─────────→│ ─────────────│            │
 │ Fill form +  │           │             │            │
 │ Submit       │           │             │ Validate   │
 │              │           │             │ Insert     │
 │              │           │             │ ──────────→│
 │              │           │             │            │
 │              │           │             │ ←──────────│
 │              │           │             │ Success    │
 │              │           │             │            │
 │ ←─────────────┼───────────┼─────────────│            │
 │ Confirmation │           │             │            │
 │ Success!     │           │             │            │
 │              │           │             │            │
```

## Key Decision Points

```
Is room "available"?
  ├─ YES → Enable "Book Room" button (green)
  │         └─→ Click → Navigate to Book tab
  │
  └─ NO → Disable "Book Room" button (grayed out)
          Show reason (occupied/soon/maintenance)

Does Book page have selectedRoomId in localStorage?
  ├─ YES → Auto-select room
  │         Pre-fill form
  │         Show booking form
  │
  └─ NO → Show room selection screen
          Let user choose room manually

Are all form fields filled?
  ├─ YES → Enable Submit button
  │         └─→ Submit to database
  │
  └─ NO → Disable Submit button
          Show validation errors
```

## Integration Points

```
Frontend
├─ React Router
│  └─ Routes defined in App.tsx
│     ├─ "/" → Index (renders Dashboard)
│     └─ "*" → Not Found
│
├─ Dashboard Component
│  └─ Tab-based navigation (not route-based)
│     ├─ home, map, live, book, etc.
│     └─ activeTab state
│
├─ Map & Book Components
│  └─ Use localStorage for data passing
│     └─ Avoids cross-route navigation
│
└─ AuthContext
   └─ Provides user info & authentication

Backend (Supabase)
├─ Tables
│  ├─ rooms (id, name, capacity, is_active, status, amenities)
│  ├─ booking_requests (user_id, room_id, date, start_time, end_time, reason, status)
│  └─ timetable data (via parsed JSON)
│
├─ Functions
│  └─ Room status calculated from sessions
│
└─ Auth
   └─ Supabase Auth (JWT tokens)

Storage (localStorage)
└─ selectedRoomForBooking (temporary)
```

## Error Handling Flow

```
User clicks "Book Room"
  │
  └─→ Is room.status === "available"?
      ├─ NO → Do nothing (button disabled)
      │
      └─ YES → proceed
          │
          └─→ Store room ID
              Call onTabChange("book")

                  │
                  └─→ Book component mounts
                      │
                      └─→ Find room by ID
                          ├─ NOT FOUND → No room selected
                          │             (fallback to manual selection)
                          │
                          └─ FOUND → Auto-select
                                    Pre-fill date
                                    Show form

                                    │
                                    └─→ User fills form
                                        │
                                        └─→ Submit
                                            ├─ Invalid fields → Show error toast
                                            ├─ Not authenticated → Show error toast
                                            ├─ DB insert fails → Show error toast
                                            │
                                            └─ Success → Show confirmation
```

## Testing Points

```
Map Component Tests
├─ Can display all rooms
├─ Rooms show correct status colors
├─ Available rooms have enabled "Book Room" button
├─ Unavailable rooms show disabled button with reason
└─ Clicking "Book Room" stores room ID in localStorage

Book Component Tests
├─ Reads room ID from localStorage
├─ Auto-selects matching room
├─ Pre-fills today's date
├─ Shows booking form (not preferences)
├─ User can fill form fields
├─ Submit validates all required fields
├─ Submit inserts to Supabase
└─ Success confirmation appears

Integration Tests
├─ Full flow: Map → Book → Submit
├─ Database record created correctly
├─ User can see booking in history
├─ Admin can see pending booking
└─ Error handling works for edge cases
```

---

This visual guide helps understand:

1. **Component Architecture** - How components relate
2. **User Journey** - What user sees and does
3. **Data Flow** - How data moves through the system
4. **State Management** - How state is managed
5. **Sequence** - Timing of events
6. **Decision Points** - Where decisions are made
7. **Error Handling** - What happens if something fails

**Reference this guide when:**

- Debugging issues
- Adding new features
- Training team members
- Understanding the flow
- Troubleshooting problems
