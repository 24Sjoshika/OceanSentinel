export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      incidents: {
        Row: {
          confidence: number;
          created_at: string;
          evidence: Json;
          first_reported_at: string;
          geom: unknown;
          hazard_type: string;
          id: number;
          last_reported_at: string;
          latitude: number;
          longitude: number;
          report_count: number;
          severity: string;
          severity_score: number;
          status: string;
          updated_at: string;
        };
        Insert: {
          confidence?: number;
          created_at?: string;
          evidence?: Json;
          first_reported_at?: string;
          geom?: unknown;
          hazard_type?: string;
          id?: number;
          last_reported_at?: string;
          latitude: number;
          longitude: number;
          report_count?: number;
          severity?: string;
          severity_score?: number;
          status?: string;
          updated_at?: string;
        };
        Update: {
          confidence?: number;
          created_at?: string;
          evidence?: Json;
          first_reported_at?: string;
          geom?: unknown;
          hazard_type?: string;
          id?: number;
          last_reported_at?: string;
          latitude?: number;
          longitude?: number;
          report_count?: number;
          severity?: string;
          severity_score?: number;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          analyzed_at: string | null;
          admin_remarks: string | null;
          created_at: string;
          description: string;
          embedding: string | null;
          embedding_model: string | null;
          geom: unknown;
          hazard_type: string | null;
          id: number;
          image_analyzed_at: string | null;
          image_category: string | null;
          image_path: string | null;
          image_score: number | null;
          incident_id: number | null;
          is_demo: boolean;
          language: string;
          latitude: number;
          longitude: number;
          reported_at: string;
          status: string;
        };
        Insert: {
          analyzed_at?: string | null;
          admin_remarks?: string | null;
          created_at?: string;
          description: string;
          embedding?: string | null;
          embedding_model?: string | null;
          geom?: unknown;
          hazard_type?: string | null;
          id?: number;
          image_analyzed_at?: string | null;
          image_category?: string | null;
          image_path?: string | null;
          image_score?: number | null;
          incident_id?: number | null;
          is_demo?: boolean;
          language?: string;
          latitude: number;
          longitude: number;
          reported_at?: string;
          status?: string;
        };
        Update: {
          analyzed_at?: string | null;
          admin_remarks?: string | null;
          created_at?: string;
          description?: string;
          embedding?: string | null;
          embedding_model?: string | null;
          geom?: unknown;
          hazard_type?: string | null;
          id?: number;
          image_analyzed_at?: string | null;
          image_category?: string | null;
          image_path?: string | null;
          image_score?: number | null;
          incident_id?: number | null;
          is_demo?: boolean;
          language?: string;
          latitude?: number;
          longitude?: number;
          reported_at?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_incident_id_fkey";
            columns: ["incident_id"];
            isOneToOne: false;
            referencedRelation: "incidents";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
