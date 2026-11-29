import { parseDate } from './calendar.js?v=20261129-prod10';

export const EXAM_RECORD = Object.freeze({
  id:'exam-20261128-1411', date:'2026-11-28', time:'14:11', type:'超声检查',
  summary:'早孕40天；子宫浆膜下肌瘤；左卵巢内单房囊性包块（O-RADS 2类）；右侧卵巢未见明显异常（O-RADS 1类）。',
  example:true, attachment:false
});

export const HCG_RECORDS = Object.freeze([
  Object.freeze({ id:'exam-20261117-hcg', date:'2026-11-17', time:'', type:'早期 HCG 检查记录',
    summary:'HCG / 血清人绒毛膜促性腺激素：174.00 mIU/mL；报告标记：上升。', example:true, attachment:false }),
  Object.freeze({ id:'exam-20261120-hcg', date:'2026-11-20', time:'17:08', type:'早期 HCG 复查记录',
    summary:'β-HCG / 绒毛膜促性腺激素：944.00 mIU/mL；报告标记：上升。', example:true, attachment:false })
]);
export const DEFAULT_RECORDS = Object.freeze([...HCG_RECORDS, EXAM_RECORD]);

export function normalizeRecords(value) {
  if (!Array.isArray(value)) return DEFAULT_RECORDS.map(item => ({...item}));
  return value.filter(item => item && typeof item.id === 'string' && parseDate(item.date) && typeof item.type === 'string' && typeof item.summary === 'string').map(item => ({
    id:item.id, date:item.date, time:/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time) ? item.time : '',
    type:item.type.slice(0, 40), summary:item.summary.slice(0, 1500), example:item.example === true, attachment:item.attachment === true
  }));
}

// Add newly introduced summaries once, without restoring previously removed examples.
export function migrateDefaultRecords(value, seededRecordIds) {
  const records = normalizeRecords(value);
  const seeded = new Set(Array.isArray(seededRecordIds) ? seededRecordIds.filter(id => typeof id === 'string') : []);
  if (Array.isArray(value)) {
    // The ultrasound was already offered in the previous release, even if removed.
    seeded.add(EXAM_RECORD.id);
    for (const record of HCG_RECORDS) {
      if (!seeded.has(record.id) && !records.some(item => item.id === record.id)) records.push({...record});
    }
  }
  DEFAULT_RECORDS.forEach(record => seeded.add(record.id));
  return {records, seededRecordIds:[...seeded]};
}

// Separate databases as well as separate localStorage keys for the two PWAs.
export function attachmentStore(environment) {
  const name = environment === 'beta' ? 'pregnancy-daily-beta-materials-v1' : 'pregnancy-daily-prod-materials-v1';
  let connection;
  function open() {
    if (!connection) connection = new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('attachments');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('本机附件存储暂不可用'));
    }).catch(error => { connection = undefined; throw error; });
    return connection;
  }
  async function operation(mode, id, blob) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('attachments', mode === 'get' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('attachments');
      const request = mode === 'get' ? store.get(id) : mode === 'put' ? store.put(blob, id) : store.delete(id);
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error || new Error('无法保存附件'));
    });
  }
  return { get:id => operation('get', id), put:(id, blob) => operation('put', id, blob), delete:id => operation('delete', id) };
}
