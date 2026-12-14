import { ApiError, apiRequest } from './client.js';

async function getData(path) {
  const response = await apiRequest(path);
  if (!response?.success || response.data === undefined) {
    throw new ApiError('The IntelliMock server returned an invalid portal response.', {
      code: 'INVALID_RESPONSE',
      details: response,
    });
  }
  return response.data;
}

export async function getPortalBooks() {
  return getData('/api/books?limit=100');
}

export async function getPortalBook(slug) {
  return getData(`/api/books/${encodeURIComponent(slug)}`);
}

export async function getPortalNode(type, id) {
  const routeByType = {
    role: 'roles',
    'sub-role': 'sub-roles',
    specialization: 'specializations',
    topic: 'topics',
  };
  const route = routeByType[type];
  if (!route) throw new TypeError('Unknown portal hierarchy type.');
  return getData(`/api/${route}/${encodeURIComponent(id)}`);
}

export async function getPortalQuestions({ specializationId, topicId }) {
  const path = specializationId
    ? `/api/specializations/${encodeURIComponent(specializationId)}/questions`
    : `/api/questions?topicId=${encodeURIComponent(topicId)}`;
  const response = await apiRequest(path);
  if (!response?.success || !Array.isArray(response.data)) {
    throw new ApiError('The IntelliMock server returned an invalid question response.', {
      code: 'INVALID_RESPONSE',
      details: response,
    });
  }
  return response.data;
}
