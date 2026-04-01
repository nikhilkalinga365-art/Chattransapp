-- Enable RLS
create extension if not exists "uuid-ossp";

create table profiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique not null,
  display_name text not null,
  avatar_url text,
  preferred_language text not null default 'en',
  language_name text not null default 'English',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table conversations (
  id uuid primary key default uuid_generate_v4(),
  created_at timestamptz default now(),
  last_message text,
  last_message_at timestamptz default now()
);

create table conversation_participants (
  conversation_id uuid references conversations on delete cascade,
  user_id uuid references profiles on delete cascade,
  joined_at timestamptz default now(),
  primary key (conversation_id, user_id)
);

create table messages (
  id uuid primary key default uuid_generate_v4(),
  conversation_id uuid references conversations on delete cascade,
  sender_id uuid references profiles on delete cascade,
  original_text text not null,
  original_language text not null,
  translations jsonb not null default '{}',
  created_at timestamptz default now()
);

-- RLS Policies
alter table profiles enable row level security;
alter table conversations enable row level security;
alter table conversation_participants enable row level security;
alter table messages enable row level security;

create policy "Users can view all profiles" on profiles for select using (true);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);
create policy "Users can insert own profile" on profiles for insert with check (auth.uid() = id);

create policy "Participants can view conversations" on conversations for select
  using (exists (select 1 from conversation_participants where conversation_id = id and user_id = auth.uid()));
create policy "Users can create conversations" on conversations for insert with check (true);
create policy "Participants can update conversations" on conversations for update
  using (exists (select 1 from conversation_participants where conversation_id = id and user_id = auth.uid()));

create policy "Participants can view participants" on conversation_participants for select
  using (exists (select 1 from conversation_participants cp where cp.conversation_id = conversation_id and cp.user_id = auth.uid()));
create policy "Users can join conversations" on conversation_participants for insert with check (true);

create policy "Participants can view messages" on messages for select
  using (exists (select 1 from conversation_participants where conversation_id = messages.conversation_id and user_id = auth.uid()));
create policy "Participants can send messages" on messages for insert
  with check (sender_id = auth.uid() and exists (select 1 from conversation_participants where conversation_id = messages.conversation_id and user_id = auth.uid()));
create policy "Sender can update message translations" on messages for update
  using (true);

-- Function to auto-create profile on signup
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into profiles (id, username, display_name, preferred_language, language_name)
  values (new.id, split_part(new.email, '@', 1), split_part(new.email, '@', 1), 'en', 'English');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();
