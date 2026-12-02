import assert from "node:assert";
import {readFileSync} from "node:fs";
import {it} from "vitest";
import {
  interpolateRgb,
  interpolateRgbBasis,
  piecewise,
  quantize
} from "d3-interpolate";

// 题面把一次推动分成五档：t = 0、1/4、1/2、3/4、1。
// quantize(interpolator, 5) 的采样点正好是 i / (5 - 1)。
const TIER_TIMES = [0, 0.25, 0.5, 0.75, 1];
const cssRgb = (channels) => `rgb(${channels[0]}, ${channels[1]}, ${channels[2]})`;
const sum = (values) => values.reduce((total, value) => total + value, 0);
const adjacentDiffs = (values) => values.slice(1).map((value, i) => value - values[i]);

const CELLS = [
  {
    id: "left",
    label: "左格",
    start: [20, 40, 90],
    end: [180, 160, 40],
    tiers: [
      [20, 40, 90],
      [60, 70, 78],
      [100, 100, 65],
      [140, 130, 53],
      [180, 160, 40]
    ]
  },
  {
    id: "middle",
    label: "中格",
    start: [210, 40, 30],
    end: [40, 100, 210],
    tiers: [
      [210, 40, 30],
      [168, 55, 75],
      [125, 70, 120],
      [83, 85, 165],
      [40, 100, 210]
    ]
  },
  {
    id: "right",
    label: "右格",
    start: [20, 140, 60],
    end: [220, 80, 20],
    tiers: [
      [20, 140, 60],
      [70, 125, 50],
      [120, 110, 40],
      [170, 95, 30],
      [220, 80, 20]
    ]
  }
];

// 顺序始终是红、绿、蓝；负数表示该通道逐档下降。
const EXPECTED_CHANNEL_STEPS = {
  left: [
    [40, 40, 40, 40],
    [30, 30, 30, 30],
    [-12, -13, -12, -13]
  ],
  middle: [
    [-42, -43, -42, -43],
    [15, 15, 15, 15],
    [45, 45, 45, 45]
  ],
  right: [
    [50, 50, 50, 50],
    [-15, -15, -15, -15],
    [-10, -10, -10, -10]
  ]
};

it("quantize(interpolateRgb(start, end), 5) reproduces all 15 stated colors", () => {
  for (const cell of CELLS) {
    const fade = interpolateRgb(cssRgb(cell.start), cssRgb(cell.end));
    const expectedStrings = cell.tiers.map(cssRgb);

    assert.deepStrictEqual(
      quantize(fade, 5),
      expectedStrings,
      `${cell.id} quantized five tiers`
    );
    assert.deepStrictEqual(
      TIER_TIMES.map((t) => fade(t)),
      expectedStrings,
      `${cell.id} at t = 0, 1/4, 1/2, 3/4, 1`
    );
    assert.strictEqual(fade(0), cssRgb(cell.start));
    assert.strictEqual(fade(1), cssRgb(cell.end));
  }
});

it("keeps every channel's four-step ledger and checks the total against endpoints", () => {
  for (const cell of CELLS) {
    const actualSteps = [0, 1, 2].map((channel) =>
      adjacentDiffs(cell.tiers.map((tier) => tier[channel]))
    );

    assert.deepStrictEqual(actualSteps, EXPECTED_CHANNEL_STEPS[cell.id]);

    [0, 1, 2].forEach((channel) => {
      const stepTotal = sum(actualSteps[channel]);
      const endpointDelta = cell.end[channel] - cell.start[channel];
      assert.strictEqual(stepTotal, endpointDelta, `${cell.id} channel ${channel}`);
    });
  }

  // 左格：红每档 +40，绿每档 +30；蓝是交替少 12、13。
  assert.deepStrictEqual(adjacentDiffs(CELLS[0].tiers.map((c) => c[0])), [40, 40, 40, 40]);
  assert.strictEqual(40 * 4, 160);
  assert.strictEqual(180 - 20, 160);
  assert.deepStrictEqual(adjacentDiffs(CELLS[0].tiers.map((c) => c[1])), [30, 30, 30, 30]);
  assert.strictEqual(30 * 4, 120);
  assert.strictEqual(160 - 40, 120);
  assert.deepStrictEqual(
    adjacentDiffs(CELLS[0].tiers.map((c) => c[2])).map((d) => -d),
    [12, 13, 12, 13]
  );
  assert.strictEqual(sum([12, 13, 12, 13]), 50);
  assert.strictEqual(90 - 40, 50);

  // 中格：绿 +15，蓝 +45；红是交替少 42、43。
  assert.deepStrictEqual(adjacentDiffs(CELLS[1].tiers.map((c) => c[1])), [15, 15, 15, 15]);
  assert.strictEqual(15 * 4, 60);
  assert.strictEqual(100 - 40, 60);
  assert.deepStrictEqual(adjacentDiffs(CELLS[1].tiers.map((c) => c[2])), [45, 45, 45, 45]);
  assert.strictEqual(45 * 4, 180);
  assert.strictEqual(210 - 30, 180);
  assert.deepStrictEqual(
    adjacentDiffs(CELLS[1].tiers.map((c) => c[0])).map((d) => -d),
    [42, 43, 42, 43]
  );
  assert.strictEqual(sum([42, 43, 42, 43]), 170);
  assert.strictEqual(210 - 40, 170);

  // 右格：红 +50，绿 -15，蓝 -10。
  assert.deepStrictEqual(adjacentDiffs(CELLS[2].tiers.map((c) => c[0])), [50, 50, 50, 50]);
  assert.strictEqual(50 * 4, 200);
  assert.strictEqual(220 - 20, 200);
  assert.deepStrictEqual(adjacentDiffs(CELLS[2].tiers.map((c) => c[1])), [-15, -15, -15, -15]);
  assert.strictEqual(15 * 4, 60);
  assert.strictEqual(140 - 80, 60);
  assert.deepStrictEqual(adjacentDiffs(CELLS[2].tiers.map((c) => c[2])), [-10, -10, -10, -10]);
  assert.strictEqual(10 * 4, 40);
  assert.strictEqual(60 - 20, 40);
});

