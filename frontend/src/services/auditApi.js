import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractApiError(error) {
  if (error?.response?.data?.detail) {
    const detail = error.response.data.detail;
    return typeof detail === 'string' ? detail : JSON.stringify(detail);
  }
  if (error?.code === 'ECONNABORTED') {
    return 'Request timed out while communicating with the audit server.';
  }
  if (!error?.response) {
    return 'Audit backend server is currently unreachable. Start the backend server on port 8000 to run live scans.';
  }
  return `Server responded with status ${error.response.status}.`;
}

export async function startAudit(url) {
  const response = await apiClient.post('/audit/scan', { url });
  return response.data;
}

export async function getAuditStatus(scanId) {
  const response = await apiClient.get(`/audit/${encodeURIComponent(scanId)}`);
  return response.data;
}

export async function getAuditReport(scanId) {
  const response = await apiClient.get(`/audit/${encodeURIComponent(scanId)}/report`);
  return response.data;
}

export function getAuditPdfUrl(scanId) {
  return `${API_BASE_URL}/audit/${encodeURIComponent(scanId)}/pdf`;
}

export function getAuditJsonUrl(scanId) {
  return `${API_BASE_URL}/audit/${encodeURIComponent(scanId)}/export?format=json`;
}

export async function emailAuditReport(scanId, recipientEmail) {
  const response = await apiClient.post(`/audit/${encodeURIComponent(scanId)}/email`, {
    recipient_email: recipientEmail,
  });
  return response.data;
}

export const LAST_SCAN_STORAGE_KEY = 'clarify_last_scan_id';
