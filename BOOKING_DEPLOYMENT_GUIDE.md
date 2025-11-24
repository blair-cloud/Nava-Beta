# Booking System Deployment & Testing Guide

## Overview

This guide walks through deploying the booking system fixes and testing student booking submission end-to-end.

## Issues Fixed

### 1. **Database Schema Mismatch**

- **Problem**: Code was trying to insert non-existent columns (`group_size`, `user_role`)
- **Solution**: Removed these fields from insert queries
- **File**: `src/pages/Book.tsx`

### 2. **Empty User Fields**

- **Problem**: `user_name` or `user_email` could be null/empty if user metadata incomplete
- **Solution**: Added fallback values with automatic email prefix parsing
- **File**: `src/pages/Book.tsx`
- **Logic**:
  ```
  user_name = studentForm.fullName || user?.email?.split('@')[0] || 'Student User'
  user_email = studentForm.email || user?.email
  ```

### 3. **RLS Policy References Non-Existent Table**

- **Problem**: Migration referenced `admin_users` table that doesn't exist
- **Solution**: Updated RLS policies to use `profiles.role = 'admin'` instead
- **File**: `supabase/migrations/20251116_fix_booking_requests.sql`

### 4. **Missing User Authentication Check**

- **Problem**: Booking could be submitted without valid user session
- **Solution**: Added explicit user_id validation before submission
- **File**: `src/pages/Book.tsx`

---

## Deployment Steps

### Step 1: Run Migration in Supabase

1. Open your Supabase project dashboard
2. Navigate to **SQL Editor**
3. Click **New Query**
4. Copy the entire contents of:
   ```
   supabase/migrations/20251116_fix_booking_requests.sql
   ```
5. Paste into the SQL editor
6. Click **Run**
7. Verify: Should see "Success" message with 8 operations completed

**Expected Output:**

```
ALTER TABLE
CREATE POLICY
CREATE POLICY
CREATE POLICY
CREATE POLICY
ALTER TABLE
ALTER PUBLICATION
```

### Step 2: Verify Migration Applied

Run this SQL query to verify the booking_requests table structure:

```sql
SELECT
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'booking_requests'
ORDER BY ordinal_position;
```

**Expected Columns:**

- ✅ id (uuid)
- ✅ user_id (uuid) - NEW
- ✅ user_name (text)
- ✅ user_email (text)
- ✅ room_id (uuid)
- ✅ reason (text)
- ✅ date (date)
- ✅ start_time (time)
- ✅ end_time (time)
- ✅ status (text)
- ✅ reviewed_by (uuid) - NEW
- ✅ reviewed_at (timestamp) - NEW
- ✅ admin_comment (text) - NEW
- ✅ created_at (timestamp)
- ✅ updated_at (timestamp)

### Step 3: Verify RLS Policies

Run this query to check RLS policies are in place:

```sql
SELECT policyname, permissive, roles, qual
FROM pg_policies
WHERE tablename = 'booking_requests';
```

**Expected Policies:**

- ✅ Users can view their own bookings
- ✅ Admins can view all bookings
- ✅ Users can insert their own bookings
- ✅ Admins can manage all bookings

---

## Testing Flow

### Test 1: Student Single Room Booking

**Setup:**

1. Login as a student user
2. Navigate to **Book** tab

**Steps:**

1. Select **"Single"** under "How many people?"
2. Click **"Get Room Suggestions"**
3. System displays available rooms
4. Click **"Book"** on any room
5. Fill in booking form:
   - Date: Select future date (e.g., tomorrow)
   - Time: 9:00 AM - 11:00 AM
   - Reason: "Study Session" or similar
6. Click **"Book Room"**

**Expected Result:**

- ✅ Success confirmation screen appears
- ✅ Shows room name, date, and status
- ✅ Displays "Next Steps" information
- ✅ Option to view in Profile or make another booking

**Verification:**

1. Open browser **Developer Console** (F12)
2. Look for logs:
   ```
   Submitting booking with data: {user_id: "...", user_name: "...", ...}
   Booking submitted successfully: [...]
   ```
3. Check **Supabase** → **Table Editor** → **booking_requests**
   - New row should appear with:
     - user_id: Current user's ID
     - status: "PENDING"
     - room_id: Selected room ID

### Test 2: Verify Booking in Profile

**Steps:**

1. Navigate to **Profile** tab (previously "My Bookings")
2. Scroll through booking history

**Expected Result:**

- ✅ Recently submitted booking appears at top
- ✅ Shows room name, date, time, reason
- ✅ Status badge shows **"Pending"** (yellow)

### Test 3: Test Fallback Auto-Fill Logic

**Setup:**

1. Create a new student account with minimal profile
2. Skip setting full name if possible

**Steps:**

1. Navigate to **Book** tab
2. Try to book a room

**Expected Result:**

- ✅ Form auto-fills with email prefix (e.g., "john" from "john@example.com")
- ✅ Booking submits successfully even without full name
- ✅ In database, user_name shows email prefix or "Student User"

