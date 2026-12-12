/**
 * Supabase types สร้างอัตโนมัติจากโปรเจกต์จริง (waddle / iscylmzzzhtlroiwfjfe) — ห้ามแก้ด้วยมือ
 * สร้างใหม่: Supabase MCP generate_typescript_types หรือ `npx supabase gen types typescript --project-id iscylmzzzhtlroiwfjfe`
 * (สร้างก่อนลง migration 8950 ซึ่งแก้แค่สิทธิ์และ search_path ไม่เปลี่ยนโครงสร้าง)
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      accounts: {
        Row: {
          consent_at: string | null;
          email: string | null;
          email_verified: boolean;
          id_card: string;
          linked_facebook: boolean;
          linked_google: boolean;
          phone: string | null;
          student_card: string;
          student_id: string | null;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          consent_at?: string | null;
          email?: string | null;
          email_verified?: boolean;
          id_card?: string;
          linked_facebook?: boolean;
          linked_google?: boolean;
          phone?: string | null;
          student_card?: string;
          student_id?: string | null;
          type: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          consent_at?: string | null;
          email?: string | null;
          email_verified?: boolean;
          id_card?: string;
          linked_facebook?: boolean;
          linked_google?: boolean;
          phone?: string | null;
          student_card?: string;
          student_id?: string | null;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "accounts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "accounts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      activities: {
        Row: {
          capacity: number;
          category: string;
          created_at: string;
          description: string;
          host_id: string;
          id: string;
          is_example: boolean;
          place: string;
          start_at: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          capacity: number;
          category: string;
          created_at?: string;
          description?: string;
          host_id: string;
          id?: string;
          is_example?: boolean;
          place: string;
          start_at: string;
          title: string;
        };
        Update: {
          capacity?: number;
          category?: string;
          created_at?: string;
          description?: string;
          host_id?: string;
          id?: string;
          is_example?: boolean;
          place?: string;
          start_at?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activities_host_id_fkey";
            columns: ["host_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activities_host_id_fkey";
            columns: ["host_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_participants: {
        Row: {
          activity_id: string;
          joined_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          activity_id: string;
          joined_at?: string;
          user_id: string;
        };
        Update: {
          activity_id?: string;
          joined_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_participants_activity_id_fkey";
            columns: ["activity_id"];
            isOneToOne: false;
            referencedRelation: "activities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_participants_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_participants_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      carts: {
        Row: {
          lines: NonNullable<Json>;
          pickup_point_id: string | null;
          round_id: string | null;
          store_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          lines?: NonNullable<Json>;
          pickup_point_id?: string | null;
          round_id?: string | null;
          store_id?: string | null;
          user_id: string;
        };
        Update: {
          lines?: NonNullable<Json>;
          pickup_point_id?: string | null;
          round_id?: string | null;
          store_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "carts_pickup_point_id_fkey";
            columns: ["pickup_point_id"];
            isOneToOne: false;
            referencedRelation: "pickup_points";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "carts_round_id_fkey";
            columns: ["round_id"];
            isOneToOne: false;
            referencedRelation: "order_rounds";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "carts_store_id_fkey";
            columns: ["store_id"];
            isOneToOne: false;
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "carts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "carts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_threads: {
        Row: {
          created_at: string;
          id: string;
          last_at: string;
          last_message: string;
          listing_id: string | null;
          lost_found_id: string | null;
          request_id: string | null;
          task_id: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          last_at?: string;
          last_message?: string;
          listing_id?: string | null;
          lost_found_id?: string | null;
          request_id?: string | null;
          task_id?: string | null;
          title: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          last_at?: string;
          last_message?: string;
          listing_id?: string | null;
          lost_found_id?: string | null;
          request_id?: string | null;
          task_id?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_threads_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "service_requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_threads_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "task_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_threads_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "threads_listing_fk";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "threads_lostfound_fk";
            columns: ["lost_found_id"];
            isOneToOne: false;
            referencedRelation: "lost_found";
            referencedColumns: ["id"];
          },
        ];
      };
      disputes: {
        Row: {
          detail: string;
          opened_at: string;
          opened_by: string;
          reason: string;
          resolution: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          task_id: string;
        };
        ComputedFields: never;
        Insert: {
          detail?: string;
          opened_at?: string;
          opened_by: string;
          reason: string;
          resolution?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          task_id: string;
        };
        Update: {
          detail?: string;
          opened_at?: string;
          opened_by?: string;
          reason?: string;
          resolution?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          task_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "disputes_opened_by_fkey";
            columns: ["opened_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "disputes_opened_by_fkey";
            columns: ["opened_by"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "disputes_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "disputes_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "disputes_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: true;
            referencedRelation: "task_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "disputes_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: true;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      follows: {
        Row: {
          at: string;
          followee_id: string;
          follower_id: string;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          followee_id: string;
          follower_id: string;
        };
        Update: {
          at?: string;
          followee_id?: string;
          follower_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "follows_followee_id_fkey";
            columns: ["followee_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "follows_followee_id_fkey";
            columns: ["followee_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "follows_follower_id_fkey";
            columns: ["follower_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "follows_follower_id_fkey";
            columns: ["follower_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      listings: {
        Row: {
          art: string | null;
          category: string;
          condition: string;
          created_at: string;
          description: string;
          id: string;
          is_example: boolean;
          pickup_point_id: string | null;
          price: number;
          seller_id: string;
          sold_count: number;
          status: string;
          title: string;
          tone: string;
        };
        ComputedFields: never;
        Insert: {
          art?: string | null;
          category: string;
          condition: string;
          created_at?: string;
          description?: string;
          id?: string;
          is_example?: boolean;
          pickup_point_id?: string | null;
          price: number;
          seller_id: string;
          sold_count?: number;
          status?: string;
          title: string;
          tone?: string;
        };
        Update: {
          art?: string | null;
          category?: string;
          condition?: string;
          created_at?: string;
          description?: string;
          id?: string;
          is_example?: boolean;
          pickup_point_id?: string | null;
          price?: number;
          seller_id?: string;
          sold_count?: number;
          status?: string;
          title?: string;
          tone?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listings_pickup_point_id_fkey";
            columns: ["pickup_point_id"];
            isOneToOne: false;
            referencedRelation: "pickup_points";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      lost_found: {
        Row: {
          at: string;
          category: string;
          description: string;
          id: string;
          is_example: boolean;
          place: string;
          poster_id: string;
          status: string;
          title: string;
          type: string;
          valuable: boolean;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          category?: string;
          description?: string;
          id?: string;
          is_example?: boolean;
          place?: string;
          poster_id: string;
          status?: string;
          title: string;
          type: string;
          valuable?: boolean;
        };
        Update: {
          at?: string;
          category?: string;
          description?: string;
          id?: string;
          is_example?: boolean;
          place?: string;
          poster_id?: string;
          status?: string;
          title?: string;
          type?: string;
          valuable?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "lost_found_poster_id_fkey";
            columns: ["poster_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lost_found_poster_id_fkey";
            columns: ["poster_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      menu_items: {
        Row: {
          allergens: string | null;
          art: string;
          created_at: string;
          description: string;
          id: string;
          name: string;
          option_groups: NonNullable<Json>;
          popular: boolean;
          price: number;
          section: string;
          sold_count: number;
          sold_out: boolean;
          stock: number | null;
          store_id: string;
        };
        ComputedFields: never;
        Insert: {
          allergens?: string | null;
          art?: string;
          created_at?: string;
          description?: string;
          id?: string;
          name: string;
          option_groups?: NonNullable<Json>;
          popular?: boolean;
          price: number;
          section?: string;
          sold_count?: number;
          sold_out?: boolean;
          stock?: number | null;
          store_id: string;
        };
        Update: {
          allergens?: string | null;
          art?: string;
          created_at?: string;
          description?: string;
          id?: string;
          name?: string;
          option_groups?: NonNullable<Json>;
          popular?: boolean;
          price?: number;
          section?: string;
          sold_count?: number;
          sold_out?: boolean;
          stock?: number | null;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "menu_items_store_id_fkey";
            columns: ["store_id"];
            isOneToOne: false;
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          at: string;
          id: string;
          offer_id: string | null;
          sender_id: string | null;
          text: string;
          thread_id: string;
          voice_duration: number | null;
          voice_path: string | null;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          id?: string;
          offer_id?: string | null;
          sender_id?: string | null;
          text?: string;
          thread_id: string;
          voice_duration?: number | null;
          voice_path?: string | null;
        };
        Update: {
          at?: string;
          id?: string;
          offer_id?: string | null;
          sender_id?: string | null;
          text?: string;
          thread_id?: string;
          voice_duration?: number | null;
          voice_path?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "messages_offer_id_fkey";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "chat_threads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "thread_view";
            referencedColumns: ["id"];
          },
        ];
      };
      moderation_log: {
        Row: {
          at: string;
          categories: string[];
          excerpt: string;
          id: string;
          reasons: string[];
          source: string;
          user_id: string | null;
          where_label: string;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          categories?: string[];
          excerpt?: string;
          id?: string;
          reasons?: string[];
          source?: string;
          user_id?: string | null;
          where_label: string;
        };
        Update: {
          at?: string;
          categories?: string[];
          excerpt?: string;
          id?: string;
          reasons?: string[];
          source?: string;
          user_id?: string | null;
          where_label?: string;
        };
        Relationships: [
          {
            foreignKeyName: "moderation_log_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "moderation_log_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          at: string;
          body: string;
          href: string;
          id: string;
          kind: string;
          read: boolean;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          body?: string;
          href?: string;
          id?: string;
          kind?: string;
          read?: boolean;
          title: string;
          user_id: string;
        };
        Update: {
          at?: string;
          body?: string;
          href?: string;
          id?: string;
          kind?: string;
          read?: boolean;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      offers: {
        Row: {
          ant_id: string;
          created_at: string;
          eta_min: number;
          id: string;
          message: string;
          price: number;
          request_id: string;
          status: string;
          thread_id: string;
        };
        ComputedFields: never;
        Insert: {
          ant_id: string;
          created_at?: string;
          eta_min: number;
          id?: string;
          message?: string;
          price: number;
          request_id: string;
          status?: string;
          thread_id: string;
        };
        Update: {
          ant_id?: string;
          created_at?: string;
          eta_min?: number;
          id?: string;
          message?: string;
          price?: number;
          request_id?: string;
          status?: string;
          thread_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "offers_ant_id_fkey";
            columns: ["ant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "offers_ant_id_fkey";
            columns: ["ant_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "offers_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "service_requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "offers_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "chat_threads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "offers_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "thread_view";
            referencedColumns: ["id"];
          },
        ];
      };
      order_rounds: {
        Row: {
          ant_id: string;
          depart_at: string;
          fee_share: number;
          id: string;
          pickup_point_id: string | null;
          slots_left: number;
          store_id: string;
        };
        ComputedFields: never;
        Insert: {
          ant_id: string;
          depart_at: string;
          fee_share?: number;
          id?: string;
          pickup_point_id?: string | null;
          slots_left?: number;
          store_id: string;
        };
        Update: {
          ant_id?: string;
          depart_at?: string;
          fee_share?: number;
          id?: string;
          pickup_point_id?: string | null;
          slots_left?: number;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "order_rounds_ant_id_fkey";
            columns: ["ant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_rounds_ant_id_fkey";
            columns: ["ant_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_rounds_pickup_point_id_fkey";
            columns: ["pickup_point_id"];
            isOneToOne: false;
            referencedRelation: "pickup_points";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_rounds_store_id_fkey";
            columns: ["store_id"];
            isOneToOne: false;
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      pickup_points: {
        Row: {
          area: string;
          hint: string;
          id: string;
          is_example: boolean;
          map_x: number;
          map_y: number;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          area?: string;
          hint?: string;
          id: string;
          is_example?: boolean;
          map_x?: number;
          map_y?: number;
          name: string;
        };
        Update: {
          area?: string;
          hint?: string;
          id?: string;
          is_example?: boolean;
          map_x?: number;
          map_y?: number;
          name?: string;
        };
        Relationships: [];
      };
      profile_reviews: {
        Row: {
          at: string;
          comment: string;
          from_id: string;
          id: string;
          rating: number;
          tags: string[];
          to_id: string;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          comment?: string;
          from_id: string;
          id?: string;
          rating: number;
          tags?: string[];
          to_id: string;
        };
        Update: {
          at?: string;
          comment?: string;
          from_id?: string;
          id?: string;
          rating?: number;
          tags?: string[];
          to_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profile_reviews_from_id_fkey";
            columns: ["from_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profile_reviews_from_id_fkey";
            columns: ["from_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profile_reviews_to_id_fkey";
            columns: ["to_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profile_reviews_to_id_fkey";
            columns: ["to_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          ant_jobs_done: number;
          avatar: string | null;
          bio: string | null;
          faculty: string;
          id: string;
          is_admin: boolean;
          joined_at: string;
          name: string;
          rating: number;
          requests_done: number;
          review_count: number;
          tone: string;
          verified: boolean;
          year: number | null;
        };
        ComputedFields: never;
        Insert: {
          ant_jobs_done?: number;
          avatar?: string | null;
          bio?: string | null;
          faculty?: string;
          id: string;
          is_admin?: boolean;
          joined_at?: string;
          name: string;
          rating?: number;
          requests_done?: number;
          review_count?: number;
          tone?: string;
          verified?: boolean;
          year?: number | null;
        };
        Update: {
          ant_jobs_done?: number;
          avatar?: string | null;
          bio?: string | null;
          faculty?: string;
          id?: string;
          is_admin?: boolean;
          joined_at?: string;
          name?: string;
          rating?: number;
          requests_done?: number;
          review_count?: number;
          tone?: string;
          verified?: boolean;
          year?: number | null;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          at: string;
          detail: string;
          id: string;
          reason: string;
          reporter_id: string;
          status: string;
          target_id: string;
          target_type: string;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          detail?: string;
          id?: string;
          reason: string;
          reporter_id: string;
          status?: string;
          target_id: string;
          target_type: string;
        };
        Update: {
          at?: string;
          detail?: string;
          id?: string;
          reason?: string;
          reporter_id?: string;
          status?: string;
          target_id?: string;
          target_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      reviews: {
        Row: {
          at: string;
          comment: string;
          from_id: string;
          id: string;
          rating: number;
          task_id: string;
          to_id: string;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          comment?: string;
          from_id: string;
          id?: string;
          rating: number;
          task_id: string;
          to_id: string;
        };
        Update: {
          at?: string;
          comment?: string;
          from_id?: string;
          id?: string;
          rating?: number;
          task_id?: string;
          to_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_from_id_fkey";
            columns: ["from_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_from_id_fkey";
            columns: ["from_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "task_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_to_id_fkey";
            columns: ["to_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_to_id_fkey";
            columns: ["to_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      runner_changes: {
        Row: {
          ant_id: string;
          at: string;
          by: string;
          id: number;
          note: string | null;
          reason: string;
          task_id: string;
        };
        ComputedFields: never;
        Insert: {
          ant_id: string;
          at?: string;
          by: string;
          id?: never;
          note?: string | null;
          reason: string;
          task_id: string;
        };
        Update: {
          ant_id?: string;
          at?: string;
          by?: string;
          id?: never;
          note?: string | null;
          reason?: string;
          task_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "runner_changes_ant_id_fkey";
            columns: ["ant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "runner_changes_ant_id_fkey";
            columns: ["ant_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "runner_changes_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "task_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "runner_changes_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      service_requests: {
        Row: {
          accepted_offer_id: string | null;
          budget: number | null;
          category: string;
          created_at: string;
          detail: string;
          expires_at: string;
          id: string;
          moderation: NonNullable<Json>;
          opened_at: string | null;
          place_label: string;
          place_point_id: string | null;
          requester_id: string;
          status: string;
          task_id: string | null;
          title: string;
          urgency: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_offer_id?: string | null;
          budget?: number | null;
          category: string;
          created_at?: string;
          detail?: string;
          expires_at: string;
          id?: string;
          moderation?: NonNullable<Json>;
          opened_at?: string | null;
          place_label: string;
          place_point_id?: string | null;
          requester_id: string;
          status?: string;
          task_id?: string | null;
          title: string;
          urgency: string;
        };
        Update: {
          accepted_offer_id?: string | null;
          budget?: number | null;
          category?: string;
          created_at?: string;
          detail?: string;
          expires_at?: string;
          id?: string;
          moderation?: NonNullable<Json>;
          opened_at?: string | null;
          place_label?: string;
          place_point_id?: string | null;
          requester_id?: string;
          status?: string;
          task_id?: string | null;
          title?: string;
          urgency?: string;
        };
        Relationships: [
          {
            foreignKeyName: "requests_offer_fk";
            columns: ["accepted_offer_id"];
            isOneToOne: false;
            referencedRelation: "offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_requests_place_point_id_fkey";
            columns: ["place_point_id"];
            isOneToOne: false;
            referencedRelation: "pickup_points";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_requests_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_requests_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_requests_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "task_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_requests_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      storefronts: {
        Row: {
          banner_image: string | null;
          base_followers: number;
          headline: string;
          pinned_ids: string[];
          sections: NonNullable<Json>;
          theme: string;
          updated_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          banner_image?: string | null;
          base_followers?: number;
          headline?: string;
          pinned_ids?: string[];
          sections?: NonNullable<Json>;
          theme?: string;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          banner_image?: string | null;
          base_followers?: number;
          headline?: string;
          pinned_ids?: string[];
          sections?: NonNullable<Json>;
          theme?: string;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "storefronts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "storefronts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      stores: {
        Row: {
          allergens: string | null;
          category: string;
          created_at: string;
          delivery: string | null;
          distance_m: number;
          eta_min: number;
          fee: number;
          homemade: boolean;
          id: string;
          is_example: boolean;
          is_open: boolean;
          location: string;
          name: string;
          open_hours: string;
          owner_id: string | null;
          pickup_point_id: string | null;
          preorder: boolean;
          rating: number;
          rating_count: number;
          tagline: string;
          tone: string;
        };
        ComputedFields: never;
        Insert: {
          allergens?: string | null;
          category: string;
          created_at?: string;
          delivery?: string | null;
          distance_m?: number;
          eta_min?: number;
          fee?: number;
          homemade?: boolean;
          id?: string;
          is_example?: boolean;
          is_open?: boolean;
          location?: string;
          name: string;
          open_hours?: string;
          owner_id?: string | null;
          pickup_point_id?: string | null;
          preorder?: boolean;
          rating?: number;
          rating_count?: number;
          tagline?: string;
          tone?: string;
        };
        Update: {
          allergens?: string | null;
          category?: string;
          created_at?: string;
          delivery?: string | null;
          distance_m?: number;
          eta_min?: number;
          fee?: number;
          homemade?: boolean;
          id?: string;
          is_example?: boolean;
          is_open?: boolean;
          location?: string;
          name?: string;
          open_hours?: string;
          owner_id?: string | null;
          pickup_point_id?: string | null;
          preorder?: boolean;
          rating?: number;
          rating_count?: number;
          tagline?: string;
          tone?: string;
        };
        Relationships: [
          {
            foreignKeyName: "stores_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stores_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: true;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stores_pickup_point_id_fkey";
            columns: ["pickup_point_id"];
            isOneToOne: false;
            referencedRelation: "pickup_points";
            referencedColumns: ["id"];
          },
        ];
      };
      task_events: {
        Row: {
          at: string;
          id: number;
          status: string;
          task_id: string;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          id?: never;
          status: string;
          task_id: string;
        };
        Update: {
          at?: string;
          id?: never;
          status?: string;
          task_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_events_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "task_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_events_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      task_items: {
        Row: {
          detail: string | null;
          id: number;
          menu_item_id: string | null;
          name: string;
          position: number;
          price: number;
          qty: number;
          task_id: string;
        };
        ComputedFields: never;
        Insert: {
          detail?: string | null;
          id?: never;
          menu_item_id?: string | null;
          name: string;
          position: number;
          price: number;
          qty: number;
          task_id: string;
        };
        Update: {
          detail?: string | null;
          id?: never;
          menu_item_id?: string | null;
          name?: string;
          position?: number;
          price?: number;
          qty?: number;
          task_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_items_menu_item_id_fkey";
            columns: ["menu_item_id"];
            isOneToOne: false;
            referencedRelation: "menu_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_items_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "task_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_items_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      task_private: {
        Row: {
          contact_phone: string;
          dropoff_detail: string | null;
          task_id: string;
        };
        ComputedFields: never;
        Insert: {
          contact_phone?: string;
          dropoff_detail?: string | null;
          task_id: string;
        };
        Update: {
          contact_phone?: string;
          dropoff_detail?: string | null;
          task_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_private_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: true;
            referencedRelation: "task_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_private_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: true;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          ant_id: string | null;
          closed_reason: string | null;
          created_at: string;
          dropoff_label: string;
          dropoff_point_id: string | null;
          eta_min: number | null;
          expires_at: string | null;
          fee: number;
          gift: Json | null;
          handoff_photo: string | null;
          id: string;
          items_total: number;
          kind: string;
          laundry: Json | null;
          library: Json | null;
          listing_id: string | null;
          note: string | null;
          offer_id: string | null;
          parcel: Json | null;
          pickup_label: string;
          pickup_point_id: string | null;
          request_id: string | null;
          requester_id: string;
          round_id: string | null;
          status: string;
          store_id: string | null;
          thread_id: string | null;
          title: string;
          total: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          ant_id?: string | null;
          closed_reason?: string | null;
          created_at?: string;
          dropoff_label: string;
          dropoff_point_id?: string | null;
          eta_min?: number | null;
          expires_at?: string | null;
          fee?: number;
          gift?: Json | null;
          handoff_photo?: string | null;
          id?: string;
          items_total?: number;
          kind: string;
          laundry?: Json | null;
          library?: Json | null;
          listing_id?: string | null;
          note?: string | null;
          offer_id?: string | null;
          parcel?: Json | null;
          pickup_label: string;
          pickup_point_id?: string | null;
          request_id?: string | null;
          requester_id: string;
          round_id?: string | null;
          status?: string;
          store_id?: string | null;
          thread_id?: string | null;
          title: string;
          total?: never;
          updated_at?: string;
        };
        Update: {
          ant_id?: string | null;
          closed_reason?: string | null;
          created_at?: string;
          dropoff_label?: string;
          dropoff_point_id?: string | null;
          eta_min?: number | null;
          expires_at?: string | null;
          fee?: number;
          gift?: Json | null;
          handoff_photo?: string | null;
          id?: string;
          items_total?: number;
          kind?: string;
          laundry?: Json | null;
          library?: Json | null;
          listing_id?: string | null;
          note?: string | null;
          offer_id?: string | null;
          parcel?: Json | null;
          pickup_label?: string;
          pickup_point_id?: string | null;
          request_id?: string | null;
          requester_id?: string;
          round_id?: string | null;
          status?: string;
          store_id?: string | null;
          thread_id?: string | null;
          title?: string;
          total?: never;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_ant_id_fkey";
            columns: ["ant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_ant_id_fkey";
            columns: ["ant_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_dropoff_point_id_fkey";
            columns: ["dropoff_point_id"];
            isOneToOne: false;
            referencedRelation: "pickup_points";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_listing_fk";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_offer_fk";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_pickup_point_id_fkey";
            columns: ["pickup_point_id"];
            isOneToOne: false;
            referencedRelation: "pickup_points";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_request_fk";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "service_requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_round_fk";
            columns: ["round_id"];
            isOneToOne: false;
            referencedRelation: "order_rounds";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_store_fk";
            columns: ["store_id"];
            isOneToOne: false;
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_thread_fk";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "chat_threads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_thread_fk";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "thread_view";
            referencedColumns: ["id"];
          },
        ];
      };
      thread_members: {
        Row: {
          last_read_at: string;
          thread_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          last_read_at?: string;
          thread_id: string;
          user_id: string;
        };
        Update: {
          last_read_at?: string;
          thread_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "thread_members_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "chat_threads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "thread_members_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "thread_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "thread_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "thread_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      user_blocks: {
        Row: {
          at: string;
          blocked_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          blocked_id: string;
          user_id: string;
        };
        Update: {
          at?: string;
          blocked_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey";
            columns: ["blocked_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_blocks_blocked_id_fkey";
            columns: ["blocked_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_blocks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_blocks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      user_prefs: {
        Row: {
          ant_online: boolean;
          evolution: Json | null;
          nicknames: NonNullable<Json>;
          pinned_thread_ids: string[];
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          ant_online?: boolean;
          evolution?: Json | null;
          nicknames?: NonNullable<Json>;
          pinned_thread_ids?: string[];
          role?: string;
          user_id: string;
        };
        Update: {
          ant_online?: boolean;
          evolution?: Json | null;
          nicknames?: NonNullable<Json>;
          pinned_thread_ids?: string[];
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_prefs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_prefs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      verification_requests: {
        Row: {
          doc_paths: string[];
          id: string;
          id_last4: string | null;
          kind: string;
          reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
          student_id: string | null;
          submitted_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          doc_paths?: string[];
          id?: string;
          id_last4?: string | null;
          kind: string;
          reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          student_id?: string | null;
          submitted_at?: string;
          user_id: string;
        };
        Update: {
          doc_paths?: string[];
          id?: string;
          id_last4?: string | null;
          kind?: string;
          reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          student_id?: string | null;
          submitted_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "verification_requests_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_requests_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_requests_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_requests_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
      wallet_entries: {
        Row: {
          amount: number;
          at: string;
          id: string;
          kind: string;
          label: string;
          task_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          at?: string;
          id?: string;
          kind: string;
          label: string;
          task_id: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          at?: string;
          id?: string;
          kind?: string;
          label?: string;
          task_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wallet_entries_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "task_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wallet_entries_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wallet_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wallet_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      task_view: {
        Row: {
          ant_id: string | null;
          closed_reason: string | null;
          contact_phone: string | null;
          created_at: string | null;
          dispute: Json | null;
          dropoff_detail: string | null;
          dropoff_label: string | null;
          dropoff_point_id: string | null;
          eta_min: number | null;
          expires_at: string | null;
          fee: number | null;
          gift: Json | null;
          handoff_photo: string | null;
          id: string | null;
          items: Json | null;
          items_total: number | null;
          kind: string | null;
          laundry: Json | null;
          library: Json | null;
          listing_id: string | null;
          note: string | null;
          offer_id: string | null;
          parcel: Json | null;
          pickup_label: string | null;
          pickup_point_id: string | null;
          request_id: string | null;
          requester_id: string | null;
          review: Json | null;
          round_id: string | null;
          runner_history: Json | null;
          status: string | null;
          store_id: string | null;
          thread_id: string | null;
          timeline: Json | null;
          title: string | null;
          total: number | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "tasks_ant_id_fkey";
            columns: ["ant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_ant_id_fkey";
            columns: ["ant_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_dropoff_point_id_fkey";
            columns: ["dropoff_point_id"];
            isOneToOne: false;
            referencedRelation: "pickup_points";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_listing_fk";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_offer_fk";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_pickup_point_id_fkey";
            columns: ["pickup_point_id"];
            isOneToOne: false;
            referencedRelation: "pickup_points";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_request_fk";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "service_requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "user_summary_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_round_fk";
            columns: ["round_id"];
            isOneToOne: false;
            referencedRelation: "order_rounds";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_store_fk";
            columns: ["store_id"];
            isOneToOne: false;
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_thread_fk";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "chat_threads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_thread_fk";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "thread_view";
            referencedColumns: ["id"];
          },
        ];
      };
      thread_view: {
        Row: {
          created_at: string | null;
          id: string | null;
          last_at: string | null;
          last_message: string | null;
          listing_id: string | null;
          lost_found_id: string | null;
          participant_ids: string[] | null;
          request_id: string | null;
          task_id: string | null;
          title: string | null;
          unread: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string | null;
          last_at?: string | null;
          last_message?: string | null;
          listing_id?: string | null;
          lost_found_id?: string | null;
          participant_ids?: never;
          request_id?: string | null;
          task_id?: string | null;
          title?: string | null;
          unread?: never;
        };
        Update: {
          created_at?: string | null;
          id?: string | null;
          last_at?: string | null;
          last_message?: string | null;
          listing_id?: string | null;
          lost_found_id?: string | null;
          participant_ids?: never;
          request_id?: string | null;
          task_id?: string | null;
          title?: string | null;
          unread?: never;
        };
        Relationships: [
          {
            foreignKeyName: "chat_threads_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "service_requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_threads_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "task_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_threads_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "threads_listing_fk";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "threads_lostfound_fk";
            columns: ["lost_found_id"];
            isOneToOne: false;
            referencedRelation: "lost_found";
            referencedColumns: ["id"];
          },
        ];
      };
      user_summary_view: {
        Row: {
          ant_jobs_done: number | null;
          avatar: string | null;
          bio: string | null;
          faculty: string | null;
          id: string | null;
          joined_at: string | null;
          name: string | null;
          phone: string | null;
          rating: number | null;
          review_count: number | null;
          tone: string | null;
          verified: boolean | null;
          year: number | null;
        };
        ComputedFields: never;
        Insert: {
          ant_jobs_done?: number | null;
          avatar?: string | null;
          bio?: string | null;
          faculty?: string | null;
          id?: string | null;
          joined_at?: string | null;
          name?: string | null;
          phone?: string | null;
          rating?: number | null;
          review_count?: number | null;
          tone?: string | null;
          verified?: boolean | null;
          year?: number | null;
        };
        Update: {
          ant_jobs_done?: number | null;
          avatar?: string | null;
          bio?: string | null;
          faculty?: string | null;
          id?: string | null;
          joined_at?: string | null;
          name?: string | null;
          phone?: string | null;
          rating?: number | null;
          review_count?: number | null;
          tone?: string | null;
          verified?: boolean | null;
          year?: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      counterpart_phone: { Args: { p_user: string }; Returns: string };
      _apply_verification: {
        Args: {
          p_approve: boolean;
          p_reason: string;
          p_request: string;
          p_reviewer: string;
        };
        Returns: string[];
      };
      _cart_for_update: {
        Args: { p_user: string };
        Returns: {
          lines: NonNullable<Json>;
          pickup_point_id: string | null;
          round_id: string | null;
          store_id: string | null;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "carts";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      _demo_bot: { Args: { p_key: string }; Returns: string };
      _ensure_task_thread: { Args: { p_task: string }; Returns: string };
      _event: { Args: { p_status: string; p_task: string }; Returns: undefined };
      _followers_count: { Args: { p_user: string }; Returns: number };
      _goose_level: { Args: { p_count: number }; Returns: number };
      _hold_funds: { Args: { p_task: string }; Returns: undefined };
      _is_kmutt_email: { Args: { p_email: string }; Returns: boolean };
      _is_own_storage_ref: {
        Args: { p_bucket: string; p_ref: string; p_user: string };
        Returns: boolean;
      };
      _lock_offer: {
        Args: { p_offer: string };
        Returns: {
          ant_id: string;
          created_at: string;
          eta_min: number;
          id: string;
          message: string;
          price: number;
          request_id: string;
          status: string;
          thread_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "offers";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      _lock_request: {
        Args: { p_request: string };
        Returns: {
          accepted_offer_id: string | null;
          budget: number | null;
          category: string;
          created_at: string;
          detail: string;
          expires_at: string;
          id: string;
          moderation: NonNullable<Json>;
          opened_at: string | null;
          place_label: string;
          place_point_id: string | null;
          requester_id: string;
          status: string;
          task_id: string | null;
          title: string;
          urgency: string;
        };
        SetofOptions: {
          from: "*";
          to: "service_requests";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      _lock_task: {
        Args: { p_task: string };
        Returns: {
          ant_id: string | null;
          closed_reason: string | null;
          created_at: string;
          dropoff_label: string;
          dropoff_point_id: string | null;
          eta_min: number | null;
          expires_at: string | null;
          fee: number;
          gift: Json | null;
          handoff_photo: string | null;
          id: string;
          items_total: number;
          kind: string;
          laundry: Json | null;
          library: Json | null;
          listing_id: string | null;
          note: string | null;
          offer_id: string | null;
          parcel: Json | null;
          pickup_label: string;
          pickup_point_id: string | null;
          request_id: string | null;
          requester_id: string;
          round_id: string | null;
          status: string;
          store_id: string | null;
          thread_id: string | null;
          title: string;
          total: number | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "tasks";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      _my_item_ids: { Args: { p_user: string }; Returns: string[] };
      _notify: {
        Args: {
          p_body: string;
          p_href: string;
          p_kind?: string;
          p_title: string;
          p_user: string;
        };
        Returns: undefined;
      };
      _notify_admins_verification: {
        Args: { p_kind: string; p_user: string };
        Returns: undefined;
      };
      _notify_chat: {
        Args: { p_actor: string; p_body: string; p_thread: string };
        Returns: undefined;
      };
      _notify_followers: {
        Args: { p_href: string; p_seller: string; p_title: string };
        Returns: undefined;
      };
      _own_id_doc: {
        Args: { p_actor: string; p_missing: string; p_path: string };
        Returns: string;
      };
      _pick_sim_ant: { Args: { p_task: string }; Returns: string };
      _pricing: { Args: { p_key: string }; Returns: number };
      _push_message: {
        Args: {
          p_offer?: string;
          p_sender: string;
          p_text: string;
          p_thread: string;
        };
        Returns: undefined;
      };
      _refund_holds: { Args: { p_task: string }; Returns: undefined };
      _release_funds: { Args: { p_task: string }; Returns: undefined };
      _request_category_name: { Args: { p_category: string }; Returns: string };
      _request_thread: {
        Args: { p_ant: string; p_request: string };
        Returns: string;
      };
      _require: {
        Args: { p_actor: string; p_cap?: string };
        Returns: undefined;
      };
      _require_member: {
        Args: { p_actor: string; p_thread: string };
        Returns: undefined;
      };
      _resolve_options: {
        Args: {
          p_item: Omit<Database["public"]["Tables"]["menu_items"]["Row"], Database["public"]["Tables"]["menu_items"]["ComputedFields"]>;
          p_options: Json;
        };
        Returns: Json;
      };
      _runner_left: {
        Args: { p_by: string; p_note: string; p_reason: string; p_task: string };
        Returns: undefined;
      };
      _set_status: {
        Args: { p_status: string; p_task: string };
        Returns: undefined;
      };
      _squish: { Args: { p: string }; Returns: string };
      _sweep_expired: { Args: Record<PropertyKey, never>; Returns: boolean };
      _system_message: {
        Args: { p_text: string; p_thread: string };
        Returns: undefined;
      };
      _thai_id_valid: { Args: { p_id: string }; Returns: boolean };
      _thread_blocked: {
        Args: { p_actor: string; p_thread: string };
        Returns: boolean;
      };
      _urgency_minutes: { Args: { p_urgency: string }; Returns: number };
      _user_name: { Args: { p_user: string }; Returns: string };
      _voice_length: { Args: { p_sec: number }; Returns: string };
      _wait_minutes: { Args: { p_kind: string }; Returns: number };
      _wait_text: { Args: { p_minutes: number }; Returns: string };
      accept_job: {
        Args: { p_actor: string; p_task: string };
        Returns: undefined;
      };
      accept_offer: {
        Args: { p_actor: string; p_offer: string };
        Returns: string;
      };
      add_product: {
        Args: {
          p_actor: string;
          p_allergens?: string;
          p_description: string;
          p_name: string;
          p_price: number;
          p_stock: number;
        };
        Returns: string;
      };
      block_user: {
        Args: { p_actor: string; p_user: string };
        Returns: undefined;
      };
      bump_goose: {
        Args: { p_actor: string; p_by?: number; p_track: string };
        Returns: undefined;
      };
      can_request: { Args: { p_user: string }; Returns: boolean };
      can_run: { Args: { p_user: string }; Returns: boolean };
      can_sell: { Args: { p_user: string }; Returns: boolean };
      cancel_request: {
        Args: { p_actor: string; p_request: string };
        Returns: undefined;
      };
      cancel_task: {
        Args: { p_actor: string; p_task: string };
        Returns: undefined;
      };
      cart_add: {
        Args: {
          p_actor: string;
          p_item: string;
          p_note?: string;
          p_options?: Json;
          p_qty?: number;
          p_store: string;
        };
        Returns: Json;
      };
      cart_clear: { Args: { p_actor: string }; Returns: undefined };
      cart_set_pickup: {
        Args: { p_actor: string; p_point: string };
        Returns: undefined;
      };
      cart_set_round: {
        Args: { p_actor: string; p_round: string };
        Returns: undefined;
      };
      cart_update_qty: {
        Args: { p_actor: string; p_line: string; p_qty: number };
        Returns: undefined;
      };
      checkout_cart: {
        Args: { p_actor: string; p_note?: string };
        Returns: string;
      };
      clear_evolution: { Args: { p_actor: string }; Returns: undefined };
      create_activity: {
        Args: {
          p_actor: string;
          p_capacity: number;
          p_category: string;
          p_description?: string;
          p_place: string;
          p_start_at: string;
          p_title: string;
        };
        Returns: string;
      };
      create_listing: {
        Args: {
          p_actor: string;
          p_category: string;
          p_condition: string;
          p_description: string;
          p_pickup_point: string;
          p_price: number;
          p_title: string;
        };
        Returns: string;
      };
      create_lost_found: {
        Args: {
          p_actor: string;
          p_category?: string;
          p_description: string;
          p_place: string;
          p_title: string;
          p_type: string;
          p_valuable?: boolean;
        };
        Returns: string;
      };
      create_report: {
        Args: {
          p_actor: string;
          p_detail: string;
          p_reason: string;
          p_target_id: string;
          p_target_type: string;
        };
        Returns: string;
      };
      create_request: {
        Args: {
          p_actor: string;
          p_budget?: number;
          p_category: string;
          p_detail: string;
          p_place: Json;
          p_title: string;
          p_urgency: string;
        };
        Returns: string;
      };
      create_shop: {
        Args: {
          p_actor: string;
          p_allergens?: string;
          p_category: string;
          p_delivery: string;
          p_homemade: boolean;
          p_name: string;
          p_open_hours: string;
          p_pickup_point: string;
          p_preorder: boolean;
          p_tagline: string;
        };
        Returns: string;
      };
      create_task: {
        Args: {
          p_actor: string;
          p_dropoff: Json;
          p_fee?: number;
          p_gift?: Json;
          p_items?: Json;
          p_kind: string;
          p_laundry?: Json;
          p_library?: Json;
          p_listing_id?: string;
          p_note?: string;
          p_parcel?: Json;
          p_pickup: Json;
          p_title: string;
          p_wait_minutes?: number;
        };
        Returns: string;
      };
      decline_offer: {
        Args: { p_actor: string; p_offer: string };
        Returns: undefined;
      };
      deliver_job: {
        Args: { p_actor: string; p_photo?: string; p_task: string };
        Returns: undefined;
      };
      demo_approve_verification: { Args: { p_actor: string }; Returns: Json };
      demo_expire: {
        Args: { p_actor: string; p_id: string; p_type: string };
        Returns: undefined;
      };
      demo_runner_withdraw: {
        Args: { p_actor: string; p_task: string };
        Returns: undefined;
      };
      demo_seller_post_new: {
        Args: { p_actor: string; p_user: string };
        Returns: string;
      };
      demo_simulate_next: {
        Args: { p_actor: string; p_task: string };
        Returns: undefined;
      };
      demo_simulate_requester_accept: {
        Args: { p_actor: string; p_offer: string };
        Returns: string;
      };
      demo_simulate_shop_order: { Args: { p_actor: string }; Returns: string };
      demo_tick_request: {
        Args: { p_actor: string; p_request: string };
        Returns: undefined;
      };
      extend_request: {
        Args: { p_actor: string; p_request: string };
        Returns: undefined;
      };
      gen_id: { Args: { prefix: string }; Returns: string };
      has_offer_on: { Args: { p_request: string }; Returns: boolean };
      is_admin: { Args: { p_user: string }; Returns: boolean };
      is_blocked_between: { Args: { a: string; b: string }; Returns: boolean };
      is_thread_member: { Args: { p_thread: string }; Returns: boolean };
      join_activity: {
        Args: { p_activity: string; p_actor: string };
        Returns: undefined;
      };
      leave_activity: {
        Args: { p_activity: string; p_actor: string };
        Returns: undefined;
      };
      mark_all_notifications_read: {
        Args: { p_actor: string };
        Returns: undefined;
      };
      mark_thread_read: {
        Args: { p_actor: string; p_thread: string };
        Returns: undefined;
      };
      open_dispute: {
        Args: {
          p_actor: string;
          p_detail: string;
          p_reason: string;
          p_task: string;
        };
        Returns: undefined;
      };
      open_thread: {
        Args: {
          p_actor: string;
          p_listing_id?: string;
          p_lost_found_id?: string;
          p_title: string;
          p_user: string;
        };
        Returns: string;
      };
      owns_request: { Args: { p_request: string }; Returns: boolean };
      pay_task: {
        Args: { p_actor: string; p_task: string };
        Returns: undefined;
      };
      release_task: {
        Args: { p_actor: string; p_task: string };
        Returns: undefined;
      };
      remove_product: {
        Args: { p_actor: string; p_product: string };
        Returns: undefined;
      };
      replace_runner: {
        Args: { p_actor: string; p_task: string };
        Returns: undefined;
      };
      repost_task: {
        Args: { p_actor: string; p_task: string };
        Returns: undefined;
      };
      resolve_dispute: {
        Args: { p_actor: string; p_resolution: string; p_task: string };
        Returns: undefined;
      };
      resolve_lost_found: {
        Args: { p_actor: string; p_id: string };
        Returns: undefined;
      };
      review_verification: {
        Args: {
          p_actor: string;
          p_approve: boolean;
          p_reason?: string;
          p_request: string;
        };
        Returns: Json;
      };
      send_message: {
        Args: { p_actor: string; p_text: string; p_thread: string };
        Returns: undefined;
      };
      send_offer: {
        Args: {
          p_actor: string;
          p_eta_min: number;
          p_message: string;
          p_price: number;
          p_request: string;
        };
        Returns: string;
      };
      send_voice_message: {
        Args: {
          p_actor: string;
          p_duration: number;
          p_path?: string;
          p_thread: string;
        };
        Returns: undefined;
      };
      set_ant_online: {
        Args: { p_actor: string; p_online: boolean };
        Returns: undefined;
      };
      set_follow: {
        Args: { p_actor: string; p_follow: boolean; p_user: string };
        Returns: undefined;
      };
      set_my_avatar: {
        Args: { p_actor: string; p_avatar?: string };
        Returns: undefined;
      };
      set_nickname: {
        Args: { p_actor: string; p_nickname: string; p_user: string };
        Returns: undefined;
      };
      set_report_status: {
        Args: { p_actor: string; p_report: string; p_status: string };
        Returns: undefined;
      };
      set_role: {
        Args: { p_actor: string; p_role: string };
        Returns: undefined;
      };
      set_thread_pinned: {
        Args: { p_actor: string; p_pinned: boolean; p_thread: string };
        Returns: undefined;
      };
      start_job: {
        Args: { p_actor: string; p_task: string };
        Returns: undefined;
      };
      submit_id_card: {
        Args: {
          p_actor: string;
          p_card_path: string;
          p_consent: boolean;
          p_id_number: string;
          p_selfie_path: string;
        };
        Returns: string;
      };
      submit_profile_review: {
        Args: {
          p_actor: string;
          p_comment: string;
          p_rating: number;
          p_tags?: string[];
          p_user: string;
        };
        Returns: undefined;
      };
      submit_review: {
        Args: {
          p_actor: string;
          p_comment?: string;
          p_rating: number;
          p_task: string;
        };
        Returns: undefined;
      };
      submit_student_card: {
        Args: { p_actor: string; p_doc_path: string; p_student_id: string };
        Returns: string;
      };
      sweep_expired: { Args: { p_actor: string }; Returns: boolean };
      unblock_user: {
        Args: { p_actor: string; p_user: string };
        Returns: undefined;
      };
      update_product: {
        Args: { p_actor: string; p_patch: Json; p_product: string };
        Returns: undefined;
      };
      update_shop: {
        Args: { p_actor: string; p_patch: Json };
        Returns: undefined;
      };
      update_storefront: {
        Args: {
          p_actor: string;
          p_banner_image?: string;
          p_bio?: string;
          p_headline?: string;
          p_pinned_ids?: string[];
          p_sections?: Json;
          p_theme: string;
        };
        Returns: undefined;
      };
      withdraw_job: {
        Args: {
          p_actor: string;
          p_note?: string;
          p_reason: string;
          p_task: string;
        };
        Returns: undefined;
      };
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
  DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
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
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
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
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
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
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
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
  PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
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
