import apiClient from './apiClient';

export const submitApplication = (formData) =>
  apiClient.post('/partner-applications', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 2 * 60 * 1000, // photos on a slow connection
  });

export const getMyApplications = () => apiClient.get('/partner-applications/my');
