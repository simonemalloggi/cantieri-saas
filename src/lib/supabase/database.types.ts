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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      assignments: {
        Row: {
          company_id: string
          created_at: string
          employee_id: string | null
          id: string
          notes: string | null
          site_id: string
          vehicle_id: string | null
          work_date: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          employee_id?: string | null
          id?: string
          notes?: string | null
          site_id: string
          vehicle_id?: string | null
          work_date: string
        }
        Update: {
          company_id?: string
          created_at?: string
          employee_id?: string | null
          id?: string
          notes?: string | null
          site_id?: string
          vehicle_id?: string | null
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          company_id: string | null
          created_at: string
          id: number
          new_data: Json | null
          old_data: Json | null
          row_id: string | null
          table_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          company_id?: string | null
          created_at?: string
          id?: number
          new_data?: Json | null
          old_data?: Json | null
          row_id?: string | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          action?: string
          company_id?: string | null
          created_at?: string
          id?: number
          new_data?: Json | null
          old_data?: Json | null
          row_id?: string | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      clients: {
        Row: {
          address: string | null
          company_id: string
          created_at: string
          email: string | null
          id: string
          name: string
          phone: string | null
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          company_id: string
          created_at?: string
          email?: string | null
          id?: string
          name: string
          phone?: string | null
          vat_number?: string | null
        }
        Update: {
          address?: string | null
          company_id?: string
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          vat_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          address: string | null
          created_at: string
          default_break_minutes: number
          default_end_time: string
          default_start_time: string
          id: string
          name: string
          plan: string
          slug: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          threshold_critical: number
          threshold_warning: number
          trial_ends_at: string | null
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          default_break_minutes?: number
          default_end_time?: string
          default_start_time?: string
          id?: string
          name: string
          plan?: string
          slug?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          threshold_critical?: number
          threshold_warning?: number
          trial_ends_at?: string | null
          vat_number?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          default_break_minutes?: number
          default_end_time?: string
          default_start_time?: string
          id?: string
          name?: string
          plan?: string
          slug?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          threshold_critical?: number
          threshold_warning?: number
          trial_ends_at?: string | null
          vat_number?: string | null
        }
        Relationships: []
      }
      cost_rates: {
        Row: {
          company_id: string
          created_at: string
          employee_id: string | null
          hourly_cost: number
          id: string
          valid_from: string
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          employee_id?: string | null
          hourly_cost: number
          id?: string
          valid_from?: string
          vehicle_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          employee_id?: string | null
          hourly_cost?: number
          id?: string
          valid_from?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cost_rates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_rates_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_rates_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      deadlines: {
        Row: {
          company_id: string
          created_at: string
          done: boolean
          due_date: string
          employee_id: string | null
          id: string
          notes: string | null
          scope: string
          site_id: string | null
          title: string
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          done?: boolean
          due_date: string
          employee_id?: string | null
          id?: string
          notes?: string | null
          scope: string
          site_id?: string | null
          title: string
          vehicle_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          done?: boolean
          due_date?: string
          employee_id?: string | null
          id?: string
          notes?: string | null
          scope?: string
          site_id?: string | null
          title?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deadlines_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deadlines_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deadlines_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deadlines_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      deliveries: {
        Row: {
          company_id: string
          created_at: string
          delivered_date: string | null
          description: string
          expected_date: string | null
          id: string
          site_id: string
          status: string
          supplier_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          delivered_date?: string | null
          description: string
          expected_date?: string | null
          id?: string
          site_id: string
          status?: string
          supplier_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          delivered_date?: string | null
          description?: string
          expected_date?: string | null
          id?: string
          site_id?: string
          status?: string
          supplier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          category: string | null
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          path: string
          site_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          path: string
          site_id?: string | null
        }
        Update: {
          category?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          path?: string
          site_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          full_name: string
          id: string
          job_title: string | null
          phone: string | null
          profile_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          full_name: string
          id?: string
          job_title?: string | null
          phone?: string | null
          profile_id?: string | null
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          full_name?: string
          id?: string
          job_title?: string | null
          phone?: string | null
          profile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_usage: {
        Row: {
          client_uuid: string | null
          company_id: string
          created_at: string
          created_by: string | null
          employee_id: string | null
          hours: number
          id: string
          phase_id: string | null
          site_id: string
          status: string
          vehicle_id: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          client_uuid?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          employee_id?: string | null
          hours: number
          id?: string
          phase_id?: string | null
          site_id: string
          status?: string
          vehicle_id: string
          work_date: string
        }
        Update: {
          client_uuid?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          employee_id?: string | null
          hours?: number
          id?: string
          phase_id?: string | null
          site_id?: string
          status?: string
          vehicle_id?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_usage_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_usage_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_usage_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_usage_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "site_phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_usage_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_usage_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number | null
          approved_by: string | null
          category: string
          client_uuid: string | null
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          doc_date: string | null
          doc_number: string | null
          id: string
          kind: string
          linked_invoice_id: string | null
          liters: number | null
          ocr: Json | null
          ocr_status: string | null
          phase_id: string | null
          photo_path: string | null
          site_id: string | null
          status: string
          supplier_id: string | null
          supplier_name: string | null
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          approved_by?: string | null
          category?: string
          client_uuid?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          doc_date?: string | null
          doc_number?: string | null
          id?: string
          kind: string
          linked_invoice_id?: string | null
          liters?: number | null
          ocr?: Json | null
          ocr_status?: string | null
          phase_id?: string | null
          photo_path?: string | null
          site_id?: string | null
          status?: string
          supplier_id?: string | null
          supplier_name?: string | null
          vehicle_id?: string | null
        }
        Update: {
          amount?: number | null
          approved_by?: string | null
          category?: string
          client_uuid?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          doc_date?: string | null
          doc_number?: string | null
          id?: string
          kind?: string
          linked_invoice_id?: string | null
          liters?: number | null
          ocr?: Json | null
          ocr_status?: string | null
          phase_id?: string | null
          photo_path?: string | null
          site_id?: string | null
          status?: string
          supplier_id?: string | null
          supplier_name?: string | null
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_linked_invoice_id_fkey"
            columns: ["linked_invoice_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "site_phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      material_usage: {
        Row: {
          client_uuid: string | null
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          material_id: string | null
          phase_id: string | null
          quantity: number
          site_id: string
          status: string
          unit: string | null
          unit_price: number | null
          work_date: string
        }
        ComputedFields: never
        Insert: {
          client_uuid?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          material_id?: string | null
          phase_id?: string | null
          quantity: number
          site_id: string
          status?: string
          unit?: string | null
          unit_price?: number | null
          work_date: string
        }
        Update: {
          client_uuid?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          material_id?: string | null
          phase_id?: string | null
          quantity?: number
          site_id?: string
          status?: string
          unit?: string | null
          unit_price?: number | null
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_usage_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_usage_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_usage_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_usage_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "site_phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_usage_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          company_id: string
          created_at: string
          default_price: number | null
          favorite: boolean
          id: string
          name: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          default_price?: number | null
          favorite?: boolean
          id?: string
          name: string
          unit?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          default_price?: number | null
          favorite?: boolean
          id?: string
          name?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "materials_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      photos: {
        Row: {
          caption: string | null
          client_uuid: string | null
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          include_in_report: boolean
          path: string
          phase_id: string | null
          site_id: string
          taken_at: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          client_uuid?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          include_in_report?: boolean
          path: string
          phase_id?: string | null
          site_id: string
          taken_at?: string
        }
        Update: {
          caption?: string | null
          client_uuid?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          include_in_report?: boolean
          path?: string
          phase_id?: string | null
          site_id?: string
          taken_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "photos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photos_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "site_phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photos_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          full_name: string
          id: string
          phone: string | null
          role: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          full_name: string
          id: string
          phone?: string | null
          role?: string
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      sal_reports: {
        Row: {
          amount: number | null
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          notes: string | null
          number: number
          period_from: string | null
          period_to: string | null
          progress_pct: number | null
          site_id: string
          snapshot: Json | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          notes?: string | null
          number: number
          period_from?: string | null
          period_to?: string | null
          progress_pct?: number | null
          site_id: string
          snapshot?: Json | null
        }
        Update: {
          amount?: number | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          notes?: string | null
          number?: number
          period_from?: string | null
          period_to?: string | null
          progress_pct?: number | null
          site_id?: string
          snapshot?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "sal_reports_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sal_reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sal_reports_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      site_budget_lines: {
        Row: {
          amount: number
          category: string
          company_id: string
          description: string | null
          id: string
          phase_id: string | null
          site_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category: string
          company_id: string
          description?: string | null
          id?: string
          phase_id?: string | null
          site_id: string
        }
        Update: {
          amount?: number
          category?: string
          company_id?: string
          description?: string | null
          id?: string
          phase_id?: string | null
          site_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_budget_lines_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_budget_lines_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "site_phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_budget_lines_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      site_events: {
        Row: {
          body: string | null
          client_uuid: string | null
          company_id: string
          created_at: string
          created_by: string | null
          event_date: string
          id: string
          kind: string
          resolved: boolean
          site_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          client_uuid?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          event_date?: string
          id?: string
          kind?: string
          resolved?: boolean
          site_id: string
          title: string
        }
        Update: {
          body?: string | null
          client_uuid?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          event_date?: string
          id?: string
          kind?: string
          resolved?: boolean
          site_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_events_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      site_financials: {
        Row: {
          company_id: string
          contract_value: number
          notes: string | null
          site_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          contract_value?: number
          notes?: string | null
          site_id: string
        }
        Update: {
          company_id?: string
          contract_value?: number
          notes?: string | null
          site_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_financials_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_financials_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: true
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      site_phases: {
        Row: {
          company_id: string
          created_at: string
          id: string
          name: string
          planned_end: string | null
          planned_start: string | null
          progress_pct: number
          progress_updated_at: string | null
          site_id: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          name: string
          planned_end?: string | null
          planned_start?: string | null
          progress_pct?: number
          progress_updated_at?: string | null
          site_id: string
          sort?: number
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          planned_end?: string | null
          planned_start?: string | null
          progress_pct?: number
          progress_updated_at?: string | null
          site_id?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "site_phases_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_phases_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      sites: {
        Row: {
          actual_end_date: string | null
          address: string | null
          client_id: string | null
          code: string | null
          company_id: string
          created_at: string
          description: string | null
          foreman_id: string | null
          id: string
          lat: number | null
          lng: number | null
          name: string
          planned_end_date: string | null
          start_date: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          actual_end_date?: string | null
          address?: string | null
          client_id?: string | null
          code?: string | null
          company_id: string
          created_at?: string
          description?: string | null
          foreman_id?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          name: string
          planned_end_date?: string | null
          start_date?: string | null
          status?: string
        }
        Update: {
          actual_end_date?: string | null
          address?: string | null
          client_id?: string | null
          code?: string | null
          company_id?: string
          created_at?: string
          description?: string | null
          foreman_id?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
          planned_end_date?: string | null
          start_date?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_foreman_id_fkey"
            columns: ["foreman_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          category: string | null
          company_id: string
          created_at: string
          email: string | null
          id: string
          name: string
          phone: string | null
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          company_id: string
          created_at?: string
          email?: string | null
          id?: string
          name: string
          phone?: string | null
          vat_number?: string | null
        }
        Update: {
          category?: string | null
          company_id?: string
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          vat_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheets: {
        Row: {
          approved_by: string | null
          break_minutes: number
          client_uuid: string | null
          company_id: string
          created_at: string
          created_by: string | null
          employee_id: string
          end_time: string
          hours: number | null
          id: string
          notes: string | null
          phase_id: string | null
          site_id: string
          start_time: string
          status: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          break_minutes?: number
          client_uuid?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          employee_id: string
          end_time: string
          hours?: never
          id?: string
          notes?: string | null
          phase_id?: string | null
          site_id: string
          start_time: string
          status?: string
          work_date: string
        }
        Update: {
          approved_by?: string | null
          break_minutes?: number
          client_uuid?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          employee_id?: string
          end_time?: string
          hours?: never
          id?: string
          notes?: string | null
          phase_id?: string | null
          site_id?: string
          start_time?: string
          status?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheets_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "site_phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheets_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      variations: {
        Row: {
          amount: number
          client_uuid: string | null
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          requested_by: string | null
          sal_id: string | null
          site_id: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          client_uuid?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          requested_by?: string | null
          sal_id?: string | null
          site_id: string
          status?: string
          title: string
        }
        Update: {
          amount?: number
          client_uuid?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          requested_by?: string | null
          sal_id?: string | null
          site_id?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "variations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "variations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "variations_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicles: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          fuel: string | null
          id: string
          kind: string
          name: string
          ownership: string
          plate: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          fuel?: string | null
          id?: string
          kind?: string
          name: string
          ownership?: string
          plate?: string | null
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          fuel?: string | null
          id?: string
          kind?: string
          name?: string
          ownership?: string
          plate?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      waste_transfers: {
        Row: {
          cer_code: string | null
          company_id: string
          cost: number | null
          created_at: string
          created_by: string | null
          description: string | null
          destination: string | null
          fir_number: string | null
          id: string
          quantity_t: number | null
          site_id: string
          transfer_date: string
          trips: number | null
        }
        ComputedFields: never
        Insert: {
          cer_code?: string | null
          company_id: string
          cost?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          destination?: string | null
          fir_number?: string | null
          id?: string
          quantity_t?: number | null
          site_id: string
          transfer_date: string
          trips?: number | null
        }
        Update: {
          cer_code?: string | null
          company_id?: string
          cost?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          destination?: string | null
          fir_number?: string | null
          id?: string
          quantity_t?: number | null
          site_id?: string
          transfer_date?: string
          trips?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "waste_transfers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_transfers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_transfers_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_entries: {
        Args: { p_ids: string[]; p_status?: string; p_table: string }
        Returns: number
      }
      auth_company_id: { Args: Record<PropertyKey, never>; Returns: string }
      auth_role: { Args: Record<PropertyKey, never>; Returns: string }
      company_dashboard: { Args: { p_include_closed?: boolean }; Returns: Json }
      company_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          last_sign_in_at: string
          login: string
        }[]
      }
      create_company: {
        Args: { p_company_name: string; p_full_name: string }
        Returns: string
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_manager: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_office: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_employee_id: { Args: Record<PropertyKey, never>; Returns: string }
      rate_at: {
        Args: { p_date: string; p_employee: string; p_vehicle: string }
        Returns: number
      }
      site_actual_costs: {
        Args: { p_site: string; p_to?: string }
        Returns: {
          amount: number
          category: string
          phase_id: string
        }[]
      }
      site_daily_costs: {
        Args: { p_days?: number; p_site: string }
        Returns: {
          day: string
          equipment: number
          labor: number
          other: number
        }[]
      }
      site_kpis: { Args: { p_site: string }; Returns: Json }
      site_timeline: {
        Args: { p_limit?: number; p_site: string }
        Returns: {
          at: string
          author: string
          detail: string
          kind: string
          ref_id: string
          status: string
          title: string
        }[]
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
    Enums: {},
  },
} as const
