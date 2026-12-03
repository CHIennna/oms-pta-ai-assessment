(() => {
  const exam = {
  "examVersion": "fzu-2026-freshman-recalled-eight-v1",
  "title": "2026 计算机转专业机试（大一）",
  "type": "IOI",
  "rule": "IOI",
  "category": "past",
  "duration": 120,
  "participants": 85,
  "registered": 85,
  "totalScore": 800,
  "author": "本站集备组",
  "introduction": "依据用户提供的《26大一机试题》PDF整理。八道题；120分钟、每题100分（10个独立测试点，每点10分）、满分800分为本站补全配置，不代表原考试官方规则。缺失数据范围与输出细节以整理版为准。",
  "date": "2026-11-30",
  "startAt": "2026-11-30T18:30:00+08:00",
  "endAt": "2026-11-30T20:30:00+08:00",
  "scheduleVersion": "20261203-freshman-schedule-1",
  "status": "历年卷",
  "questions": [
    {
      "id": "202612030801",
      "letter": "P1",
      "name": "串珠子",
      "title": "串珠子",
      "score": 100,
      "tests": 10,
      "difficulty": "入门",
      "sampleInput": "5",
      "sampleOutput": "320",
      "statement": "### 题目描述\n\n有 $N$ 种不同颜色的珠子，串成一排共 4 颗。相邻两颗颜色不能相同。颜色可重复使用，不要求首尾相异，位置有序。求合法串法总数。\n\n### 输入格式\n\n输入一行一个正整数 $N$。\n\n### 输出格式\n\n输出一个整数，表示合法串法总数。\n\n### 数据范围（整理版补充）\n\n1≤N≤50000。答案用有符号64位整数保存。\n\n### 输入样例\n\n```text\n5\n```\n\n### 输出样例\n\n```text\n320\n```\n",
      "judgeable": true,
      "timeLimitMs": 2000,
      "memoryLimitMB": 256,
      "testArchive": {
        "file": "FZU_2026_FRESHMAN_RECALLED_8_tests.zip",
        "prefix": "P01",
        "count": 10,
        "score": 10
      }
    },
    {
      "id": "202612030802",
      "letter": "P2",
      "name": "三天打鱼两天晒网",
      "title": "三天打鱼两天晒网",
      "score": 100,
      "tests": 10,
      "difficulty": "入门",
      "sampleInput": "4",
      "sampleOutput": "shaiwang in day4",
      "statement": "### 题目描述\n\n从第1天开始，前三天打鱼，接下来两天晒网，此后每5天重复。给定第 $n$ 天，判断当日活动。\n\n### 输入格式\n\n输入一行一个正整数 $n$。\n\n### 输出格式\n\n打鱼输出 `dayu in dayn`，晒网输出 `shaiwang in dayn`，其中最后的 n 替换为输入的整数，不加额外空格。\n\n### 数据范围（整理版补充）\n\n1≤n≤10^9。\n\n### 输入样例\n\n```text\n4\n```\n\n### 输出样例\n\n```text\nshaiwang in day4\n```\n",
      "judgeable": true,
      "timeLimitMs": 2000,
      "memoryLimitMB": 256,
      "testArchive": {
        "file": "FZU_2026_FRESHMAN_RECALLED_8_tests.zip",
        "prefix": "P02",
        "count": 10,
        "score": 10
      }
    },
    {
      "id": "202612030803",
      "letter": "P3",
      "name": "大笨钟",
      "title": "大笨钟",
      "score": 100,
      "tests": 10,
      "difficulty": "入门",
      "sampleInput": "19:05",
      "sampleOutput": "DangDangDangDangDangDangDangDang",
      "statement": "### 题目描述\n\n在 00:00 至 12:00（含端点）期间，大笨钟不敲。其余时间，若分钟为0，敲当前小时数减12次；若分钟大于0，敲当前小时数减11次。\n\n### 输入格式\n\n输入合法24小时制时间 `hh:mm`（小时、分钟均为两位数字）。\n\n### 输出格式\n\n不敲钟时输出 `Only hh:mm.  Too early to Dang.`（句点后两个空格，hh:mm为原输入）。敲钟时连续输出对应数量的 `Dang`，中间无空格。\n\n### 数据范围（整理版补充）\n\n00≤hh≤23，00≤mm≤59。\n\n### 输入样例\n\n```text\n19:05\n```\n\n### 输出样例\n\n```text\nDangDangDangDangDangDangDangDang\n```\n",
      "judgeable": true,
      "timeLimitMs": 2000,
      "memoryLimitMB": 256,
      "testArchive": {
        "file": "FZU_2026_FRESHMAN_RECALLED_8_tests.zip",
        "prefix": "P03",
        "count": 10,
        "score": 10
      }
    },
    {
      "id": "202612030804",
      "letter": "P4",
      "name": "蛇形矩阵",
      "title": "蛇形矩阵",
      "score": 100,
      "tests": 10,
      "difficulty": "入门",
      "sampleInput": "3",
      "sampleOutput": "7 8 9\n6 5 4\n1 2 3",
      "statement": "### 题目描述\n\n给定正整数 $n$，将 1 到 $n^2$ 填入 n×n 矩阵，从最底行开始，由下向上逐行填写，最底行从左到右，倒数第二行从右到左，以此交替。\n\n### 输入格式\n\n输入一行一个正整数 $n$。\n\n### 输出格式\n\n输出 n 行，每行 n 个整数，数字之间用一个空格分隔，行末无空格。\n\n### 数据范围（整理版补充）\n\n1≤n≤200。\n\n### 输入样例\n\n```text\n3\n```\n\n### 输出样例\n\n```text\n7 8 9\n6 5 4\n1 2 3\n```\n",
      "judgeable": true,
      "timeLimitMs": 2000,
      "memoryLimitMB": 256,
      "testArchive": {
        "file": "FZU_2026_FRESHMAN_RECALLED_8_tests.zip",
        "prefix": "P04",
        "count": 10,
        "score": 10
      }
    },
    {
      "id": "202612030805",
      "letter": "P5",
      "name": "学生成绩排序",
      "title": "学生成绩排序",
      "score": 100,
      "tests": 10,
      "difficulty": "入门",
      "sampleInput": "2\n001 Tom 90 80 70\n002 Jerry 85 85 85",
      "sampleOutput": "Jerry 002 255\nTom 001 240",
      "statement": "### 题目描述\n\n给定 n 名学生的学号、姓名和三门科目成绩，按总分从高到低输出姓名、学号和总分。总分相同的学生保持输入顺序。学号视为字符串，保留前导零。\n\n### 输入格式\n\n第一行输入正整数 n，随后 n 行各输入学号、姓名、三个整数成绩，以空格分隔。\n\n### 输出格式\n\n按要求排序，每行依次输出姓名、学号、总分，字段以一个空格分隔。\n\n### 数据范围（整理版补充）\n\n1≤n≤100000；学号为1~20位数字且互不相同；姓名为1~30个英文字母；每科成绩为0~100的整数。\n\n### 输入样例\n\n```text\n2\n001 Tom 90 80 70\n002 Jerry 85 85 85\n```\n\n### 输出样例\n\n```text\nJerry 002 255\nTom 001 240\n```\n",
      "judgeable": true,
      "timeLimitMs": 2000,
      "memoryLimitMB": 256,
      "testArchive": {
        "file": "FZU_2026_FRESHMAN_RECALLED_8_tests.zip",
        "prefix": "P05",
        "count": 10,
        "score": 10
      }
    },
    {
      "id": "202612030806",
      "letter": "P6",
      "name": "扫雷模拟",
      "title": "扫雷模拟",
      "score": 100,
      "tests": 10,
      "difficulty": "入门",
      "sampleInput": "3 4\n*...\n....\n.*..",
      "sampleOutput": "*100\n2210\n1*10",
      "statement": "### 题目描述\n\n给定 n×m 的扫雷地图，`*` 表示地雷，`.` 表示安全格。将每个安全格替换为周围八个方向相邻地雷的数量，地雷保持不变。\n\n### 输入格式\n\n第一行输入 n m；随后 n 行，每行一个长度为 m 的字符串，仅含 `*` 和 `.`。\n\n### 输出格式\n\n输出转换后的 n 行字符串，每行 m 个字符，不加空格。\n\n### 数据范围（整理版补充）\n\n1≤n,m≤500。\n\n### 输入样例\n\n```text\n3 4\n*...\n....\n.*..\n```\n\n### 输出样例\n\n```text\n*100\n2210\n1*10\n```\n",
      "judgeable": true,
      "timeLimitMs": 2000,
      "memoryLimitMB": 256,
      "testArchive": {
        "file": "FZU_2026_FRESHMAN_RECALLED_8_tests.zip",
        "prefix": "P06",
        "count": 10,
        "score": 10
      }
    },
    {
      "id": "202612030807",
      "letter": "P7",
      "name": "念数字",
      "title": "念数字",
      "score": 100,
      "tests": 10,
      "difficulty": "入门",
      "sampleInput": "-600",
      "sampleOutput": "fu liu ling ling",
      "statement": "### 题目描述\n\n输入一个整数，按从左到右的顺序输出各数字的拼音。负数先输出 `fu`。对应关系：0: ling，1: yi，2: er，3: san，4: si，5: wu，6: liu，7: qi，8: ba，9: jiu。\n\n### 输入格式\n\n一行一个整数。除0本身外，绝对值无前导零；正数不带正号。\n\n### 输出格式\n\n输出一行拼音，相邻拼音以一个空格分隔，行末无空格。\n\n### 数据范围（整理版补充）\n\n输入整数在有符号64位整数范围内。\n\n### 输入样例\n\n```text\n-600\n```\n\n### 输出样例\n\n```text\nfu liu ling ling\n```\n",
      "judgeable": true,
      "timeLimitMs": 2000,
      "memoryLimitMB": 256,
      "testArchive": {
        "file": "FZU_2026_FRESHMAN_RECALLED_8_tests.zip",
        "prefix": "P07",
        "count": 10,
        "score": 10
      }
    },
    {
      "id": "202612030808",
      "letter": "P8",
      "name": "栽种花盆",
      "title": "栽种花盆",
      "score": 100,
      "tests": 10,
      "difficulty": "普及",
      "sampleInput": "2 4\n3 2",
      "sampleOutput": "2",
      "statement": "### 题目描述\n\n给定 n 种花盆与目标总数量 m，第 i 种至多选择 limit_i 个。每种花盆连续摆放，并按种类编号顺序摆放。不同数量组合视为不同方案，即求满足 $0≤x_i≤limit_i$ 且 $\\sum x_i=m$ 的整数向量数量。\n\n### 输入格式\n\n第一行输入 n m；第二行输入 n 个整数 limit_i。\n\n### 输出格式\n\n输出方案数量对 $10^6+7=1000007$ 取模后的结果。\n\n### 数据范围（整理版补充）\n\n1≤n≤100，0≤m≤100，0≤limit_i≤1000。\n\n### 输入样例\n\n```text\n2 4\n3 2\n```\n\n### 输出样例\n\n```text\n2\n```\n",
      "judgeable": true,
      "timeLimitMs": 2000,
      "memoryLimitMB": 256,
      "testArchive": {
        "file": "FZU_2026_FRESHMAN_RECALLED_8_tests.zip",
        "prefix": "P08",
        "count": 10,
        "score": 10
      }
    }
  ],
  "contestType": "IOI",
  "ownerLabel": "福州大学"
};
  const archive = window.OMS_EXAM_ARCHIVE || (window.OMS_EXAM_ARCHIVE = []);
  const index = archive.findIndex(item => item.examVersion === exam.examVersion);
  const registry = [window.OMS_EXAM_DATA, ...archive].filter(Boolean);
  const numbered = window.OMS_NUMBER_EXAM ? window.OMS_NUMBER_EXAM(exam, registry) : exam;
  if (index >= 0) archive[index] = numbered;
  else archive.push(numbered);
})();
