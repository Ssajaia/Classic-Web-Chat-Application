import api from './client';

export const register = (data) => api.post('/auth/register', data).then(r => r.data);
export const login = (data) => api.post('/auth/login', data).then(r => r.data);
export const logout = () => api.post('/auth/logout').then(r => r.data);
export const getMe = () => api.get('/auth/me').then(r => r.data);
export const changePassword = (data) => api.put('/auth/password', data).then(r => r.data);
export const deleteAccount = (data) => api.delete('/auth/account', { data }).then(r => r.data);
export const getSessions = () => api.get('/auth/sessions').then(r => r.data);
export const revokeSession = (sid) => api.delete(`/auth/sessions/${sid}`).then(r => r.data);
