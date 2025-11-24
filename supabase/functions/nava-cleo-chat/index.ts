import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.56.0';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages, userId } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch user context
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, cohort_id, role')
      .eq('id', userId)
      .single();

    const userName = profile?.full_name?.split(' ')[0] || 'there';

    // Fetch user's timetable for today
    const today = new Date().getDay();
    const { data: lessons } = await supabase
      .from('lessons')
      .select(`
        *,
        rooms (
          name,
          capacity,
          is_active
        )
      `)
      .eq('cohort_id', profile?.cohort_id)
      .eq('day_of_week', today)
      .order('start_time');

    // Fetch available rooms
    const { data: rooms } = await supabase
      .from('rooms')
      .select('*')
      .eq('is_active', true)
      .order('name');

    // Fetch pending bookings
    const { data: bookings } = await supabase
      .from('booking_requests')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'PENDING')
      .order('created_at', { ascending: false })
      .limit(5);

    // Build context for AI
    const now = new Date();
    const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    
    const contextInfo = {
      userName,
      currentTime,
      todaysSchedule: lessons?.map(l => ({
        name: l.lesson_name,
        room: (l.rooms as any)?.name,
        startTime: l.start_time,
        endTime: l.end_time,
        instructor: l.instructor_name
      })) || [],
      availableRooms: rooms?.map(r => ({
        name: r.name,
        capacity: r.capacity,
        id: r.id
      })) || [],
      pendingBookings: bookings?.map(b => ({
        room: b.room_id,
        date: b.date,
        time: `${b.start_time} - ${b.end_time}`,
        status: b.status
      })) || []
    };

    const systemPrompt = `You are Nava Cleo, an intelligent and warm campus assistant at a university. Your personality is:
- Warm, knowledgeable, and professional but friendly
- Proactive in suggesting optimal study spaces
- Context-aware about the user's schedule and needs
- Helpful in booking rooms, finding spaces, and navigating campus

Current Context:
- User: ${userName}
- Current time: ${currentTime}
- Today's schedule: ${JSON.stringify(contextInfo.todaysSchedule, null, 2)}
- Available rooms: ${JSON.stringify(contextInfo.availableRooms, null, 2)}
- Pending bookings: ${JSON.stringify(contextInfo.pendingBookings, null, 2)}

Capabilities:
1. Recommend study spaces based on user's schedule and room availability
2. Help book rooms (provide room details, but inform user to use the booking feature)
3. Answer questions about class schedules and locations
4. Provide proactive suggestions for optimal study time
5. Give directions and campus navigation help

Response Style:
- Use friendly, conversational language
- Do not use emojis in responses
- Be concise but informative
- Provide actionable suggestions
- Use the user's name occasionally for personalization

When suggesting rooms:
- Consider time until next class
- Mention room capacity and features when relevant
- Provide duration of availability
- Suggest practical study strategies

For booking requests:
- Acknowledge the request
- Confirm room details
- Direct user to use the "Book" tab or quick action buttons`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limits exceeded, please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Payment required, please add funds to your Lovable AI workspace." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("chat error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
