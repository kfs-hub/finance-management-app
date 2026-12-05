export type CategoryType = 'income' | 'expense';
export type TransactionSource = 'manual' | 'import';

export type Category = {
  id: string;
  user_id: string;
  name: string;
  type: CategoryType;
  color: string;
};

export type Transaction = {
  id: string;
  user_id: string;
  category_id: string | null;
  type: CategoryType;
  amount: number;
  description: string;
  date: string;
  created_at: string;
  import_hash: string | null;
  source: TransactionSource | null;
};

export type CategoryRule = {
  id: string;
  user_id: string;
  keyword: string;
  category_id: string;
};

export type Budget = {
  id: string;
  user_id: string;
  category_id: string;
  monthly_limit: number;
  month: string; // YYYY-MM
};

export type SavingsGoal = {
  id: string;
  user_id: string;
  name: string;
  target_amount: number;
  saved_amount: number;
  deadline: string | null;
};

export type Database = {
  public: {
    Tables: {
      categories: {
        Row: Category;
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          type: CategoryType;
          color?: string;
        };
        Update: {
          name?: string;
          type?: CategoryType;
          color?: string;
        };
        Relationships: [];
      };
      transactions: {
        Row: Transaction;
        Insert: {
          id?: string;
          user_id: string;
          category_id?: string | null;
          type: CategoryType;
          amount: number;
          description?: string;
          date?: string;
          created_at?: string;
          import_hash?: string | null;
          source?: TransactionSource | null;
        };
        Update: {
          category_id?: string | null;
          type?: CategoryType;
          amount?: number;
          description?: string;
          date?: string;
          import_hash?: string | null;
          source?: TransactionSource | null;
        };
        Relationships: [
          {
            foreignKeyName: 'transactions_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      category_rules: {
        Row: CategoryRule;
        Insert: {
          id?: string;
          user_id: string;
          keyword: string;
          category_id: string;
        };
        Update: {
          keyword?: string;
          category_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'category_rules_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      budgets: {
        Row: Budget;
        Insert: {
          id?: string;
          user_id: string;
          category_id: string;
          monthly_limit: number;
          month: string;
        };
        Update: {
          category_id?: string;
          monthly_limit?: number;
          month?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'budgets_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      savings_goals: {
        Row: SavingsGoal;
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          target_amount: number;
          saved_amount?: number;
          deadline?: string | null;
        };
        Update: {
          name?: string;
          target_amount?: number;
          saved_amount?: number;
          deadline?: string | null;
        };
        Relationships: [];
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
