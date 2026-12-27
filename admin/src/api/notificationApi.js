import apiClient from './apiClient';

export const listNotifications = (params = {}) => apiClient.get('/notifications', { params });
export const getUnreadCount = () => apiClient.get('/notifications/unread-count');
export const markNotificationRead = (id) => apiClient.patch(`/notifications/${id}/read`);
export const markAllNotificationsRead = () => apiClient.patch('/notifications/read-all');
// Web Push (system notifications on this device)
export const getPushPublicKey = () => apiClient.get('/notifications/push/public-key');
export const subscribePush = (subscription) => apiClient.post('/notifications/push/subscribe', { subscription });
export const unsubscribePush = (endpoint) => apiClient.post('/notifications/push/unsubscribe', { endpoint });
export const sendPushTest = (endpoint) => apiClient.post('/notifications/push/test', { endpoint });
