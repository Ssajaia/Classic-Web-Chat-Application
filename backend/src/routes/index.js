const router = require('express').Router();
const auth = require('../controllers/auth');
const friends = require('../controllers/friends');
const rooms = require('../controllers/rooms');
const messages = require('../controllers/messages');
const attachmentsCtrl = require('../controllers/attachments');
const { requireAuth } = require('../middleware/auth');

// ─── Auth ─────────────────────────────────────────────────────────────────────
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.post('/auth/logout', requireAuth, auth.logout);
router.get('/auth/me', requireAuth, auth.me);
router.put('/auth/password', requireAuth, auth.changePassword);
router.delete('/auth/account', requireAuth, auth.deleteAccount);
router.get('/auth/sessions', requireAuth, auth.getSessions);
router.delete('/auth/sessions/:sid', requireAuth, auth.revokeSession);

// ─── Friends ──────────────────────────────────────────────────────────────────
router.get('/friends', requireAuth, friends.listFriends);
router.get('/friends/requests', requireAuth, friends.listRequests);
router.post('/friends/request', requireAuth, friends.sendRequest);
router.put('/friends/request/:id', requireAuth, friends.respondRequest);
router.delete('/friends/:userId', requireAuth, friends.removeFriend);
router.get('/friends/banned', requireAuth, friends.listBanned);
router.post('/friends/ban/:userId', requireAuth, friends.banUser);
router.delete('/friends/ban/:userId', requireAuth, friends.unbanUser);

// ─── Rooms ────────────────────────────────────────────────────────────────────
router.get('/rooms', requireAuth, rooms.listPublicRooms);
router.get('/rooms/my', requireAuth, rooms.getMyRooms);
router.get('/rooms/invites', requireAuth, rooms.getMyInvites);
router.post('/rooms', requireAuth, rooms.createRoom);
router.get('/rooms/:id', requireAuth, rooms.getRoom);
router.delete('/rooms/:id', requireAuth, rooms.deleteRoom);
router.post('/rooms/:id/join', requireAuth, rooms.joinRoom);
router.post('/rooms/:id/leave', requireAuth, rooms.leaveRoom);
router.get('/rooms/:id/members', requireAuth, rooms.getRoomMembers);
router.delete('/rooms/:id/members/:userId', requireAuth, rooms.removeMember);
router.post('/rooms/:id/unban/:userId', requireAuth, rooms.unbanMember);
router.put('/rooms/:id/members/:userId/role', requireAuth, rooms.setAdminRole);
router.post('/rooms/:id/invite', requireAuth, rooms.inviteUser);
router.post('/rooms/:id/invite/accept', requireAuth, rooms.acceptInvite);

// ─── Messages ─────────────────────────────────────────────────────────────────
router.get('/rooms/:id/messages', requireAuth, messages.getRoomMessages);
router.post('/rooms/:id/messages', requireAuth, messages.sendRoomMessage);
router.get('/dm/:userId/messages', requireAuth, messages.getDmMessages);
router.post('/dm/:userId/messages', requireAuth, messages.sendDmMessage);
router.put('/messages/:msgId', requireAuth, messages.editMessage);
router.delete('/messages/:msgId', requireAuth, messages.deleteMessage);

// ─── Attachments ──────────────────────────────────────────────────────────────
router.post('/attachments', requireAuth, attachmentsCtrl.upload.single('file'), attachmentsCtrl.uploadFile);
router.get('/attachments/:id', requireAuth, attachmentsCtrl.serveFile);

module.exports = router;
