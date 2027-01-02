const authHeaders = (): Record<string, string> => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('wfw_token') ?? ''}`,
});

const authGetHeaders = (): Record<string, string> => ({
  'Authorization': `Bearer ${localStorage.getItem('wfw_token') ?? ''}`,
});

async function del(url: string) {
  const r = await fetch(url, { method: 'DELETE', headers: authGetHeaders() });
  if (r.status === 204) return null;
  return r.json();
}

function put(url: string, body: Record<string, unknown>) {
  return fetch(url, { method: 'PUT', headers: authHeaders(), body: JSON.stringify(body) }).then(r => r.json());
}

function post(url: string, body: unknown) {
  return fetch(url, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body) }).then(r => r.json());
}

function patch(url: string) {
  return fetch(url, { method: 'PATCH', headers: authGetHeaders() }).then(r => r.json());
}

function get(url: string) {
  return fetch(url, { headers: authGetHeaders() }).then(r => r.json());
}

async function getList(url: string): Promise<unknown[]> {
  try {
    const data = await get(url);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export const api = {
  getSettings: () => get('/api/settings'),
  updateSettings: (body: Record<string, unknown>) => put('/api/settings', body),

  getScores: () => getList('/api/scores'),
  addScore: (body: Record<string, unknown>) => post('/api/scores', body),
  updateScore: (id: number, body: Record<string, unknown>) => put(`/api/scores/${id}`, body),
  deleteScore: (id: number) => del(`/api/scores/${id}`),

  getStudySessions: () => getList('/api/study-sessions'),
  addStudySession: (body: Record<string, unknown>) => post('/api/study-sessions', body),
  deleteStudySession: (id: number) => del(`/api/study-sessions/${id}`),

  getPracticeLogs: () => getList('/api/practice-logs'),
  addPracticeLog: (body: Record<string, unknown>) => post('/api/practice-logs', body),
  deletePracticeLog: (id: number) => del(`/api/practice-logs/${id}`),

  getVocab: () => getList('/api/vocab'),
  addVocab: (body: Record<string, unknown>) => post('/api/vocab', body),
  bulkVocab: (words: Record<string, unknown>[]) => post('/api/vocab/bulk', { words }),
  toggleVocab: (id: number) => patch(`/api/vocab/${id}/toggle`),
  deleteVocab: (id: number) => del(`/api/vocab/${id}`),

  getAffirmations: () => getList('/api/affirmations'),
  addAffirmation: (body: Record<string, unknown>) => post('/api/affirmations', body),
  deleteAffirmation: (id: number) => del(`/api/affirmations/${id}`),

  getApplications: () => getList('/api/higher-study/applications'),
  addApplication: (body: Record<string, unknown>) => post('/api/higher-study/applications', body),
  updateApplication: (id: number, body: Record<string, unknown>) => put(`/api/higher-study/applications/${id}`, body),
  deleteApplication: (id: number) => del(`/api/higher-study/applications/${id}`),

  getOtherTestScores: () => getList('/api/higher-study/test-scores'),
  addOtherTestScore: (body: Record<string, unknown>) => post('/api/higher-study/test-scores', body),
  updateOtherTestScore: (id: number, body: Record<string, unknown>) => put(`/api/higher-study/test-scores/${id}`, body),
  deleteOtherTestScore: (id: number) => del(`/api/higher-study/test-scores/${id}`),

  getScholarships: () => getList('/api/higher-study/scholarships'),
  addScholarship: (body: Record<string, unknown>) => post('/api/higher-study/scholarships', body),
  updateScholarship: (id: number, body: Record<string, unknown>) => put(`/api/higher-study/scholarships/${id}`, body),
  deleteScholarship: (id: number) => del(`/api/higher-study/scholarships/${id}`),

  getTemplates: () => getList('/api/higher-study/templates'),
  addTemplate: (body: Record<string, unknown>) => post('/api/higher-study/templates', body),
  updateTemplate: (id: number, body: Record<string, unknown>) => put(`/api/higher-study/templates/${id}`, body),
  deleteTemplate: (id: number) => del(`/api/higher-study/templates/${id}`),

  getPlanningNotes: (section?: string) => getList(`/api/planning-notes${section ? `?section=${section}` : ''}`),
  addPlanningNote: (body: Record<string, unknown>) => post('/api/planning-notes', body),
  updatePlanningNote: (id: number, body: Record<string, unknown>) => put(`/api/planning-notes/${id}`, body),
  deletePlanningNote: (id: number) => del(`/api/planning-notes/${id}`),
  getSelfNotes: () => getList('/api/myself/notes'),
  addSelfNote: (body: Record<string, unknown>) => post('/api/myself/notes', body),
  updateSelfNote: (id: number, body: Record<string, unknown>) => put(`/api/myself/notes/${id}`, body),
  deleteSelfNote: (id: number) => del(`/api/myself/notes/${id}`),

  pgBoot: () => get('/api/pg/boot'),
  getPlan27: () => get('/api/plan2027'),
  savePlan27: (data: Record<string, unknown>) => put('/api/plan2027', { data }),
  pgSetPrefs: (body: Record<string, unknown>) => put('/api/pg/prefs', body),
  pgRange: (from: string, to: string) => get(`/api/pg/range?from=${from}&to=${to}`),
  pgAddTask: (body: Record<string, unknown>) => post('/api/pg/tasks', body),
  pgUpdateTask: (id: number, body: Record<string, unknown>) => put(`/api/pg/tasks/${id}`, body),
  pgDeleteTask: (id: number) => del(`/api/pg/tasks/${id}`),
  pgSetDay: (body: Record<string, unknown>) => put('/api/pg/day', body),
  pgAddHabit: (body: Record<string, unknown>) => post('/api/pg/habits', body),
  pgUpdateHabit: (id: number, body: Record<string, unknown>) => put(`/api/pg/habits/${id}`, body),
  pgDeleteHabit: (id: number) => del(`/api/pg/habits/${id}`),
  pgCheckHabit: (id: number, body: Record<string, unknown>) => put(`/api/pg/habits/${id}/check`, body),
  pgFin: (from: string, to: string) => get(`/api/pg/fin?from=${from}&to=${to}`),
  pgAddTx: (body: Record<string, unknown>) => post('/api/pg/fin/tx', body),
  pgUpdateTx: (id: number, body: Record<string, unknown>) => put(`/api/pg/fin/tx/${id}`, body),
  pgDeleteTx: (id: number) => del(`/api/pg/fin/tx/${id}`),
  pgAddFund: (body: Record<string, unknown>) => post('/api/pg/fin/funds', body),
  pgUpdateFund: (id: number, body: Record<string, unknown>) => put(`/api/pg/fin/funds/${id}`, body),
  pgDeleteFund: (id: number) => del(`/api/pg/fin/funds/${id}`),

  getLife: () => get('/api/life/data'),
  addLifeActivity: (body: Record<string, unknown>) => post('/api/life/activities', body),
  updateLifeActivity: (id: number, body: Record<string, unknown>) => put(`/api/life/activities/${id}`, body),
  deleteLifeActivity: (id: number) => del(`/api/life/activities/${id}`),
  addLifeLog: (body: Record<string, unknown>) => post('/api/life/logs', body),
  updateLifeLog: (id: number, body: Record<string, unknown>) => put(`/api/life/logs/${id}`, body),
  deleteLifeLog: (id: number) => del(`/api/life/logs/${id}`),
  copyLifeDay: (body: Record<string, unknown>) => post('/api/life/logs/copy-day', body),

  getReflection: () => get('/api/reflection/data'),
  addReflectionCategory: (body: Record<string, unknown>) => post('/api/reflection/categories', body),
  updateReflectionCategory: (id: number, body: Record<string, unknown>) => put(`/api/reflection/categories/${id}`, body),
  deleteReflectionCategory: (id: number) => del(`/api/reflection/categories/${id}`),
  addReflectionQuestion: (body: Record<string, unknown>) => post('/api/reflection/questions', body),
  bulkReflectionQuestions: (body: Record<string, unknown>) => post('/api/reflection/questions/bulk', body),
  updateReflectionQuestion: (id: number, body: Record<string, unknown>) => put(`/api/reflection/questions/${id}`, body),
  deleteReflectionQuestion: (id: number) => del(`/api/reflection/questions/${id}`),
  addReflectionAnswer: (body: Record<string, unknown>) => post('/api/reflection/answers', body),
  updateReflectionAnswer: (id: number, body: Record<string, unknown>) => put(`/api/reflection/answers/${id}`, body),
  deleteReflectionAnswer: (id: number) => del(`/api/reflection/answers/${id}`),
  getJournalEntries: () => getList('/api/journal/entries'),
  saveJournalEntry: (date: string, body: Record<string, unknown>) => put(`/api/journal/entries/${date}`, body),
  deleteJournalEntry: (date: string) => del(`/api/journal/entries/${date}`),
  getAchievements: () => getList('/api/achievements/items'),
  addAchievement: (body: Record<string, unknown>) => post('/api/achievements/items', body),
  updateAchievement: (id: number, body: Record<string, unknown>) => put(`/api/achievements/items/${id}`, body),
  deleteAchievement: (id: number) => del(`/api/achievements/items/${id}`),
  getAchievementYears: () => getList('/api/achievements/years'),
  saveAchievementYear: (year: number, body: Record<string, unknown>) => put(`/api/achievements/years/${year}`, body),
  getGoodHabits: () => getList('/api/good-habits/habits'),
  addGoodHabit: (body: Record<string, unknown>) => post('/api/good-habits/habits', body),
  updateGoodHabit: (id: number, body: Record<string, unknown>) => put(`/api/good-habits/habits/${id}`, body),
  deleteGoodHabit: (id: number) => del(`/api/good-habits/habits/${id}`),
  getHabitLogs: () => getList('/api/good-habits/logs'),
  setHabitLog: (body: Record<string, unknown>) => put('/api/good-habits/logs', body),
  getDocumentTracking: () => getList('/api/document-tracking'),
  addDocumentTracking: (body: Record<string, unknown>) => post('/api/document-tracking', body),
  updateDocumentTracking: (id: number, body: Record<string, unknown>) => put(`/api/document-tracking/${id}`, body),
  deleteDocumentTracking: (id: number) => del(`/api/document-tracking/${id}`),

  getJourneyPlan: () => get('/api/journey-planner'),
  saveJourneyPlan: (content: string) => put('/api/journey-planner', { content }),

  getNoticeBoards: () => getList('/api/notice-boards'),
  updateNoticeBoard: (boardKey: string, body: Record<string, unknown>) => put(`/api/notice-boards/${boardKey}`, body),

  getScheduledSessions: () => getList('/api/scheduled-sessions'),
  addScheduledSession: (body: Record<string, unknown>) => post('/api/scheduled-sessions', body),
  updateScheduledSession: (id: number, body: Record<string, unknown>) => put(`/api/scheduled-sessions/${id}`, body),
  deleteScheduledSession: (id: number) => del(`/api/scheduled-sessions/${id}`),
  completeScheduledSession: (id: number) => post(`/api/scheduled-sessions/${id}/complete`, {}),

  getSpellingSession: (params?: { topic?: string; count?: number }) => {
    const query = new URLSearchParams();
    if (params?.topic) query.set('topic', params.topic);
    if (params?.count) query.set('count', String(params.count));
    const qs = query.toString();
    return getList(`/api/spelling/session${qs ? `?${qs}` : ''}`);
  },
  logSpellingAttempt: (body: Record<string, unknown>) => post('/api/spelling/attempts', body),
  getSpellingStats: () => get('/api/spelling/stats'),
};
