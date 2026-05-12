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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      configuracoes: {
        Row: {
          chave: string
          created_at: string
          id: string
          updated_at: string
          valor: string
        }
        Insert: {
          chave: string
          created_at?: string
          id?: string
          updated_at?: string
          valor: string
        }
        Update: {
          chave?: string
          created_at?: string
          id?: string
          updated_at?: string
          valor?: string
        }
        Relationships: []
      }
      configuracoes_negocio: {
        Row: {
          created_at: string
          custo_hora_trabalho: number
          dias_funcionamento_mes: number
          dias_producao_mes: number
          horas_producao_dia: number
          id: string
          meta_faturamento_mensal: number
          salario_producao: number
          tipo_local: string
          updated_at: string
          volume_mensal_estimado: number
        }
        Insert: {
          created_at?: string
          custo_hora_trabalho?: number
          dias_funcionamento_mes?: number
          dias_producao_mes?: number
          horas_producao_dia?: number
          id?: string
          meta_faturamento_mensal?: number
          salario_producao?: number
          tipo_local?: string
          updated_at?: string
          volume_mensal_estimado?: number
        }
        Update: {
          created_at?: string
          custo_hora_trabalho?: number
          dias_funcionamento_mes?: number
          dias_producao_mes?: number
          horas_producao_dia?: number
          id?: string
          meta_faturamento_mensal?: number
          salario_producao?: number
          tipo_local?: string
          updated_at?: string
          volume_mensal_estimado?: number
        }
        Relationships: []
      }
      custos_fixos: {
        Row: {
          ativo: boolean
          compartilhado: boolean
          created_at: string
          id: string
          nome: string
          percentual_negocio: number
          updated_at: string
          valor: number
        }
        Insert: {
          ativo?: boolean
          compartilhado?: boolean
          created_at?: string
          id?: string
          nome: string
          percentual_negocio?: number
          updated_at?: string
          valor?: number
        }
        Update: {
          ativo?: boolean
          compartilhado?: boolean
          created_at?: string
          id?: string
          nome?: string
          percentual_negocio?: number
          updated_at?: string
          valor?: number
        }
        Relationships: []
      }
      custos_variaveis: {
        Row: {
          ativo: boolean
          created_at: string
          data_lancamento: string
          forma_pagamento: string
          id: string
          nome: string
          tipo: string
          updated_at: string
          valor: number
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          data_lancamento?: string
          forma_pagamento?: string
          id?: string
          nome: string
          tipo: string
          updated_at?: string
          valor?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          data_lancamento?: string
          forma_pagamento?: string
          id?: string
          nome?: string
          tipo?: string
          updated_at?: string
          valor?: number
        }
        Relationships: []
      }
      faturamento_diario: {
        Row: {
          created_at: string
          credito: number | null
          data: string
          debito: number | null
          dinheiro: number | null
          id: string
          pix: number | null
          total: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          credito?: number | null
          data: string
          debito?: number | null
          dinheiro?: number | null
          id?: string
          pix?: number | null
          total?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          credito?: number | null
          data?: string
          debito?: number | null
          dinheiro?: number | null
          id?: string
          pix?: number | null
          total?: number
          updated_at?: string
        }
        Relationships: []
      }
      fichas_tecnicas: {
        Row: {
          created_at: string
          custo_embalagem: number
          custo_total: number
          id: string
          produto_id: string
          tempo_producao: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          custo_embalagem?: number
          custo_total?: number
          id?: string
          produto_id: string
          tempo_producao?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          custo_embalagem?: number
          custo_total?: number
          id?: string
          produto_id?: string
          tempo_producao?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fichas_tecnicas_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: true
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      ingredientes: {
        Row: {
          created_at: string
          custo_embalagem: number
          custo_unitario: number
          id: string
          nome: string
          quantidade_embalagem: number
          unidade_base: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          custo_embalagem?: number
          custo_unitario?: number
          id?: string
          nome: string
          quantidade_embalagem?: number
          unidade_base: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          custo_embalagem?: number
          custo_unitario?: number
          id?: string
          nome?: string
          quantidade_embalagem?: number
          unidade_base?: string
          updated_at?: string
        }
        Relationships: []
      }
      itens_ficha_tecnica: {
        Row: {
          created_at: string
          custo_total: number
          ficha_tecnica_id: string
          id: string
          ingrediente_id: string
          quantidade: number
        }
        Insert: {
          created_at?: string
          custo_total?: number
          ficha_tecnica_id: string
          id?: string
          ingrediente_id: string
          quantidade?: number
        }
        Update: {
          created_at?: string
          custo_total?: number
          ficha_tecnica_id?: string
          id?: string
          ingrediente_id?: string
          quantidade?: number
        }
        Relationships: [
          {
            foreignKeyName: "itens_ficha_tecnica_ficha_tecnica_id_fkey"
            columns: ["ficha_tecnica_id"]
            isOneToOne: false
            referencedRelation: "fichas_tecnicas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itens_ficha_tecnica_ingrediente_id_fkey"
            columns: ["ingrediente_id"]
            isOneToOne: false
            referencedRelation: "ingredientes"
            referencedColumns: ["id"]
          },
        ]
      }
      produtos: {
        Row: {
          categoria: string | null
          created_at: string
          custo_compra: number | null
          id: string
          nome: string
          preco_venda: number
          rendimento: number | null
          tempo_producao: number | null
          tipo: string
          updated_at: string
        }
        Insert: {
          categoria?: string | null
          created_at?: string
          custo_compra?: number | null
          id?: string
          nome: string
          preco_venda?: number
          rendimento?: number | null
          tempo_producao?: number | null
          tipo: string
          updated_at?: string
        }
        Update: {
          categoria?: string | null
          created_at?: string
          custo_compra?: number | null
          id?: string
          nome?: string
          preco_venda?: number
          rendimento?: number | null
          tempo_producao?: number | null
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      produtos_taxas: {
        Row: {
          created_at: string
          custo_variavel_id: string
          id: string
          produto_id: string
        }
        Insert: {
          created_at?: string
          custo_variavel_id: string
          id?: string
          produto_id: string
        }
        Update: {
          created_at?: string
          custo_variavel_id?: string
          id?: string
          produto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "produtos_taxas_custo_variavel_id_fkey"
            columns: ["custo_variavel_id"]
            isOneToOne: false
            referencedRelation: "custos_variaveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_taxas_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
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