### Test 4: Error Handling - Missing Fields

**Steps:**

1. Click **"Book Room"** without filling all fields
2. Leave some fields empty:
   - Empty date
   - Empty time range
   - Empty reason

**Expected Result:**

- ✅ Toast error appears: "Please fill in all booking details"
- ✅ OR: "Please provide a reason for your booking"
- ✅ Booking is NOT submitted

### Test 5: Error Handling - Not Logged In

**Setup:**

1. Logout completely
2. Try to access booking via direct URL or manipulation

**Expected Result:**

- ✅ Should redirect to login
- ✅ OR show: "You must be logged in to book a room"

---

## Debugging Guide

### Issue: "Submission Failed" Toast But No Console Error

**Diagnostics:**

1. Open browser **DevTools** → **Console** tab
2. Look for Supabase error messages
3. Check **Network tab** → Filter by "booking_requests"
   - Find the POST/INSERT request
   - Click it and view **Response** tab
   - Look for error details

**Common Issues:**

- **RLS Policy Violation**: User trying to insert without user_id matching auth.uid()
  - Check: `user_id` in booking data must equal logged-in user's ID
- **Foreign Key Violation**: room_id doesn't exist
  - Check: Room ID must exist in rooms table
- **Type Mismatch**: room_id format wrong
  - Check: room_id should be UUID format (36 characters with dashes)

### Issue: "Record inserted but not visible in Profile"

**Diagnostics:**

1. Check Supabase **Table Editor** → **booking_requests**
2. Filter by user_id to find the record
3. Verify all fields populated correctly

**Common Issues:**

- **RLS Policy Blocking Read**: User can insert but can't view own bookings
  - Check: "Users can view their own bookings" policy exists and is correct
- **Real-time Not Subscribed**: MyBookings component not listening
  - Check: Browser console for useRealtime hook setup
  - Check: Table has REPLICA IDENTITY FULL enabled

### Issue: "Migration fails with 'admin_users' not found"

**Solution:**

- This was already fixed in `20251116_fix_booking_requests.sql`
- Policies now use `profiles.role = 'admin'` instead of `admin_users` table
- Re-run migration - should complete successfully

---

## Rollback (if needed)

If migration causes issues, run this to disable RLS:

```sql
ALTER TABLE booking_requests DISABLE ROW LEVEL SECURITY;
```

Or drop specific policies:

```sql
DROP POLICY IF EXISTS "Users can view their own bookings" ON booking_requests;
DROP POLICY IF EXISTS "Admins can view all bookings" ON booking_requests;
DROP POLICY IF EXISTS "Users can insert their own bookings" ON booking_requests;
DROP POLICY IF EXISTS "Admins can manage all bookings" ON booking_requests;
```

---

## Code Changes Summary

### `src/pages/Book.tsx`

**Changes:**

1. ✅ Removed `group_size` and `user_role` from booking inserts
2. ✅ Added fallback values for `user_name` and `user_email`
3. ✅ Added user_id validation before submission
4. ✅ Added console logging for debugging

**Key Code:**

```typescript
// Validate user is logged in
if (!user?.id) {
  toast({
    title: "Authentication Error",
    description: "You must be logged in to book a room.",
    variant: "destructive",
  });
  setIsSubmitting(false);
  return;
}

// Booking data (no group_size, no user_role)
const bookingData = {
  user_id: user?.id,
  user_name:
    studentForm.fullName || user?.email?.split("@")[0] || "Student User",
  user_email: studentForm.email || user?.email,
  room_id: selectedStudentRoom.id,
  reason: studentBookingForm.reason,
  date: studentBookingForm.date,
  start_time: studentBookingForm.startTime,
  end_time: studentBookingForm.endTime,
  status: "PENDING",
};

console.log("Submitting booking with data:", bookingData);
```

### `supabase/migrations/20251116_fix_booking_requests.sql`

**Changes:**

1. ✅ Fixed RLS policies to use `profiles.role = 'admin'`
2. ✅ Ensured user_id column references profiles(id)
3. ✅ Added reviewed_by, reviewed_at, admin_comment columns
4. ✅ Set status DEFAULT 'PENDING'
5. ✅ Enabled realtime with REPLICA IDENTITY FULL

---

## Next Steps After Testing

Once booking submission works:

1. **Build Admin Dashboard** - Allow admins to review/approve bookings
2. **Build Instructor Status Viewer** - Instructors see their booking approval status
3. **Email Notifications** - Send confirmations on booking status changes
4. **Booking History Cleanup** - Archive old bookings

---

## Support

If issues persist:

1. Check browser console for all error messages
2. Check Supabase SQL logs (SQL Editor → View Recent Queries)
3. Verify user is actually logged in (check user.id in console)
4. Verify room data exists (check rooms table in Supabase)
5. Check network requests (DevTools → Network tab)
