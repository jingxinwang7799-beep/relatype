/**
 * 关系结构测评 V1.0 — 主应用逻辑
 */

const state = {
  currentQuestion: 0,
  answers: {},
  result: null,
  quizStartTime: null,
  isAdvancing: false,
};

const screens = {
  landing: document.getElementById('screen-landing'),
  quiz: document.getElementById('screen-quiz'),
  results: document.getElementById('screen-results'),
  share: document.getElementById('screen-share'),
};

function showScreen(name) {
  Object.values(screens).forEach((s) => s.classList.remove('active'));
  screens[name].classList.add('active');
  window.scrollTo(0, 0);
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

const CONFIDENCE_LABELS = { high: '高', medium: '中', low: '低' };

// Landing
document.getElementById('btn-start').addEventListener('click', () => {
  state.currentQuestion = 0;
  state.answers = {};
  state.result = null;
  state.isAdvancing = false;
  state.quizStartTime = Date.now();
  renderQuestion();
  showScreen('quiz');
});

// Quiz
function renderQuestion() {
  const q = QUESTIONS[state.currentQuestion];
  const total = QUESTIONS.length;
  const answered = Object.keys(state.answers).length;
  const progress = (answered / total) * 100;

  document.getElementById('quiz-progress-fill').style.width = `${progress}%`;
  document.getElementById('quiz-counter').textContent = `${state.currentQuestion + 1} / ${total}`;
  document.getElementById('quiz-dimension').textContent = DIMENSION_LABELS[q.dimension];
  document.getElementById('quiz-question').textContent = q.text;

  const optionsEl = document.getElementById('quiz-options');
  optionsEl.innerHTML = '';

  LIKERT_OPTIONS.forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quiz-option' + (state.answers[q.id] === opt.value ? ' selected' : '');
    btn.innerHTML = `<span class="option-dot"></span><span class="option-label">${opt.label}</span>`;
    btn.addEventListener('click', () => selectOption(q.id, opt.value, btn));
    optionsEl.appendChild(btn);
  });

  const prevBtn = document.getElementById('btn-prev');
  prevBtn.hidden = state.currentQuestion === 0;
}

function selectOption(qId, value, btnEl) {
  if (state.isAdvancing) return;

  state.answers[qId] = value;

  document.querySelectorAll('.quiz-option').forEach((el) => el.classList.remove('selected'));
  btnEl.classList.add('selected');

  state.isAdvancing = true;
  setTimeout(() => {
    state.isAdvancing = false;
    if (state.currentQuestion < QUESTIONS.length - 1) {
      state.currentQuestion++;
      renderQuestion();
    } else {
      finishQuiz();
    }
  }, 280);
}

document.getElementById('btn-prev').addEventListener('click', () => {
  if (state.currentQuestion > 0 && !state.isAdvancing) {
    state.currentQuestion--;
    renderQuestion();
  }
});

function finishQuiz() {
  const durationMs = state.quizStartTime ? Date.now() - state.quizStartTime : 0;
  state.result = calculateScores(state.answers, durationMs);
  renderResults();
  renderReport();
  showScreen('results');
}

// Results
function renderResults() {
  const { scores, indices, zone, secondaryZone, confidence, riLevel, qualityFlags, needsSoftTone, subtype } =
    state.result;
  const z = ZONES[zone];
  const z2 = ZONES[secondaryZone];

  document.getElementById('results-badge').textContent = z.shareTag;
  document.getElementById('results-badge').style.background = z.color + '33';
  document.getElementById('results-badge').style.color = z.color;

  let zoneName = z.name;
  if (zone === 'casual' && subtype && z.subtypes) {
    zoneName += ` · ${z.subtypes[subtype]}`;
  }
  document.getElementById('results-zone-name').textContent = zoneName;
  document.getElementById('results-zone-en').textContent = z.nameEn;
  document.getElementById('results-headline').textContent = z.headline;

  const confEl = document.getElementById('confidence-card');
  const confText = getConfidenceText(confidence, z.name, z2.name);
  const comboText = getComboCopy(zone, secondaryZone);
  confEl.innerHTML = `
    <div class="confidence-row">
      <span class="confidence-tag conf-${confidence}">置信度：${CONFIDENCE_LABELS[confidence]}</span>
      <span class="secondary-tag">次级倾向：${z2.name}</span>
    </div>
    <p class="confidence-text">${confText}</p>
    <p class="combo-text">${comboText}</p>`;

  const summaryEl = document.getElementById('results-summary');
  summaryEl.textContent = z.freeSummary;
  if (needsSoftTone) {
    summaryEl.textContent += ' 当前需求尚未完全定型，以下结果仅供参考。';
  }

  renderRadar(scores, z.color);
  renderDimensionGrid(scores);
  renderTensions(indices);
  renderConsistency(indices.consistency, z.color);

  document.getElementById('risk-text').textContent = z.risks[0];

  const qualityEl = document.getElementById('quality-warning');
  if (qualityFlags.length) {
    qualityEl.hidden = false;
    qualityEl.innerHTML = `<strong>作答质量提示：</strong>${formatQualityFlags(qualityFlags)}`;
  } else {
    qualityEl.hidden = true;
  }

  document.getElementById('results-disclaimer').textContent = DISCLAIMER;
}

