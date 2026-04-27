import axios from 'axios';
import { Auth } from 'aws-amplify';

const BASE_URL = process.env.REACT_APP_API_BASE_URL;

async function authHeaders() {
  const session = await Auth.currentSession();
  const token = session.getIdToken().getJwtToken();
  return { Authorization: `Bearer ${token}` };
}

export async function fetchIncidents(filters = {}) {
  const headers = await authHeaders();
  const { data } = await axios.get(`${BASE_URL}/incidents`, { headers, params: filters });
  return data;
}

export async function fetchIncidentById(id) {
  const headers = await authHeaders();
  const { data } = await axios.get(`${BASE_URL}/incidents/${id}`, { headers });
  return data;
}

export async function createIncident(payload) {
  const headers = await authHeaders();
  const { data } = await axios.post(`${BASE_URL}/incidents`, payload, { headers });
  return data;
}

export async function updateIncident(id, payload) {
  const headers = await authHeaders();
  const { data } = await axios.put(`${BASE_URL}/incidents/${id}`, payload, { headers });
  return data;
}

export async function deleteIncident(id) {
  const headers = await authHeaders();
  await axios.delete(`${BASE_URL}/incidents/${id}`, { headers });
}

export async function getUploadUrl(incidentId, fileName, fileType) {
  const headers = await authHeaders();
  const { data } = await axios.post(
    `${BASE_URL}/incidents/${incidentId}/attachments`,
    { fileName, fileType },
    { headers }
  );
  return data;
}

export async function uploadFileToS3(uploadUrl, file) {
  await axios.put(uploadUrl, file, { headers: { 'Content-Type': file.type } });
}

export async function fetchStats() {
  const headers = await authHeaders();
  const { data } = await axios.get(`${BASE_URL}/stats`, { headers });
  return data;
}
