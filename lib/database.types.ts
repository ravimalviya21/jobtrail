// Placeholder until the schema lands in phase 2. Regenerate with `pnpm db:types`.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          avatar_url: string | null;
          followup_days: number;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          avatar_url?: string | null;
          followup_days?: number;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          followup_days?: number;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
