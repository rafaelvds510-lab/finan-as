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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      allocation_targets: {
        Row: {
          created_at: string
          id: string
          target_pct: number
          ticker: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          target_pct?: number
          ticker: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          target_pct?: number
          ticker?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      asset_prices: {
        Row: {
          asset_type: string
          currency: string
          price: number
          ticker: string
          updated_at: string
        }
        Insert: {
          asset_type: string
          currency?: string
          price: number
          ticker: string
          updated_at?: string
        }
        Update: {
          asset_type?: string
          currency?: string
          price?: number
          ticker?: string
          updated_at?: string
        }
        Relationships: []
      }
      investments: {
        Row: {
          asset_type: string
          average_price: number
          created_at: string
          id: string
          notes: string | null
          quantity: number
          ticker: string
          updated_at: string
          user_id: string
        }
        Insert: {
          asset_type: string
          average_price?: number
          created_at?: string
          id?: string
          notes?: string | null
          quantity?: number
          ticker: string
          updated_at?: string
          user_id: string
        }
        Update: {
          asset_type?: string
          average_price?: number
          created_at?: string
          id?: string
          notes?: string | null
          quantity?: number
          ticker?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      receipts: {
        Row: {
          bill_id: string
          bill_name: string
          created_at: string
          file_name: string
          file_path: string
          file_size: number | null
          file_type: string | null
          id: string
          month: string
          person_name: string
          user_id: string | null
        }
        Insert: {
          bill_id: string
          bill_name: string
          created_at?: string
          file_name: string
          file_path: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          month: string
          person_name: string
          user_id?: string | null
        }
        Update: {
          bill_id?: string
          bill_name?: string
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          month?: string
          person_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      retirement_scenarios: {
        Row: {
          alloc_base: number
          alloc_growth: number
          alloc_yields: number
          aporte: number
          created_at: string
          id: string
          inflation: number
          name: string
          notes: string | null
          updated_at: string
          user_id: string
          years: number
        }
        Insert: {
          alloc_base?: number
          alloc_growth?: number
          alloc_yields?: number
          aporte?: number
          created_at?: string
          id?: string
          inflation?: number
          name: string
          notes?: string | null
          updated_at?: string
          user_id: string
          years?: number
        }
        Update: {
          alloc_base?: number
          alloc_growth?: number
          alloc_yields?: number
          aporte?: number
          created_at?: string
          id?: string
          inflation?: number
          name?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
          years?: number
        }
        Relationships: []
      }
      scheduled_occurrences: {
        Row: {
          actual_amount: number | null
          created_at: string
          due_date: string
          expected_amount: number
          id: string
          is_overridden: boolean
          notes: string | null
          paid_amount: number | null
          paid_date: string | null
          scheduled_payment_id: string
          status: string
          transaction_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          actual_amount?: number | null
          created_at?: string
          due_date: string
          expected_amount?: number
          id?: string
          is_overridden?: boolean
          notes?: string | null
          paid_amount?: number | null
          paid_date?: string | null
          scheduled_payment_id: string
          status?: string
          transaction_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          actual_amount?: number | null
          created_at?: string
          due_date?: string
          expected_amount?: number
          id?: string
          is_overridden?: boolean
          notes?: string | null
          paid_amount?: number | null
          paid_date?: string | null
          scheduled_payment_id?: string
          status?: string
          transaction_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_occurrences_scheduled_payment_id_fkey"
            columns: ["scheduled_payment_id"]
            isOneToOne: false
            referencedRelation: "scheduled_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_payments: {
        Row: {
          active: boolean
          amount: number
          auto_post: boolean
          category: string
          created_at: string
          description: string
          due_day: number | null
          end_date: string | null
          flow_type: string
          frequency: string
          id: string
          is_estimated: boolean
          is_variable: boolean
          notes: string | null
          start_date: string
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          amount?: number
          auto_post?: boolean
          category: string
          created_at?: string
          description: string
          due_day?: number | null
          end_date?: string | null
          flow_type: string
          frequency: string
          id?: string
          is_estimated?: boolean
          is_variable?: boolean
          notes?: string | null
          start_date?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          amount?: number
          auto_post?: boolean
          category?: string
          created_at?: string
          description?: string
          due_day?: number | null
          end_date?: string | null
          flow_type?: string
          frequency?: string
          id?: string
          is_estimated?: boolean
          is_variable?: boolean
          notes?: string | null
          start_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          category: string
          created_at: string
          date: string
          description: string | null
          id: string
          status: string
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: number
          category: string
          created_at?: string
          date?: string
          description?: string | null
          id?: string
          status?: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          date?: string
          description?: string | null
          id?: string
          status?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      yields: {
        Row: {
          amount: number
          created_at: string
          date: string
          id: string
          investment_id: string | null
          ticker: string
          user_id: string
          yield_type: string
        }
        Insert: {
          amount: number
          created_at?: string
          date?: string
          id?: string
          investment_id?: string | null
          ticker: string
          user_id: string
          yield_type: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          id?: string
          investment_id?: string | null
          ticker?: string
          user_id?: string
          yield_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "yields_investment_id_fkey"
            columns: ["investment_id"]
            isOneToOne: false
            referencedRelation: "investments"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
