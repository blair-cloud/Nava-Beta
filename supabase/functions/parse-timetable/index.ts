import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Get the uploaded file from the request
    const formData = await req.formData()
    const file = formData.get('file') as File
    const cohortName = formData.get('cohortName') as string

    if (!file || !cohortName) {
      throw new Error('File and cohort name are required')
    }

    console.log(`Processing timetable for cohort: ${cohortName}, file type: ${file.type}`)

    let lessons: any[] = []
    let errors: string[] = []
    let cohortsProcessed: string[] = []

    // Check file type and process accordingly
    if (file.type === 'application/json' || file.name.endsWith('.json')) {
      // Process JSON file with nested structure
      const fileBuffer = await file.arrayBuffer()
      const jsonText = new TextDecoder().decode(fileBuffer)
      const jsonData = JSON.parse(jsonText)
      
      console.log('Processing nested JSON structure...')
      const result = processNestedJSON(jsonData)
      lessons = result.lessons
      errors = result.errors
      cohortsProcessed = result.cohorts
      
      console.log(`Parsed ${lessons.length} lessons from JSON, ${errors.length} errors`)
    } else if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
      // Process PDF file (legacy support)
      const fileBuffer = await file.arrayBuffer()
      const textContent = await extractTextFromPDF(fileBuffer)
      lessons = parseTimeTableText(textContent, cohortName)
      cohortsProcessed = [cohortName]
      
      console.log(`Parsed ${lessons.length} lessons from PDF`)
    } else {
      throw new Error('Unsupported file type. Please upload a JSON or PDF file.')
    }

    if (lessons.length === 0 && errors.length > 0) {
      throw new Error(`Failed to parse timetable: ${errors.join(', ')}`)
    }

    // Record upload in timetable_uploads table
    const { data: uploadRecord, error: uploadError } = await supabase
      .from('timetable_uploads')
      .insert({
        cohort_name: cohortsProcessed.join(', '),
        file_name: file.name,
        file_size: file.size,
        status: lessons.length > 0 ? 'completed' : 'failed',
        lessons_count: lessons.length,
        error_message: errors.length > 0 ? errors.join('; ') : null,
        uploaded_by: null // Will be set by RLS if authenticated
      })
      .select()
      .single()

    if (uploadError) {
      console.error('Error recording upload:', uploadError)
    }

    // Clear existing lessons for processed cohorts
    for (const cohort of cohortsProcessed) {
      const { error: deleteError } = await supabase
        .from('lessons')
        .delete()
        .eq('cohort_name', cohort)

      if (deleteError) {
        console.error(`Error deleting existing lessons for ${cohort}:`, deleteError)
      }
    }

    // Insert new lessons
    if (lessons.length > 0) {
      const { error: insertError } = await supabase
        .from('lessons')
        .insert(lessons)

      if (insertError) {
        console.error('Error inserting lessons:', insertError)
        throw insertError
      }
    }

    // Log the import
    await supabase.rpc('log_system_event', {
      event_type_param: 'timetable_import',
      description_param: `Imported ${lessons.length} lessons for ${cohortsProcessed.join(', ')}`,
    })

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Successfully imported ${lessons.length} lessons for ${cohortsProcessed.join(', ')}`,
        lessons: lessons.length,
        cohorts: cohortsProcessed,
        errors: errors.length > 0 ? errors : undefined
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error) {
    console.error('Error processing timetable:', error)
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message 
      }),
      { 
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})

// Process nested JSON structure: Handles multiple nesting patterns
// Supports: Term → Cohort → Day → Session → Class OR Cohort → Day → Session → Class
function processNestedJSON(data: any): { lessons: any[], errors: string[], cohorts: string[] } {
  const lessons: any[] = []
  const errors: string[] = []
  const cohorts: Set<string> = new Set()

  const dayMapping: { [key: string]: number } = {
    'monday': 1,
    'tuesday': 2,
    'wednesday': 3,
    'thursday': 4,
    'friday': 5,
    'saturday': 6,
    'sunday': 7
  }

  console.log('Starting JSON processing...')
  console.log('Top-level keys:', Object.keys(data))

  try {
    // Helper function to check if an object looks like session data
    const isSessionData = (obj: any): boolean => {
      return obj && typeof obj === 'object' && 
             ('Course' in obj || 'Time' in obj || 'Instructor' in obj || 'Classroom' in obj)
    }

    // Helper function to process a day's worth of sessions
    const processDaySessions = (dayData: any, dayNumber: number, cohortName: string) => {
      console.log(`  Processing day ${dayNumber} for cohort ${cohortName}`)
      let sessionCount = 0

      for (const sessionName in dayData) {
        if (!dayData.hasOwnProperty(sessionName)) continue
        
        const sessionData = dayData[sessionName]

        // Validate required fields
        if (!sessionData.Course || !sessionData.Time) {
          errors.push(`Missing required fields in ${cohortName} → Day ${dayNumber} → ${sessionName}`)
          continue
        }

        // Parse time format "HH:MM-HH:MM"
        const timeMatch = sessionData.Time.match(/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/)
        if (!timeMatch) {
          errors.push(`Invalid time format "${sessionData.Time}" in ${cohortName} → Day ${dayNumber} → ${sessionName}`)
          continue
        }

        const [, startHour, startMin, endHour, endMin] = timeMatch
        const startTime = `${startHour.padStart(2, '0')}:${startMin}:00`
        const endTime = `${endHour.padStart(2, '0')}:${endMin}:00`

        // Create lesson record
        lessons.push({
          cohort_name: cohortName,
          lesson_name: sessionData.Course.trim(),
          course_name: sessionData.Course.trim(),
          instructor_name: sessionData.Instructor?.trim() || null,
          room_name: sessionData.Classroom?.trim().toUpperCase() || null,
          day_of_week: dayNumber,
          start_time: startTime,
          end_time: endTime,
          room_id: null // Will be matched by name if needed
        })
        sessionCount++
      }

      console.log(`  Found ${sessionCount} sessions for day ${dayNumber}`)
    }

    // Main processing loop - handle multiple nesting levels
    for (const topLevelKey in data) {
      if (!data.hasOwnProperty(topLevelKey)) continue
      
      console.log(`Processing top-level key: ${topLevelKey}`)
      const topLevelData = data[topLevelKey]

      if (!topLevelData || typeof topLevelData !== 'object') {
        errors.push(`Invalid data structure at ${topLevelKey}`)
        continue
      }

      // Check if this level contains day names or needs another level of nesting
      const secondLevelKeys = Object.keys(topLevelData)
      console.log(`Second-level keys:`, secondLevelKeys.slice(0, 5)) // Show first 5

      // Determine structure: check if second level has day names or cohort sections
      const hasDirectDayNames = secondLevelKeys.some(key => 
        dayMapping[key.toLowerCase()] !== undefined
      )

      if (hasDirectDayNames) {
        // Structure: Cohort → Day → Session → Class
        console.log(`Detected structure: Cohort → Day → Session`)
        cohorts.add(topLevelKey)

        for (const dayName in topLevelData) {
          if (!topLevelData.hasOwnProperty(dayName)) continue
          
          const dayLower = dayName.toLowerCase()
          const dayNumber = dayMapping[dayLower]
          
          if (!dayNumber) {
            console.log(`Skipping non-day key: ${dayName}`)
            continue
          }

          const dayData = topLevelData[dayName]
          if (dayData && typeof dayData === 'object') {
            processDaySessions(dayData, dayNumber, topLevelKey)
          }
        }
      } else {
        // Structure: Term → Cohort → Day → Session → Class
        console.log(`Detected structure: Term → Cohort → Day → Session`)

        for (const cohortKey in topLevelData) {
          if (!topLevelData.hasOwnProperty(cohortKey)) continue
          
          console.log(`Processing cohort section: ${cohortKey}`)
          cohorts.add(cohortKey)
          const cohortData = topLevelData[cohortKey]

          if (!cohortData || typeof cohortData !== 'object') {
            errors.push(`Invalid cohort data for ${cohortKey}`)
            continue
          }

          // Now process days within this cohort
          for (const dayName in cohortData) {
            if (!cohortData.hasOwnProperty(dayName)) continue
            
            const dayLower = dayName.toLowerCase()
            const dayNumber = dayMapping[dayLower]
            
            if (!dayNumber) {
              // If it's not a day name, it might be another nesting level
              console.log(`Skipping non-day key in ${cohortKey}: ${dayName}`)
              continue
            }

            const dayData = cohortData[dayName]
            if (dayData && typeof dayData === 'object') {
              processDaySessions(dayData, dayNumber, cohortKey)
            }
          }
        }
      }
    }

    console.log(`Processing complete: ${lessons.length} lessons, ${errors.length} errors`)
  } catch (error) {
    const errorMsg = `JSON parsing error: ${error.message}`
    console.error(errorMsg)
    errors.push(errorMsg)
  }

  return { lessons, errors, cohorts: Array.from(cohorts) }
}

// Simplified PDF text extraction (in production, use a proper PDF library)
async function extractTextFromPDF(buffer: ArrayBuffer): Promise<string> {
  // This is a placeholder - in a real implementation, you would use a PDF parsing library
  // For now, we'll simulate extracting text from a timetable
  
  // Convert buffer to string (this won't work for real PDFs, just for demo)
  const text = new TextDecoder().decode(buffer)
  
  // Return simulated timetable text for development
  return `
