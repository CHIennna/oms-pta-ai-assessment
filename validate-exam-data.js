const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const projectRoot = path.resolve(__dirname);
const examDataRoot = path.join(__dirname, 'src', 'data', 'exams');

const LEGACY_UNJUDGEABLE = new Set([
  '2024-transfer-major-exam:20'
]);

function attachPrivateTestData(exams, testDataPaths) {
  for (const sourcePath of testDataPaths) {
    const source = fs.readFileSync(sourcePath);
    const text = sourcePath.endsWith('.gz') ? zlib.gunzipSync(source).toString('utf8') : source.toString('utf8');
    const payload = JSON.parse(text);
    const exam = exams.find(item => item.examVersion === payload.examVersion);
    if (!exam) throw new Error(`测试库对应的试卷不存在：${payload.examVersion || path.basename(sourcePath)}`);
    const questions = new Map((exam.questions || []).map(question => [String(question.id), question]));
    for (const [id, testCases] of Object.entries(payload.questions || {})) {
      const question = questions.get(String(id));
      if (!question) throw new Error(`测试库题号与试卷不匹配：${payload.examVersion}:${id}`);
      question.testCases = testCases;
    }
  }
}

function loadAndValidateExamData(filePath = path.join(examDataRoot, 'exam-data.js'), supplementalPaths = [], testDataPaths = []) {
  const context = { window: {} };
  vm.createContext(context);
  for (const sourcePath of [filePath, ...supplementalPaths]) {
    const source = fs.readFileSync(sourcePath, 'utf8');
    vm.runInContext(source, context, { filename: path.basename(sourcePath), timeout: 2000 });
  }

  const current = context.window.OMS_EXAM_DATA;
  const archives = context.window.OMS_EXAM_ARCHIVE || context.window.OMS_EXAM_ARCHIVES || [];
  if (!current || !Array.isArray(archives)) {
    throw new Error('题库格式无效：必须包含 OMS_EXAM_DATA，且 OMS_EXAM_ARCHIVE 必须是数组。');
  }

  const exams = [current, ...archives];
  const practiceSourceExams = [context.window.OMS_QC3_HOMEWORK_SOURCE].filter(Boolean);
  attachPrivateTestData(exams, testDataPaths);
  const practiceExams = typeof context.window.OMS_BUILD_PRACTICE_EXAMS === 'function'
    ? context.window.OMS_BUILD_PRACTICE_EXAMS(exams) : [];
  const errors = [];
  const warnings = [];
  const examVersions = new Set();
  const globalIds = new Set();
  // Match OMS_NUMBER_EXAM: year first, preserving established IDs within a year.
  const pastYear = exam => Number(String(exam.date || '').slice(0, 4));
  const pastExams = exams.filter(exam => exam.category === 'past')
    .sort((a, b) => pastYear(a) - pastYear(b) || Number(a.questions?.[0]?.id) - Number(b.questions?.[0]?.id));
  const pastStarts = new Map();
  let nextPastId = 1;
  for (const exam of pastExams) {
    pastStarts.set(exam.examVersion, nextPastId);
    nextPastId += Array.isArray(exam.questions) ? exam.questions.length : 0;
  }
  let judgeableProblems = 0;
  let unjudgeableProblems = 0;
  let testCases = 0;

  for (const [examIndex, exam] of exams.entries()) {
    const examLabel = String(exam.title || `试卷 ${examIndex + 1}`);
    const examVersion = String(exam.examVersion || '').trim();
    if (!examVersion) errors.push(`${examLabel} 缺少 examVersion`);
    else if (examVersions.has(examVersion)) errors.push(`${examLabel} 的 examVersion 重复：${examVersion}`);
    else examVersions.add(examVersion);

    if (exam.pendingQuestions === true) {
      if (exam.category !== 'contest' || !Array.isArray(exam.questions) || exam.questions.length !== 0
          || exam.totalScore !== 0 || !Number.isFinite(Date.parse(exam.startAt))
          || !Number.isFinite(Date.parse(exam.endAt)) || Date.parse(exam.endAt) <= Date.parse(exam.startAt)
          || (Date.parse(exam.endAt) - Date.parse(exam.startAt)) !== Number(exam.duration) * 60000) {
        errors.push(`${examLabel} 的待补充考试配置无效`);
      }
      continue;
    }
    if (!Array.isArray(exam.questions) || !exam.questions.length) {
      errors.push(`${examLabel} 没有题目`);
      continue;
    }

    const questionIds = new Set();
    for (const [questionIndex, question] of exam.questions.entries()) {
      const questionLabel = `${examLabel} / 第 ${questionIndex + 1} 题`;
      const id = String(question.id || '').trim();
      if (!id) errors.push(`${questionLabel} 缺少 id`);
      else if (questionIds.has(id)) errors.push(`${questionLabel} 的 id 重复：${id}`);
      else questionIds.add(id);
      if (globalIds.has(id)) errors.push(`${questionLabel} 的全局题号重复：${id}`);
      else globalIds.add(id);
      if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id))) errors.push(`${questionLabel} 的题号必须是整数`);
      if (exam.category === 'past') {
        if (Number(id) !== pastStarts.get(examVersion) + questionIndex || Number(id) >= 1001) {
          errors.push(`${questionLabel} 的真题题号不符合按年份连续编号规则`);
        }
      } else if (Number(id) < 1001 || (questionIndex > 0 && Number(id) !== Number(exam.questions[questionIndex - 1].id) + 1)) {
        errors.push(`${questionLabel} 的模拟题题号必须从 1001 起连续编号`);
      }
      if (!String(question.name || '').trim()) errors.push(`${questionLabel} 缺少标题`);

      if (question.judgeable === false) {
        const legacyKey = `${examVersion}:${id}`;
        const announcedPlaceholder = examVersion === '2026-transfer-major-sophomore-exam' && exam.category === 'past'
          && Number(id) >= 66 && Number(id) <= 73 && question.missingData === true
          && question.name === '暂无数据' && question.statement === '暂无数据'
          && question.tests === 0 && question.score === 0 && !question.testArchive && !question.testCases?.length;
        if (!LEGACY_UNJUDGEABLE.has(legacyKey) && !announcedPlaceholder) {
          errors.push(`${questionLabel} 不允许新增为不可评测题，必须补齐正式测试点`);
          continue;
        }
        unjudgeableProblems += 1;
        warnings.push(`${questionLabel} ${announcedPlaceholder ? '为待补充题目' : '是保留的历史资料缺失题'}`);
        continue;
      }

      if (!Array.isArray(question.testCases) || !question.testCases.length) {
        const archive = question.testArchive;
        const count = Number(archive?.count);
        const score = Number(archive?.score);
        const scores = Array.isArray(archive?.scores) ? archive.scores.map(Number) : null;
        const validScores = scores
          ? scores.length === count && scores.every(value => Number.isFinite(value) && value >= 0)
          : Number.isFinite(score) && score >= 0;
        if (!archive || typeof archive.file !== 'string' || !archive.file.trim() || typeof archive.prefix !== 'string' || !archive.prefix.trim()
          || !Number.isInteger(count) || count < 1 || count > 20 || !validScores) {
          errors.push(`${questionLabel} 没有正式测试点`);
          continue;
        }
        const archivePath = path.resolve(projectRoot, archive.file);
        const archiveRoot = `${projectRoot}${path.sep}`;
        if (!archivePath.startsWith(archiveRoot) || !fs.existsSync(archivePath)) {
          errors.push(`${questionLabel} 的测试库文件不存在或路径无效`);
          continue;
        }
        judgeableProblems += 1;
        testCases += count;
        const totalScore = scores ? scores.reduce((sum, value) => sum + value, 0) : count * score;
        if (Number.isFinite(Number(question.score)) && totalScore !== Number(question.score)) {
          errors.push(`${questionLabel} 测试点总分 ${totalScore} 与题目分值 ${question.score} 不一致`);
        }
        continue;
      }

      judgeableProblems += 1;
      let testScore = 0;
      for (const [testIndex, test] of question.testCases.entries()) {
        const testLabel = `${questionLabel} / 测试点 ${testIndex + 1}`;
        if (!test || typeof test !== 'object') {
          errors.push(`${testLabel} 格式无效`);
          continue;
        }
        if (typeof test.input !== 'string') errors.push(`${testLabel} 缺少标准输入`);
        if (typeof test.expected !== 'string') errors.push(`${testLabel} 缺少预期输出`);
        const score = Number(test.score);
        // A zero-point case is valid inside a bundled IOI subtask: it still
        // has to pass, while the bundle's points live on its leading case.
        if (!Number.isFinite(score) || score < 0) errors.push(`${testLabel} 分值不能为负数`);
        else testScore += score;
        testCases += 1;
      }
      if (Number.isFinite(Number(question.score)) && testScore !== Number(question.score)) {
        errors.push(`${questionLabel} 测试点总分 ${testScore} 与题目分值 ${question.score} 不一致`);
      }
    }
  }

  const report = { exams: exams.length, judgeableProblems, unjudgeableProblems, testCases, warnings };
  const practiceVersions = new Set(examVersions);
  for (const practice of practiceExams) {
    if (practice.category !== 'practice' || !practice.examVersion || practiceVersions.has(practice.examVersion)) {
      errors.push('作业类别或标识无效：' + practice.title);
    }
    practiceVersions.add(practice.examVersion);
    if (!Array.isArray(practice.questions) || practice.questions.length !== 5) errors.push('每次作业必须包含 5 道题：' + practice.title);
    for (const question of practice.questions || []) {
      if (question.externalOnly) {
        if (question.judgeable !== false || !/^https:\/\/oj\.fzu\.edu\.cn\/p\/\d+(?:\?[^\s]*)?$/.test(question.sourceUrl)) errors.push('作业原题入口无效：' + question.name);
      } else if (![...exams, ...practiceSourceExams].some(exam => exam.examVersion === question.sourceExamVersion && exam.questions.some(source => source.id === question.id && source.judgeable !== false))) {
        errors.push('作业题目来源无效：' + question.name);
      }
    }
  }
  if (errors.length) {
    const error = new Error(`题库正式评测校验失败：\n- ${errors.join('\n- ')}`);
    error.report = report;
    throw error;
  }
  return { exams, practiceExams, report, numberExam: context.window.OMS_NUMBER_EXAM };
}

