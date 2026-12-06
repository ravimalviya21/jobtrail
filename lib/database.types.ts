export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      ai_match_results: {
        Row: {
          application_id: string;
          created_at: string;
          id: string;
          matched_skills: string[];
          missing_skills: string[];
          model: string;
          resume_version_id: string | null;
          score: number;
          suggestions: string[];
          summary: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          created_at?: string;
          id?: string;
          matched_skills?: string[];
          missing_skills?: string[];
          model: string;
          resume_version_id?: string | null;
          score: number;
          suggestions?: string[];
          summary: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          application_id?: string;
          created_at?: string;
          id?: string;
          matched_skills?: string[];
          missing_skills?: string[];
          model?: string;
          resume_version_id?: string | null;
          score?: number;
          suggestions?: string[];
          summary?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_match_application_fk";
            columns: ["application_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "application_outcomes";
            referencedColumns: ["application_id", "user_id"];
          },
          {
            foreignKeyName: "ai_match_application_fk";
            columns: ["application_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "application_stage_reached";
            referencedColumns: ["application_id", "user_id"];
          },
          {
            foreignKeyName: "ai_match_application_fk";
            columns: ["application_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "ai_match_resume_fk";
            columns: ["resume_version_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "resume_version_stats";
            referencedColumns: ["resume_version_id", "user_id"];
          },
          {
            foreignKeyName: "ai_match_resume_fk";
            columns: ["resume_version_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "resume_versions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      ai_usage_events: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          kind: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      application_contacts: {
        Row: {
          application_id: string;
          contact_id: string;
          created_at: string;
          id: string;
          is_referrer: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          contact_id: string;
          created_at?: string;
          id?: string;
          is_referrer?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          application_id?: string;
          contact_id?: string;
          created_at?: string;
          id?: string;
          is_referrer?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "application_contacts_application_fk";
            columns: ["application_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "application_outcomes";
            referencedColumns: ["application_id", "user_id"];
          },
          {
            foreignKeyName: "application_contacts_application_fk";
            columns: ["application_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "application_stage_reached";
            referencedColumns: ["application_id", "user_id"];
          },
          {
            foreignKeyName: "application_contacts_application_fk";
            columns: ["application_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "application_contacts_contact_fk";
            columns: ["contact_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      application_status_history: {
        Row: {
          application_id: string;
          changed_at: string;
          created_at: string;
          from_status: Database["public"]["Enums"]["application_status"] | null;
          id: string;
          to_status: Database["public"]["Enums"]["application_status"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          changed_at?: string;
          created_at?: string;
          from_status?: Database["public"]["Enums"]["application_status"] | null;
          id?: string;
          to_status: Database["public"]["Enums"]["application_status"];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          application_id?: string;
          changed_at?: string;
          created_at?: string;
          from_status?: Database["public"]["Enums"]["application_status"] | null;
          id?: string;
          to_status?: Database["public"]["Enums"]["application_status"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "status_history_application_fk";
            columns: ["application_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "application_outcomes";
            referencedColumns: ["application_id", "user_id"];
          },
          {
            foreignKeyName: "status_history_application_fk";
            columns: ["application_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "application_stage_reached";
            referencedColumns: ["application_id", "user_id"];
          },
          {
            foreignKeyName: "status_history_application_fk";
            columns: ["application_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      applications: {
        Row: {
          applied_on: string | null;
          company_id: string;
          created_at: string;
          currency: string;
          id: string;
          is_sample: boolean;
          job_description: string | null;
          job_source: Database["public"]["Enums"]["job_source"] | null;
          job_url: string | null;
          last_activity_at: string;
          location: string | null;
          next_followup_on: string | null;
          notes: string | null;
          position: number;
          resume_version_id: string | null;
          role_title: string;
          salary_max: number | null;
          salary_min: number | null;
          status: Database["public"]["Enums"]["application_status"];
          updated_at: string;
          user_id: string;
          work_mode: Database["public"]["Enums"]["work_mode"] | null;
        };
        ComputedFields: never;
        Insert: {
          applied_on?: string | null;
          company_id: string;
          created_at?: string;
          currency?: string;
          id?: string;
          is_sample?: boolean;
          job_description?: string | null;
          job_source?: Database["public"]["Enums"]["job_source"] | null;
          job_url?: string | null;
          last_activity_at?: string;
          location?: string | null;
          next_followup_on?: string | null;
          notes?: string | null;
          position?: number;
          resume_version_id?: string | null;
          role_title: string;
          salary_max?: number | null;
          salary_min?: number | null;
          status?: Database["public"]["Enums"]["application_status"];
          updated_at?: string;
          user_id?: string;
          work_mode?: Database["public"]["Enums"]["work_mode"] | null;
        };
        Update: {
          applied_on?: string | null;
          company_id?: string;
          created_at?: string;
          currency?: string;
          id?: string;
          is_sample?: boolean;
          job_description?: string | null;
          job_source?: Database["public"]["Enums"]["job_source"] | null;
          job_url?: string | null;
          last_activity_at?: string;
          location?: string | null;
          next_followup_on?: string | null;
          notes?: string | null;
          position?: number;
          resume_version_id?: string | null;
          role_title?: string;
          salary_max?: number | null;
          salary_min?: number | null;
          status?: Database["public"]["Enums"]["application_status"];
          updated_at?: string;
          user_id?: string;
          work_mode?: Database["public"]["Enums"]["work_mode"] | null;
        };
        Relationships: [
          {
            foreignKeyName: "applications_company_fk";
            columns: ["company_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "applications_resume_fk";
            columns: ["resume_version_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "resume_version_stats";
            referencedColumns: ["resume_version_id", "user_id"];
          },
          {
            foreignKeyName: "applications_resume_fk";
            columns: ["resume_version_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "resume_versions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      companies: {
        Row: {
          created_at: string;
          domain_industry: string | null;
          hq_location: string | null;
          id: string;
          is_sample: boolean;
          linkedin_url: string | null;
          locations: string[];
          name: string;
          notes: string | null;
          priority: Database["public"]["Enums"]["company_priority"];
          size: Database["public"]["Enums"]["company_size"] | null;
          tags: string[];
          updated_at: string;
          user_id: string;
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          domain_industry?: string | null;
          hq_location?: string | null;
          id?: string;
          is_sample?: boolean;
          linkedin_url?: string | null;
          locations?: string[];
          name: string;
          notes?: string | null;
          priority?: Database["public"]["Enums"]["company_priority"];
          size?: Database["public"]["Enums"]["company_size"] | null;
          tags?: string[];
          updated_at?: string;
          user_id?: string;
          website?: string | null;
        };
        Update: {
          created_at?: string;
          domain_industry?: string | null;
          hq_location?: string | null;
          id?: string;
          is_sample?: boolean;
          linkedin_url?: string | null;
          locations?: string[];
          name?: string;
          notes?: string | null;
          priority?: Database["public"]["Enums"]["company_priority"];
          size?: Database["public"]["Enums"]["company_size"] | null;
          tags?: string[];
          updated_at?: string;
          user_id?: string;
          website?: string | null;
        };
        Relationships: [];
      };
      contacts: {
        Row: {
          company_id: string | null;
          created_at: string;
          email: string | null;
          id: string;
          is_sample: boolean;
          last_contacted_on: string | null;
          linkedin_url: string | null;
          name: string;
          notes: string | null;
          phone: string | null;
          role: Database["public"]["Enums"]["contact_role"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          company_id?: string | null;
          created_at?: string;
          email?: string | null;
          id?: string;
          is_sample?: boolean;
          last_contacted_on?: string | null;
          linkedin_url?: string | null;
          name: string;
          notes?: string | null;
          phone?: string | null;
          role?: Database["public"]["Enums"]["contact_role"];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          company_id?: string | null;
          created_at?: string;
          email?: string | null;
          id?: string;
          is_sample?: boolean;
          last_contacted_on?: string | null;
          linkedin_url?: string | null;
          name?: string;
          notes?: string | null;
          phone?: string | null;
          role?: Database["public"]["Enums"]["contact_role"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contacts_company_fk";
            columns: ["company_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      interview_rounds: {
        Row: {
          application_id: string;
          created_at: string;
          duration_mins: number | null;
          feedback: string | null;
          id: string;
          interviewer_names: string | null;
          meeting_link: string | null;
          mode: Database["public"]["Enums"]["interview_mode"] | null;
          notes: string | null;
          outcome: Database["public"]["Enums"]["interview_outcome"];
          round_number: number;
          round_type: Database["public"]["Enums"]["round_type"];
          scheduled_at: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          created_at?: string;
          duration_mins?: number | null;
          feedback?: string | null;
          id?: string;
          interviewer_names?: string | null;
          meeting_link?: string | null;
          mode?: Database["public"]["Enums"]["interview_mode"] | null;
          notes?: string | null;
          outcome?: Database["public"]["Enums"]["interview_outcome"];
          round_number?: number;
          round_type?: Database["public"]["Enums"]["round_type"];
          scheduled_at?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          application_id?: string;
          created_at?: string;
          duration_mins?: number | null;
          feedback?: string | null;
          id?: string;
          interviewer_names?: string | null;
          meeting_link?: string | null;
          mode?: Database["public"]["Enums"]["interview_mode"] | null;
          notes?: string | null;
          outcome?: Database["public"]["Enums"]["interview_outcome"];
          round_number?: number;
          round_type?: Database["public"]["Enums"]["round_type"];
          scheduled_at?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "interview_rounds_application_fk";
            columns: ["application_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "application_outcomes";
            referencedColumns: ["application_id", "user_id"];
          },
          {
            foreignKeyName: "interview_rounds_application_fk";
            columns: ["application_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "application_stage_reached";
            referencedColumns: ["application_id", "user_id"];
          },
          {
            foreignKeyName: "interview_rounds_application_fk";
            columns: ["application_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          followup_days: number;
          full_name: string | null;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          followup_days?: number;
          full_name?: string | null;
          id: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          followup_days?: number;
          full_name?: string | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      resume_versions: {
        Row: {
          created_at: string;
          description: string | null;
          external_url: string | null;
          extracted_text: string | null;
          file_name: string | null;
          file_path: string | null;
          file_size: number | null;
          id: string;
          is_default: boolean;
          is_sample: boolean;
          name: string;
          tags: string[];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          external_url?: string | null;
          extracted_text?: string | null;
          file_name?: string | null;
          file_path?: string | null;
          file_size?: number | null;
          id?: string;
          is_default?: boolean;
          is_sample?: boolean;
          name: string;
          tags?: string[];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          external_url?: string | null;
          extracted_text?: string | null;
          file_name?: string | null;
          file_path?: string | null;
          file_size?: number | null;
          id?: string;
          is_default?: boolean;
          is_sample?: boolean;
          name?: string;
          tags?: string[];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      saved_views: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          page: Database["public"]["Enums"]["saved_view_page"];
          params: NonNullable<Json>;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          page: Database["public"]["Enums"]["saved_view_page"];
          params?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          page?: Database["public"]["Enums"]["saved_view_page"];
          params?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      application_outcomes: {
        Row: {
          accepted: boolean | null;
          application_id: string;
          applied_date: string | null;
          company_id: string;
          created_at: string;
          domain_industry: string | null;
          first_response_at: string | null;
          had_oa: boolean | null;
          interviewed: boolean | null;
          job_source: Database["public"]["Enums"]["job_source"] | null;
          offer_at: string | null;
          offered: boolean | null;
          responded: boolean | null;
          resume_version_id: string | null;
          status: Database["public"]["Enums"]["application_status"];
          user_id: string;
          was_applied: boolean | null;
          work_mode: Database["public"]["Enums"]["work_mode"] | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "applications_company_fk";
            columns: ["company_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "applications_resume_fk";
            columns: ["resume_version_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "resume_version_stats";
            referencedColumns: ["resume_version_id", "user_id"];
          },
          {
            foreignKeyName: "applications_resume_fk";
            columns: ["resume_version_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "resume_versions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      application_stage_reached: {
        Row: {
          application_id: string;
          max_stage: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
      resume_version_stats: {
        Row: {
          applications: number | null;
          applied: number | null;
          interviews: number | null;
          offers: number | null;
          responses: number | null;
          resume_version_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      analytics_summary: { Args: { p_from?: string; p_to?: string }; Returns: Json };
      clear_sample_data: { Args: Record<PropertyKey, never>; Returns: undefined };
      dashboard_stats: { Args: { p_week_end: string; p_week_start: string }; Returns: Json };
      load_sample_data: { Args: Record<PropertyKey, never>; Returns: undefined };
      move_application: {
        Args: {
          p_id: string;
          p_ordered_ids: string[];
          p_status: Database["public"]["Enums"]["application_status"];
        };
        Returns: undefined;
      };
      needs_followup: {
        Args: { p_today?: string };
        Returns: {
          company_id: string;
          company_name: string;
          days_idle: number;
          id: string;
          last_activity_at: string;
          next_followup_on: string;
          reason: string;
          role_title: string;
          status: Database["public"]["Enums"]["application_status"];
        }[];
      };
    };
    Enums: {
      application_status:
        | "wishlist"
        | "applied"
        | "oa_assessment"
        | "interviewing"
        | "offer"
        | "accepted"
        | "rejected"
        | "withdrawn"
        | "ghosted";
      company_priority: "low" | "medium" | "high" | "dream";
      company_size: "startup" | "small" | "mid" | "large" | "enterprise";
      contact_role: "recruiter" | "referrer" | "hiring_manager" | "employee" | "other";
      interview_mode: "video" | "phone" | "onsite";
      interview_outcome: "pending" | "passed" | "failed" | "cancelled";
      job_source:
        | "linkedin"
        | "company_site"
        | "referral"
        | "naukri"
        | "indeed"
        | "wellfound"
        | "recruiter"
        | "other";
      round_type:
        | "recruiter_screen"
        | "technical"
        | "system_design"
        | "coding"
        | "hiring_manager"
        | "behavioral"
        | "hr"
        | "take_home"
        | "other";
      saved_view_page: "companies" | "applications" | "pipeline";
      work_mode: "onsite" | "hybrid" | "remote";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      application_status: [
        "wishlist",
        "applied",
        "oa_assessment",
        "interviewing",
        "offer",
        "accepted",
        "rejected",
        "withdrawn",
        "ghosted",
      ],
      company_priority: ["low", "medium", "high", "dream"],
      company_size: ["startup", "small", "mid", "large", "enterprise"],
      contact_role: ["recruiter", "referrer", "hiring_manager", "employee", "other"],
      interview_mode: ["video", "phone", "onsite"],
      interview_outcome: ["pending", "passed", "failed", "cancelled"],
      job_source: [
        "linkedin",
        "company_site",
        "referral",
        "naukri",
        "indeed",
        "wellfound",
        "recruiter",
        "other",
      ],
      round_type: [
        "recruiter_screen",
        "technical",
        "system_design",
        "coding",
        "hiring_manager",
        "behavioral",
        "hr",
        "take_home",
        "other",
      ],
      saved_view_page: ["companies", "applications", "pipeline"],
      work_mode: ["onsite", "hybrid", "remote"],
    },
  },
} as const;