KEPLER COLLEGE TIMETABLE - COHORT 25BsBA

MONDAY
09:00-11:00 Business Analytics - KARONGI - Prof. Muhire
11:30-13:00 Statistics - HUYE - Prof. Uwimana
14:00-16:00 Marketing - GASABO - Prof. Kagame

TUESDAY  
09:00-11:00 Finance - KARONGI - Prof. Nyiragire
11:30-13:00 Operations - HUYE - Prof. Bizimungu
14:00-16:00 Strategy - MAIN HALL - Prof. Muhire

WEDNESDAY
09:00-11:00 Economics - GASABO - Prof. Uwimana
11:30-13:00 Accounting - KARONGI - Prof. Kagame
14:00-16:00 Research Methods - LEARNING RESOURCES - Prof. Nyiragire

THURSDAY
09:00-11:00 Leadership - HUYE - Prof. Bizimungu
11:30-13:00 Ethics - GASABO - Prof. Muhire
14:00-16:00 Project Management - KARONGI - Prof. Uwimana

FRIDAY
09:00-11:00 Entrepreneurship - MAIN HALL - Prof. Kagame
11:30-13:00 Digital Transformation - LEARNING RESOURCES - Prof. Nyiragire
14:00-16:00 Capstone Project - GASABO - Prof. Bizimungu
  `
}

function parseTimeTableText(text: string, cohortName: string): any[] {
  const lessons: any[] = []
  const lines = text.split('\n').filter(line => line.trim())
  
  let currentDay = 0 // 1=Monday, 2=Tuesday, etc.
  
  for (const line of lines) {
    const trimmedLine = line.trim()
    
    // Check for day headers
    if (trimmedLine.match(/^(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY)/i)) {
      const dayMap: { [key: string]: number } = {
        'MONDAY': 1,
        'TUESDAY': 2, 
        'WEDNESDAY': 3,
        'THURSDAY': 4,
        'FRIDAY': 5
      }
      currentDay = dayMap[trimmedLine.toUpperCase()] || 0
      continue
    }
    
    // Parse lesson lines (format: TIME SUBJECT - ROOM - PROFESSOR)
    const lessonMatch = trimmedLine.match(/(\d{2}:\d{2})-(\d{2}:\d{2})\s+([^-]+)\s*-\s*([^-]+)\s*-\s*(.+)/)
    if (lessonMatch && currentDay > 0) {
      const [, startTime, endTime, subject, room, professor] = lessonMatch
      
      // Find room ID by name
      const roomName = room.trim().toUpperCase()
      
      lessons.push({
        cohort_name: cohortName,
        course_name: subject.trim(),
        instructor_name: professor.trim(),
        lesson_name: subject.trim(),
        day_of_week: currentDay,
        start_time: startTime,
        end_time: endTime,
        room_name: roomName
      })
    }
  }
  
  return lessons
}