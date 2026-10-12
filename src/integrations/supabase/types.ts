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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      academy_progress: {
        Row: {
          completed_at: string
          module: string
          user_id: string
        }
        Insert: {
          completed_at?: string
          module: string
          user_id: string
        }
        Update: {
          completed_at?: string
          module?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_usage: {
        Row: {
          count: number
          kind: string
          month: string
          tutor_id: string
        }
        Insert: {
          count?: number
          kind: string
          month: string
          tutor_id: string
        }
        Update: {
          count?: number
          kind?: string
          month?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_requests: {
        Row: {
          action: string
          after: Json | null
          before: Json | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          expires_at: string
          id: string
          payload: Json
          reason: string
          requested_by: string
          status: string
        }
        Insert: {
          action: string
          after?: Json | null
          before?: Json | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          expires_at?: string
          id?: string
          payload: Json
          reason: string
          requested_by: string
          status?: string
        }
        Update: {
          action?: string
          after?: Json | null
          before?: Json | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          expires_at?: string
          id?: string
          payload?: Json
          reason?: string
          requested_by?: string
          status?: string
        }
        Relationships: []
      }
      audit_checks: {
        Row: {
          broken_id: number | null
          checked_rows: number
          created_at: string
          id: number
          ok: boolean
        }
        Insert: {
          broken_id?: number | null
          checked_rows: number
          created_at?: string
          id?: number
          ok: boolean
        }
        Update: {
          broken_id?: number | null
          checked_rows?: number
          created_at?: string
          id?: number
          ok?: boolean
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor: string | null
          created_at: string
          hash: string | null
          id: number
          payload: Json
          prev_hash: string | null
          reason: string | null
          target: string | null
        }
        Insert: {
          action: string
          actor?: string | null
          created_at?: string
          hash?: string | null
          id?: number
          payload?: Json
          prev_hash?: string | null
          reason?: string | null
          target?: string | null
        }
        Update: {
          action?: string
          actor?: string | null
          created_at?: string
          hash?: string | null
          id?: number
          payload?: Json
          prev_hash?: string | null
          reason?: string | null
          target?: string | null
        }
        Relationships: []
      }
      availability_rules: {
        Row: {
          created_at: string
          end_time: string
          id: string
          start_time: string
          timezone: string
          tutor_id: string
          weekday: number
        }
        Insert: {
          created_at?: string
          end_time: string
          id?: string
          start_time: string
          timezone?: string
          tutor_id: string
          weekday: number
        }
        Update: {
          created_at?: string
          end_time?: string
          id?: string
          start_time?: string
          timezone?: string
          tutor_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "availability_rules_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          alloc_tetri: number | null
          cancel_reason: string | null
          cancelled_by: string | null
          created_at: string
          credit_id: string | null
          duration_min: number
          ends_at: string
          goal: string | null
          hold_expires_at: string | null
          id: string
          is_trial: boolean
          not_a_fit: boolean
          package_purchase_id: string | null
          price_gel: number
          refund_gel: number | null
          starts_at: string
          status: Database["public"]["Enums"]["booking_status"]
          student_confirmed_at: string | null
          student_id: string
          summary: string | null
          summary_at: string | null
          tutor_id: string
          updated_at: string
        }
        Insert: {
          alloc_tetri?: number | null
          cancel_reason?: string | null
          cancelled_by?: string | null
          created_at?: string
          credit_id?: string | null
          duration_min?: number
          ends_at: string
          goal?: string | null
          hold_expires_at?: string | null
          id?: string
          is_trial?: boolean
          not_a_fit?: boolean
          package_purchase_id?: string | null
          price_gel: number
          refund_gel?: number | null
          starts_at: string
          status?: Database["public"]["Enums"]["booking_status"]
          student_confirmed_at?: string | null
          student_id: string
          summary?: string | null
          summary_at?: string | null
          tutor_id: string
          updated_at?: string
        }
        Update: {
          alloc_tetri?: number | null
          cancel_reason?: string | null
          cancelled_by?: string | null
          created_at?: string
          credit_id?: string | null
          duration_min?: number
          ends_at?: string
          goal?: string | null
          hold_expires_at?: string | null
          id?: string
          is_trial?: boolean
          not_a_fit?: boolean
          package_purchase_id?: string | null
          price_gel?: number
          refund_gel?: number | null
          starts_at?: string
          status?: Database["public"]["Enums"]["booking_status"]
          student_confirmed_at?: string | null
          student_id?: string
          summary?: string | null
          summary_at?: string | null
          tutor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_credit_id_fkey"
            columns: ["credit_id"]
            isOneToOne: false
            referencedRelation: "credits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_package_purchase_id_fkey"
            columns: ["package_purchase_id"]
            isOneToOne: false
            referencedRelation: "package_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      credits: {
        Row: {
          created_at: string
          id: string
          reason: string
          student_id: string
          used_booking_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          reason?: string
          student_id: string
          used_booking_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          student_id?: string
          used_booking_id?: string | null
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          student_id: string
          tutor_id: string
        }
        Insert: {
          created_at?: string
          student_id: string
          tutor_id: string
        }
        Update: {
          created_at?: string
          student_id?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      homework: {
        Row: {
          answers: Json | null
          auto_score: number | null
          created_at: string
          due_at: string | null
          est_minutes: number | null
          feedback: string | null
          grading: string
          id: string
          instructions: string
          kind: string
          max_points: number | null
          quiz: Json
          resource_id: string | null
          returned_at: string | null
          rubric: Json
          rubric_scores: Json | null
          score: number | null
          status: string
          student_id: string
          submission: string | null
          submitted_at: string | null
          title: string
          tutor_id: string
          updated_at: string
        }
        Insert: {
          answers?: Json | null
          auto_score?: number | null
          created_at?: string
          due_at?: string | null
          est_minutes?: number | null
          feedback?: string | null
          grading?: string
          id?: string
          instructions?: string
          kind?: string
          max_points?: number | null
          quiz?: Json
          resource_id?: string | null
          returned_at?: string | null
          rubric?: Json
          rubric_scores?: Json | null
          score?: number | null
          status?: string
          student_id: string
          submission?: string | null
          submitted_at?: string | null
          title: string
          tutor_id: string
          updated_at?: string
        }
        Update: {
          answers?: Json | null
          auto_score?: number | null
          created_at?: string
          due_at?: string | null
          est_minutes?: number | null
          feedback?: string | null
          grading?: string
          id?: string
          instructions?: string
          kind?: string
          max_points?: number | null
          quiz?: Json
          resource_id?: string | null
          returned_at?: string | null
          rubric?: Json
          rubric_scores?: Json | null
          score?: number | null
          status?: string
          student_id?: string
          submission?: string | null
          submitted_at?: string | null
          title?: string
          tutor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "homework_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          flagged: boolean
          id: string
          read_at: string | null
          sender_id: string
          student_id: string
          tutor_id: string
        }
        Insert: {
          body: string
          created_at?: string
          flagged?: boolean
          id?: string
          read_at?: string | null
          sender_id: string
          student_id: string
          tutor_id: string
        }
        Update: {
          body?: string
          created_at?: string
          flagged?: boolean
          id?: string
          read_at?: string | null
          sender_id?: string
          student_id?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          confirmed_at: string | null
          created_at: string
          email: string
          id: string
          language: string
        }
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          email: string
          id?: string
          language?: string
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          email?: string
          id?: string
          language?: string
        }
        Relationships: []
      }
      package_purchases: {
        Row: {
          created_at: string
          discount_pct: number
          expired_released_at: string | null
          extension_used: boolean
          goal: string | null
          grace_used: boolean
          id: string
          lessons_total: number
          lessons_used: number
          provider: string
          provider_ref: string | null
          refunded_tetri: number
          single_price_gel: number
          status: string
          student_id: string
          tier: string
          total_tetri: number
          tutor_cancels: number
          tutor_id: string
          updated_at: string
          valid_until: string
        }
        Insert: {
          created_at?: string
          discount_pct: number
          expired_released_at?: string | null
          extension_used?: boolean
          goal?: string | null
          grace_used?: boolean
          id?: string
          lessons_total: number
          lessons_used?: number
          provider?: string
          provider_ref?: string | null
          refunded_tetri?: number
          single_price_gel: number
          status?: string
          student_id: string
          tier: string
          total_tetri: number
          tutor_cancels?: number
          tutor_id: string
          updated_at?: string
          valid_until: string
        }
        Update: {
          created_at?: string
          discount_pct?: number
          expired_released_at?: string | null
          extension_used?: boolean
          goal?: string | null
          grace_used?: boolean
          id?: string
          lessons_total?: number
          lessons_used?: number
          provider?: string
          provider_ref?: string | null
          refunded_tetri?: number
          single_price_gel?: number
          status?: string
          student_id?: string
          tier?: string
          total_tetri?: number
          tutor_cancels?: number
          tutor_id?: string
          updated_at?: string
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "package_purchases_tier_fkey"
            columns: ["tier"]
            isOneToOne: false
            referencedRelation: "package_tiers"
            referencedColumns: ["tier"]
          },
          {
            foreignKeyName: "package_purchases_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      package_tiers: {
        Row: {
          best_value: boolean
          default_discount: number
          lessons: number
          max_discount: number
          min_discount: number
          per_week: number
          sort_order: number
          tier: string
          validity_days: number
        }
        Insert: {
          best_value?: boolean
          default_discount: number
          lessons: number
          max_discount?: number
          min_discount?: number
          per_week: number
          sort_order?: number
          tier: string
          validity_days: number
        }
        Update: {
          best_value?: boolean
          default_discount?: number
          lessons?: number
          max_discount?: number
          min_discount?: number
          per_week?: number
          sort_order?: number
          tier?: string
          validity_days?: number
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_gel: number
          amount_tetri: number | null
          booking_id: string
          commission_gel: number
          created_at: string
          id: string
          package_purchase_id: string | null
          provider: string
          provider_ref: string | null
          released_at: string | null
          status: Database["public"]["Enums"]["payment_status"]
          tutor_payout_gel: number
          updated_at: string
        }
        Insert: {
          amount_gel: number
          amount_tetri?: number | null
          booking_id: string
          commission_gel: number
          created_at?: string
          id?: string
          package_purchase_id?: string | null
          provider?: string
          provider_ref?: string | null
          released_at?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          tutor_payout_gel: number
          updated_at?: string
        }
        Update: {
          amount_gel?: number
          amount_tetri?: number | null
          booking_id?: string
          commission_gel?: number
          created_at?: string
          id?: string
          package_purchase_id?: string | null
          provider?: string
          provider_ref?: string | null
          released_at?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          tutor_payout_gel?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_package_purchase_id_fkey"
            columns: ["package_purchase_id"]
            isOneToOne: false
            referencedRelation: "package_purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      permission_overrides: {
        Row: {
          allow: boolean
          created_at: string
          expires_at: string | null
          granted_by: string | null
          id: string
          perm: string
          reason: string
          user_id: string
        }
        Insert: {
          allow: boolean
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          perm: string
          reason: string
          user_id: string
        }
        Update: {
          allow?: boolean
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          perm?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "permission_overrides_perm_fkey"
            columns: ["perm"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["key"]
          },
        ]
      }
      permissions: {
        Row: {
          description: string
          key: string
        }
        Insert: {
          description?: string
          key: string
        }
        Update: {
          description?: string
          key?: string
        }
        Relationships: []
      }
      plans: {
        Row: {
          checkpoints: Json
          created_at: string
          id: string
          items: Json
          start_date: string | null
          student_id: string | null
          target: string | null
          target_date: string | null
          title: string
          tutor_id: string
          updated_at: string
        }
        Insert: {
          checkpoints?: Json
          created_at?: string
          id?: string
          items?: Json
          start_date?: string | null
          student_id?: string | null
          target?: string | null
          target_date?: string | null
          title: string
          tutor_id: string
          updated_at?: string
        }
        Update: {
          checkpoints?: Json
          created_at?: string
          id?: string
          items?: Json
          start_date?: string | null
          student_id?: string | null
          target?: string | null
          target_date?: string | null
          title?: string
          tutor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plans_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string
          id: string
          intent: string
          language: string
          phone: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id: string
          intent?: string
          language?: string
          phone?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
          intent?: string
          language?: string
          phone?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      quiz_responses: {
        Row: {
          budget: string | null
          cat: string
          created_at: string
          id: string
          level: string | null
          score: number | null
          time_pref: string | null
          top_match_slug: string | null
          user_id: string | null
        }
        Insert: {
          budget?: string | null
          cat: string
          created_at?: string
          id?: string
          level?: string | null
          score?: number | null
          time_pref?: string | null
          top_match_slug?: string | null
          user_id?: string | null
        }
        Update: {
          budget?: string | null
          cat?: string
          created_at?: string
          id?: string
          level?: string | null
          score?: number | null
          time_pref?: string | null
          top_match_slug?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      resource_shares: {
        Row: {
          created_at: string
          resource_id: string
          student_id: string
        }
        Insert: {
          created_at?: string
          resource_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          resource_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_shares_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      resources: {
        Row: {
          body: string | null
          created_at: string
          file_path: string | null
          file_size: number | null
          folder: string | null
          id: string
          kind: string
          mime: string | null
          tags: string[]
          title: string
          tutor_id: string
          updated_at: string
          url: string | null
        }
        Insert: {
          body?: string | null
          created_at?: string
          file_path?: string | null
          file_size?: number | null
          folder?: string | null
          id?: string
          kind: string
          mime?: string | null
          tags?: string[]
          title: string
          tutor_id: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string
          file_path?: string | null
          file_size?: number | null
          folder?: string | null
          id?: string
          kind?: string
          mime?: string | null
          tags?: string[]
          title?: string
          tutor_id?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resources_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      review_flags: {
        Row: {
          created_at: string
          id: string
          reason: string
          review_id: string
          status: string
          tutor_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          reason: string
          review_id: string
          status?: string
          tutor_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          review_id?: string
          status?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_flags_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: true
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_flags_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          author_en: string
          author_ka: string
          body_en: string | null
          body_ka: string | null
          booking_id: string | null
          created_at: string
          featured: boolean
          id: string
          lessons_with_tutor: number
          rating: number
          removed_at: string | null
          removed_reason: string | null
          replied_at: string | null
          student_id: string | null
          tutor_id: string
          tutor_reply_en: string | null
          tutor_reply_ka: string | null
        }
        Insert: {
          author_en?: string
          author_ka?: string
          body_en?: string | null
          body_ka?: string | null
          booking_id?: string | null
          created_at?: string
          featured?: boolean
          id?: string
          lessons_with_tutor?: number
          rating: number
          removed_at?: string | null
          removed_reason?: string | null
          replied_at?: string | null
          student_id?: string | null
          tutor_id: string
          tutor_reply_en?: string | null
          tutor_reply_ka?: string | null
        }
        Update: {
          author_en?: string
          author_ka?: string
          body_en?: string | null
          body_ka?: string | null
          booking_id?: string | null
          created_at?: string
          featured?: boolean
          id?: string
          lessons_with_tutor?: number
          rating?: number
          removed_at?: string | null
          removed_reason?: string | null
          replied_at?: string | null
          student_id?: string | null
          tutor_id?: string
          tutor_reply_en?: string | null
          tutor_reply_ka?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          perm: string
          role: string
        }
        Insert: {
          perm: string
          role: string
        }
        Update: {
          perm?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_perm_fkey"
            columns: ["perm"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "role_permissions_role_fkey"
            columns: ["role"]
            isOneToOne: false
            referencedRelation: "staff_roles"
            referencedColumns: ["key"]
          },
        ]
      }
      staff_role_assignments: {
        Row: {
          created_at: string
          granted_by: string | null
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_by?: string | null
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_role_assignments_role_fkey"
            columns: ["role"]
            isOneToOne: false
            referencedRelation: "staff_roles"
            referencedColumns: ["key"]
          },
        ]
      }
      staff_roles: {
        Row: {
          builtin: boolean
          key: string
          name_en: string
          name_ka: string
          sort_order: number
        }
        Insert: {
          builtin?: boolean
          key: string
          name_en: string
          name_ka: string
          sort_order?: number
        }
        Update: {
          builtin?: boolean
          key?: string
          name_en?: string
          name_ka?: string
          sort_order?: number
        }
        Relationships: []
      }
      student_notes: {
        Row: {
          body: string
          created_at: string
          id: string
          pinned: boolean
          student_id: string
          tutor_id: string
          updated_at: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          pinned?: boolean
          student_id: string
          tutor_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          pinned?: boolean
          student_id?: string
          tutor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_notes_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_nudges: {
        Row: {
          kind: string
          sent_at: string
          student_id: string
          tutor_id: string
        }
        Insert: {
          kind: string
          sent_at?: string
          student_id: string
          tutor_id: string
        }
        Update: {
          kind?: string
          sent_at?: string
          student_id?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_nudges_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          category: Database["public"]["Enums"]["tutor_category"]
          created_at: string
          icon_label: string
          id: string
          name_en: string
          name_ka: string
          slug: string
          sort_order: number
          tutor_count: number
        }
        Insert: {
          category: Database["public"]["Enums"]["tutor_category"]
          created_at?: string
          icon_label?: string
          id?: string
          name_en: string
          name_ka: string
          slug: string
          sort_order?: number
          tutor_count?: number
        }
        Update: {
          category?: Database["public"]["Enums"]["tutor_category"]
          created_at?: string
          icon_label?: string
          id?: string
          name_en?: string
          name_ka?: string
          slug?: string
          sort_order?: number
          tutor_count?: number
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          appealed_at: string | null
          assigned_to: string | null
          category: string
          claimed_at: string | null
          created_at: string
          csat: number | null
          csat_note: string | null
          id: string
          reference: string | null
          status: string
          subject: string
          updated_at: string
          urgent: boolean
          user_id: string
        }
        Insert: {
          appealed_at?: string | null
          assigned_to?: string | null
          category: string
          claimed_at?: string | null
          created_at?: string
          csat?: number | null
          csat_note?: string | null
          id?: string
          reference?: string | null
          status?: string
          subject: string
          updated_at?: string
          urgent?: boolean
          user_id: string
        }
        Update: {
          appealed_at?: string | null
          assigned_to?: string | null
          category?: string
          claimed_at?: string | null
          created_at?: string
          csat?: number | null
          csat_note?: string | null
          id?: string
          reference?: string | null
          status?: string
          subject?: string
          updated_at?: string
          urgent?: boolean
          user_id?: string
        }
        Relationships: []
      }
      ticket_messages: {
        Row: {
          body: string
          created_at: string
          from_admin: boolean
          id: string
          sender_id: string
          ticket_id: string
        }
        Insert: {
          body: string
          created_at?: string
          from_admin?: boolean
          id?: string
          sender_id: string
          ticket_id: string
        }
        Update: {
          body?: string
          created_at?: string
          from_admin?: boolean
          id?: string
          sender_id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_notes: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          ticket_id: string
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          ticket_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_notes_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      time_blocks: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          note: string | null
          starts_at: string
          tutor_id: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          note?: string | null
          starts_at: string
          tutor_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          note?: string | null
          starts_at?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_blocks_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_applications: {
        Row: {
          admin_note: string | null
          assigned_to: string | null
          bio: string
          category: Database["public"]["Enums"]["tutor_category"]
          checklist: Json
          created_at: string
          credential: string
          headline: string
          id: string
          languages: string[]
          name_en: string
          name_ka: string
          price_gel: number
          reviewed_at: string | null
          scorecard: Json
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_note?: string | null
          assigned_to?: string | null
          bio: string
          category: Database["public"]["Enums"]["tutor_category"]
          checklist?: Json
          created_at?: string
          credential?: string
          headline: string
          id?: string
          languages?: string[]
          name_en: string
          name_ka: string
          price_gel: number
          reviewed_at?: string | null
          scorecard?: Json
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          assigned_to?: string | null
          bio?: string
          category?: Database["public"]["Enums"]["tutor_category"]
          checklist?: Json
          created_at?: string
          credential?: string
          headline?: string
          id?: string
          languages?: string[]
          name_en?: string
          name_ka?: string
          price_gel?: number
          reviewed_at?: string | null
          scorecard?: Json
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tutor_package_offers: {
        Row: {
          discount_pct: number
          enabled: boolean
          tier: string
          tutor_id: string
        }
        Insert: {
          discount_pct: number
          enabled?: boolean
          tier: string
          tutor_id: string
        }
        Update: {
          discount_pct?: number
          enabled?: boolean
          tier?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutor_package_offers_tier_fkey"
            columns: ["tier"]
            isOneToOne: false
            referencedRelation: "package_tiers"
            referencedColumns: ["tier"]
          },
          {
            foreignKeyName: "tutor_package_offers_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_payout_settings: {
        Row: {
          created_at: string
          hold_until: string | null
          holder_name: string | null
          iban: string | null
          iban_changed_at: string | null
          min_payout_gel: number
          schedule: string
          tax_id: string | null
          tax_type: string
          tutor_id: string
          updated_at: string
          vat_registered: boolean
        }
        Insert: {
          created_at?: string
          hold_until?: string | null
          holder_name?: string | null
          iban?: string | null
          iban_changed_at?: string | null
          min_payout_gel?: number
          schedule?: string
          tax_id?: string | null
          tax_type?: string
          tutor_id: string
          updated_at?: string
          vat_registered?: boolean
        }
        Update: {
          created_at?: string
          hold_until?: string | null
          holder_name?: string | null
          iban?: string | null
          iban_changed_at?: string | null
          min_payout_gel?: number
          schedule?: string
          tax_id?: string | null
          tax_type?: string
          tutor_id?: string
          updated_at?: string
          vat_registered?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "tutor_payout_settings_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: true
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_subjects: {
        Row: {
          subject_id: string
          tutor_id: string
        }
        Insert: {
          subject_id: string
          tutor_id: string
        }
        Update: {
          subject_id?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutor_subjects_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_subjects_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutors: {
        Row: {
          accepting_students: boolean
          ai_enabled: boolean
          avatar_key: string | null
          bio_en: string
          bio_ka: string
          buffer_min: number
          category: Database["public"]["Enums"]["tutor_category"]
          created_at: string
          credential_en: string
          credential_ka: string
          earnings_goal_gel: number | null
          headline_en: string
          headline_ka: string
          id: string
          intro_subtitle_en: string
          intro_subtitle_ka: string
          intro_video_url: string | null
          is_top5: boolean
          is_verified: boolean
          languages: string[]
          lessons_count: number
          max_package_students: number | null
          max_per_day: number
          min_notice_hours: number
          name_en: string
          name_ka: string
          packages_paused: boolean
          photo_url: string | null
          price_changed_at: string | null
          price_gel: number
          rating_avg: number
          rating_count: number
          rebook_pct: number
          response_hours: number
          slug: string
          sort_order: number
          status: string
          status_reason: string | null
          time_windows: string[]
          updated_at: string
          user_id: string | null
          window_days: number
        }
        Insert: {
          accepting_students?: boolean
          ai_enabled?: boolean
          avatar_key?: string | null
          bio_en?: string
          bio_ka?: string
          buffer_min?: number
          category: Database["public"]["Enums"]["tutor_category"]
          created_at?: string
          credential_en?: string
          credential_ka?: string
          earnings_goal_gel?: number | null
          headline_en?: string
          headline_ka?: string
          id?: string
          intro_subtitle_en?: string
          intro_subtitle_ka?: string
          intro_video_url?: string | null
          is_top5?: boolean
          is_verified?: boolean
          languages?: string[]
          lessons_count?: number
          max_package_students?: number | null
          max_per_day?: number
          min_notice_hours?: number
          name_en: string
          name_ka: string
          packages_paused?: boolean
          photo_url?: string | null
          price_changed_at?: string | null
          price_gel: number
          rating_avg?: number
          rating_count?: number
          rebook_pct?: number
          response_hours?: number
          slug: string
          sort_order?: number
          status?: string
          status_reason?: string | null
          time_windows?: string[]
          updated_at?: string
          user_id?: string | null
          window_days?: number
        }
        Update: {
          accepting_students?: boolean
          ai_enabled?: boolean
          avatar_key?: string | null
          bio_en?: string
          bio_ka?: string
          buffer_min?: number
          category?: Database["public"]["Enums"]["tutor_category"]
          created_at?: string
          credential_en?: string
          credential_ka?: string
          earnings_goal_gel?: number | null
          headline_en?: string
          headline_ka?: string
          id?: string
          intro_subtitle_en?: string
          intro_subtitle_ka?: string
          intro_video_url?: string | null
          is_top5?: boolean
          is_verified?: boolean
          languages?: string[]
          lessons_count?: number
          max_package_students?: number | null
          max_per_day?: number
          min_notice_hours?: number
          name_en?: string
          name_ka?: string
          packages_paused?: boolean
          photo_url?: string | null
          price_changed_at?: string | null
          price_gel?: number
          rating_avg?: number
          rating_count?: number
          rebook_pct?: number
          response_hours?: number
          slug?: string
          sort_order?: number
          status?: string
          status_reason?: string | null
          time_windows?: string[]
          updated_at?: string
          user_id?: string | null
          window_days?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      waitlist_entries: {
        Row: {
          created_at: string
          id: string
          note: string | null
          notified_at: string | null
          status: string
          student_id: string
          tutor_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          notified_at?: string | null
          status?: string
          student_id: string
          tutor_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          notified_at?: string | null
          status?: string
          student_id?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_entries_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _apply_role_change: {
        Args: { _actor: string; _p: Json }
        Returns: undefined
      }
      _assert_slot: {
        Args: { _starts: string; _tutor: string }
        Returns: undefined
      }
      _mask_email: { Args: { e: string }; Returns: string }
      _verify_chain: { Args: never; Returns: Json }
      admin_adjust_package: {
        Args: { _days: number; _goodwill: number; _pkg: string }
        Returns: undefined
      }
      admin_app_decide: {
        Args: { _app: string; _decision: string; _note?: string }
        Returns: string
      }
      admin_app_update: {
        Args: {
          _app: string
          _checklist?: Json
          _claim?: boolean
          _scorecard?: Json
        }
        Returns: undefined
      }
      admin_audit: { Args: { _limit?: number; _q?: string }; Returns: Json }
      admin_booking_lookup: { Args: { _q: string }; Returns: Json }
      admin_cancel_booking: {
        Args: { _booking: string; _reason: string; _refund: boolean }
        Returns: number
      }
      admin_decide: {
        Args: { _approve: boolean; _req: string }
        Returns: undefined
      }
      admin_last_check: { Args: never; Returns: Json }
      admin_me: { Args: never; Returns: Json }
      admin_moderate_flag: {
        Args: { _category: string; _flag: string; _remove: boolean }
        Returns: undefined
      }
      admin_request_role: {
        Args: { _email: string; _op: string; _reason: string; _role: string }
        Returns: string
      }
      admin_requests: { Args: never; Returns: Json }
      admin_reveal: { Args: { _reason: string; _user: string }; Returns: Json }
      admin_search: { Args: { _q: string }; Returns: Json }
      admin_set_tier: {
        Args: {
          _default: number
          _lessons: number
          _max: number
          _min: number
          _tier: string
          _validity: number
        }
        Returns: undefined
      }
      admin_set_tutor_status: {
        Args: { _reason: string; _status: string; _tutor: string }
        Returns: number
      }
      admin_staff_list: { Args: never; Returns: Json }
      admin_stats: { Args: never; Returns: Json }
      admin_ticket_claim: {
        Args: { _claim: boolean; _ticket: string }
        Returns: undefined
      }
      admin_ticket_note: {
        Args: { _body: string; _ticket: string }
        Returns: undefined
      }
      admin_ticket_notes: {
        Args: { _ticket: string }
        Returns: {
          author_id: string
          body: string
          created_at: string
          id: string
        }[]
      }
      admin_verify_chain: { Args: never; Returns: Json }
      appeal_ticket: {
        Args: { _body: string; _ticket: string }
        Returns: undefined
      }
      audit_write: {
        Args: {
          _action: string
          _payload?: Json
          _reason: string
          _target: string
        }
        Returns: undefined
      }
      book_from_package: {
        Args: { _pkg: string; _starts: string }
        Returns: string
      }
      book_slot: {
        Args: { _goal?: string; _starts: string; _tutor: string }
        Returns: string
      }
      buy_package_test: {
        Args: { _goal?: string; _tier: string; _tutor: string }
        Returns: string
      }
      cancel_booking: {
        Args: { _booking: string; _reason?: string }
        Returns: number
      }
      close_review_flag: { Args: { _flag: string }; Returns: undefined }
      confirm_happened: { Args: { _booking: string }; Returns: undefined }
      flag_review: {
        Args: { _reason: string; _review: string }
        Returns: undefined
      }
      has_booking_with: {
        Args: { _student: string; _tutor: string }
        Returns: boolean
      }
      has_permission: { Args: { _perm: string; _u: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_my_tutor: { Args: { _tutor: string }; Returns: boolean }
      is_staff: { Args: { _u: string }; Returns: boolean }
      join_waitlist: {
        Args: { _note: string; _tutor: string }
        Returns: undefined
      }
      leave_waitlist: { Args: { _tutor: string }; Returns: undefined }
      mark_not_a_fit: { Args: { _booking: string }; Returns: undefined }
      mark_thread_read: {
        Args: { _student: string; _tutor: string }
        Returns: undefined
      }
      my_reviewed_bookings: {
        Args: never
        Returns: {
          booking_id: string
        }[]
      }
      my_threads: {
        Args: never
        Returns: {
          last_msg: string
          tutor_id: string
          unread: number
        }[]
      }
      my_tutor_id: { Args: never; Returns: string }
      my_waitlist: {
        Args: never
        Returns: {
          created_at: string
          full_name: string
          id: string
          note: string
          notified_at: string
          status: string
          student_id: string
        }[]
      }
      notify_waitlist: { Args: never; Returns: number }
      open_dispute: {
        Args: { _booking: string; _reason: string }
        Returns: undefined
      }
      open_ticket: {
        Args: {
          _body: string
          _category: string
          _reference: string
          _subject: string
          _urgent: boolean
        }
        Returns: string
      }
      package_not_a_fit: { Args: { _pkg: string }; Returns: number }
      pay_booking_test: { Args: { _booking: string }; Returns: undefined }
      pin_review: { Args: { _review: string }; Returns: undefined }
      rate_ticket: {
        Args: { _note: string; _score: number; _ticket: string }
        Returns: undefined
      }
      release_escrow: { Args: never; Returns: undefined }
      reply_ticket: {
        Args: { _body: string; _close: boolean; _ticket: string }
        Returns: undefined
      }
      reply_to_review: {
        Args: { _reply: string; _review: string }
        Returns: undefined
      }
      request_extension: { Args: { _pkg: string }; Returns: string }
      resolve_dispute: {
        Args: { _booking: string; _reason: string; _refund: boolean }
        Returns: undefined
      }
      resource_shared_with_me: { Args: { _res: string }; Returns: boolean }
      resource_tutor: { Args: { _res: string }; Returns: string }
      return_homework: {
        Args: { _feedback: string; _hw: string; _rubric: Json; _score: number }
        Returns: undefined
      }
      review_application: {
        Args: { _app: string; _approve: boolean; _note?: string }
        Returns: string
      }
      save_payout_settings: { Args: { _p: Json }; Returns: undefined }
      schedule_package_pattern: {
        Args: { _pattern: Json; _pkg: string }
        Returns: {
          booking_id: string
          starts_at: string
        }[]
      }
      send_message: {
        Args: { _body: string; _student: string; _tutor: string }
        Returns: boolean
      }
      set_accepting: { Args: { _on: boolean }; Returns: undefined }
      set_ai_enabled: { Args: { _on: boolean }; Returns: undefined }
      set_my_availability: { Args: { _rules: Json }; Returns: undefined }
      set_my_package_offers: {
        Args: { _max: number; _offers: Json; _paused: boolean }
        Returns: undefined
      }
      set_my_price: { Args: { _price: number }; Returns: undefined }
      studio_students: {
        Args: never
        Returns: {
          earned: number
          first_lesson: string
          full_name: string
          goal: string
          has_package: boolean
          last_lesson: string
          last_msg: string
          lessons_done: number
          next_lesson: string
          pkg_left: number
          pkg_until: string
          rating: number
          student_id: string
          unread: number
        }[]
      }
      submit_homework: {
        Args: { _answers: Json; _hw: string; _text: string }
        Returns: number
      }
      submit_review: {
        Args: { _body?: string; _booking: string; _rating: number }
        Returns: string
      }
      ticket_visible: { Args: { _t: string }; Returns: boolean }
      tutor_busy: {
        Args: { _tutor: string }
        Returns: {
          starts_at: string
        }[]
      }
      tutor_is_public: { Args: { _t: string }; Returns: boolean }
      update_my_profile: { Args: { _p: Json }; Returns: undefined }
      update_my_tutor: {
        Args: {
          _bio: string
          _headline: string
          _price: number
          _status: string
        }
        Returns: undefined
      }
      update_studio_settings: {
        Args: {
          _accepting: boolean
          _buffer: number
          _goal: number
          _max_day: number
          _notice: number
          _window: number
        }
        Returns: undefined
      }
      write_summary: {
        Args: { _booking: string; _summary: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "student" | "tutor" | "admin"
      booking_status:
        | "pending_payment"
        | "confirmed"
        | "cancelled"
        | "completed"
        | "disputed"
        | "expired"
      payment_status: "held" | "released" | "refunded" | "disputed"
      tutor_category: "lang" | "exams" | "abroad" | "career" | "code"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["student", "tutor", "admin"],
      booking_status: [
        "pending_payment",
        "confirmed",
        "cancelled",
        "completed",
        "disputed",
        "expired",
      ],
      payment_status: ["held", "released", "refunded", "disputed"],
      tutor_category: ["lang", "exams", "abroad", "career", "code"],
    },
  },
} as const
