# Room Booking Flow - Test Guide

## Overview

This guide explains how to test the complete room booking flow from the Interactive Map to the Book page.

## Implementation Details

### What Was Fixed

1. **Map Component** → Updated to accept `onTabChange` prop to navigate to the Book tab when "Book Room" button is clicked
2. **Book Component** → Now reads the selected room ID from localStorage when the Map passes it
3. **Dashboard Component** → Now passes `onTabChange` callback to Map component for proper tab navigation
4. **Form Pre-fill** → Date field automatically filled with today's date when navigating from Map

### The Complete Flow

```
1. User navigates to Map tab
2. User clicks on an available room in the grid
3. Room details dialog opens
4. User clicks "Book Room" button (enabled only for available rooms)
5. Room ID is stored in localStorage
6. User is automatically switched to the Book tab
7. Form displays with room pre-selected and today's date filled in
8. User fills in start time, end time, and reason
9. User clicks "Submit Booking Request"
10. Booking is inserted into Supabase booking_requests table
11. Success confirmation screen appears
```

## Testing Steps

### Prerequisites

- Application is running at `http://localhost:8081/`
- You are logged in as a student
- Navigate to the Map tab

### Test Case 1: Navigate from Map to Book

1. Go to **Map** tab
2. Look for a room with **green status** (available)
3. Click on the room box to open the details dialog
4. In the dialog, verify:
   - Room name is displayed
   - Capacity is shown
   - Amenities are listed (icons with labels)
   - Current session info is visible (if occupied)
   - "Book Room" button is green and clickable
5. Click the **"Book Room"** button
6. Verify that:
   - You are automatically switched to the **Book** tab
   - The room is pre-selected in the form
   - Today's date is filled in the Date field
   - Time fields are empty (ready for user input)
   - Reason field is empty

### Test Case 2: Complete Booking Submission

1. After navigating to Book with a pre-selected room:
2. Fill in the required fields:
   - **Start Time**: Enter a valid time (e.g., "09:00")
   - **End Time**: Enter a time after start time (e.g., "11:00")
   - **Purpose/Reason**: Enter a reason (e.g., "Study session")
3. Click **"Submit Booking Request"**
4. Verify that:
   - A loading indicator appears briefly
   - A success confirmation screen appears with message: "Booking Submitted!"
   - Room name and date are shown in the confirmation

### Test Case 3: Verify Database Entry

1. After successful booking submission:
2. Go to Supabase Dashboard
3. Navigate to `booking_requests` table
4. Look for a new entry with:
   - **user_id**: Your user ID
   - **room_id**: The room you booked
   - **date**: Today's date
   - **start_time**: Time you entered
   - **end_time**: Time you entered
   - **reason**: Reason you entered
   - **status**: "PENDING"

### Test Case 4: Error Handling

1. Try to submit a booking without filling required fields:
   - Leave **Start Time** empty → Should show error
   - Leave **End Time** empty → Should show error
   - Leave **Reason** empty → Should show error
2. Verify that error messages appear with clear descriptions

## File Changes Summary

### Modified Files

1. **src/pages/Map.tsx**

   - Added `MapProps` interface with `onTabChange` and `selectedRoomId` properties
   - Updated component signature to accept props
   - Updated `handleBookRoom()` to use `onTabChange` callback and localStorage instead of React Router navigation
   - Removed `useNavigate` import

2. **src/pages/Book.tsx**

   - Removed `useLocation` import (no longer needed)
   - Updated auto-select useEffect to read from localStorage instead of location.state
   - Added logic to clear localStorage after room is selected

3. **src/components/Dashboard/Dashboard.tsx**
   - Updated Map component rendering to pass `onTabChange={handleTabChange}` prop

## How It Works

### Data Flow

```
User clicks "Book Room"
    ↓
Map.handleBookRoom() called
    ↓
localStorage.setItem("selectedRoomForBooking", room.id)
    ↓
onTabChange("book") called
    ↓
Dashboard switches activeTab to "book"
    ↓
Book component mounts/updates
    ↓
Book component reads localStorage.getItem("selectedRoomForBooking")
    ↓
Book component finds matching room and auto-selects
    ↓
Book.setShowStudentForm(false) - shows booking form directly
    ↓
Form pre-filled with room and today's date
    ↓
User completes form and submits
    ↓
Booking inserted to Supabase booking_requests table
    ↓
Success confirmation displayed
```

## Troubleshooting

### Issue: Room not pre-selected when navigating to Book

- **Solution**: Check browser console (F12) for errors
- Clear localStorage: `localStorage.clear()`
- Verify room ID is being passed correctly

### Issue: Form submission fails silently

- **Solution**: Open browser console (F12) and check for JavaScript errors
- Verify user is authenticated (check AuthContext)
- Check network tab to see if Supabase insert is being called

### Issue: "Book Room" button is disabled

- **Solution**: The room's status must be "available" for the button to work
- Check the room status in the Map (should be green with "Available" text)
- Verify the timetable parsing logic in Map.tsx

### Issue: Room appears to be available but should be occupied

- **Solution**: The timetable.json might have stale data
- Check the timetable parsing logic in `fetchRooms()` function
- Verify the Kigali time calculation is correct
- Check room_sessions table in Supabase for conflicts

## Key Features

✅ **Auto-selection**: Room is automatically selected when navigating from Map
✅ **Date pre-fill**: Today's date is automatically filled
✅ **State-based navigation**: Uses Dashboard's tab state instead of React Router
✅ **Validation**: All required fields must be filled before submission
✅ **Database integration**: Bookings are saved to Supabase booking_requests table
✅ **Success confirmation**: User sees confirmation after successful booking
✅ **Error handling**: Clear error messages for validation failures

## Next Steps

1. Test the complete flow as described above
2. Verify database entries are created correctly
3. Check that the MyBookings page shows the user's bookings
4. Verify admin dashboard shows pending bookings for approval
5. Test edge cases (end time before start time, past dates, etc.)
