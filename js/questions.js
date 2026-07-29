/**
 * 关系结构测评 — 26题问卷
 * 核心维度各5题（EDN/CN/EN/SN）+ 现实适配与自由度校准6题（SI）
 */
const QUESTIONS = [
  // EDN — 情感深度需求
  { id: 1, dimension: 'EDN', reverse: false, text: '如果一段关系只有陪伴，没有深入交流，我会觉得缺少重要部分。' },
  { id: 2, dimension: 'EDN', reverse: false, text: '我希望伴侣能够理解我的真实想法，而不仅仅是生活陪伴。' },
  { id: 3, dimension: 'EDN', reverse: false, text: '当喜欢的人无法回应我的情绪时，我会明显感受到失落。' },
  { id: 4, dimension: 'EDN', reverse: false, text: '我希望自己在对方人生中具有特殊意义。' },
  { id: 5, dimension: 'EDN', reverse: false, text: '我无法长期维持只有表面互动的关系。' },

  // CN — 长期承诺需求
  { id: 6, dimension: 'CN', reverse: false, text: '我希望一段关系最终能够走向稳定的发展。' },
  { id: 7, dimension: 'CN', reverse: false, text: '如果无法看到未来方向，我会产生不安。' },
  { id: 8, dimension: 'CN', reverse: false, text: '我希望双方对未来目标有共同规划。' },
  { id: 9, dimension: 'CN', reverse: false, text: '长期关系比短期激情更吸引我。' },
  { id: 10, dimension: 'CN', reverse: false, text: '即使关系很好，如果没有未来，我仍会犹豫。' },

  // EN — 排他性需求
  { id: 11, dimension: 'EN', reverse: false, text: '如果喜欢的人同时和别人保持亲密联系，我会难以接受。' },
  { id: 12, dimension: 'EN', reverse: false, text: '我希望自己是对方情感上的唯一选择。' },
  { id: 13, dimension: 'EN', reverse: false, text: '关系中的暧昧边界应该非常明确。' },
  { id: 14, dimension: 'EN', reverse: false, text: '即使双方感情很好，我仍无法接受非排他的关系。' },
  { id: 15, dimension: 'EN', reverse: false, text: '「只属于彼此」是亲密关系的重要组成部分。' },

  // SN — 结构清晰度需求
  { id: 16, dimension: 'SN', reverse: false, text: '我需要明确知道「我们是什么关系」。' },
  { id: 17, dimension: 'SN', reverse: false, text: '长期处于暧昧状态会让我焦虑。' },
  { id: 18, dimension: 'SN', reverse: false, text: '如果双方关系没有定义，我很难投入更多。' },
  { id: 19, dimension: 'SN', reverse: false, text: '我会主动推动关系进入明确阶段。' },
  { id: 20, dimension: 'SN', reverse: false, text: '公开身份会让我获得安全感。' },

  // SI — 现实适配与自由度校准（不参与分区判定）
  { id: 21, dimension: 'SI', reverse: false, text: '目前我的生活状态允许我投入稳定关系。' },
  { id: 22, dimension: 'SI', reverse: true, text: '我更享受保持个人空间，而不是高度绑定。' },
  { id: 23, dimension: 'SI', reverse: true, text: '我目前没有强烈进入长期关系的需求。' },
  { id: 24, dimension: 'SI', reverse: true, text: '即使关系发生变化，我也能接受。' },
  { id: 25, dimension: 'SI', reverse: true, text: '我愿意同时经营多个重要关系。' },
  { id: 26, dimension: 'SI', reverse: true, text: '相比确定性，我更看重自由度。' },
];

const DIMENSION_LABELS = {
  EDN: '情感深度',
  CN: '长期承诺',
  EN: '排他性',
  SN: '结构清晰',
  SI: '现实校准',
};

const CORE_DIMENSIONS = ['EDN', 'CN', 'EN', 'SN'];

const LIKERT_OPTIONS = [
  { value: 1, label: '非常不同意' },
  { value: 2, label: '比较不同意' },
  { value: 3, label: '不确定 / 视情况而定' },
  { value: 4, label: '比较同意' },
  { value: 5, label: '非常同意' },
];

const SCORE_TIER_LABELS = [
  { min: 70, label: '较高', slug: 'high', desc: '该需求是当前关系结构中的核心条件，长期缺失时容易产生持续张力。' },
  { min: 55, label: '中高', slug: 'mid-high', desc: '该需求会明显影响你的关系判断与安全感。' },
  { min: 35, label: '中低', slug: 'mid-low', desc: '该需求存在，但可被情境、对象或其他需求覆盖。' },
  { min: 0, label: '较低', slug: 'low', desc: '该需求通常不是当前关系选择的核心驱动力。' },
];

function getScoreTier(score) {
  for (const tier of SCORE_TIER_LABELS) {
    if (score >= tier.min) return tier;
  }
  return SCORE_TIER_LABELS[SCORE_TIER_LABELS.length - 1];
}
