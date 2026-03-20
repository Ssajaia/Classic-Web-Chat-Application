import api from './client';

// ─── Rooms ────────────────────────────────────────────────────────────────────
export const getPublicRooms = (search) => api.get('/rooms', { params: { search } }).then(r => r.data);
export const getMyRooms = () => api.get('/rooms/my').then(r => r.data);
export const getMyInvites = () => api.get('/rooms/invites').then(r => r.data);
export const createRoom = (data) => api.post('/rooms', data).then(r => r.data);
export const getRoom = (id) => api.get(`/rooms/${id}`).then(r => r.data);
export const deleteRoom = (id) => api.delete(`/rooms/${id}`).then(r => r.data);
export const joinRoom = (id) => api.post(`/rooms/${id}/join`).then(r => r.data);
export const leaveRoom = (id) => api.post(`/rooms/${id}/leave`).then(r => r.data);
export const getRoomMembers = (id) => api.get(`/rooms/${id}/members`).then(r => r.data);
export const removeMember = (roomId, userId) => api.delete(`/rooms/${roomId}/members/${userId}`).then(r => r.data);
export const unbanMember = (roomId, userId) => api.post(`/rooms/${roomId}/unban/${userId}`).then(r => r.data);
export const setMemberRole = (roomId, userId, role) => api.put(`/rooms/${roomId}/members/${userId}/role`, { role }).then(r => r.data);
export const inviteToRoom = (roomId, username) => api.post(`/rooms/${roomId}/invite`, { username }).then(r => r.data);
export const acceptInvite = (roomId) => api.post(`/rooms/${roomId}/invite/accept`).then(r => r.data);

// ─── Messages ─────────────────────────────────────────────────────────────────
export const getRoomMessages = (roomId, before) => api.get(`/rooms/${roomId}/messages`, { params: { before } }).then(r => r.data);
export const sendRoomMessage = (roomId, data) => api.post(`/rooms/${roomId}/messages`, data).then(r => r.data);
export const getDmMessages = (userId, before) => api.get(`/dm/${userId}/messages`, { params: { before } }).then(r => r.data);
export const sendDmMessage = (userId, data) => api.post(`/dm/${userId}/messages`, data).then(r => r.data);
export const editMessage = (msgId, content) => api.put(`/messages/${msgId}`, { content }).then(r => r.data);
export const deleteMessage = (msgId) => api.delete(`/messages/${msgId}`).then(r => r.data);

// ─── Friends ──────────────────────────────────────────────────────────────────
export const getFriends = () => api.get('/friends').then(r => r.data);
export const getFriendRequests = () => api.get('/friends/requests').then(r => r.data);
export const sendFriendRequest = (username) => api.post('/friends/request', { username }).then(r => r.data);
export const respondFriendRequest = (id, action) => api.put(`/friends/request/${id}`, { action }).then(r => r.data);
export const removeFriend = (userId) => api.delete(`/friends/${userId}`).then(r => r.data);
export const getBanned = () => api.get('/friends/banned').then(r => r.data);
export const banUser = (userId) => api.post(`/friends/ban/${userId}`).then(r => r.data);
export const unbanUser = (userId) => api.delete(`/friends/ban/${userId}`).then(r => r.data);

// ─── Attachments ──────────────────────────────────────────────────────────────
export const uploadAttachment = (file, comment) => {
  const form = new FormData();
  form.append('file', file);
  if (comment) form.append('comment', comment);
  return api.post('/attachments', form).then(r => r.data);
};
export const getAttachmentUrl = (id) => `/api/attachments/${id}`;
