import { View, Text, StyleSheet } from 'react-native';

// Consistent set of avatar colors derived from username hash
const AVATAR_COLORS = [
  '#6c63ff', // purple
  '#ff6584', // pink
  '#43b89c', // teal
  '#f0932b', // orange
  '#6ab04c', // green
  '#eb4d4b', // red
  '#4834d4', // indigo
  '#be2edd', // violet
  '#00b894', // mint
  '#e17055', // salmon
  '#0984e3', // blue
  '#fdcb6e', // yellow
];

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
    hash |= 0; // convert to 32-bit integer
  }
  return Math.abs(hash);
}

function getAvatarColor(username: string): string {
  const index = hashCode(username) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface AvatarProps {
  name: string;
  username: string;
  size?: number;
  fontSize?: number;
}

export default function Avatar({ name, username, size = 44, fontSize }: AvatarProps) {
  const color = getAvatarColor(username || name);
  const initials = getInitials(name || username || '?');
  const computedFontSize = fontSize ?? Math.round(size * 0.38);

  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
      ]}
    >
      <Text style={[styles.initials, { fontSize: computedFontSize }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: '#ffffff',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
