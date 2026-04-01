import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { getLanguageFlag } from '@/constants/languages';
import Avatar from '@/components/Avatar';

interface ConversationItem {
  id: string;
  last_message: string | null;
  last_message_at: string;
  other_user: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    preferred_language: string;
  };
}

function formatTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } else if (diffDays === 1) {
    return 'Yesterday';
  } else if (diffDays < 7) {
    return date.toLocaleDateString([], { weekday: 'short' });
  } else {
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
}

export default function ChatsScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchConversations = useCallback(async () => {
    if (!user) return;

    const { data: participantRows, error } = await supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', user.id);

    if (error || !participantRows?.length) {
      setLoading(false);
      setRefreshing(false);
      setConversations([]);
      return;
    }

    const convIds = participantRows.map((r) => r.conversation_id);

    // Fetch conversations
    const { data: convs, error: convError } = await supabase
      .from('conversations')
      .select('id, last_message, last_message_at')
      .in('id', convIds)
      .order('last_message_at', { ascending: false });

    if (convError || !convs) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    // For each conversation, find the other participant
    const result: ConversationItem[] = [];
    for (const conv of convs) {
      const { data: participants } = await supabase
        .from('conversation_participants')
        .select('user_id')
        .eq('conversation_id', conv.id);

      const otherUserId = participants
        ?.map((p) => p.user_id)
        .find((id) => id !== user.id);

      if (!otherUserId) continue;

      const { data: otherProfile } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, preferred_language')
        .eq('id', otherUserId)
        .single();

      if (!otherProfile) continue;

      result.push({
        id: conv.id,
        last_message: conv.last_message,
        last_message_at: conv.last_message_at,
        other_user: otherProfile,
      });
    }

    setConversations(result);
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Real-time subscription for conversation updates
  useEffect(() => {
    if (!user) return;

    const subscription = supabase
      .channel('conversations-list')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations' },
        () => {
          fetchConversations();
        },
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        () => {
          fetchConversations();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [user, fetchConversations]);

  function renderConversationItem({ item }: { item: ConversationItem }) {
    return (
      <TouchableOpacity
        style={styles.chatItem}
        onPress={() => router.push(`/chat/${item.id}`)}
        activeOpacity={0.75}
      >
        <View style={styles.avatarContainer}>
          <Avatar
            name={item.other_user.display_name}
            username={item.other_user.username}
            size={52}
          />
          <View style={styles.langBadge}>
            <Text style={styles.langBadgeText}>
              {getLanguageFlag(item.other_user.preferred_language)}
            </Text>
          </View>
        </View>

        <View style={styles.chatInfo}>
          <View style={styles.chatInfoTop}>
            <Text style={styles.chatName} numberOfLines={1}>
              {item.other_user.display_name}
            </Text>
            <Text style={styles.chatTime}>{formatTime(item.last_message_at)}</Text>
          </View>
          <Text style={styles.chatLastMessage} numberOfLines={1}>
            {item.last_message ?? 'No messages yet'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>ChaTrans</Text>
        {profile && (
          <View style={styles.headerRight}>
            <Text style={styles.myLangFlag}>
              {getLanguageFlag(profile.preferred_language)}
            </Text>
          </View>
        )}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6c63ff" />
        </View>
      ) : conversations.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>💬</Text>
          <Text style={styles.emptyTitle}>No chats yet</Text>
          <Text style={styles.emptySubtitle}>
            Go to People tab to find contacts and start chatting
          </Text>
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          renderItem={renderConversationItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchConversations();
              }}
              tintColor="#6c63ff"
            />
          }
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/(tabs)/contacts')}
        activeOpacity={0.85}
      >
        <Text style={styles.fabIcon}>✏️</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f23',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a35',
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  myLangFlag: {
    fontSize: 24,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    color: '#8888aa',
    textAlign: 'center',
    lineHeight: 22,
  },
  listContent: {
    paddingVertical: 8,
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 14,
  },
  langBadge: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    backgroundColor: '#0f0f23',
    borderRadius: 10,
    padding: 1,
  },
  langBadgeText: {
    fontSize: 14,
  },
  chatInfo: {
    flex: 1,
    minWidth: 0,
  },
  chatInfoTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  chatName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
    flex: 1,
    marginRight: 8,
  },
  chatTime: {
    fontSize: 12,
    color: '#8888aa',
  },
  chatLastMessage: {
    fontSize: 14,
    color: '#8888aa',
  },
  separator: {
    height: 1,
    backgroundColor: '#1a1a35',
    marginLeft: 86,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#6c63ff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6c63ff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 8,
  },
  fabIcon: {
    fontSize: 22,
  },
});
