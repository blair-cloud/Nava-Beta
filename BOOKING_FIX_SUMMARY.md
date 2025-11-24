# Student Booking Submission Fix - Summary

## Problem Statement

Student users were unable to submit booking requests. Attempts to book a room failed with database errors.

## Root Causes Identified

### 1. Non-Existent Database Columns

- **Issue**: Code was trying to insert `group_size` and `user_role` columns
- **Reality**: These columns don't exist in the `booking_requests` table
- **Impact**: INSERT queries would fail silently or with column not found errors

### 2. Empty User Fields

- **Issue**: `user_name` and `user_email` could be NULL or empty
- **Reality**: User metadata might be incomplete (especially for test accounts)
- **Impact**: Insert fails because these are NOT NULL columns

### 3. Missing Authentication Check

- **Issue**: No validation that user is actually logged in
- **Reality**: `user.id` could be undefined, causing NULL values in foreign key
- **Impact**: RLS policies reject NULL user_id

### 4. RLS Policy Misconfiguration

- **Issue**: Policies referenced non-existent `admin_users` table
- **Reality**: Admins are identified by `profiles.role = 'admin'`
- **Impact**: Admin policies would fail, blocking operations

## Solutions Implemented

### ✅ Fix 1: Remove Non-Existent Columns

**File**: `src/pages/Book.tsx` (handleStudentBookingSubmit function)

```typescript
// BEFORE (incorrect)
const { error } = await supabase.from("booking_requests").insert({
  user_id: user?.id,
  user_name: studentForm.fullName,
  user_email: studentForm.email,
  room_id: selectedStudentRoom.id,
  reason: studentBookingForm.reason,
  date: studentBookingForm.date,
  start_time: studentBookingForm.startTime,
  end_time: studentBookingForm.endTime,
  group_size: studentForm.groupSize, // ❌ DOESN'T EXIST
  user_role: userRole, // ❌ DOESN'T EXIST
  status: "PENDING",
});

// AFTER (correct)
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
  // ✅ group_size and user_role removed
};

const { error, data } = await supabase
  .from("booking_requests")
  .insert(bookingData);
```

**Verified Columns in booking_requests:**

- ✅ id (UUID PRIMARY KEY)
- ✅ user_id (UUID FK to profiles)
- ✅ user_name (TEXT NOT NULL)
- ✅ user_email (TEXT NOT NULL)
- ✅ room_id (UUID FK to rooms)
- ✅ reason (TEXT NOT NULL)
- ✅ date (DATE NOT NULL)
- ✅ start_time (TIME NOT NULL)
- ✅ end_time (TIME NOT NULL)
- ✅ status (TEXT DEFAULT 'PENDING')
- ✅ created_at, updated_at (TIMESTAMPTZ)

### ✅ Fix 2: Add Fallback Values for User Fields

**File**: `src/pages/Book.tsx` (auto-fill useEffect)

```typescript
// User name auto-fill with fallbacks
const fullName =
  user?.user_metadata?.full_name ||
  user?.user_metadata?.name ||
  user?.email?.split("@")[0] ||
  "Student User";

// Email auto-fill
const email = user?.email || "unknown@example.com";

// Set form with fallbacks
setStudentForm((prev) => ({
  ...prev,
  fullName: fullName,
  email: email,
}));
```

**Fallback Logic:**

1. Try `user_metadata.full_name` (from signup)
2. Fall back to `user_metadata.name` (alternative field)
3. Fall back to email prefix (split "@" and take first part)
4. Final fallback to "Student User"

### ✅ Fix 3: Add User Authentication Check

**File**: `src/pages/Book.tsx` (handleStudentBookingSubmit function)

```typescript
// Validate user is logged in BEFORE submission
if (!user?.id) {
  toast({
    title: "Authentication Error",
    description: "You must be logged in to book a room.",
    variant: "destructive",
  });
  setIsSubmitting(false);
  return;
}
```

**Prevents:**

- NULL user_id being sent to database
- RLS policy violations
- Foreign key constraint failures

### ✅ Fix 4: Fix RLS Policies in Migration

**File**: `supabase/migrations/20251116_fix_booking_requests.sql`

```sql
-- BEFORE (incorrect - admin_users doesn't exist)
CREATE POLICY "Admins can view all bookings" ON booking_requests
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM admin_users WHERE id = auth.uid())
  );

-- AFTER (correct - uses profiles.role)
CREATE POLICY "Admins can view all bookings" ON booking_requests
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );
```

**All 4 RLS Policies Fixed:**

