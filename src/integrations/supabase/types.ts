export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      admin_users: {
        Row: {
          created_at: string
          id: string
          password_hash: string
          updated_at: string
          username: string
        }
        Insert: {
          created_at?: string
          id?: string
          password_hash: string
          updated_at?: string
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          password_hash?: string
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          created_at: string
          id: string
          logo_url: string | null
          primary_color: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          logo_url?: string | null
          primary_color?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          logo_url?: string | null
          primary_color?: string
          updated_at?: string
        }
        Relationships: []
      }
      booking_requests: {
        Row: {
          created_at: string
          date: string
          end_time: string
          id: string
          reason: string
          reviewed_at: string | null
          reviewed_by: string | null
          room_id: string | null
          start_time: string
          status: string
          updated_at: string
          user_email: string
          user_id: string | null
          user_name: string
        }
        Insert: {
          created_at?: string
          date: string
          end_time: string
          id?: string
          reason: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          room_id?: string | null
          start_time: string
          status?: string
          updated_at?: string
          user_email: string
          user_id?: string | null
          user_name: string
        }
        Update: {
          created_at?: string
          date?: string
          end_time?: string
          id?: string
          reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          room_id?: string | null
          start_time?: string
          status?: string
          updated_at?: string
          user_email?: string
          user_id?: string | null
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cohorts: {
        Row: {
          academic_year: string
          created_at: string | null
          display_name: string
          id: number
          is_active: boolean | null
          name: string
          program_type: string | null
          section_name: string | null
          updated_at: string | null
        }
        Insert: {
          academic_year: string
          created_at?: string | null
          display_name: string
          id?: number
          is_active?: boolean | null
          name: string
          program_type?: string | null
          section_name?: string | null
          updated_at?: string | null
        }
        Update: {
          academic_year?: string
          created_at?: string | null
          display_name?: string
          id?: number
          is_active?: boolean | null
          name?: string
          program_type?: string | null
          section_name?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      lessons: {
        Row: {
          cohort_id: number | null
          cohort_name: string
          course_name: string | null
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          instructor_name: string | null
          lesson_name: string
          room_id: string | null
          room_name: string | null
          start_time: string
          updated_at: string
        }
        Insert: {
          cohort_id?: number | null
          cohort_name: string
          course_name?: string | null
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          instructor_name?: string | null
          lesson_name: string
          room_id?: string | null
          room_name?: string | null
          start_time: string
          updated_at?: string
        }
        Update: {
          cohort_id?: number | null
          cohort_name?: string
          course_name?: string | null
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          instructor_name?: string | null
          lesson_name?: string
          room_id?: string | null
          room_name?: string | null
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lessons_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          academic_year: string | null
          cohort: string | null
          cohort_id: number | null
          created_at: string | null
          email: string
          full_name: string | null
          id: string
          location_enabled: boolean | null
          onboarding_completed: boolean | null
          role: string | null
          section: string | null
          timetable_setup: string | null
        }
        Insert: {
          academic_year?: string | null
          cohort?: string | null
          cohort_id?: number | null
          created_at?: string | null
          email: string
          full_name?: string | null
          id: string
          location_enabled?: boolean | null
          onboarding_completed?: boolean | null
          role?: string | null
          section?: string | null
          timetable_setup?: string | null
        }
        Update: {
          academic_year?: string | null
          cohort?: string | null
          cohort_id?: number | null
          created_at?: string | null
          email?: string
          full_name?: string | null
          id?: string
          location_enabled?: boolean | null
          onboarding_completed?: boolean | null
          role?: string | null
          section?: string | null
          timetable_setup?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          amenities: string[] | null
          building: string | null
          capacity: number | null
          created_at: string
          floor: number | null
          id: string
          is_active: boolean | null
          name: string
          router_ip: string | null
          updated_at: string
        }
        Insert: {
          amenities?: string[] | null
          building?: string | null
          capacity?: number | null
          created_at?: string
          floor?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          router_ip?: string | null
          updated_at?: string
        }
        Update: {
          amenities?: string[] | null
          building?: string | null
          capacity?: number | null
          created_at?: string
          floor?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          router_ip?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      student_cohorts: {
        Row: {
          cohort_id: number
          created_at: string | null
          id: string
          is_primary: boolean | null
          user_id: string
        }
        Insert: {
          cohort_id: number
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          user_id: string
        }
        Update: {
          cohort_id?: number
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_cohorts_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      system_logs: {
        Row: {
          created_at: string | null
          description: string | null
          event_type: string
          id: number
          ip_address: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          event_type: string
          id?: number
          ip_address?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          event_type?: string
          id?: number
          ip_address?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "system_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      "Time tables": {
        Row: {
          created_at: string
          file_url: string
          id: number
        }
        Insert: {
          created_at?: string
          file_url: string
          id?: number
        }
        Update: {
          created_at?: string
          file_url?: string
          id?: number
        }
        Relationships: []
      }
      timetable_uploads: {
        Row: {
          cohort_name: string
          error_message: string | null
          file_name: string
          file_size: number | null
          id: string
          lessons_count: number | null
          status: string
          uploaded_at: string | null
          uploaded_by: string | null
        }
        Insert: {
          cohort_name: string
          error_message?: string | null
          file_name: string
          file_size?: number | null
          id?: string
          lessons_count?: number | null
          status?: string
          uploaded_at?: string | null
          uploaded_by?: string | null
        }
        Update: {
          cohort_name?: string
          error_message?: string | null
          file_name?: string
          file_size?: number | null
          id?: string
          lessons_count?: number | null
          status?: string
          uploaded_at?: string | null
          uploaded_by?: string | null
        }
        Relationships: []
      }
      user_schedules: {
        Row: {
          cohort_id: number
          created_at: string | null
          id: string
          notification_enabled: boolean | null
          preferences: Json | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          cohort_id: number
          created_at?: string | null
          id?: string
          notification_enabled?: boolean | null
          preferences?: Json | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cohort_id?: number
          created_at?: string | null
          id?: string
          notification_enabled?: boolean | null
          preferences?: Json | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_schedules_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_current_lesson: {
        Args: { room_id_param: string }
        Returns: {
          cohort_name: string
          end_time: string
          id: string
          instructor_name: string
          lesson_name: string
          start_time: string
        }[]
      }
      get_next_lesson: {
        Args: { room_id_param: string }
        Returns: {
          cohort_name: string
          end_time: string
          id: string
          instructor_name: string
          lesson_name: string
          start_time: string
        }[]
      }
      log_system_event: {
        Args: {
          description_param?: string
          event_type_param: string
          ip_address_param?: string
          user_id_param?: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
