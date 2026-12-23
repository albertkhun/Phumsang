import apiClient from '../api/apiClient';

// Downloads an export (Excel/PDF) from an authenticated endpoint.
export async function downloadFile(path, params, filename) {
  const blob = await apiClient.get(path, { params, responseType: 'blob', timeout: 2 * 60 * 1000 }); // big exports take a while
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
