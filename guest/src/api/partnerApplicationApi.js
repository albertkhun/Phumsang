import apiClient from './apiClient';

export const submitApplication = (formData) =>
  apiClient.post('/partner-applications', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export const getMyApplications = () => apiClient.get('/partner-applications/my');
