(() => {
  const exam = {
  "examVersion": "2026-transfer-major-sophomore-exam",
  "title": "2026 计算机转专业机试（大二）",
  "category": "past",
  "rule": "IOI",
  "type": "IOI",
  "contestType": "IOI",
  "date": "2026-11-30",
  "startAt": "2026-11-30T18:30:00+08:00",
  "endAt": "2026-11-30T20:30:00+08:00",
  "duration": 120,
  "scheduleVersion": "20261127-transfer-major-2026",
  "participants": 41,
  "ownerLabel": "福州大学",
  "registered": 41,
  "totalScore": 100,
  "author": "本站集备组",
  "revision": "20261207-ratings-v1",
  "introduction": "[ 福州大学计算机与大数据学院（软件学院）、人工智能学院 ] 我院定于2026年11月30日（周一）18:30-20:30在旗山校区计算机学院3号楼-301进行2025级转专业机试。请报名的同学们携带身份证原件、学生证原件、转专业申请审批表提前15分钟到场。审批表、校内教务处打印的成绩单和相关证书复印件等材料机试时先不交，如有进入面试再带来上交。面试安排另行通知，请密切关注计算机学院官网。考试开始30分钟后不得进入考场，当即做缺考（放弃）处理。\n\n参加面试的名单将在机试后公布在计算机与大数据学院/软件学院网站，请同学们2026年12月2日（周三）16点后务必登入我院网站，查看计算机学院公示-教务公示版块相关内容。定于2026年12月3日（周四）14：00进行转专业面试，具体面试要求和安排将同面试名单一起网站公布，参加面试的同学务必按通知要求，按时到场参加面试，否则做放弃面试处理。\n\n祝考试顺利！",
  "questions": [
    {
      "id": "66",
      "letter": "P1",
      "name": "统计成绩",
      "title": "统计成绩",
      "difficulty": "入门",
      "statement": "## 题目描述\n\n给出 $n$ 名同学的学号、姓名和三门课程的成绩 $a,b,c$，找出总分最高的同学。保证最高总分唯一。\n\n## 输入格式\n\n第一行输入整数 $n$。随后 $n$ 行，每行依次输入学号、姓名、整数成绩 $a,b,c$，以空格分隔。\n\n## 输出格式\n\n输出一行，依次为总分最高的同学的姓名、学号、总分，以一个空格分隔。\n\n## 数据范围与约定\n\n整理版补充：$1\\le n\\le 10^5$，学号为1~20位数字（保留前导零），姓名为不含空格的字符串（长度不超过30），三门成绩均为0~100的整数。最高总分唯一。\n\n## 输入样例 1（整理版自建）\n\n```text\n3\n001 Alice 90 90 90\n002 Bob 100 100 100\n003 Carol 85 95 90\n```\n\n## 输出样例 1\n\n```text\nBob 002 300\n```\n",
      "score": 15,
      "tests": 5,
      "judgeable": true,
      "sampleInput": "3\n001 Alice 90 90 90\n002 Bob 100 100 100\n003 Carol 85 95 90",
      "sampleOutput": "Bob 002 300",
      "testArchive": {
        "file": "FZU_2026_TRANSFER_SOPHOMORE_tests.zip",
        "prefix": "P01",
        "count": 5,
        "score": 0,
        "scores": [
          3,
          3,
          3,
          3,
          3
        ]
      }
    },
    {
      "id": "67",
      "letter": "P2",
      "name": "计算 24 点",
      "title": "计算 24 点",
      "difficulty": "普及",
      "statement": "## 题目描述\n\n一副扑克牌的每张牌表示一个数（J、Q、K分别表示11、12、13，两个司令都表示6）。任取4张牌，得到4个1~13的数。请使用加 `+`、减 `-`、乘 `*`、除 `/` 四种运算符构成算式，每个输入数字恰好使用一次，顺序任意，三个运算符可以重复使用。可以添加圆括号改变优先级，要求运算结果恰好为24。\n\n## 输入格式\n\n输入一行4个整数，每个数在[1,13]。\n\n## 输出格式\n\n输出任意一种合法表达式；无解时输出 `-1`。整理版明确：数字必须作为完整的原始整数操作数出现，不得拼接数字，不得使用一元正负号、幂、函数或其他运算；除数不得为0；除法按有理数计算，允许分数及负数中间结果。允许合法冗余括号。\n\n## 数据范围与约定\n\n原题：4个整数，均在[1,13]。采用特殊评测，不限定参考表达式。\n\n## 输入样例 1\n\n```text\n2 3 12 12\n```\n\n## 输出样例 1\n\n```text\n((3-2)*12)+12\n```\n",
      "score": 15,
      "tests": 8,
      "judgeable": true,
      "sampleInput": "2 3 12 12",
      "sampleOutput": "((3-2)*12)+12",
      "testArchive": {
        "file": "FZU_2026_TRANSFER_SOPHOMORE_tests.zip",
        "prefix": "P02",
        "count": 8,
        "score": 0,
        "scores": [
          2,
          2,
          2,
          2,
          2,
          2,
          2,
          1
        ],
        "checker": "fzu-transfer-24-point"
      },
      "sampleChecker": "fzu-transfer-24-point"
    },
    {
      "id": "68",
      "letter": "P3",
      "name": "一元二次方程求解",
      "title": "一元二次方程求解",
      "difficulty": "普及-",
      "statement": "## 题目描述\n\n求方程 $ax^2+bx+c=0$ 的根，结果保留两位小数。注意避免将0.00输出为-0.00。\n\n## 输入格式\n\n输入一行三个浮点系数 $a,b,c$，以空格分隔。\n\n## 输出格式\n\n若有两个不相等的实根，每行一个，先大后小；若有两个不相等的复根，按照“实部+虚部i”及“实部-虚部i”的格式各输出一行，先正虚部；若只有一个根，直接输出；若三个系数均为0，输出 `Zero Equation`；若a=b=0、c非0，输出 `Not An Equation`。实部、实根与虚部绝对值均保留两位小数；数值舍入为零时写0.00。\n\n## 数据范围与约定\n\n整理版补充：各系数绝对值不超过10000，小数部分至多3位；测试避免根恰好位于两位小数舍入的中点以及非零虚部舍入为0的歧义。\n\n## 输入样例 1\n\n```text\n2.1 8.9 3.5\n```\n\n## 输出样例 1\n\n```text\n-0.44\n-3.80\n```\n\n## 输入样例 2\n\n```text\n1 2 3\n```\n\n## 输出样例 2\n\n```text\n-1.00+1.41i\n-1.00-1.41i\n```\n\n## 输入样例 3\n\n```text\n0 2 4\n```\n\n## 输出样例 3\n\n```text\n-2.00\n```\n\n## 输入样例 4\n\n```text\n0 0 0\n```\n\n## 输出样例 4\n\n```text\nZero Equation\n```\n\n## 输入样例 5\n\n```text\n0 0 1\n```\n\n## 输出样例 5\n\n```text\nNot An Equation\n```\n",
      "score": 15,
      "tests": 8,
      "judgeable": true,
      "sampleInput": "2.1 8.9 3.5",
      "sampleOutput": "-0.44\n-3.80",
      "testArchive": {
        "file": "FZU_2026_TRANSFER_SOPHOMORE_tests.zip",
        "prefix": "P03",
        "count": 8,
        "score": 0,
        "scores": [
          2,
          2,
          2,
          2,
          2,
          2,
          2,
          1
        ]
      }
    },
    {
      "id": "69",
      "letter": "P4",
      "name": "击鼓传花",
      "title": "击鼓传花",
      "difficulty": "普及-",
      "statement": "## 题目描述\n\n有 $n$ 个人按照1,2,...,n顺时针围成一圈。1号先淘汰，然后按顺时针方向在剩余的人中传球，传到第 $m$ 个人时该人淘汰；从该人之后继续重复传球，直到只剩一人。整理版约定：每次从被淘汰者的下一位仍在圈内的人开始计为第1人，跳过已淘汰者。\n\n## 输入格式\n\n输入一行两个正整数 $n,m$。\n\n## 输出格式\n\n输出一行一个整数，表示最后剩下的人的编号。\n\n## 数据范围与约定\n\n整理版补充：$1\\le n\\le 10^6,1\\le m\\le 10^9$。原回忆材料未明确传球计数起点，本版采用上述约定。\n\n## 输入样例 1（整理版自建）\n\n```text\n5 2\n```\n\n## 输出样例 1\n\n```text\n2\n```\n\n## 输入样例 2（整理版自建）\n\n```text\n1 100\n```\n\n## 输出样例 2\n\n```text\n1\n```\n",
      "score": 15,
      "tests": 7,
      "judgeable": true,
      "sampleInput": "5 2",
      "sampleOutput": "2",
      "testArchive": {
        "file": "FZU_2026_TRANSFER_SOPHOMORE_tests.zip",
        "prefix": "P04",
        "count": 7,
        "score": 0,
        "scores": [
          2,
          2,
          2,
          2,
          2,
          2,
          3
        ]
      }
    },
    {
      "id": "70",
      "letter": "P5",
      "name": "互质序列",
      "title": "互质序列",
      "difficulty": "普及-",
      "statement": "## 题目描述\n\n互质序列是由 $n$ 个正整数组成、所有元素的最大公约数（GCD）等于1的序列。现在给出一个序列，可以删除其中恰好一个整数，使剩余所有整数的最大公约数尽可能大。求能够得到的最大GCD。\n\n## 输入格式\n\n第一行输入整数 $T$，表示测试数据组数。对于每组数据，第一行输入整数 $n$，第二行输入 $n$ 个正整数 $a_1,a_2,\\ldots,a_n$。\n\n## 输出格式\n\n每组数据输出一行一个整数，表示删除一个整数后剩余元素GCD的最大值。\n\n## 数据范围与约定\n\n截图原范围：$1\\le T\\le10,3\\le n\\le100000,1\\le a_i\\le10^9$。截图没有明确保证初始GCD为1，本版不额外限制。\n\n## 输入样例 1（整理版自建）\n\n```text\n3\n3\n1 1 1\n5\n2 4 6 8 9\n3\n6 10 15\n```\n\n## 输出样例 1\n\n```text\n1\n2\n5\n```\n",
      "score": 10,
      "tests": 6,
      "judgeable": true,
      "sampleInput": "3\n3\n1 1 1\n5\n2 4 6 8 9\n3\n6 10 15",
      "sampleOutput": "1\n2\n5",
      "testArchive": {
        "file": "FZU_2026_TRANSFER_SOPHOMORE_tests.zip",
        "prefix": "P05",
        "count": 6,
        "score": 0,
        "scores": [
          1,
          1,
          2,
          2,
          2,
          2
        ]
      }
    },
    {
      "id": "71",
      "letter": "P6",
      "name": "模拟EXCEL排序",
      "title": "模拟EXCEL排序",
      "difficulty": "普及-",
      "statement": "## 题目描述\n\nExcel可以对一组纪录按任意指定列排序。现请编写程序实现类似功能。\n\n## 输入格式\n\n第一行包含两个正整数 $n,c$，其中 $n\\le10^5$ 为纪录条数，$c$ 为指定排序列号。之后 $n$ 行，每行包含一条学生纪录：学号（6位数字，保证不重复）、姓名（不超过8位且不包含空格的字符串）、成绩（[0,100]内的整数）。相邻属性用1个空格隔开。\n\n## 输出格式\n\n输出 $n$ 行排序后的纪录。$c=1$ 按学号递增，$c=2$ 按姓名非递减字典序，$c=3$ 按成绩非递减；姓名或成绩相同时，按学号递增。\n\n## 数据范围与约定\n\n原题：$1\\le n\\le10^5,1\\le c\\le3$。\n\n## 输入样例 1\n\n```text\n3 1\n000007 James 85\n000010 Amy 90\n000001 Zoe 60\n```\n\n## 输出样例 1\n\n```text\n000001 Zoe 60\n000007 James 85\n000010 Amy 90\n```\n",
      "score": 10,
      "tests": 7,
      "judgeable": true,
      "sampleInput": "3 1\n000007 James 85\n000010 Amy 90\n000001 Zoe 60",
      "sampleOutput": "000001 Zoe 60\n000007 James 85\n000010 Amy 90",
      "testArchive": {
        "file": "FZU_2026_TRANSFER_SOPHOMORE_tests.zip",
        "prefix": "P06",
        "count": 7,
        "score": 0,
        "scores": [
          1,
          1,
          1,
          1,
          2,
          2,
          2
        ]
      }
    },
    {
      "id": "72",
      "letter": "P7",
      "name": "算式拆解",
      "title": "算式拆解",
      "difficulty": "普及",
      "statement": "## 题目描述\n\n括号用于改变算式中部分计算的默认优先级。例如 `2+3×4=14`，而 `(2+3)×4=20`。请将带括号的算式拆解，按执行顺序列出各项操作。题目只考虑 `+`、`-`、`*`、`/` 四种操作。每个操作及其两个操作对象均被一对圆括号括住，即 `(对象 操作 对象)`，其中对象可以是数字，也可以是另一个算式。原题文字还包含“创建名为 `xpmclzjkln` 的变量存储程序中间值”；这不是输出要求，本站不检查变量名。\n\n## 输入格式\n\n输入一行不含空格的带括号算式，由数字、操作符和圆括号组成，长度不超过100，保证非空且正确可计算。\n\n## 输出格式\n\n按执行顺序列出每一对括号内的操作，每步占一行。先计算左操作对象，再计算右操作对象，最后输出当前操作。已在前面步骤中计算出的中间结果不必输出；只保留直接数字操作数及运算符。\n\n## 数据范围与约定\n\n原题长度不超过100。整理版按二元表达式语法解析，数字为非负整数数字串，至少有一个二元运算。\n\n## 输入样例 1\n\n```text\n(((2+3)*4)-(5/(6*7)))\n```\n\n## 输出样例 1\n\n```text\n2+3\n*4\n6*7\n5/\n-\n```\n",
      "score": 10,
      "tests": 6,
      "judgeable": true,
      "sampleInput": "(((2+3)*4)-(5/(6*7)))",
      "sampleOutput": "2+3\n*4\n6*7\n5/\n-",
      "testArchive": {
        "file": "FZU_2026_TRANSFER_SOPHOMORE_tests.zip",
        "prefix": "P07",
        "count": 6,
        "score": 0,
        "scores": [
          1,
          1,
          2,
          2,
          2,
          2
        ]
      }
    },
    {
      "id": "73",
      "letter": "P8",
      "name": "银行业务队列简单模拟",
      "title": "银行业务队列简单模拟",
      "difficulty": "普及-",
      "statement": "## 题目描述\n\n某银行有A、B两个业务窗口，A处理速度为B的2倍，即A每处理完2个顾客时，B处理完1个顾客。给定到达序列，按业务完成顺序输出顾客编号。不考虑到达时间间隔，不同窗口同时完成时A窗口顾客优先输出。\n\n## 输入格式\n\n输入一行正整数，第1个为顾客总数 $N$（$N\\le1000$），随后为 $N$ 位顾客编号。奇数顾客到A窗口，偶数顾客到B窗口，数字以空格分隔。\n\n## 输出格式\n\n按业务完成顺序输出顾客编号，数字之间一个空格，行末无空格。\n\n## 数据范围与约定\n\n原题：$1\\le N\\le1000$；整理版补充：编号为1~10^9的正整数，保留队列中同一窗口的到达顺序。\n\n## 输入样例 1\n\n```text\n8 2 1 3 9 4 11 13 15\n```\n\n## 输出样例 1\n\n```text\n1 3 2 9 11 4 13 15\n```\n",
      "score": 10,
      "tests": 5,
      "judgeable": true,
      "sampleInput": "8 2 1 3 9 4 11 13 15",
      "sampleOutput": "1 3 2 9 11 4 13 15",
      "testArchive": {
        "file": "FZU_2026_TRANSFER_SOPHOMORE_tests.zip",
        "prefix": "P08",
        "count": 5,
        "score": 0,
        "scores": [
          2,
          2,
          2,
          2,
          2
        ]
      }
    }
  ]
};
  const archive = window.OMS_EXAM_ARCHIVE || (window.OMS_EXAM_ARCHIVE = []);
  const index = archive.findIndex(item => item.examVersion === exam.examVersion);
  const registry = [window.OMS_EXAM_DATA, ...archive].filter(Boolean);
  const numbered = window.OMS_NUMBER_EXAM ? window.OMS_NUMBER_EXAM(exam, registry) : exam;
  if (index >= 0) archive[index] = numbered;
  else archive.push(numbered);
})();