if (require.main === module) {
  try {
    const primaryPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(examDataRoot, 'exam-data.js');
    const supplementalPaths = process.argv.length > 3
      ? process.argv.slice(3).map(value => path.resolve(value))
      : (process.argv[2] ? [] : [
          path.join(examDataRoot, 'fzu-2025-freshman-cs.js'),
          path.join(examDataRoot, 'fzu-2025-freshman-extra.js'),
          path.join(examDataRoot, 'fzu-2025-freshman-difficulty.js'),
          path.join(examDataRoot, 'zixun-contest-data.js'),
          path.join(examDataRoot, 'weekly-practice-2.js'),
          path.join(examDataRoot, 'fuzhou-quality-check-20261018.js'),
          path.join(examDataRoot, 'fuzhou-quality-check-b-20261018.js'),
          path.join(examDataRoot, 'shenzhuo-round3-20260920.js'),
          path.join(examDataRoot, 'gplt-homework-2024-2026.js'),
          path.join(examDataRoot, 'fuzhou-quality-check-3-homework-20261109.js'),
          path.join(examDataRoot, 'fzu-practice-homework.js'),
          path.join(examDataRoot, 'third-stage-weekly-20261025.js'),
          path.join(examDataRoot, 'fuzhou-quality-check-2-20261031.js'),
          path.join(examDataRoot, 'fuzhou-quality-check-3-20261108.js'),
          path.join(examDataRoot, 'zongjuesai-day2-20261115.js'),
          path.join(examDataRoot, 'fzu-qc5-final-20261122.js'),
          path.join(examDataRoot, 'fzu-qc6-volcano-ex-20261129.js'), path.join(examDataRoot, 'fzu-qc7-zt.js'),
          path.join(examDataRoot, 'fzu-qc8-wuyou-mengyi-20261128.js'),
          path.join(examDataRoot, 'fzu-qc9-stability-20261129.js'),
          path.join(examDataRoot, 'shenzhuo-freshman-monthly-1-20261129.js'),
          path.join(examDataRoot, 'fzu-2025-shuzhi-freshman.js'),
          path.join(examDataRoot, 'fzu-2026-shuzhi-freshman.js'),
          path.join(examDataRoot, 'transfer-major-2026-sophomore.js'),
          path.join(examDataRoot, 'fzu-2026-freshman-recalled-8.js')
        ].filter(fs.existsSync));
    const { report } = loadAndValidateExamData(primaryPath, supplementalPaths);
    console.log(`题库校验通过：${report.exams} 套试卷，${report.judgeableProblems} 道可评测题，${report.testCases} 个正式测试点。`);
    for (const warning of report.warnings) console.warn(`提醒：${warning}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { loadAndValidateExamData };