it("sums the three cells channel by channel at all five tiers", () => {
  const redSums = TIER_TIMES.map((_, tier) => sum(CELLS.map((cell) => cell.tiers[tier][0])));
  const greenSums = TIER_TIMES.map((_, tier) => sum(CELLS.map((cell) => cell.tiers[tier][1])));
  const blueSums = TIER_TIMES.map((_, tier) => sum(CELLS.map((cell) => cell.tiers[tier][2])));

  assert.deepStrictEqual(redSums, [250, 298, 345, 393, 440]);
  assert.deepStrictEqual(adjacentDiffs(redSums), [48, 47, 48, 47]);
  assert.strictEqual(298 - 250, 48);
  assert.strictEqual(345 - 298, 47);
  assert.strictEqual(393 - 345, 48);
  assert.strictEqual(440 - 393, 47);
  assert.strictEqual(sum([48, 47, 48, 47]), 190);
  assert.strictEqual(440 - 250, 190);

  assert.deepStrictEqual(greenSums, [220, 250, 280, 310, 340]);
  assert.deepStrictEqual(adjacentDiffs(greenSums), [30, 30, 30, 30]);
  assert.strictEqual(30 * 4, 120);
  assert.strictEqual(340 - 220, 120);

  assert.deepStrictEqual(blueSums, [180, 203, 225, 248, 270]);
  assert.deepStrictEqual(adjacentDiffs(blueSums), [23, 22, 23, 22]);
  assert.strictEqual(203 - 180, 23);
  assert.strictEqual(225 - 203, 22);
  assert.strictEqual(248 - 225, 23);
  assert.strictEqual(270 - 248, 22);
  assert.strictEqual(sum([23, 22, 23, 22]), 90);
  assert.strictEqual(270 - 180, 90);
});

it("keeps three distinct midpoint colors and checks the cross-cell differences", () => {
  const leftHalf = CELLS[0].tiers[2];
  const middleHalf = CELLS[1].tiers[2];
  const rightHalf = CELLS[2].tiers[2];

  assert.deepStrictEqual(leftHalf, [100, 100, 65]);
  assert.deepStrictEqual(middleHalf, [125, 70, 120]);
  assert.deepStrictEqual(rightHalf, [120, 110, 40]);
  assert.notDeepStrictEqual(leftHalf, middleHalf);
  assert.notDeepStrictEqual(middleHalf, rightHalf);
  assert.notDeepStrictEqual(leftHalf, rightHalf);

  // 左格一半内部：红、绿同为 100，蓝比这两路少 35。
  assert.strictEqual(leftHalf[0] - leftHalf[1], 0);
  assert.strictEqual(leftHalf[0] - leftHalf[2], 35);
  assert.strictEqual(leftHalf[1] - leftHalf[2], 35);

  // 右格一半相对左格一半：红多 20、绿多 10、蓝少 25。
  assert.deepStrictEqual(
    [
      rightHalf[0] - leftHalf[0],
      rightHalf[1] - leftHalf[1],
      rightHalf[2] - leftHalf[2]
    ],
    [20, 10, -25]
  );
  assert.strictEqual(20 + 10 - 25, 5);

  // 中格一半内部的三路关系。
  assert.strictEqual(middleHalf[0] - middleHalf[1], 55);
  assert.strictEqual(middleHalf[0] - middleHalf[2], 5);
  assert.strictEqual(middleHalf[2] - middleHalf[1], 50);
});

