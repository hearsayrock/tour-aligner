import { StyleSheet, Text, View } from 'react-native';
import { splitChatAction, type ChatMessage } from '../../../src/lib/chat-message';
import { formatChatClusterTime, formatChatDateDivider, isSameCalendarDay } from '../../../src/lib/contact';
import { cardRadius, colors, fieldRadius, spacing, typeSizes } from '../lib/theme';
import { s } from './controls';

export function ChatMessageRow({ message, previous }: { message: ChatMessage; previous?: ChatMessage }) {
  const newDay = !previous || !isSameCalendarDay(message.created_at, previous.created_at);
  const showSender = newDay || previous?.system || previous?.own !== message.own || previous?.sender !== message.sender;
  const action = message.system ? splitChatAction(message.body) : null;
  return <View style={styles.row}>
    {newDay && <Text style={[styles.caption, styles.date]}>{formatChatDateDivider(message.created_at)}</Text>}
    {action ? <View style={styles.action}>
      <Text style={[s.text, styles.actionTitle]}>{action.title}</Text>
      {!!action.note && <View style={styles.note}>
        <Text style={[styles.caption, styles.noteLabel]}>Note</Text>
        <Text style={s.text}>{action.note}</Text>
      </View>}
    </View> : <View style={message.own ? styles.outgoing : styles.incoming}>
      {showSender && <Text style={styles.caption}>{message.own ? 'You' : message.sender}</Text>}
      <View style={[styles.bubble, message.own ? styles.ownBubble : styles.partnerBubble]}>
        <Text style={[s.text, message.own && styles.ownText]}>{message.body}</Text>
        <Text style={[styles.caption, styles.time, message.own && styles.ownTime]}>{formatChatClusterTime(message.created_at)}</Text>
      </View>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  row: { paddingVertical: spacing['space-1'] },
  outgoing: { alignItems: 'flex-end', gap: spacing['space-1'] },
  incoming: { alignItems: 'flex-start', gap: spacing['space-1'] },
  bubble: { maxWidth: '86%', borderRadius: cardRadius, paddingHorizontal: spacing['space-3'], paddingVertical: spacing['space-2'] },
  ownBubble: { backgroundColor: colors.ink, borderBottomRightRadius: fieldRadius },
  partnerBubble: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: fieldRadius },
  ownText: { color: colors.surface },
  caption: { fontFamily: 'Figtree_400Regular', color: colors['text-secondary'], fontSize: typeSizes.caption },
  time: { alignSelf: 'flex-end', marginTop: spacing['space-1'] },
  ownTime: { color: colors['border-strong'] },
  date: { textAlign: 'center', paddingVertical: spacing['space-2'] },
  action: { alignSelf: 'center', width: '95%', borderRadius: fieldRadius, backgroundColor: colors['surface-2'],
    paddingHorizontal: spacing['space-3'], paddingVertical: spacing['space-2'] },
  actionTitle: { fontFamily: 'Figtree_700Bold', textAlign: 'center' },
  note: { marginTop: spacing['space-2'], borderTopWidth: 1, borderColor: colors.border, paddingTop: spacing['space-2'], gap: spacing['space-1'] },
  noteLabel: { fontFamily: 'Figtree_700Bold' },
});