function formatQualityFlags(flags) {
  const labels = {
    too_fast: '完成时间过短',
    straight_lining: '作答模式过于单一，结果区分度较低',
    excessive_midpoint: '中间选项过多，当前需求可能尚未定型',
  };
  const parts = flags.map((f) => {
    if (labels[f]) return labels[f];
    if (f.startsWith('contradiction_')) {
      const dim = f.replace('contradiction_', '');
      return `${DIMENSION_LABELS[dim]}维度作答存在矛盾`;
    }
    return f;
  });
  return [...new Set(parts)].join('；');
}

function renderRadar(scores, color) {
  const svg = document.getElementById('radar-svg');
  const dims = CORE_DIMENSIONS;
  const cx = 150,
    cy = 150,
    r = 100;
  const angleStep = (Math.PI * 2) / dims.length;
  const startAngle = -Math.PI / 2;

  let gridLines = '';
  for (let level = 1; level <= 5; level++) {
    const lr = (r * level) / 5;
    const points = dims
      .map((_, i) => {
        const a = startAngle + i * angleStep;
        return `${cx + lr * Math.cos(a)},${cy + lr * Math.sin(a)}`;
      })
      .join(' ');
    gridLines += `<polygon points="${points}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>`;
  }

  let axes = '';
  dims.forEach((d, i) => {
    const a = startAngle + i * angleStep;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    axes += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>`;
    const lx = cx + (r + 26) * Math.cos(a);
    const ly = cy + (r + 26) * Math.sin(a);
    axes += `<text x="${lx}" y="${ly}" fill="#9898a8" font-size="10" text-anchor="middle" dominant-baseline="middle">${DIMENSION_LABELS[d]}</text>`;
  });

  const dataPoints = dims
    .map((d, i) => {
      const a = startAngle + i * angleStep;
      const dr = (r * scores[d]) / 100;
      return `${cx + dr * Math.cos(a)},${cy + dr * Math.sin(a)}`;
    })
    .join(' ');

  svg.innerHTML = `
    ${gridLines}
    ${axes}
    <polygon points="${dataPoints}" fill="${color}44" stroke="${color}" stroke-width="2"/>
    ${dims
      .map((d, i) => {
        const a = startAngle + i * angleStep;
        const dr = (r * scores[d]) / 100;
        return `<circle cx="${cx + dr * Math.cos(a)}" cy="${cy + dr * Math.sin(a)}" r="4" fill="${color}"/>`;
      })
      .join('')}
  `;
}

function renderDimensionGrid(scores) {
  const grid = document.getElementById('dimension-grid');
  grid.innerHTML = '';
  CORE_DIMENSIONS.forEach((d) => {
    const tier = getScoreTier(scores[d]);
    grid.innerHTML += `
      <div class="dim-card">
        <div class="dim-label">${DIMENSION_LABELS[d]}</div>
        <div class="dim-row">
          <span class="dim-score">${scores[d]}</span>
          <span class="dim-level tier-${tier.slug}">${tier.label}</span>
        </div>
        <div class="dim-desc">${tier.desc}</div>
      </div>`;
  });
}

function renderTensions(indices) {
  const section = document.getElementById('tension-section');
  const top = getTopTensions(indices, 3);
  if (!top.length) {
    section.innerHTML = '';
    return;
  }
  section.innerHTML = `<h3 class="section-title">关键张力指标</h3>`;
  top.forEach((t) => {
    const sign = t.value > 0 ? '+' : '';
    section.innerHTML += `
      <div class="tension-item">
        <div class="tension-header">
          <span class="tension-name">${t.name}</span>
          <span class="tension-value">${sign}${t.value}</span>
        </div>
        <p class="tension-desc">${t.desc}</p>
      </div>`;
  });
}

function renderConsistency(value, color) {
  document.getElementById('consistency-value').textContent = `${value}%`;
  const fill = document.getElementById('consistency-fill');
  fill.style.width = `${value}%`;
  fill.style.background = color;
}

function renderReport() {
  const { zone, secondaryZone, riLevel, subtype } = state.result;
  const z = ZONES[zone];

  const header = document.getElementById('report-header');
  header.style.background = z.gradient;

  let title = z.name;
  if (zone === 'casual' && subtype && z.subtypes) {
    title += ` · ${z.subtypes[subtype]}`;
  }
  document.getElementById('report-title').textContent = title;
  document.getElementById('report-subtitle').textContent = z.headline;
  document.getElementById('report-combo').textContent = getComboCopy(zone, secondaryZone);

  const container = document.getElementById('report-sections');
  container.innerHTML = '';

  DEEP_REPORT_SECTIONS.forEach((section) => {
    const el = document.createElement('div');
    el.className = 'report-section';
    el.innerHTML = `<h3>${section.title}</h3>`;

    const content = z[section.key];
    if (section.isList) {
      const list = document.createElement(section.numbered ? 'ol' : 'ul');
      content.forEach((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        list.appendChild(li);
      });
      el.appendChild(list);
    } else {
      const p = document.createElement('p');
      p.textContent = content;
      el.appendChild(p);
    }

    container.appendChild(el);
  });

  const riEl = document.getElementById('report-ri');
  riEl.innerHTML = `
    <h3>当前现实校准（SI）建议</h3>
    <p>${RI_MODIFIER_TEXT[riLevel]}</p>`;
}

document.getElementById('btn-share-from-results').addEventListener('click', () => {
  renderShareCard();
  showScreen('share');
});

document.getElementById('btn-back-share').addEventListener('click', () => {
  showScreen('results');
});

document.getElementById('btn-restart').addEventListener('click', () => {
  showScreen('landing');
});

// Share card
function renderShareCard() {
  const canvas = document.getElementById('share-canvas');
  const ctx = canvas.getContext('2d');
  const z = ZONES[state.result.zone];
  const { scores, secondaryZone, confidence } = state.result;
  const z2 = ZONES[secondaryZone];

  const w = 360,
    h = 680;
  canvas.width = w;
  canvas.height = h;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  const colorStops = {
    stable_monogamy: ['#6B4EFF', '#9D7FFF'],
    situationship: ['#EF4444', '#F87171'],
    open_flexible: ['#10B981', '#34D399'],
    casual: ['#F59E0B', '#FBBF24'],
    autonomy: ['#8B5CF6', '#A78BFA'],
    structured_commitment: ['#3B82F6', '#60A5FA'],
  };
  const [c0, c1] = colorStops[z.id] || ['#6B4EFF', '#9D7FFF'];
  grad.addColorStop(0, c0);
  grad.addColorStop(1, c1);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(w + 40, -40, 160, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'white';
  ctx.font = 'bold 13px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('关系结构测评 · Relatype', w / 2, 44);

  ctx.font = 'bold 28px -apple-system, sans-serif';
  ctx.fillText(z.name, w / 2, 100);

  ctx.font = '14px -apple-system, sans-serif';
  ctx.globalAlpha = 0.85;
  ctx.fillText(z.shareTag, w / 2, 128);
  ctx.globalAlpha = 1;

  ctx.font = '12px -apple-system, sans-serif';
  ctx.globalAlpha = 0.75;
  ctx.fillText(`次级倾向：${z2.name}`, w / 2, 152);
  ctx.globalAlpha = 1;

  const dims = CORE_DIMENSIONS;
  const barY = 180;
  dims.forEach((d, i) => {
    const y = barY + i * 48;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '12px -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(DIMENSION_LABELS[d], 36, y);

    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(36, y + 6, w - 72, 7);

    ctx.fillStyle = 'white';
    ctx.fillRect(36, y + 6, (w - 72) * (scores[d] / 100), 7);

    ctx.textAlign = 'right';
    ctx.fillText(String(scores[d]), w - 36, y);
  });

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '11px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('扫码测试你的关系结构 →', w / 2, h - 48);
  ctx.fillText('relatype.app', w / 2, h - 28);
}

document.getElementById('btn-save-share').addEventListener('click', () => {
  const canvas = document.getElementById('share-canvas');
  const link = document.createElement('a');
  link.download = 'relatype-result.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('卡片已保存');
});
