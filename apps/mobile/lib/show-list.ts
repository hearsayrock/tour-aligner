import type { Room } from './api';

export function groupRooms(rooms: Room[], today: string) {
  const ordered = [...rooms].sort((a, b) => a.date.localeCompare(b.date)
    || a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id));
  const upcoming = ordered.filter(room => room.canChat && room.status === 'active' && room.date >= today);
  return [
    { title: 'Next show', rooms: upcoming.slice(0, 1) },
    { title: 'Upcoming shows', rooms: upcoming.slice(1) },
    { title: 'Invitations', rooms: ordered.filter(room => !room.canChat) },
    { title: 'Other Backstages', rooms: ordered.filter(room => room.canChat && room.date >= today && room.status !== 'active') },
    { title: 'Past shows', rooms: ordered.filter(room => room.canChat && room.date < today).reverse() },
  ];
}
