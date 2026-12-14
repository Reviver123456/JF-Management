export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      sites: {
        Row: {
          id: string;
          site: string;
          customer: string;
          contact: string;
          phone: string;
          province: string;
          region: string;
          owner: string;
          contract: string;
          contract_details: Json;
          address: string;
          department: string;
          email: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          site: string;
          customer: string;
          contact?: string;
          phone?: string;
          province?: string;
          region?: string;
          owner?: string;
          contract?: string;
          contract_details?: Json;
          address?: string;
          department?: string;
          email?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          site?: string;
          customer?: string;
          contact?: string;
          phone?: string;
          province?: string;
          region?: string;
          owner?: string;
          contract?: string;
          contract_details?: Json;
          address?: string;
          department?: string;
          email?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      pm_jobs: {
        Row: {
          id: string;
          site_id: string;
          status: Database["public"]["Enums"]["work_status"];
          pm_cycle: string;
          visit_date: string;
          visit_time: string;
          owner: string;
          start_time: string | null;
          end_time: string | null;
          result: string | null;
          work_details: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          site_id: string;
          status?: Database["public"]["Enums"]["work_status"];
          pm_cycle: string;
          visit_date: string;
          visit_time: string;
          owner: string;
          start_time?: string | null;
          end_time?: string | null;
          result?: string | null;
          work_details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          site_id?: string;
          status?: Database["public"]["Enums"]["work_status"];
          pm_cycle?: string;
          visit_date?: string;
          visit_time?: string;
          owner?: string;
          start_time?: string | null;
          end_time?: string | null;
          result?: string | null;
          work_details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pm_jobs_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          }
        ];
      };
      pm_schedule_requests: {
        Row: {
          id: string;
          site_id: string;
          requested_by: string;
          site_owner: string;
          visit_date: string;
          visit_end_date: string;
          visit_time: string;
          followers: Json;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          site_id: string;
          requested_by: string;
          site_owner: string;
          visit_date: string;
          visit_end_date: string;
          visit_time: string;
          followers?: Json;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          site_id?: string;
          requested_by?: string;
          site_owner?: string;
          visit_date?: string;
          visit_end_date?: string;
          visit_time?: string;
          followers?: Json;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pm_schedule_requests_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          }
        ];
      };
      user_profiles: {
        Row: {
          user_id: string;
          signature: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          signature?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          signature?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_access: {
        Row: {
          user_id: string;
          email: string;
          full_name: string | null;
          avatar_url: string | null;
          openid_sub: string | null;
          status: Database["public"]["Enums"]["user_access_status"];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          email: string;
          full_name?: string | null;
          avatar_url?: string | null;
          openid_sub?: string | null;
          status?: Database["public"]["Enums"]["user_access_status"];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          email?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          openid_sub?: string | null;
          status?: Database["public"]["Enums"]["user_access_status"];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      work_status: "completed" | "inProgress" | "pending" | "abnormal";
      user_access_status: "pending" | "approved" | "rejected";
    };
    CompositeTypes: Record<string, never>;
  };
};
