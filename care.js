import { addDays, gestation, parseDate, DEFAULT_DUE } from './calendar.js?v=20261129-prod10';

const common = [
  { title:'乳房胀痛', advice:'试试柔软、合身的支撑内衣。避免挤压；温凉敷以自己舒服为准。持续疼痛或红肿时，可联系医生。' },
  { title:'牙痛 / 口腔不适', advice:'轻柔刷牙，保持口腔清洁。牙痛别硬撑，可联系牙医和产科，确认孕期用药与治疗；不要自行服药。' },
  { title:'腹部轻微牵拉感', advice:'先放慢动作，换个舒服的姿势休息。无法确定原因或持续不适时，联系产科；不要用这些建议判断是否正常。' },
  { title:'情绪 / 睡眠', advice:'给自己留一点安静时间，尽量规律作息。把担心说给信任的人听；情绪或睡眠持续影响生活时，可寻求专业支持。' }
];

const stages = [
  { id:'early', title:'孕早期 · 慢慢适应', first:0, last:97, weeks:'孕 0 周至 13 周 + 6 天', topics:[
    common[0], common[1],
    { title:'恶心', advice:'试试少量多餐，避开让你不舒服的气味。少量多次喝水；若频繁呕吐、喝不进水或尿量明显减少，请及时就医。' },
    { title:'疲劳', advice:'允许自己多休息，把事情分成小段做。身体舒服时，试试轻缓散步；不要勉强。' },
    common[2], common[3]
  ] },
  { id:'middle', title:'孕中期 · 找到舒服的节奏', first:98, last:195, weeks:'孕 14 周至 27 周 + 6 天', topics:[
    common[0], common[1],
    { title:'恶心 / 饭后不适', advice:'少量多餐，吃完先坐一会儿。选择自己能接受的食物；持续吃不下或喝不进水时，请联系医生。' },
    { title:'疲劳', advice:'活动与休息交替安排。坐久了可轻轻起身走动，以舒服为准。' },
    common[2], common[3]
  ] },
  { id:'late', title:'孕晚期 · 留出休息的余地', first:196, last:279, weeks:'孕 28 周至 39 周 + 6 天', topics:[
    common[0], common[1],
    { title:'恶心 / 饭后不适', advice:'试试少量多餐，避免饭后立刻躺下。持续或新出现的明显不适，可联系产科。' },
    { title:'疲劳', advice:'把日常安排放慢一些，坐下休息时找个有支撑的位置。需要时请身边的人帮忙。' },
    common[2],
    { title:'情绪 / 睡眠', advice:'试试侧卧，用枕头支撑到舒服的位置。睡前放松，和家人聊聊待产安排；持续睡不好时，可咨询产科。' }
  ] }
];

export const CARE_NOTE = '这些是可尝试的日常照顾建议，不构成诊断，也不替代医生的个体化建议。';
export const CARE_ALERT = '严重或持续腹痛、阴道出血、发热等情况，请及时联系产科或就医；危急时拨打 120。牙痛伴面部肿胀或发热，也请及时就医。';

export function careForDate(date, dueDate = DEFAULT_DUE) {
  if (!parseDate(date) || !parseDate(dueDate)) return null;
  const days = gestation(date, dueDate).days;
  const stage = stages.find(item => item.first <= days && days <= item.last);
  if (!stage) return null;
  return { ...stage, start:addDays(dueDate, stage.first - 280), end:addDays(dueDate, stage.last - 280), topics:stage.topics.map(topic => ({...topic})) };
}