it("contrasts the straight start-color chain with the curved RGB basis at half", () => {
  const startColors = CELLS.map((cell) => cssRgb(cell.start));
  const straightChain = piecewise(interpolateRgb, startColors);
  const curvedChain = interpolateRgbBasis(startColors);

  // 把三格出发色按两段直线串起来，t = 0.5 正在第二段的起点，即中格出发色。
  assert.strictEqual(straightChain(0.5), cssRgb(CELLS[1].start));
  assert.strictEqual(straightChain(0.5), "rgb(210, 40, 30)");
  assert.notStrictEqual(straightChain(0.5), cssRgb(CELLS[1].tiers[2]));

  // 开式基样条在三控制点接缝处使用 (L + 4M + R) / 6。
  assert.strictEqual(curvedChain(0.5), "rgb(147, 57, 45)");
  const rawBasisHalf = [0, 1, 2].map((channel) =>
    (
      CELLS[0].start[channel]
      + 4 * CELLS[1].start[channel]
      + CELLS[2].start[channel]
    ) / 6
  );
  assertInDelta(rawBasisHalf, [146 + 2 / 3, 56 + 2 / 3, 45], 1e-9);
  assert.deepStrictEqual(rawBasisHalf.map(Math.round), [147, 57, 45]);

  const leftHalf = CELLS[0].tiers[2];
  const middleStart = CELLS[1].start;
  assert.deepStrictEqual(
    [
      leftHalf[0] - middleStart[0],
      leftHalf[1] - middleStart[1],
      leftHalf[2] - middleStart[2]
    ],
    [-110, 60, 35]
  );
  assert.strictEqual(110 - 60 - 35, 15);

  const curvedHalf = [147, 57, 45];
  assert.deepStrictEqual(
    [
      leftHalf[0] - curvedHalf[0],
      leftHalf[1] - curvedHalf[1],
      leftHalf[2] - curvedHalf[2]
    ],
    [-47, 43, 20]
  );
  assert.strictEqual(47 - 43, 4);
  assert.strictEqual(43 - 20, 23);
});

it("keeps the complete static rack in rack.html and index.html", () => {
  const rackHtml = readFileSync("rack.html", "utf8");
  const indexHtml = readFileSync("index.html", "utf8");

  for (const html of [rackHtml, indexHtml]) {
    for (const cell of CELLS) {
      assert.strictEqual(
        (html.match(new RegExp(`data-rack-cell="${cell.id}"`, "g")) || []).length,
        5,
        `${cell.id} should have five rack patches`
      );

      for (let tier = 0; tier < 5; tier += 1) {
        const channels = cell.tiers[tier].join(",");
        assert.ok(html.includes(`data-rgb="${channels}"`), `missing rgb ${channels}`);
        assert.ok(html.includes(`data-channels="${channels}"`), `missing channels ${channels}`);
        assert.ok(
          html.includes(`data-rack-cell="${cell.id}" data-rack-tier="${tier}"`),
          `missing marker ${cell.id} tier ${tier}`
        );
      }
    }

    for (let tier = 0; tier < 5; tier += 1) {
      assert.strictEqual(
        (html.match(new RegExp(`data-rack-tier="${tier}"`, "g")) || []).length,
        3,
        `tier ${tier} should appear once per cell`
      );
    }

    for (const text of [
      "rack-fade-lab",
      "三格色条一起推",
      "五档同时留在架上",
      "左格",
      "中格",
      "右格",
      "第一档",
      "第二档",
      "第三档",
      "第四档",
      "第五档",
      "出发",
      "四分之一",
      "一半",
      "四分之三",
      "收场",
      "12、13、12、13",
      "42、43、42、43",
      "250、298、345、393、440",
      "220、250、280、310、340",
      "180、203、225、248、270",
      "210、40、30",
      "147、57、45",
      "180、160、40",
      "40、100、210",
      "220、80、20"
    ]) {
      assert.ok(html.includes(text), `rack page should contain ${text}`);
    }
  }
});

function assertInDelta(actual, expected, delta = 1e-6) {
  assert(
    Array.isArray(actual) && actual.length === expected.length
      && actual.every((value, i) => Math.abs(value - expected[i]) <= delta),
    `expected ${actual} to be within ${delta} of ${expected}`
  );
}
