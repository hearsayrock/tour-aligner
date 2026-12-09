import assert from 'node:assert/strict';
import test from 'node:test';
import { groupRooms } from '../lib/show-list.ts';

test('the next active booking comes first, including today, independent of message activity', () => {
  const show = (id, date, startTime, extra = {}) => ({
    id, date, startTime, title: id, venueName: 'Venue', status: 'active', canChat: true, unread: false, ...extra,
  });
  const rooms = [
    show('oldest', '2026-12-01', '19:00', { unread: true }),
    show('tomorrow', '2026-12-10', '18:00'),
    show('invite', '2026-12-09', '12:00', { canChat: false }),
    show('cancelled', '2026-12-09', '10:00', { status: 'cancelled' }),
    show('tonight', '2026-12-09', '21:00'),
    show('recent', '2026-12-08', '19:00'),
    show('next', '2026-12-09', '18:00', { unread: true }),
  ];
  const sections = groupRooms(rooms, '2026-12-09');
  assert.deepEqual(sections.map(section => section.rooms.map(room => room.id)), [
    ['next'], ['tonight', 'tomorrow'], ['invite'], ['cancelled'], ['recent', 'oldest'],
  ]);
  assert.equal(sections[0].rooms[0].unread, true);
  assert.equal(sections[2].rooms[0].canChat, false);
});