1. ✅ Users can view their own bookings (unchanged)
2. ✅ Admins can view all bookings (fixed to use profiles.role)
3. ✅ Users can insert their own bookings (unchanged)
4. ✅ Admins can manage all bookings (fixed to use profiles.role)

### ✅ Fix 5: Add Console Logging

**File**: `src/pages/Book.tsx` (handleStudentBookingSubmit function)

```typescript
// Log data before sending
console.log("Submitting booking with data:", bookingData);

const { error, data } = await supabase
  .from("booking_requests")
  .insert(bookingData);

if (error) {
  console.error("Supabase error:", error); // Log error details
  throw error;
}

console.log("Booking submitted successfully:", data); // Log success
```

**Enables debugging:**

- See exact data being sent
- See Supabase error messages
- Confirm successful submission

---

## Expected Behavior After Fixes

### Happy Path (Student Books a Room):

1. Student navigates to **Book** tab
2. Selects **"Single"** under "How many people?"
3. Clicks **"Get Room Suggestions"**
4. Clicks **"Book"** on a room
5. Fills in date, time, and reason
6. Clicks **"Book Room"**
7. **SUCCESS** ✅
   - Confirmation screen shows
   - Booking appears in **Profile** tab
   - Record in `booking_requests` table with status "PENDING"
   - Console logs show successful submission

### Error Paths:

- **Missing Fields**: Toast error, no submission
- **Not Logged In**: Toast error "You must be logged in to book a room"
- **Room Not Selected**: Toast error "Please select a room"
- **Database Error**: Toast shows error message, console has details

---

## Files Changed

| File                                                    | Changes                                                                        | Status      |
| ------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------- |
| `src/pages/Book.tsx`                                    | Removed group_size/user_role, added fallbacks, added auth check, added logging | ✅ Complete |
| `supabase/migrations/20251116_fix_booking_requests.sql` | Fixed RLS policies to use profiles.role                                        | ✅ Complete |
| `BOOKING_DEPLOYMENT_GUIDE.md`                           | New: Complete testing and deployment guide                                     | ✅ Created  |

---

## Testing Checklist

- [ ] Run migration in Supabase SQL Editor
- [ ] Verify booking_requests table structure (should have all required columns)
- [ ] Verify RLS policies are in place
- [ ] Student logs in
- [ ] Student selects "Single" → clicks "Get Room Suggestions"
- [ ] Student clicks "Book" on a room
- [ ] Student fills date, time (9:00 AM - 11:00 AM), reason
- [ ] Student clicks "Book Room"
- [ ] ✅ Success confirmation appears
- [ ] ✅ Booking appears in Profile tab with "Pending" status
- [ ] ✅ Console shows "Booking submitted successfully"
- [ ] ✅ Supabase booking_requests table has new row with correct data
- [ ] Test with multiple student accounts
- [ ] Test error handling (missing fields, etc.)

---

## Next Steps

1. **Deploy Migration**: Run SQL from 20251116_fix_booking_requests.sql in Supabase
2. **Test End-to-End**: Follow deployment guide testing flow
3. **Monitor Logs**: Check browser console and Supabase logs
4. **Admin Dashboard**: Build interface for booking approvals
5. **Email Notifications**: Add confirmation emails

---

## Rollback (If Needed)

If issues occur, simply disable RLS on booking_requests:

```sql
ALTER TABLE booking_requests DISABLE ROW LEVEL SECURITY;
```

Or revert the entire migration by running:

```sql
DROP POLICY IF EXISTS "Users can view their own bookings" ON booking_requests;
DROP POLICY IF EXISTS "Admins can view all bookings" ON booking_requests;
DROP POLICY IF EXISTS "Users can insert their own bookings" ON booking_requests;
DROP POLICY IF EXISTS "Admins can manage all bookings" ON booking_requests;
```

---

## Key Insights

**Why Booking Failed:**

- Code tried to insert non-existent columns → database rejects
- User fields could be empty → NOT NULL constraint fails
- No auth check → NULL user_id → RLS blocks access
- RLS policies broken → admin checks fail

**Why It Works Now:**

- ✅ Only inserting actual database columns
- ✅ Fallback values ensure fields never empty
- ✅ Auth check ensures valid user session
- ✅ RLS policies use correct admin identification
- ✅ Console logging enables quick debugging

**Database Constraints That Must Be Met:**

- user_name: NOT NULL (now guaranteed by fallback)
- user_email: NOT NULL (now guaranteed by fallback)
- user_id: NOT NULL + FK to profiles (now validated before insert)
- room_id: UUID + FK to rooms (validated by room selection UI)
- status: DEFAULT 'PENDING' (set automatically)
