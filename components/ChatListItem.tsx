import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { getLanguageFlag } from '@/constants/languages';
import Avatar from '@/components/Avatar';

interface ChatListItemProps {
  conversationId: string;
  otherUser: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    preferred_language: string;
  };
  lastMessage: string | null;
  lastMessageAt: string;
  onPress: () => void;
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

export default function ChatListItem({
  otherUser,
  lastMessage,
  lastMessageAt,
  onPress,
}: ChatListItemProps) {
  return (
    <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.75}>
      <View style={styles.avatarContainer}>
        <Avatar
          name={otherUser.display_name}
          username={otherUser.username}
          size={52}
        />
        <View style={styles.langBadge}>
          <Text style={styles.langBadgeText}>
            {getLanguageFlag(otherUser.preferred_language)}
          </Text>
        </View>
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.name} numberOfLines={1}>
            {otherUser.display_name}
          </Text>
          <Text style={styles.time}>{formatTime(lastMessageAt)}</Text>
        </View>
        <Text style={styles.lastMessage} numberOfLines={1}>
          {lastMessage ?? 'No messages yet'}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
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
  content: {
    flex: 1,
    minWidth: 0,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
    flex: 1,
    marginRight: 8,
  },
  time: {
    fontSize: 12,
    color: '#8888aa',
  },
  lastMessage: {
    fontSize: 14,
    color: '#8888aa',
  },
});
